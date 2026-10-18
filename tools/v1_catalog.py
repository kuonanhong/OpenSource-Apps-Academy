# -*- coding: utf-8 -*-
"""v1 rich apps (YouTube shorts + GitHub trending research) merged exactly as in v1. Python 3.8+."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESEARCH = ROOT / "research"
CATEGORIES = ["ai-chat", "coding-agent", "agent-framework", "knowledge", "image-video", "voice", "ocr-docs", "design",
              "data-dashboard", "automation", "education", "cad-3d", "security", "selfhost", "wasm-browser", "free-ai"]

# demo kind + params for apps that came only from the GitHub-wide research
DEMO_MAP = {
    "localai": ("openai-compat", {"baseUrl": "http://localhost:8080/v1", "model": "gpt-4", "label": "LocalAI (OpenAI 相容)"}),
    "jan": ("openai-compat", {"baseUrl": "http://localhost:1337/v1", "model": "default", "label": "Jan local server"}),
    "llama-cpp": ("openai-compat", {"baseUrl": "http://localhost:8080/v1", "model": "default", "label": "llama-server"}),
    "web-llm": ("webllm", {}), "wllama": ("wllama", {}),
    "librechat": ("docker", {"port": 3080, "path": "/"}), "openhands": ("docker", {"port": 3000, "path": "/"}),
    "aider": ("cli", {}), "cline": ("monaco", {}), "continue": ("monaco", {}), "kimi-cli": ("cli", {}), "gemini-cli": ("cli", {}),
    "opencode": ("openai-compat", {"baseUrl": "http://localhost:4096/v1", "model": "default", "label": "OpenCode serve"}), "goose": ("cli", {}),
    "langgraph": ("cli", {}), "crewai": ("cli", {}), "autogen": ("cli", {}), "flowise": ("docker", {"port": 3000, "path": "/"}),
    "mem0": ("cli", {}), "letta": ("docker", {"port": 8283, "path": "/"}),
    "anything-llm": ("docker", {"port": 3001, "path": "/"}), "ragflow": ("docker", {"port": 80, "path": "/"}), "khoj": ("docker", {"port": 42110, "path": "/"}),
    "affine": ("iframe", {"url": "https://app.affine.pro", "port": 3010}), "logseq": ("iframe", {"url": "https://demo.logseq.com"}),
    "stable-diffusion-webui": ("sdwebui", {}), "fooocus": ("docker", {"port": 7865, "path": "/"}), "invokeai": ("docker", {"port": 9090, "path": "/"}),
    "remotion": ("html2video", {}),
    "whisper": ("transformers", {"task": "automatic-speech-recognition", "model": "onnx-community/whisper-tiny"}),
    "whisper-cpp": ("whispercpp", {}), "whisper-web": ("transformers", {"task": "automatic-speech-recognition", "model": "onnx-community/whisper-base"}),
    "piper": ("kokoro", {}), "kokoro": ("kokoro", {}), "kokoro-js": ("kokoro", {}),
    "f5-tts": ("iframe", {"url": "https://huggingface.co/spaces/mrfakename/E2-F5-TTS", "port": 7860}),
    "cosyvoice": ("iframe", {"url": "https://www.modelscope.cn/studios/iic/CosyVoice2-0.5B", "port": 50000}),
    "gpt-sovits": ("docker", {"port": 9874, "path": "/"}),
    "paddleocr": ("tesseract", {}), "umi-ocr": ("tesseract", {}), "tesseract-js": ("tesseract", {}),
    "mineru": ("pdfjs", {}), "docling": ("pdfjs", {}), "marker": ("pdfjs", {}), "pdf-js": ("pdfjs", {}), "stirling-pdf": ("stirling", {}),
    "penpot": ("iframe", {"url": "https://design.penpot.app", "port": 9001}), "excalidraw": ("excalidraw", {}), "tldraw": ("tldraw", {}),
    "shaders": ("shaders", {}), "open-pencil": ("iframe", {}),
    "metabase": ("docker", {"port": 3000, "path": "/"}), "grafana": ("docker", {"port": 3000, "path": "/"}), "nocodb": ("docker", {"port": 8080, "path": "/"}), "glance": ("docker", {"port": 8080, "path": "/"}),
    "browser-use": ("docker", {"port": 7788, "path": "/"}), "playwright": ("cli", {}), "skyvern": ("docker", {"port": 8080, "path": "/"}), "stagehand": ("cli", {}), "page-agent": ("cli", {}), "nanobrowser": ("link", {}),
    "hello-agents": ("iframe", {"url": "https://datawhalechina.github.io/hello-agents/"}), "generative-ai-for-beginners": ("iframe", {"url": "https://microsoft.github.io/generative-ai-for-beginners/"}),
    "three-js": ("threejs", {}), "chili3d": ("iframe", {"url": "https://chili3d.com"}), "blender": ("threejs", {}), "ghidra": ("cli", {}),
    "immich": ("docker", {"port": 2283, "path": "/"}), "nextcloud": ("docker", {"port": 8080, "path": "/"}), "home-assistant": ("docker", {"port": 8123, "path": "/"}), "memos": ("docker", {"port": 5230, "path": "/"}), "uptime-kuma": ("docker", {"port": 3001, "path": "/"}),
    "transformers-js": ("transformers", {"task": "text-classification", "model": "Xenova/distilbert-base-uncased-finetuned-sst-2-english"}),
    "ffmpeg-wasm": ("ffmpeg", {}), "pyodide": ("pyodide", {}), "sql-js": ("sqljs", {}), "monaco-editor": ("monaco", {}), "mermaid": ("mermaid", {"ai": True}), "jspdf": ("jspdf", {}),
    "opencv-js": ("opencv", {}), "mediapipe": ("mediapipe", {}), "onnxruntime-web": ("transformers", {"task": "image-classification", "model": "Xenova/vit-base-patch16-224"}),
}
BROWSER_KINDS = {"webllm", "wllama", "transformers", "kokoro", "tesseract", "ffmpeg", "pyodide", "sqljs", "pdfjs", "pdf-to-skill", "mermaid", "threejs", "leaflet-earth", "echarts-stock", "iptv", "univer", "shaders", "pptx", "html2video", "markdown", "mediapipe", "monaco", "excalidraw", "tldraw", "opencv", "jspdf", "hfdataset", "github-book", "github-json", "screenshot2code"}
LOCAL_KINDS = {"openai-compat", "ollama", "comfyui", "sdwebui", "whispercpp", "stirling", "localapi-generic"}


def norm(u):
    u = re.sub(r"^(https?://)?(www\.)?", "", (u or "").lower()).rstrip("/")
    return u[:-4] if u.endswith(".git") else u


def load_v1():
    mine = []
    for p in sorted(RESEARCH.glob("yt_part*.json")):
        mine += json.loads(p.read_text(encoding="utf-8"))
    agent = json.loads((RESEARCH / "github_catalog.json").read_text(encoding="utf-8")) if (RESEARCH / "github_catalog.json").exists() else []
    sources = json.loads((RESEARCH / "youtube_sources.json").read_text(encoding="utf-8")) if (RESEARCH / "youtube_sources.json").exists() else {}

    by_repo = {norm(a["repo"]): a for a in mine}
    by_id = {a["id"]: a for a in mine}
    apps = list(mine)
    for g in agent:
        key = norm(g.get("repo"))
        target = by_repo.get(key) or by_id.get(g["id"])
        bp = g.get("browser_path") or {}
        bp_type = bp.get("type") if isinstance(bp, dict) else bp
        if target:  # enrich without overriding authored content
            for k in ("docker_cmd", "api_example", "homepage", "license", "stars"):
                if not target.get(k) and g.get(k):
                    target[k] = g[k]
            if isinstance(bp, dict) and bp.get("detail"):
                target.setdefault("browser_detail", bp["detail"])
            target.setdefault("source_note", g.get("source_note"))
            continue
        app = {k: v for k, v in g.items() if k not in ("browser_path",)}
        app["browser_path"] = bp_type or "link-only"
        if isinstance(bp, dict):
            app["browser_url"] = bp.get("url")
            app["browser_detail"] = bp.get("detail")
        m = re.search(r":(\d{2,5})", str(app.get("browser_url") or "") + " " + str((app.get("api_example") or {}).get("url") or "") + " " + str(app.get("docker_cmd") or ""))
        if m and not app.get("local_port"):
            app["local_port"] = int(m.group(1))
        kind, params = DEMO_MAP.get(app["id"], (None, None))
        if not kind:
            if bp_type == "docker" or app.get("docker_cmd"):
                kind, params = "docker", {"port": app.get("local_port") or 8080, "path": "/"}
            elif bp_type == "local-api":
                kind, params = "localapi-generic", {"port": app.get("local_port") or 8080, "apiUrl": (app.get("api_example") or {}).get("url")}
            elif bp_type == "hosted-demo":
                kind, params = "iframe", {"url": app.get("browser_url") or app.get("homepage")}
            elif bp_type in ("cdn-esm", "wasm"):
                kind, params = "cli", {}
            else:
                kind, params = ("link", {}) if app.get("homepage") else ("cli", {})
        if kind == "iframe" and not params.get("url"):
            params["url"] = app.get("browser_url") or app.get("homepage") or app.get("repo")
        app["demo"] = {"kind": kind, "params": params}
        app.setdefault("sources", ["github-trending"])
        app.setdefault("tags", [])
        apps.append(app)

    # normalise browser_path so the badge reflects the real demo
    for a in apps:
        k = a["demo"]["kind"]
        if k in BROWSER_KINDS and a["browser_path"] not in ("cdn-esm", "wasm", "github-readme"):
            a["browser_path"] = "cdn-esm"
        elif k in LOCAL_KINDS and a["browser_path"] not in ("local-api",):
            a["browser_path"] = "local-api"
        elif k == "docker":
            a["browser_path"] = "docker"
        elif k == "iframe":
            a["browser_path"] = "hosted-demo"
        if a.get("category") not in CATEGORIES:
            a["category"] = "selfhost"
        a["how_to_use"] = [str(s) for s in (a.get("how_to_use") or [])][:8]
        if a["demo"]["kind"] in ("docker", "localapi-generic") and not a.get("local_port"):
            a["local_port"] = a["demo"]["params"].get("port")

    seen, uniq = set(), []
    for a in apps:
        if a["id"] in seen:
            continue
        seen.add(a["id"])
        uniq.append(a)
    return uniq
