"""Launch: python lab/server.py (loopback only)."""
import argparse
import io
import json
import secrets
import threading
import zipfile
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from engine import Demo, Provider, Run, read_config, snapshot_docs, validate_config

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RUNS = HERE / "runs"
TOKEN = secrets.token_urlsafe(32)
RUN = None
LOCK = threading.Lock()
CONFIG = HERE / "config.json"

def bounded(data, key, default, low, high):
    val = int(data.get(key, default))
    if not low <= val <= high: raise ValueError(f"{key}: use {low} a {high}.")
    return val

def create(data):
    global RUN
    with LOCK:
        if RUN and RUN.thread and RUN.thread.is_alive(): raise ValueError("Pause/encerre antes de criar outro experimento.")
        mode = data.get("mode","demo")
        if mode not in ("demo","api"): raise ValueError("Modo inválido.")
        docs = snapshot_docs(ROOT)
        brief = str(data.get("brief","")).strip()
        if not brief: raise ValueError("Informe os requisitos.")
        metadata = {}
        provider = Demo()
        if mode == "api":
            if not CONFIG.exists(): raise ValueError("Copie config.example.json para config.json e configure chaves no ambiente.")
            conf = read_config(CONFIG)
            validate_config(conf)
            metadata = {r: {k: v for k, v in cfg.items() if k in ("endpoint","model","key_env","token_field")} for r,cfg in conf["providers"].items()}
            provider = Provider(conf)
        run_id = datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+secrets.token_hex(3)
        RUN = Run(RUNS/run_id,docs,brief,provider,mode,
                  rounds=bounded(data,"rounds",4,1,40),max_tokens=bounded(data,"max_tokens",4096,64,32768),
                  max_calls=bounded(data,"max_calls",20,1,200), token_budget=bounded(data,"token_budget",100000,1,10000000),
                  repeat_limit=bounded(data,"repeat_limit",2,0,10),seed=str(data.get("seed","")),metadata=metadata)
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
        if path == "/api/state": return self.reply(RUN.view() if RUN else None)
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
        if not self.valid_host() or self.headers.get("X-Lab-Token") != TOKEN: return self.reply({"error":"Acesso inválido"},403)
        path = urlsplit(self.path).path
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0 <= size <= 1000000: raise ValueError("Corpo grande demais.")
            data=json.loads(self.rfile.read(size) or b"{}")
            if path=="/api/new": return self.reply(create(data))
            if not RUN: raise ValueError("Crie um experimento.")
            if path=="/api/start": RUN.start()
            elif path=="/api/step": RUN.start(one_round=True)
            elif path=="/api/pause": RUN.pause()
            elif path=="/api/stop": RUN.stop()
            elif path=="/api/intervene":
                message=str(data["message"]).strip()
                if not message: raise ValueError("Mensagem vazia.")
                RUN.inject(data["role"],message)
            else: return self.reply({"error":"Não encontrado"},404)
            self.reply(RUN.view())
        except (ValueError,KeyError,FileNotFoundError,TypeError) as exc: self.reply({"error":str(exc)},400)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=8765)
    args=parser.parse_args()
    server=ThreadingHTTPServer(("127.0.0.1",args.port),Handler)
    print(f"Pãluxgnores Lab — http://127.0.0.1:{args.port}",flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
