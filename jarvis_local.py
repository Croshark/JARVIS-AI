"""JARVIS local bridge: stdlib only, loopback-only, fixed upstreams, no CORS."""
import json, os, re, sys, urllib.request, urllib.error, webbrowser
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parent / "docs"
HOST, PORT = "127.0.0.1", 8765
ORIGIN = f"http://{HOST}:{PORT}"
PROVIDERS = {"ollama": 11434, "lmstudio": 1234, "jan": 1337}
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

def local_model(name):
    return isinstance(name, str) and 0 < len(name) <= 300 and not re.search(r"(^|[-:/])cloud($|[-:/])", name, re.I)

def upstream(provider, route, payload=None):
    if provider not in PROVIDERS:
        raise ValueError("Neznámy AI engine.")
    token = os.environ.get({"ollama":"JARVIS_OLLAMA_KEY","lmstudio":"JARVIS_LMSTUDIO_KEY","jan":"JARVIS_JAN_KEY"}[provider], "")
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(f"http://127.0.0.1:{PROVIDERS[provider]}/v1/{route}",
        data=None if payload is None else json.dumps(payload).encode("utf-8"), headers=headers)
    try:
        with OPENER.open(req, timeout=165 if payload else 8) as response:
            data = response.read(4_000_001)
            if len(data) > 4_000_000:
                raise ValueError("Odpoveď modelu je príliš veľká.")
            return json.loads(data)
    except urllib.error.HTTPError as error:
        raise ValueError(f"{provider}: HTTP {error.code}. Overte model a nastavenie lokálneho API.") from None
    except (OSError, urllib.error.URLError):
        raise ValueError(f"{provider}: spustite lokálny API server na porte {PROVIDERS[provider]}.") from None

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def valid_host(self):
        return self.headers.get("Host") == f"{HOST}:{PORT}"
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def list_directory(self, path):
        self.send_error(403)
    def do_GET(self):
        if not self.valid_host() or self.path.startswith("/api/"):
            self.send_error(403); return
        super().do_GET()
    def do_HEAD(self):
        if not self.valid_host():
            self.send_error(403); return
        super().do_HEAD()
    def reply(self, status, payload):
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass
    def do_POST(self):
        if not self.valid_host() or self.headers.get("Origin") != ORIGIN or self.headers.get("X-Jarvis-Local") != "1":
            self.reply(403,{"error":"Povolené iba z lokálneho JARVIS."}); return
        if self.path not in ("/api/local-ai/models","/api/local-ai/chat"):
            self.reply(404,{"error":"Neznáma funkcia."}); return
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0 < size <= 250_000:
                raise ValueError("Neplatná veľkosť požiadavky.")
            body=json.loads(self.rfile.read(size))
            if not isinstance(body,dict):
                raise ValueError("Neplatná požiadavka.")
            provider=body.get("provider")
            if not isinstance(provider,str) or provider not in PROVIDERS:
                raise ValueError("Neznámy AI engine.")
            data=upstream(provider,"models")
            models=[m["id"] for m in data.get("data",[]) if isinstance(m,dict) and local_model(m.get("id"))]
            if self.path.endswith("/models"):
                self.reply(200,{"models":models}); return
            model=body.get("model")
            if model not in models:
                raise ValueError("Vybraný model nie je dostupný. Načítajte modely znova.")
            messages=body.get("messages")
            if not isinstance(messages,list) or not 1<=len(messages)<=14 or any(not isinstance(m,dict) or m.get("role") not in ("system","user","assistant") or not isinstance(m.get("content"),str) for m in messages):
                raise ValueError("Neplatný rozhovor.")
            result=upstream(provider,"chat/completions",{"model":model,"messages":[{"role":m["role"],"content":m["content"]} for m in messages],"stream":False,"temperature":0.4,"max_tokens":1500})
            answer=result["choices"][0]["message"]["content"]
            if not isinstance(answer,str) or not answer.strip():
                raise ValueError("Model nevrátil text.")
            self.reply(200,{"answer":answer})
        except (ValueError, KeyError, TypeError, IndexError, AttributeError) as error:
            self.reply(502,{"error":str(error)[:350] if isinstance(error,ValueError) else "Neplatná odpoveď AI servera."})

if __name__=="__main__":
    if not (ROOT/"index.html").is_file():
        sys.exit("Chýba priečinok docs. Rozbaľte celý repozitár.")
    with ThreadingHTTPServer((HOST,PORT), Handler) as server:
        print("JARVIS:",ORIGIN," — ukončenie Ctrl+C",flush=True)
        webbrowser.open(ORIGIN)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
