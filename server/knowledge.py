#!/usr/bin/env python3
"""Tiny BM25 knowledge index over documents/ (and data/readmes/) — standard library only.

Supported: .txt .md .markdown .csv .json .html .htm .yaml .yml .py .js .ts .sh  (plain text)
           .docx .pptx .xlsx (zip XML, text only)   .pdf (needs optional `pip install pypdf`)
Index file: public/academy/data/knowledge.json   (shared by the server and the one-click tutor)
CLI:  python3 server/knowledge.py build [--source DIR ...]     python3 server/knowledge.py search "query"
"""
import json, math, re, sys, zipfile, html, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "public" / "academy" / "data" / "knowledge.json"
DEFAULT_SOURCES = [ROOT / "documents", ROOT / "public" / "academy" / "data" / "readmes"]
CHUNK = 900
TOKEN_RE = re.compile(r"[a-z0-9_+#.-]+|[一-鿿぀-ヿ가-힯]")


def tokenize(text):
    text = text.lower()
    toks = TOKEN_RE.findall(text)
    out = []
    i = 0
    while i < len(toks):
        t = toks[i]
        if re.match(r"[一-鿿぀-ヿ가-힯]", t):
            # CJK: unigram + bigram
            out.append(t)
            if i + 1 < len(toks) and re.match(r"[一-鿿぀-ヿ가-힯]", toks[i + 1]):
                out.append(t + toks[i + 1])
        else:
            out.append(t)
        i += 1
    return out


def read_text(path: Path) -> str:
    ext = path.suffix.lower()
    try:
        if ext in {".txt", ".md", ".markdown", ".csv", ".json", ".yaml", ".yml", ".py", ".js", ".ts", ".sh", ".mjs", ".toml", ".ini", ".rst"}:
            return path.read_text(encoding="utf-8", errors="ignore")
        if ext in {".html", ".htm"}:
            raw = path.read_text(encoding="utf-8", errors="ignore")
            raw = re.sub(r"<(script|style)[\s\S]*?</\1>", " ", raw, flags=re.I)
            return html.unescape(re.sub(r"<[^>]+>", " ", raw))
        if ext in {".docx", ".pptx", ".xlsx"}:
            with zipfile.ZipFile(path) as z:
                names = [n for n in z.namelist() if n.endswith(".xml") and ("word/document" in n or "ppt/slides/slide" in n or "xl/sharedStrings" in n)]
                parts = []
                for n in sorted(names):
                    xml = z.read(n).decode("utf-8", errors="ignore")
                    parts.append(html.unescape(re.sub(r"<[^>]+>", " ", xml)))
                return "\n".join(parts)
        if ext == ".pdf":
            try:
                from pypdf import PdfReader  # type: ignore
            except Exception:
                return ""
            r = PdfReader(str(path))
            return "\n".join((p.extract_text() or "") for p in r.pages[:300])
    except Exception:
        return ""
    return ""


def chunks(text):
    text = re.sub(r"[ \t]+", " ", text)
    paras = [p.strip() for p in re.split(r"\n\s*\n|\n(?=#)", text) if p.strip()]
    buf = ""
    for p in paras:
        if len(buf) + len(p) + 1 > CHUNK and buf:
            yield buf
            buf = ""
        if len(p) > CHUNK:
            for i in range(0, len(p), CHUNK):
                yield p[i:i + CHUNK]
            continue
        buf = (buf + "\n" + p).strip()
    if buf:
        yield buf


def build(sources=None, verbose=True):
    sources = [Path(s) for s in (sources or DEFAULT_SOURCES)]
    docs = []
    for src in sources:
        if not src.exists():
            continue
        for path in sorted(src.rglob("*")):
            if not path.is_file() or path.name.startswith(".") or any(x in ("private", "_private") for x in path.parts) or path.suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".webp", ".mp4", ".zip", ".gguf", ".bin", ".safetensors"}:
                continue
            text = read_text(path)
            if not text.strip():
                continue
            rel = str(path.relative_to(ROOT)) if str(path.resolve()).startswith(str(ROOT)) else str(path)
            app_id = path.stem if "readmes" in rel else None
            for i, c in enumerate(chunks(text)):
                docs.append({"file": rel, "title": path.stem, "chunk": i, "text": c, "app": app_id, "tokens": tokenize(c)})
    df = collections.Counter()
    for d in docs:
        for t in set(d["tokens"]):
            df[t] += 1
    avgdl = sum(len(d["tokens"]) for d in docs) / max(len(docs), 1)
    index = {"n": len(docs), "avgdl": avgdl, "df": dict(df), "docs": [dict({k: v for k, v in d.items() if k != "tokens"}, tf=dict(collections.Counter(d["tokens"])), dl=len(d["tokens"])) for d in docs], "sources": [str(s) for s in sources]}
    INDEX.parent.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(index, ensure_ascii=False), encoding="utf-8")
    if verbose:
        print(f"knowledge: {len(docs)} chunks from {len({d['file'] for d in docs})} files → {INDEX.relative_to(ROOT)}")
    return index


class KnowledgeIndex:
    def __init__(self):
        self.index = None
        self.mtime = 0
        self.load()

    def load(self):
        if INDEX.exists() and INDEX.stat().st_mtime != self.mtime:
            try:
                self.index = json.loads(INDEX.read_text(encoding="utf-8"))
                self.mtime = INDEX.stat().st_mtime
            except Exception:
                self.index = None

    def count(self):
        self.load()
        return len({d["file"] for d in self.index["docs"]}) if self.index else 0

    def search(self, query, k=5, app=None, k1=1.5, b=0.75):
        self.load()
        if not self.index or not self.index["docs"]:
            return []
        q = tokenize(query)
        n, avgdl, df = self.index["n"], self.index["avgdl"], self.index["df"]
        scored = []
        for d in self.index["docs"]:
            s = 0.0
            for t in q:
                if t in d["tf"]:
                    idf = math.log(1 + (n - df.get(t, 0) + .5) / (df.get(t, 0) + .5))
                    tf = d["tf"][t]
                    s += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * d["dl"] / max(avgdl, 1)))
            if app and d.get("app") == app:
                s *= 1.5
            if s > 0:
                scored.append((s, d))
        scored.sort(key=lambda x: -x[0])
        return [{"file": d["file"], "title": d["title"], "chunk": d["chunk"], "text": d["text"], "score": round(s, 3)} for s, d in scored[:k]]


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "build":
        srcs = [a for a in sys.argv[2:] if a != "--source"]
        build(srcs or None)
    elif len(sys.argv) > 2 and sys.argv[1] == "search":
        for r in KnowledgeIndex().search(" ".join(sys.argv[2:])):
            print(r["score"], r["file"], "#", r["chunk"], "—", r["text"][:120].replace("\n", " "))
    else:
        print(__doc__)
