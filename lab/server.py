"""Launch: python lab/server.py (loopback only)."""
import argparse
import io
import json
import os
import re
import secrets
import threading
import zipfile
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from engine import Demo, Provider, Run, read_config, snapshot_docs, validate_config
from browser_bridge import Bridge, BrowserProvider, validate_urls

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RUNS = HERE / "runs"
TOKEN = secrets.token_urlsafe(32)
RUN = None
LOCK = threading.Lock()
CONFIG = HERE / "config.json"
BRIDGE=Bridge()
KEY_FILE=HERE/"bridge.key"
def bridge_key():
    try:
        fd=os.open(KEY_FILE,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,"w") as f: f.write(secrets.token_urlsafe(32))
    except FileExistsError: pass
    return KEY_FILE.read_text(encoding="utf-8").strip()
BRIDGE_KEY=bridge_key()

def provider_for(mode, metadata=None):
    if mode=="demo": return Demo(),{}
    if mode=="browser":
        urls=validate_urls(metadata["urls"])
        send_docs=bool(metadata.get("send_docs",False))
        return BrowserProvider(BRIDGE,urls,send_docs=send_docs),{"urls":urls,"send_docs":send_docs}
    if mode!="api": raise ValueError("Modo inválido.")
    if not CONFIG.exists(): raise ValueError("Copie config.example.json para config.json e configure chaves no ambiente.")
    conf=read_config(CONFIG)
    validate_config(conf)
    safe={r:{k:v for k,v in cfg.items() if k in ("endpoint","model","key_env","token_field")} for r,cfg in conf["providers"].items()}
    if metadata and safe!=metadata:
        raise ValueError("Configuração API mudou desde o início; restaure a configuração original ou crie novo experimento.")
    return Provider(conf),safe

def list_runs():
    if not RUNS.exists(): return []
    results=[]
    for p in sorted(RUNS.iterdir(),reverse=True):
        try:
            manifest=json.loads((p/"manifest.json").read_text(encoding="utf-8"))
            cp=p/"checkpoint.json"
            state=json.loads(cp.read_text(encoding="utf-8"))["state"] if cp.exists() else json.loads((p/"state.json").read_text(encoding="utf-8"))
            results.append({"id":p.name,"mode":manifest["mode"],"status":state["status"],"round":state["round"]})
        except (OSError,ValueError,KeyError,TypeError): continue
    return results

def restore_run(run_id):
    global RUN
    if not isinstance(run_id,str) or not re.fullmatch(r"[0-9]{8}-[0-9]{6}-[a-f0-9]{6}",run_id): raise ValueError("ID inválido.")
    with LOCK:
        if RUN and RUN.thread and RUN.thread.is_alive(): raise ValueError("Pause/encerre a sessão ativa.")
        directory=RUNS/run_id
        manifest=json.loads((directory/"manifest.json").read_text(encoding="utf-8"))
        provider,_=provider_for(manifest["mode"],manifest.get("providers"))
        RUN=Run.restore(directory,provider)
        return RUN.view()


def bounded(data, key, default, low, high):
    val = int(data.get(key, default))
    if not low <= val <= high: raise ValueError(f"{key}: use {low} a {high}.")
    return val

def create(data):
    global RUN
    with LOCK:
        if RUN and RUN.thread and RUN.thread.is_alive(): raise ValueError("Pause/encerre antes de criar outro experimento.")
        mode = data.get("mode","demo")
        if mode not in ("demo","api","browser"): raise ValueError("Modo inválido.")
        docs = snapshot_docs(ROOT)
        brief = str(data.get("brief","")).strip()
        if not brief: raise ValueError("Informe os requisitos.")
        metadata_in={"urls":data.get("urls"),"send_docs":bool(data.get("send_docs",False))} if mode=="browser" else None
        provider,metadata=provider_for(mode,metadata_in)
        if data.get("seed") and data.get("resume_input"): raise ValueError("Escolha semente Q ou mensagem D pendente, não ambas.")
        run_id = datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+secrets.token_hex(3)
        RUN = Run(RUNS/run_id,docs,brief,provider,mode,
                  rounds=bounded(data,"rounds",200,1,200),max_tokens=bounded(data,"max_tokens",4096,64,32768),
                  max_calls=bounded(data,"max_calls",1000,1,1000), token_budget=bounded(data,"token_budget",100000,1,10000000),
                  repeat_limit=bounded(data,"repeat_limit",2,0,10),seed=str(data.get("seed","")),metadata=metadata,pause_on_review=bool(data.get("pause_on_review",True)),resume_input=str(data.get("resume_input","")))
        return RUN.view()

class Handler(BaseHTTPRequestHandler):
    def send_bytes(self, body, ctype="application/json; charset=utf-8", status=200, attachment=None):
        self.send_response(status)
        self.send_header("Content-Type",ctype)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
        if attachment: self.send_header("Content-Disposition",f'attachment; filename="{attachment}"')
        self.end_headers()
        self.wfile.write(body)
    def reply(self,obj,status=200):
        self.send_bytes(json.dumps(obj,ensure_ascii=False).encode(),status=status)
    def valid_host(self):
        return self.headers.get("Host","") in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}")
    def do_GET(self):
        if not self.valid_host(): return self.reply({"error":"Host inválido"},403)
        path = urlsplit(self.path).path
        if path == "/":
            html=(HERE/"index.html").read_text(encoding="utf-8").replace("__CSRF_TOKEN__",TOKEN)
            return self.send_bytes(html.encode(),"text/html; charset=utf-8")
        if path == "/api/state": return self.reply(RUN.view(window=80) if RUN else None)
        if path == "/api/runs": return self.reply(list_runs())
        if path == "/api/bridge-status": return self.reply(BRIDGE.status())
        if path == "/api/bridge-key":
            if self.headers.get("X-Lab-Token")!=TOKEN: return self.reply({"error":"Acesso inválido"},403)
            return self.reply({"key":BRIDGE_KEY})
        if path == "/api/brief": return self.reply({"brief":(HERE/"mina-defender.md").read_text(encoding="utf-8")})
        if path == "/api/artifact" and RUN:
            from urllib.parse import parse_qs
            name = parse_qs(urlsplit(self.path).query).get("name", [""])[0]
            if name not in {a["name"] for e in RUN.view()["events"] for a in e.get("artifacts", [])}:
                return self.reply({"error":"Artefato inexistente"},404)
            return self.send_bytes((RUN.directory/"artifacts"/name).read_bytes(),"application/octet-stream",attachment=name)
        if path == "/api/export" and RUN:
            with RUN.lock:
                buffer = io.BytesIO()
                with zipfile.ZipFile(buffer,"w",zipfile.ZIP_DEFLATED) as archive:
                    for file in RUN.directory.iterdir():
                        if file.is_file() and file.suffix in (".json",".jsonl"): archive.write(file,file.name)
                    for file in (RUN.directory/"artifacts").glob("*"):
                        if file.is_file(): archive.write(file,"artifacts/"+file.name)
            return self.send_bytes(buffer.getvalue(),"application/zip",attachment=RUN.directory.name+".zip")
        self.reply({"error":"Não encontrado"},404)
    def do_POST(self):
        if not self.valid_host(): return self.reply({"error":"Host inválido"},403)
        path = urlsplit(self.path).path
        if path.startswith("/bridge/"):
            if not secrets.compare_digest(self.headers.get("X-Bridge-Key",""),BRIDGE_KEY): return self.reply({"error":"Chave da ponte inválida"},403)
            try:
                size=int(self.headers.get("Content-Length","0"))
                if not 0<=size<=4000000: raise ValueError("Corpo grande demais")
                data=json.loads(self.rfile.read(size) or b"{}")
                if path=="/bridge/poll": return self.reply({"task":BRIDGE.poll(data.get("bindings"))})
                if path=="/bridge/config": return self.reply({"urls":RUN.meta["providers"]["urls"] if RUN and RUN.meta["mode"]=="browser" else {}})
                if path=="/bridge/claim": return self.reply({"ok":BRIDGE.claim(data.get("id"))})
                if path=="/bridge/result": return self.reply({"ok":BRIDGE.complete(data.get("id"),data.get("text"),data.get("error"))})
            except (ValueError,TypeError): return self.reply({"error":"Dados inválidos"},400)
            return self.reply({"error":"Não encontrado"},404)
        if self.headers.get("X-Lab-Token") != TOKEN: return self.reply({"error":"Acesso inválido"},403)
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0 <= size <= 1000000: raise ValueError("Corpo grande demais.")
            data=json.loads(self.rfile.read(size) or b"{}")
            if path=="/api/new": return self.reply(create(data))
            if path=="/api/restore": return self.reply(restore_run(data["id"]))
            if not RUN: raise ValueError("Crie um experimento.")
            if path in ("/api/start","/api/step"):
                if RUN.meta["mode"]=="browser" and not BRIDGE.ready(RUN.meta["providers"]["urls"]):
                    raise ValueError("Aguarde a extensão conectada e autorize as quatro URLs exatas antes de iniciar.")
                RUN.start(one_round=path=="/api/step")
            elif path=="/api/pause": RUN.pause()
            elif path=="/api/stop": RUN.stop()
            elif path=="/api/retry": RUN.recover_retry()
            elif path=="/api/recover": RUN.recover_result(str(data.get("message","")))
            elif path=="/api/intervene":
                message=str(data["message"]).strip()
                if not message: raise ValueError("Mensagem vazia.")
                RUN.inject(data["role"],message)
            else: return self.reply({"error":"Não encontrado"},404)
            self.reply(RUN.view())
        except (ValueError,KeyError,FileNotFoundError,TypeError,RuntimeError) as exc: self.reply({"error":str(exc)},400)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=8765)
    args=parser.parse_args()
    server=ThreadingHTTPServer(("127.0.0.1",args.port),Handler)
    print(f"Pãluxgnores Lab — http://127.0.0.1:{args.port}",flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
