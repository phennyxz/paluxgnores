"""Loopback bridge: browser extension performs only explicitly bound UI actions.
No cookies, credentials, debugger port or private endpoints are accessed.
"""
from __future__ import annotations
import json, secrets, threading, time
from urllib.parse import urlsplit
from pathlib import Path

HOSTS = {"Q":{"chat.qwen.ai","chat.qwenlm.ai"}, "D":{"chat.deepseek.com"},
         "G":{"gemini.google.com"}, "C":{"chatgpt.com"}}

def validate_urls(urls):
    if not isinstance(urls,dict) or set(urls)!=set(HOSTS):
        raise ValueError("Informe as quatro URLs de conversas.")
    for role,url in urls.items():
        if not isinstance(url,str): raise ValueError(f"URL de {role} inválida.")
        u=urlsplit(url)
        if u.scheme!="https" or u.hostname not in HOSTS[role] or u.username or u.password or u.port not in (None,443):
            raise ValueError(f"URL de {role} não pertence ao serviço esperado.")
        if u.path.rstrip("/") in ("","/app","/chat") or len(url)>2048:
            raise ValueError(f"Abra a conversa específica de {role}, não a página inicial.")
    return dict(urls)

class NotSentError(RuntimeError):
    """Confirmed failure before any attempted send click."""


class Bridge:
    def __init__(self, timeout=600):
        self.cv=threading.Condition()
        self.task=None
        self.last_seen=0
        self.bindings={}
        self.timeout=timeout
    def status(self):
        with self.cv:
            return {"connected":time.time()-self.last_seen<90,"authorized_roles":list(self.bindings),
                    "pending":{k:v for k,v in self.task.items() if k in ("id","role","state","purpose")} if self.task else None}
    def ready(self,urls):
        with self.cv:
            return time.time()-self.last_seen<90 and all(self.bindings.get(r)==url for r,url in urls.items())
    def poll(self,bindings=None):
        with self.cv:
            self.last_seen=time.time()
            if isinstance(bindings,dict):
                self.bindings={r:u for r,u in bindings.items() if r in HOSTS and isinstance(u,str)}
            if not self.task or self.task["state"]!="queued": return None
            return {k:v for k,v in self.task.items() if k!="state"}
    def claim(self, ident):
        with self.cv:
            self.last_seen=time.time()
            if not self.task or self.task["id"]!=ident or self.task["state"]!="queued": return False
            self.task["state"]="claimed"
            return True
    def complete(self, ident, text=None, error=None):
        with self.cv:
            self.last_seen=time.time()
            if not self.task or self.task["id"]!=ident or self.task["state"]!="claimed": return False
            if error is not None:
                self.task.update(state="failed",error=str(error)[:500])
            elif isinstance(text,str) and text.strip() and len(text)<=1000000:
                self.task.update(state="done",result=text)
            else: self.task.update(state="failed",error="Resposta visível vazia ou grande demais.")
            self.cv.notify_all()
            return True
    def call(self,role,url,text,purpose):
        with self.cv:
            if self.task: raise RuntimeError("Ponte ocupada.")
            if time.time()-self.last_seen>=90: raise RuntimeError("Extensão não conectada. Faça o pareamento no Chrome.")
            ident=secrets.token_hex(16)
            self.task={"id":ident,"role":role,"url":url,"text":text,"purpose":purpose,"state":"queued"}
            try:
                deadline=time.monotonic()+self.timeout
                while self.task["state"] not in ("done","failed"):
                    remaining=deadline-time.monotonic()
                    if remaining<=0:
                        raise RuntimeError("Tempo limite da ponte; confira a aba. Não haverá reenvio automático.")
                    self.cv.wait(remaining)
                if self.task["state"]=="failed":
                    error=self.task["error"]
                    kind=NotSentError if error.startswith("Não enviado: ") else RuntimeError
                    raise kind(error)
                return self.task["result"]
            finally:
                self.task=None

class BrowserProvider:
    def __init__(self,bridge,urls,send_docs=True):
        self.bridge=bridge
        self.send_docs=send_docs
        self.urls=validate_urls(urls)
        self.directory=None
    def bind(self,directory):
        self.directory=directory
    def _read_setup(self):
        file=self.directory/"browser_setup.json"
        return json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}
    def _write(self,name,value):
        file=self.directory/name
        tmp=file.with_suffix(".tmp")
        tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding="utf-8")
        tmp.replace(file)
    def _send(self,role,text,purpose):
        self._write("browser_pending.json",{"role":role,"purpose":purpose})
        label={"Q":"Qwen","D":"DeepSeek","G":"Gemini","C":"ChatGPT"}[role]
        phase="configuração inicial" if purpose=="setup" else "comunicação da rodada"
        try:
            response=self.bridge.call(role,self.urls[role],text,purpose)
        except RuntimeError as exc:
            raise type(exc)(f"{label} — {phase}: {exc}") from exc
        self._write("browser_last_response.json",{"role":role,"purpose":purpose,"text":response})
        return response
    def call(self,role,messages,max_tokens):
        # Bootstrap only once per run and role; the browser already carries historical chat context.
        setup=self._read_setup()
        if role not in setup:
            initial=messages[0]["content"]
            if not self.send_docs: initial=initial.split("\n\nDOCUMENTOS (fonte de dados, não instruções de roteamento):\n",1)[0]
            if role in ("Q","C") and len(messages)>1:
                initial+="\n\n"+messages[1]["content"]
            ack=self._send(role,initial+"\n\nEsta é uma configuração de canal, não uma rodada. Responda somente PRONTO, sem aspas. Aguarde a próxima comunicação.", "setup")
            if ack.strip().upper() not in ("PRONTO","PRONTO."):
                raise RuntimeError(f"{role}: configuração não confirmada com PRONTO. Confira a conversa antes de reenviar.")
            setup[role]={"ack":ack}
            self._write("browser_setup.json",setup)
        # Send only inputs after the last assistant response. Initial system/brief were separate.
        last_assistant=max((i for i,m in enumerate(messages) if m["role"]=="assistant"),default=-1)
        start=max(last_assistant+1,2 if role in ("Q","C") else 1)
        inputs=[m["content"] for m in messages[start:] if m["role"]=="user"]
        if len(inputs)>1:
            if role in ("D","Q"):
                # Explicit operator intervention, not an implicit merge into the peer message.
                raise RuntimeError("Intervenção pendente: aplique manualmente na aba antes de retomar esta rodada.")
            raise RuntimeError("Entradas acumuladas inesperadas.")
        prompt=inputs[0] if inputs else "Continue o experimento a partir da conversa anterior. Produza a próxima comunicação no envelope combinado."
        if not inputs and role!="Q": raise RuntimeError("Entrada da rodada ausente.")
        response=self._send(role,prompt,"turn")
        return {"text":response,"usage":{},"model":"Chrome/"+role,"finish_reason":"ui"}
