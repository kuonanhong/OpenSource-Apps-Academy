#!/usr/bin/env python3
"""開源應用學院 backend — Python 3.8+, standard library only.

  python3 server/server.py --port 8020            (or: bash academy.sh serve)

Serves public/academy/ as the website and provides:
  GET  /api/health                      → which AI route is configured, indexed documents, version
  POST /api/chat                        → AI 師傅 (OpenAI-compatible / Anthropic / Gemini / Ollama) + RAG over documents/
  POST /api/translate                   → UI/content translation through the same AI (cached)
  GET/POST /api/proxy?url=…             → CORS proxy for LOCAL tool APIs (Ollama, ComfyUI, llama.cpp …) and a few public hosts
  GET  /api/knowledge/search?q=…        → BM25 search over indexed teaching material
  POST /api/upload  (X-Admin-Token)     → drop a document into documents/ and re-index
  GET  /models/<file>                   → local GGUF weights for the in-browser CPU route

Configuration (.env in the project root or environment variables; never put keys in HTML):
  AI_PROVIDER = auto | openai | anthropic | gemini | ollama | none
  AI_BASE_URL / AI_API_KEY / AI_MODEL           OpenAI-compatible (OpenAI, DeepSeek, Kimi, Groq, OpenRouter, LM Studio, llama.cpp, vLLM, OmniRoute…)
  ANTHROPIC_API_KEY / ANTHROPIC_MODEL           Claude
  GEMINI_API_KEY / GEMINI_MODEL                 Gemini
  OLLAMA_HOST (http://127.0.0.1:11434) / OLLAMA_MODEL
  ADMIN_TOKEN                                   enables /api/upload
  SITE_ORIGIN                                   restrict CORS (default: *)
"""
import argparse, json, mimetypes, os, re, sys, time, threading, ipaddress, base64, hashlib, urllib.request, urllib.error, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "academy"
sys.path.insert(0, str(ROOT / "server"))
from knowledge import KnowledgeIndex, build as build_index  # noqa: E402

VERSION = "2.0.0"
MAX_BODY = 12 * 1024 * 1024
PROXY_PUBLIC_HOSTS = {"stooq.com", "api.github.com", "raw.githubusercontent.com", "huggingface.co", "datasets-server.huggingface.co", "earthquake.usgs.gov", "api.wheretheiss.at", "iptv-org.github.io"}
TRANSLATE_CACHE = PUB / "data" / "translate-cache.json"
_translate_lock = threading.Lock()


def read_dotenv(path: Path):
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def env(k, d=None):
    v = os.environ.get(k)
    return v if v not in (None, "") else d


# ---------------------------------------------------------------- AI providers
class Provider:
    name = "none"
    model = None

    def available(self):
        return False

    def stream(self, system, messages):  # yields text deltas
        raise NotImplementedError


def _http(url, data=None, headers=None, method=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method or ("POST" if data else "GET"))
    return urllib.request.urlopen(req, timeout=timeout)


def _parts(content):
    """Normalise message content → list of {'type':'text'|'image', ...}"""
    if isinstance(content, str):
        return [{"type": "text", "text": content}]
    out = []
    for p in content or []:
        if isinstance(p, str):
            out.append({"type": "text", "text": p})
        elif p.get("type") == "text":
            out.append({"type": "text", "text": p.get("text", "")})
        elif p.get("type") in ("image", "image_url"):
            data = p.get("data") or (p.get("image_url") or {}).get("url") or ""
            m = re.match(r"data:(image/[a-z+]+);base64,(.+)", data, re.S)
            if m:
                out.append({"type": "image", "mime": m.group(1), "b64": m.group(2)})
    return out


class OpenAICompat(Provider):
    name = "openai"

    def __init__(self):
        self.base = (env("AI_BASE_URL", "https://api.openai.com/v1") or "").rstrip("/")
        self.key = env("AI_API_KEY") or env("OPENAI_API_KEY")
        self.model = env("AI_MODEL", "gpt-4o-mini")

    def available(self):
        return bool(self.key) or ("localhost" in self.base or "127.0.0.1" in self.base)

    def stream(self, system, messages):
        msgs = [{"role": "system", "content": system}] if system else []
        for m in messages:
            parts = _parts(m.get("content"))
            if any(p["type"] == "image" for p in parts):
                msgs.append({"role": m["role"], "content": [({"type": "text", "text": p["text"]} if p["type"] == "text" else {"type": "image_url", "image_url": {"url": f"data:{p['mime']};base64,{p['b64']}"}}) for p in parts]})
            else:
                msgs.append({"role": m["role"], "content": "".join(p["text"] for p in parts)})
        body = json.dumps({"model": self.model, "messages": msgs, "stream": True, "temperature": 0.4}).encode()
        headers = {"content-type": "application/json", **({"authorization": f"Bearer {self.key}"} if self.key else {})}
        with _http(self.base + "/chat/completions", body, headers) as r:
            for line in r:
                line = line.decode("utf-8", "ignore").strip()
                if not line.startswith("data:"):
                    continue
                d = line[5:].strip()
                if d == "[DONE]":
                    break
                try:
                    j = json.loads(d)
                    delta = j["choices"][0].get("delta", {}).get("content")
                    if delta:
                        yield delta
                except Exception:
                    continue


class Anthropic(Provider):
    name = "anthropic"

    def __init__(self):
        self.key = env("ANTHROPIC_API_KEY")
        self.model = env("ANTHROPIC_MODEL", "claude-sonnet-4-5")

    def available(self):
        return bool(self.key)

    def stream(self, system, messages):
        msgs = []
        for m in messages:
            parts = _parts(m.get("content"))
            msgs.append({"role": m["role"], "content": [({"type": "text", "text": p["text"]} if p["type"] == "text" else {"type": "image", "source": {"type": "base64", "media_type": p["mime"], "data": p["b64"]}}) for p in parts]})
        body = json.dumps({"model": self.model, "max_tokens": 1500, "system": system or "", "messages": msgs, "stream": True}).encode()
        headers = {"content-type": "application/json", "x-api-key": self.key, "anthropic-version": "2023-06-01"}
        with _http("https://api.anthropic.com/v1/messages", body, headers) as r:
            for line in r:
                line = line.decode("utf-8", "ignore").strip()
                if line.startswith("data:"):
                    try:
                        j = json.loads(line[5:])
                        if j.get("type") == "content_block_delta":
                            t = j.get("delta", {}).get("text")
                            if t:
                                yield t
                    except Exception:
                        continue


class Gemini(Provider):
    name = "gemini"

    def __init__(self):
        self.key = env("GEMINI_API_KEY")
        self.model = env("GEMINI_MODEL", "gemini-2.5-flash")

    def available(self):
        return bool(self.key)

    def stream(self, system, messages):
        contents = []
        for m in messages:
            parts = _parts(m.get("content"))
            contents.append({"role": "user" if m["role"] == "user" else "model", "parts": [({"text": p["text"]} if p["type"] == "text" else {"inline_data": {"mime_type": p["mime"], "data": p["b64"]}}) for p in parts]})
        body = json.dumps({"contents": contents, "systemInstruction": {"parts": [{"text": system or ""}]}, "generationConfig": {"temperature": 0.4}}).encode()
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:streamGenerateContent?alt=sse&key={self.key}"
        with _http(url, body, {"content-type": "application/json"}) as r:
            for line in r:
                line = line.decode("utf-8", "ignore").strip()
                if line.startswith("data:"):
                    try:
                        j = json.loads(line[5:])
                        for c in j.get("candidates", []):
                            for p in c.get("content", {}).get("parts", []):
                                if p.get("text"):
                                    yield p["text"]
                    except Exception:
                        continue


class Ollama(Provider):
    name = "ollama"

    def __init__(self):
        self.host = (env("OLLAMA_HOST", "http://127.0.0.1:11434") or "").rstrip("/")
        if not self.host.startswith("http"):
            self.host = "http://" + self.host
        self.model = env("OLLAMA_MODEL")

    def available(self):
        try:
            with _http(self.host + "/api/tags", timeout=2) as r:
                tags = json.loads(r.read()).get("models", [])
            if not self.model and tags:
                self.model = tags[0]["name"]
            return bool(tags)
        except Exception:
            return False

    def stream(self, system, messages):
        msgs = [{"role": "system", "content": system}] if system else []
        for m in messages:
            parts = _parts(m.get("content"))
            d = {"role": m["role"], "content": "".join(p["text"] for p in parts)}
            imgs = [p["b64"] for p in parts if p["type"] == "image"]
            if imgs:
                d["images"] = imgs
            msgs.append(d)
        body = json.dumps({"model": self.model, "messages": msgs, "stream": True, "options": {"temperature": 0.4}}).encode()
        with _http(self.host + "/api/chat", body, {"content-type": "application/json"}) as r:
            for line in r:
                try:
                    j = json.loads(line)
                    t = j.get("message", {}).get("content")
                    if t:
                        yield t
                    if j.get("done"):
                        break
                except Exception:
                    continue


def pick_provider():
    want = (env("AI_PROVIDER", "auto") or "auto").lower()
    order = {"openai": [OpenAICompat], "anthropic": [Anthropic], "gemini": [Gemini], "ollama": [Ollama], "none": []}.get(want, [Anthropic, Gemini, OpenAICompat, Ollama])
    for cls in order:
        p = cls()
        if p.available():
            return p
    return None


# ---------------------------------------------------------------- server
class Handler(BaseHTTPRequestHandler):
    server_version = "OSSAcademy/" + VERSION
    kb: KnowledgeIndex = None
    provider: Provider = None
    catalog = None
    origin = "*"

    def log_message(self, fmt, *args):  # quieter
        if "/api/" in (args[0] if args else ""):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    # ---- helpers
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", self.origin)
        self.send_header("Access-Control-Allow-Headers", "content-type, authorization, x-admin-token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "x-model")

    def send_json(self, obj, code=200, extra=None):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.cors()
        self.end_headers()
        self.wfile.write(data)

    def body_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise ValueError("body too large")
        raw = self.rfile.read(n) if n else b"{}"
        return json.loads(raw.decode("utf-8") or "{}")

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def do_HEAD(self):
        u = urllib.parse.urlsplit(self.path)
        base, rel = (ROOT / "models", u.path[len("/models/"):]) if u.path.startswith("/models/") else (PUB, u.path.lstrip("/") or "index.html")
        path = (base / urllib.parse.unquote(rel)).resolve()
        ok = str(path).startswith(str(base.resolve())) and path.is_file()
        self.send_response(200 if ok else 404)
        if ok:
            self.send_header("Content-Type", mimetypes.guess_type(str(path))[0] or "application/octet-stream")
            self.send_header("Content-Length", str(path.stat().st_size))
        self.cors(); self.end_headers()

    # ---- routing
    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        if u.path == "/api/health":
            return self.send_json({"service": "oss-academy", "version": VERSION, "provider": self.provider.name if self.provider else None, "model": getattr(self.provider, "model", None), "documents": self.kb.count(), "apps": len(self.catalog["apps"]) if self.catalog else 0, "upload": bool(env("ADMIN_TOKEN")), "time": int(time.time())})
        if u.path == "/api/knowledge/search":
            q = urllib.parse.parse_qs(u.query).get("q", [""])[0]
            return self.send_json({"results": self.kb.search(q, k=8)})
        if u.path == "/api/proxy":
            return self.proxy("GET")
        if u.path.startswith("/models/"):
            return self.static(ROOT / "models", u.path[len("/models/"):])
        return self.static(PUB, u.path.lstrip("/") or "index.html")

    def do_POST(self):
        u = urllib.parse.urlsplit(self.path)
        try:
            if u.path == "/api/chat":
                return self.chat()
            if u.path == "/api/translate":
                return self.translate()
            if u.path == "/api/proxy":
                return self.proxy("POST")
            if u.path == "/api/upload":
                return self.upload()
            if u.path == "/api/reindex":
                return self.reindex()
        except urllib.error.HTTPError as e:
            return self.send_json({"error": f"upstream HTTP {e.code}: {e.read()[:300].decode('utf-8', 'ignore')}"}, 502)
        except Exception as e:  # noqa: BLE001
            return self.send_json({"error": str(e)}, 500)
        self.send_json({"error": "not found"}, 404)

    # ---- static
    def static(self, base: Path, rel: str):
        rel = urllib.parse.unquote(rel)
        path = (base / rel).resolve()
        if not str(path).startswith(str(base.resolve())) or not path.is_file():
            return self.send_json({"error": "not found", "path": rel}, 404)
        ctype = mimetypes.guess_type(str(path))[0] or ("application/javascript" if path.suffix in (".js", ".mjs") else "application/octet-stream")
        if path.suffix == ".webmanifest":
            ctype = "application/manifest+json"
        size = path.stat().st_size
        self.send_response(200)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if ctype.startswith("text/") or "javascript" in ctype or "json" in ctype else ""))
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-cache" if path.suffix in (".html", ".json", ".js", ".css") else "public, max-age=86400")
        self.cors()
        self.end_headers()
        with path.open("rb") as f:
            while chunk := f.read(1 << 16):
                self.wfile.write(chunk)

    # ---- AI tutor
    def chat(self):
        body = self.body_json()
        if not self.provider:
            return self.send_json({"error": "No AI provider configured. Set GEMINI_API_KEY / ANTHROPIC_API_KEY / AI_API_KEY in .env, or run Ollama."}, 503)
        messages = [m for m in body.get("messages", []) if m.get("role") in ("user", "assistant")][-12:]
        ctx = body.get("context") or {}
        system = body.get("system") or "You are the AI tutor of the Open-Source Apps Academy."
        # RAG: last user text + app id
        last = ""
        for m in reversed(messages):
            if m["role"] == "user":
                parts = _parts(m.get("content")); last = " ".join(p["text"] for p in parts if p["type"] == "text"); break
        app = None
        if self.catalog and ctx.get("appId"):
            app = next((a for a in self.catalog["apps"] if a["id"] == ctx["appId"]), None)
        hits = self.kb.search((app["name"] + " " if app else "") + last, k=5, app=ctx.get("appId")) if last else []
        sources = []
        if hits:
            system += "\n\nRelevant passages from the academy's indexed documents (cite the file name when you use them):\n" + "\n".join(f"[{i+1}] ({h['file']}#{h['chunk']}) {h['text'][:1200]}" for i, h in enumerate(hits))
            sources = [{"title": f"{h['title']} #{h['chunk']}", "url": None, "file": h["file"]} for h in hits]
        if app:
            sources.insert(0, {"title": app["repo"], "url": app["repo"]})
        if body.get("stream", True):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Model", f"{self.provider.name}:{self.provider.model}")
            self.cors(); self.end_headers()
            def emit(obj):
                self.wfile.write(("data: " + json.dumps(obj, ensure_ascii=False) + "\n\n").encode()); self.wfile.flush()
            emit({"model": f"{self.provider.name}:{self.provider.model}", "sources": sources})
            try:
                for delta in self.provider.stream(system, messages):
                    emit({"delta": delta})
            except urllib.error.HTTPError as e:
                emit({"error": f"upstream HTTP {e.code}: {e.read()[:300].decode('utf-8', 'ignore')}"})
            except Exception as e:  # noqa: BLE001
                emit({"error": str(e)})
            self.wfile.write(b"data: [DONE]\n\n")
            return
        text = "".join(self.provider.stream(system, messages))
        return self.send_json({"text": text, "model": f"{self.provider.name}:{self.provider.model}", "sources": sources})

    def translate(self):
        body = self.body_json()
        target = str(body.get("target", "en"))[:12]
        texts = [str(t)[:4000] for t in (body.get("texts") or [])][:40]
        if not texts:
            return self.send_json({"texts": []})
        if not self.provider:
            return self.send_json({"error": "no provider", "texts": texts}, 503)
        with _translate_lock:
            cache = json.loads(TRANSLATE_CACHE.read_text(encoding="utf-8")) if TRANSLATE_CACHE.exists() else {}
        keys = [hashlib.sha1((target + "\x01" + t).encode()).hexdigest() for t in texts]
        todo = [(i, t) for i, (t, k) in enumerate(zip(texts, keys)) if k not in cache]
        if todo:
            prompt = "Translate each JSON array item into the language with BCP-47 code '" + target + "'. Keep product names, commands, code, URLs and {placeholders} unchanged. Return ONLY a JSON array of strings in the same order.\n" + json.dumps([t for _, t in todo], ensure_ascii=False)
            out = "".join(self.provider.stream("You are a precise software-UI translator.", [{"role": "user", "content": prompt}]))
            m = re.search(r"\[[\s\S]*\]", out)
            arr = json.loads(m.group(0)) if m else []
            if len(arr) == len(todo):
                for (i, t), tr in zip(todo, arr):
                    cache[keys[i]] = str(tr)
                with _translate_lock:
                    TRANSLATE_CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
        return self.send_json({"texts": [cache.get(k, t) for t, k in zip(texts, keys)], "model": f"{self.provider.name}:{self.provider.model}"})

    # ---- proxy for local tool APIs
    def proxy(self, method):
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
        url = q.get("url", [""])[0]
        u = urllib.parse.urlsplit(url)
        host = u.hostname or ""
        ok = host in PROXY_PUBLIC_HOSTS or host in ("localhost",)
        if not ok:
            try:
                ok = ipaddress.ip_address(host).is_private or ipaddress.ip_address(host).is_loopback
            except ValueError:
                ok = False
        if u.scheme not in ("http", "https") or not ok:
            return self.send_json({"error": "proxy target not allowed (local services and a short public allow-list only)"}, 403)
        data = None
        if method == "POST":
            n = int(self.headers.get("Content-Length") or 0)
            data = self.rfile.read(n) if n else b""
        headers = {"content-type": self.headers.get("content-type", "application/json"), "user-agent": "oss-academy-proxy"}
        if self.headers.get("authorization"):
            headers["authorization"] = self.headers["authorization"]
        try:
            with _http(url, data, headers, method=method, timeout=300) as r:
                payload = r.read()
                self.send_response(r.status)
                self.send_header("Content-Type", r.headers.get("content-type", "application/octet-stream"))
                self.send_header("Content-Length", str(len(payload)))
                self.cors(); self.end_headers(); self.wfile.write(payload)
        except urllib.error.HTTPError as e:
            payload = e.read()
            self.send_response(e.code)
            self.send_header("Content-Type", e.headers.get("content-type", "text/plain"))
            self.send_header("Content-Length", str(len(payload)))
            self.cors(); self.end_headers(); self.wfile.write(payload)
        except Exception as e:  # noqa: BLE001
            self.send_json({"error": f"proxy failed: {e}"}, 502)

    # ---- documents
    def upload(self):
        token = env("ADMIN_TOKEN")
        if not token or self.headers.get("x-admin-token") != token:
            return self.send_json({"error": "ADMIN_TOKEN required"}, 401)
        body = self.body_json()
        name = re.sub(r"[^A-Za-z0-9._一-鿿-]", "_", str(body.get("name", "upload.txt")))[:120]
        data = base64.b64decode(body.get("base64", "")) if body.get("base64") else str(body.get("text", "")).encode()
        (ROOT / "documents").mkdir(exist_ok=True)
        (ROOT / "documents" / name).write_bytes(data)
        build_index(verbose=False); self.kb.load()
        return self.send_json({"ok": True, "file": name, "documents": self.kb.count()})

    def reindex(self):
        token = env("ADMIN_TOKEN")
        if token and self.headers.get("x-admin-token") != token and not self.client_address[0].startswith("127."):
            return self.send_json({"error": "ADMIN_TOKEN required"}, 401)
        build_index(verbose=False); self.kb.load()
        return self.send_json({"ok": True, "documents": self.kb.count()})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(env("PORT", "8020")))
    ap.add_argument("--host", default=env("HOST", "0.0.0.0"))
    args = ap.parse_args()
    read_dotenv(ROOT / ".env")
    Handler.kb = KnowledgeIndex()
    Handler.provider = pick_provider()
    Handler.origin = env("SITE_ORIGIN", "*")
    try:
        Handler.catalog = json.loads((PUB / "data" / "catalog.json").read_text(encoding="utf-8"))
    except Exception:
        Handler.catalog = {"apps": []}
    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"開源應用學院 backend v{VERSION}  →  http://127.0.0.1:{args.port}")
    print(f"  AI 師傅 route : {Handler.provider.name + ' (' + str(Handler.provider.model) + ')' if Handler.provider else 'none — set a key in .env or start Ollama'}")
    print(f"  documents     : {Handler.kb.count()} indexed   apps: {len(Handler.catalog['apps'])}")
    print("  Ctrl+C to stop")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
