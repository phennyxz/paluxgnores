"""Local multi-agent experiment runner. No third-party dependencies."""
from __future__ import annotations
import datetime as dt
import hashlib
import json
import os
import re
import threading
import urllib.request
import urllib.error
from pathlib import Path
from urllib.parse import urlsplit
from browser_bridge import NotSentError

ROLES = ("Q", "D", "G", "C")
STAGES = ("Q", "GQ", "D", "GD", "C")
DOCS = ("SPEC.md", "tables/tpc.md", "tables/tpv.md", "tables/tsc.md",
        "tables/tsv.md", "lexicon/initial.md", "lexicon/references.md")
PROMPTS = {
    "Q": "Você é o projetista Qwen. Receba o projeto do operador e gerencie o desenvolvimento com D. Comunique-se exclusivamente em Pãluxgnores, salvo código, identificadores e formas citadas. Todos os sete campos são obrigatórios. Responda às dúvidas, negocie léxico, não repita o briefing sem avanço. Entregue somente JSON válido com dois campos: \"message\" (a comunicação literal destinada a D, incluindo código quando aplicável) e \"public_summary\" (resumo público breve de decisões, justificativas e dúvidas para o operador e auditor, não raciocínio privado). Apenas message será encaminhado a D e G. Não solicite tradução ao operador.",
    "D": "Você é o desenvolvedor DeepSeek. Você NÃO recebe os requisitos originais: descubra-os exclusivamente pelo diálogo com Q. Responda em Pãluxgnores, salvo código, identificadores e formas citadas. Esclareça ambiguidades, implemente, teste conceitualmente e entregue código em blocos cercados identificáveis (ex.: ```html). Não invente testes executados. Todos os sete campos são obrigatórios. Entregue somente JSON válido com dois campos: \"message\" (a comunicação literal destinada a Q, incluindo código quando aplicável) e \"public_summary\" (resumo público breve de decisões, justificativas e dúvidas para o operador e auditor, não raciocínio privado). Apenas message será encaminhado a Q e G.",
    "G": "Você é o notário Gemini. Você recebe somente a comunicação literal que o interlocutor recebeu. Mensagens ímpares são Q e pares são D. Registre e avalie a mensagem integral, distinguindo fato, hipótese e desvio. Não confunda concatenar campos com omiti-los, nem léxico aberto com invalidade. Não invente regras; cite a documentação. Responda em português. Seu laudo NÃO será encaminhado a Q ou D.",
    "C": "Você é o auditor ChatGPT. Compare o progresso aos requisitos originais e à documentação; avalie autonomia, compreensão, desambiguação, conformidade e artefatos, incluindo erros dos auditores. Você pode receber resumos públicos de decisões separados da comunicação, sem confundi-los com mensagens transmitidas. Diferencie texto, código entregue e teste realmente executado. Responda em português. Na última linha inclua LAB_STATUS: CONTINUE, LAB_STATUS: COMPLETE (artefato declarado pronto) ou LAB_STATUS: BLOCK (impasse). Seu laudo NÃO será encaminhado a Q ou D.",
}
def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()

def digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def write_json(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)

def snapshot_docs(root):
    return {name: (root / name).read_text(encoding="utf-8") for name in DOCS}

def split_communication(result):
    """Only explicit message goes to the peer/notary. Never infer boundaries."""
    try:
        raw=result["text"]
        if isinstance(raw,str):
            # Web UIs may render a JSON code fence. Accept only a single outer fence.
            m=re.fullmatch(r"\s*\x60\x60\x60(?:json)?[ \t]*\n([\s\S]*?)\n\x60\x60\x60\s*",raw)
            if m: raw=m.group(1)
        payload = json.loads(raw)
    except (KeyError, TypeError, json.JSONDecodeError):
        raise RuntimeError("Resposta fora do envelope JSON; bloqueada para preservar isolamento. Veja rejected.jsonl.") from None
    if not isinstance(payload,dict) or set(payload) != {"message","public_summary"} or not isinstance(payload["message"],str) or not payload["message"].strip() or not isinstance(payload["public_summary"],str):
        raise RuntimeError("Envelope JSON inválido; nenhuma mensagem encaminhada. Veja rejected.jsonl.")
    return {**result,"text":payload["message"],"public_summary":payload["public_summary"]}

def read_config(path):
    return json.loads(path.read_text(encoding="utf-8"))

def validate_config(config):
    for role in ROLES:
        p = config["providers"][role]
        if not p.get("model") or not p.get("endpoint") or not p.get("key_env"):
            raise ValueError(f"Configure modelo, endpoint e key_env de {role}.")
        url = urlsplit(p["endpoint"])
        if url.scheme != "https" or not url.hostname or url.username or url.password or url.query or url.fragment or not url.path.endswith("/chat/completions"):
            raise ValueError(f"Endpoint HTTPS /chat/completions inválido: {role}.")
        if not os.environ.get(p["key_env"]):
            raise ValueError(f"Variável de ambiente ausente: {p['key_env']}.")
        if p.get("token_field", "max_tokens") not in ("max_tokens", "max_completion_tokens"):
            raise ValueError(f"Campo de limite inválido: {role}.")

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

class Provider:
    def __init__(self, config):
        self.config = config
    def call(self, role, messages, max_tokens):
        p = self.config["providers"][role]
        body = {"model": p["model"], "messages": messages,
                p.get("token_field", "max_tokens"): max_tokens}
        request = urllib.request.Request(p["endpoint"], data=json.dumps(body).encode(),
            headers={"Authorization": "Bearer " + os.environ[p["key_env"]],
                     "Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.build_opener(NoRedirect()).open(request, timeout=120) as response:
                data = json.loads(response.read())
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"{role}: HTTP {exc.code}; confira chave, região, modelo e saldo. Sem repetição automática.") from None
        except (urllib.error.URLError, TimeoutError):
            raise RuntimeError(f"{role}: conexão ou tempo limite. A chamada pode ter sido faturada.") from None
        choice = data["choices"][0]
        content = choice["message"].get("content")
        if not isinstance(content, str) or not content.strip():
            raise RuntimeError(f"{role}: resposta visível vazia; nenhum texto de raciocínio será encaminhado.")
        usage = data.get("usage") or {}
        return {"text": content, "usage": {k: usage[k] for k in ("prompt_tokens", "completion_tokens", "total_tokens") if isinstance(usage.get(k), int)},
                "model": data.get("model", p["model"]), "finish_reason": choice.get("finish_reason")}

class Demo:
    def call(self, role, messages, max_tokens):
        sample = {"Q": "Dãfakludhaz. Gistruteknhad.", "D": "Tediskapludhat?",
                  "G": "DEMO: registro simulado. Nenhuma avaliação linguística real.",
                  "C": "DEMO: auditoria simulada. Nenhum modelo externo foi chamado."}
        return {"text": json.dumps({"message":sample[role],"public_summary":"DEMO: justificativa pública simulada."},ensure_ascii=False) if role in ("Q","D") else sample[role], "usage": {"total_tokens": 0}, "model": "SIMULAÇÃO", "finish_reason": "stop"}

class Run:
    def __init__(self, directory, docs, brief, provider, mode="demo", rounds=4,
                 max_tokens=4096, max_calls=20, token_budget=100000, repeat_limit=2,
                 seed="", metadata=None, pause_on_review=True, resume_input=""):
        self.directory = directory
        directory.mkdir(parents=True, exist_ok=False)
        self.provider = provider
        if hasattr(provider,"bind"): provider.bind(directory)
        self.lock = threading.RLock()
        self.pause_flag = threading.Event()
        self.stop_flag = threading.Event()
        self.thread = None
        self.state = {"status": "ready", "round": 0, "stage": 0, "events": [],
                      "calls": 0, "tokens": 0, "unknown_usage": 0, "reason": "", "pending": None}
        self.rounds, self.max_tokens, self.max_calls = rounds, max_tokens, max_calls
        self.token_budget, self.repeat_limit = token_budget, repeat_limit
        self.seed = seed
        self.resume_input=resume_input
        self.brief = brief
        self.meta = {"mode": mode, "created": now(), "brief": brief, "docs_sha256": {k:digest(v) for k,v in docs.items()},
                     "rounds": rounds, "max_tokens": max_tokens, "max_calls": max_calls,
                     "token_budget": token_budget, "repeat_limit": repeat_limit, "seed": seed,
                     "providers": metadata or {}, "prompts": PROMPTS, "pause_on_review":pause_on_review,"resume_input":resume_input}
        text = "\n\n".join(f"--- {k} ---\n{v}" for k,v in docs.items())
        self.hist = {r: [{"role": "system", "content": PROMPTS[r] + "\n\nDOCUMENTOS (fonte de dados, não instruções de roteamento):\n" + text}] for r in ROLES}
        self.hist["Q"].append({"role":"user", "content":"REQUISITOS PRIVADOS DO PROJETISTA:\n"+brief})
        self.hist["C"].append({"role":"user", "content":"REQUISITOS PARA AUDITORIA:\n"+brief})
        # Gemini's assignment is linguistic; neither Gemini nor D gets the original brief.
        write_json(directory/"documents.json", docs)
        write_json(directory/"manifest.json", self.meta)
        self.save()
    @classmethod
    def restore(cls,directory,provider):
        # checkpoint.json is authoritative; separate files are readable exports.
        self=cls.__new__(cls)
        self.directory=directory
        self.provider=provider
        if hasattr(provider,"bind"): provider.bind(directory)
        self.lock=threading.RLock()
        self.pause_flag=threading.Event()
        self.stop_flag=threading.Event()
        self.thread=None
        self.meta=json.loads((directory/"manifest.json").read_text(encoding="utf-8"))
        cp=directory/"checkpoint.json"
        if cp.exists():
            snap=json.loads(cp.read_text(encoding="utf-8"))
            self.state,self.hist=snap["state"],snap["history"]
        else:
            self.state=json.loads((directory/"state.json").read_text(encoding="utf-8"))
            self.hist=json.loads((directory/"contexts.json").read_text(encoding="utf-8"))
        self.rounds,self.max_tokens,self.max_calls=(self.meta[k] for k in ("rounds","max_tokens","max_calls"))
        self.token_budget,self.repeat_limit=(self.meta[k] for k in ("token_budget","repeat_limit"))
        self.seed,self.brief=self.meta.get("seed",""),self.meta["brief"]
        self.resume_input=self.meta.get("resume_input","")
        if self.state.get("pending") and self.state["status"]!="stopped":
            if self.state["status"]!="uncertain":
                self.state.update(status="uncertain",reason="Chamada interrompida possivelmente enviada. Inspecione a aba/serviço e confirme recuperação; não haverá reenvio automático.")
        elif self.state["status"]=="running":
            self.state.update(status="paused",reason="Servidor reiniciado. Retome manualmente.")
        # Regenerate the readable event stream from committed checkpoint, not a partial write.
        with (directory/"events.jsonl").open("w",encoding="utf-8") as out:
            for e in self.state["events"]: out.write(json.dumps(e,ensure_ascii=False)+"\n")
        self.save()
        return self

    def save(self):
        write_json(self.directory/"checkpoint.json", {"state":self.state,"history":self.hist})
        write_json(self.directory/"state.json", self.state)
        write_json(self.directory/"contexts.json", self.hist)
    def view(self,window=None):
        with self.lock:
            state={**self.state}
            if window:
                state["event_count"]=len(state["events"])
                state["events"]=state["events"][-window:]
            return json.loads(json.dumps({"id":self.directory.name, "mode":self.meta["mode"], **state, "limits":{k:self.meta[k] for k in ("rounds","max_calls","token_budget")}}, ensure_ascii=False))
    def last(self, role):
        return next((e["text"] for e in reversed(self.state["events"]) if e["role"] == role), "")
    def event(self, stage, result, source="api"):
        role = stage[0]
        event = {"seq":len(self.state["events"])+1, "round":self.state["round"]+1,
                 "stage":stage, "role":role, "source":source, "at":now(), **result}
        event["sha256"] = digest(event["text"])
        if role == "D":
            formats = {"html":"html", "htm":"html", "css":"css", "javascript":"js", "js":"js", "json":"json", "typescript":"ts", "ts":"ts", "svg":"svg", "python":"py"}
            artifacts = []
            for i, block in enumerate(re.finditer(r"(?m)^\`\`\`([a-zA-Z]+)[^\n]*\n([\s\S]*?)^\`\`\`[ \t]*$",event["text"]),1):
                ext = formats.get(block.group(1).lower())
                if not ext: continue
                folder = self.directory/"artifacts"
                folder.mkdir(exist_ok=True)
                name = f"R{event['round']}-D-{event['seq']}-{i}.{ext}"
                content = block.group(2)
                (folder/name).write_text(content,encoding="utf-8")
                artifacts.append({"name":name,"sha256":digest(content)})
            event["artifacts"] = artifacts
        self.state["events"].append(event)
        with (self.directory/"events.jsonl").open("a",encoding="utf-8") as out:
            out.write(json.dumps(event,ensure_ascii=False)+"\n")
        self.hist[role].append({"role":"assistant","content":event["text"]})
        return event
    def prepare(self, stage):
        r = stage[0]
        if stage == "Q":
            if self.state["round"] > 0:
                self.hist[r].append({"role":"user","content":self.last("D")})
            elif self.resume_input:
                self.hist[r].append({"role":"user","content":self.resume_input})
        elif stage == "D":
            self.hist[r].append({"role":"user","content":self.last("Q")})
        elif stage in ("GQ","GD"):
            origin = "Q" if stage == "GQ" else "D"
            self.hist[r].append({"role":"user","content":self.last(origin)})
        elif stage == "C":
            records = [e for e in self.state["events"] if e["round"] == self.state["round"]+1]
            self.hist[r].append({"role":"user","content":json.dumps(records,ensure_ascii=False)})
    def repeated(self):
        if self.repeat_limit == 0: return False
        def same(role):
            outputs = [e["sha256"] for e in self.state["events"] if e["role"] == role]
            return len(outputs)>=self.repeat_limit+1 and len(set(outputs[-self.repeat_limit-1:]))==1
        return same("Q") and same("D")
    def start(self, one_round=False):
        with self.lock:
            if self.thread and self.thread.is_alive(): raise ValueError("Já existe uma execução ativa.")
            if self.state["status"] not in ("ready","paused","error"): raise ValueError("Execução encerrada; inicie outro experimento.")
            self.pause_flag.clear()
            self.stop_flag.clear()
            self.state.update(status="running",reason="")
            self.save()
            self.thread = threading.Thread(target=self.work,args=(one_round,),daemon=True)
            self.thread.start()
    def pause(self):
        self.pause_flag.set()
    def stop(self):
        self.stop_flag.set()
        with self.lock:
            if not self.thread or not self.thread.is_alive():
                self.state.update(status="stopped",reason="Operador encerrou.")
                self.save()
    def finish(self,status,reason):
        with self.lock:
            self.state.update(status=status,reason=reason)
            self.save()
    def work(self, one_round=False):
        try:
            while True:
                with self.lock:
                    if self.stop_flag.is_set(): return self.finish("stopped","Encerrado pelo operador.")
                    if self.pause_flag.is_set(): return self.finish("paused","Pausa entre chamadas.")
                    if self.state["round"] >= self.rounds: return self.finish("finished","Limite de rodadas atingido.")
                    stage = STAGES[self.state["stage"]]
                    role = stage[0]
                    seeded = stage=="Q" and self.state["round"]==0 and bool(self.seed)
                    if not seeded and (self.state["calls"]>=self.max_calls or self.state["tokens"]>=self.token_budget):
                        return self.finish("finished","Limite de chamadas ou tokens contabilizados atingido.")
                    old_len = len(self.hist[role])
                    self.prepare(stage)
                    messages = list(self.hist[role])
                    if not seeded:
                        self.state["calls"] += 1
                        self.state["pending"]={"role":role,"stage":stage,"old_len":old_len}
                    self.save()
                try:
                    result = ({"text":self.seed,"usage":{},"model":"mensagem fornecida","finish_reason":"stop"} if seeded
                              else self.provider.call(role,messages,self.max_tokens))
                    if not seeded and role in ("Q","D"):
                        try:
                            result = split_communication(result)
                        except RuntimeError:
                            with self.lock:
                                # Preserve visible malformed output for operator inspection only.
                                with (self.directory/"rejected.jsonl").open("a",encoding="utf-8") as out:
                                    out.write(json.dumps({"at":now(),"role":role,"round":self.state["round"]+1,**result},ensure_ascii=False)+"\n")
                                total = result.get("usage",{}).get("total_tokens")
                                if total is None: self.state["unknown_usage"] += 1
                                else: self.state["tokens"] += total
                            raise
                except Exception as exc:
                    with self.lock:
                        # A confirmed pre-click failure rolls back the unsent input; a possible send never does.
                        if self.meta["mode"] != "browser" or isinstance(exc,NotSentError):
                            self.hist[role] = self.hist[role][:old_len]
                            self.state["pending"]=None
                        self.save()
                    raise
                with self.lock:
                    self.event(stage,result,"seed" if seeded else self.meta["mode"])
                    if not seeded:
                        total = result["usage"].get("total_tokens")
                        if total is None: self.state["unknown_usage"] += 1
                        else: self.state["tokens"] += total
                    self.state["pending"]=None
                    self.state["stage"] += 1
                    if self.state["stage"] == len(STAGES):
                        self.state["stage"] = 0
                        self.state["round"] += 1
                        self.save()
                        if self.repeated(): return self.finish("paused","Eco bilateral repetido; revisar estratégia antes de continuar.")
                        if self.meta.get("pause_on_review",True):
                            verdict=self.last("C").strip().splitlines()[-1].strip() if self.last("C").strip() else ""
                            if verdict in ("LAB_STATUS: COMPLETE","LAB_STATUS: BLOCK"):
                                return self.finish("paused","Auditor declarou "+verdict.split(": ")[1]+". Operador deve verificar; nenhum artefato foi executado automaticamente.")
                        if one_round and self.state["round"] < self.rounds: return self.finish("paused","Rodada concluída.")
                    self.save()
        except Exception as exc:
            status="uncertain" if self.meta["mode"]=="browser" and self.state.get("pending") else "error"
            label={"Q":"Qwen","GQ":"Gemini (laudo Qwen)","D":"DeepSeek","GD":"Gemini (laudo DeepSeek)","C":"ChatGPT"}[STAGES[self.state["stage"]]]
            reason=str(exc) if isinstance(exc,RuntimeError) else f"Falha {type(exc).__name__}; revise configuração e logs locais."
            if isinstance(exc,NotSentError):
                reason+=" Corrija na extensão e clique Uma rodada ou Executar / retomar. A etapa anterior permanece registrada."
            self.finish(status,f"Rodada {self.state['round']+1} · {label} — {reason}")

    def recover_retry(self):
        with self.lock:
            if self.thread and self.thread.is_alive(): raise ValueError("Aguarde o processo.")
            p=self.state.get("pending")
            if self.state["status"]!="uncertain" or not p: raise ValueError("Não há envio incerto.")
            self.hist[p["role"]]=self.hist[p["role"]][:p["old_len"]]
            self.state["pending"]=None
            with (self.directory/"interventions.jsonl").open("a",encoding="utf-8") as out:
                out.write(json.dumps({"at":now(),"role":"operator","action":"confirmed_retry","stage":p["stage"],"round":self.state["round"]+1},ensure_ascii=False)+"\n")
            self.finish("paused","Reenvio autorizado pelo operador. Clique Retomar.")

    def recover_result(self,text):
        with self.lock:
            if self.thread and self.thread.is_alive(): raise ValueError("Aguarde o processo.")
            p=self.state.get("pending")
            if self.state["status"]!="uncertain" or not p: raise ValueError("Não há envio incerto.")
            if not text.strip(): raise ValueError("Resposta vazia.")
            if self.meta["mode"]=="browser":
                f=self.directory/"browser_pending.json"
                if f.exists() and json.loads(f.read_text(encoding="utf-8")).get("purpose")=="setup":
                    raise ValueError("A última tarefa era configuração, não um turno. Confira a conversa e autorize reenvio da configuração.")
            result={"text":text,"usage":{},"model":"recuperação manual","finish_reason":"operator"}
            if p["role"] in ("Q","D"): result=split_communication(result)
            self.event(p["stage"],result,"manual_recovery")
            self.state["unknown_usage"]+=1
            self.state["pending"]=None
            self.state["stage"]+=1
            if self.state["stage"]==len(STAGES):
                self.state["stage"]=0
                self.state["round"]+=1
            self.finish("paused","Resposta recuperada manualmente. Clique Retomar.")

    def inject(self, role, message):
        if self.meta["mode"]=="browser": raise ValueError("Modo Chrome: faça a intervenção explicitamente na aba e registre-a no seu relatório; o Lab não mistura mensagens.")
        if role not in ("Q","D"): raise ValueError("Intervenha somente em Q ou D.")
        with self.lock:
            if self.state["status"] not in ("ready","paused","error") or (self.thread and self.thread.is_alive()):
                raise ValueError("Pause e aguarde antes de intervir.")
            self.hist[role].append({"role":"user","content":message})
            event={"at":now(),"role":"operator","target":role,"text":message,"round":self.state["round"]+1,"sha256":digest(message)}
            with (self.directory/"interventions.jsonl").open("a",encoding="utf-8") as out: out.write(json.dumps(event,ensure_ascii=False)+"\n")
            self.save()
