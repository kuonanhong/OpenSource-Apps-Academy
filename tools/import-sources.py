#!/usr/bin/env python3
"""Import open-source app lists into research/imported.json (Python 3.8+, PyYAML optional).

Sources (shallow git clones into sources/ — `bash academy.sh refresh-sources`):
  awesome-selfhosted/awesome-selfhosted-data   ~1350 self-hosted apps (GitHub, GitLab, Codeberg …) with stars & licenses
  serhii-londar/open-source-mac-os-apps        ~810 macOS apps
  offa/android-foss                            ~700 Android apps (F-Droid / IzzyOnDroid links)
  agarrharr/awesome-cli-apps                   ~560 command-line apps
  punkpeye/awesome-mcp-servers                 official 🎖️ MCP servers + a few per category
  e2b-dev/awesome-ai-agents                    open-source AI agents
  vinta/awesome-python                         Python libraries
  Shubhamsaboo/awesome-llm-apps                runnable LLM app templates
Usage: python3 tools/import-sources.py [--sources DIR]
"""
import json, os, re, sys, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from taxonomy import SELFHOSTED, MAC, ANDROID, ANDROID_GAME_SECTIONS, CLI, PYTHON, PY_DEFAULT  # noqa: E402

SRC = Path(sys.argv[sys.argv.index("--sources") + 1]) if "--sources" in sys.argv else ROOT / "sources"
OUT = ROOT / "research" / "imported.json"
MD_LINK = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")


def slug(s):
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:60] or "app"


def norm_url(u):
    u = (u or "").strip().rstrip("/")
    u = re.sub(r"^http://", "https://", u)
    u = re.sub(r"\.git$", "", u)
    return u


def key(u):
    return re.sub(r"^https?://(www\.)?", "", norm_url(u).lower())


def forge(u):
    h = re.sub(r"^https?://(www\.)?", "", (u or "").lower()).split("/")[0]
    if h == "github.com": return "github"
    if h == "gitlab.com" or h.startswith("gitlab."): return "gitlab"
    if h in ("codeberg.org",): return "codeberg"
    if h in ("invent.kde.org",): return "kde"
    if h.startswith("gitlab.gnome.org"): return "gnome"
    if h.startswith("gitlab.freedesktop.org"): return "freedesktop"
    if h in ("framagit.org", "salsa.debian.org", "gitlab.torproject.org", "code.videolan.org"): return "gitlab"
    if h in ("git.sr.ht",): return "sourcehut"
    if h in ("sourceforge.net",): return "sourceforge"
    return "other"


def clean(s):
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", s or "")           # images/badges
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)               # links → text
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"`([^`]*)`", r"\1", s)
    s = re.sub(r"[*_]{1,3}", "", s)
    s = re.sub(r"\s+", " ", s).strip(" -–—:·")
    return s


def mini_yaml(text):
    """Enough YAML for awesome-selfhosted-data software files (flat keys + simple lists)."""
    try:
        import yaml  # type: ignore
        return yaml.safe_load(text)
    except Exception:
        pass
    d, cur = {}, None
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", line)
        if m:
            k, v = m.group(1), m.group(2).strip()
            cur = k
            if v == "":
                d[k] = []
            else:
                v = v.strip("'\"")
                d[k] = int(v) if v.isdigit() else (True if v == "true" else False if v == "false" else v)
            continue
        m = re.match(r"^\s+-\s+(.*)$", line)
        if m and cur is not None and isinstance(d.get(cur), list):
            d[cur].append(m.group(1).strip().strip("'\""))
    return d


apps = []


def add(**a):
    a["repo"] = norm_url(a.get("repo"))
    if not a["repo"].startswith("http"):
        return
    a.setdefault("platforms", [])
    a.setdefault("tags", [])
    a["forge"] = forge(a["repo"])
    apps.append(a)


def selfhosted():
    d = SRC / "awesome-selfhosted_awesome-selfhosted-data" / "software"
    if not d.exists():
        print("skip selfhosted"); return
    n = 0
    for p in sorted(d.glob("*.yml")):
        y = mini_yaml(p.read_text(encoding="utf-8"))
        if not y or y.get("archived") is True:
            continue
        tags = y.get("tags") or []
        tag_ids = [re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-") for t in tags]
        cat, sub = None, None
        for t in tag_ids:
            for k, v in SELFHOSTED.items():
                if re.sub(r"-+", "-", k) == re.sub(r"-+", "-", t):
                    cat, sub = v; break
            if cat: break
        if not cat:
            cat, sub = "selfhost", "Miscellaneous self-hosted"
        plats = [str(x) for x in (y.get("platforms") or [])]
        rel = y.get("current_release") or {}
        add(name=y.get("name"), repo=y.get("source_code_url") or y.get("website_url"), homepage=y.get("website_url"), demo_url=y.get("demo_url"),
            icon=y.get("icon_url"), en=clean(y.get("description")), cat=cat, sub=sub, tags=tags[:6], license=", ".join(y.get("licenses") or [])[:60],
            stars=y.get("stargazers_count"), updated=str(y.get("updated_at") or ""), release=(rel.get("tag") if isinstance(rel, dict) else None),
            platforms=["selfhost"] + (["docker"] if "Docker" in plats else []) + [p.lower() for p in plats if p != "Docker"][:4], src="awesome-selfhosted",
            nonfree=bool(y.get("depends_3rdparty")))
        n += 1
    print("selfhosted", n)


def mac():
    f = SRC / "serhii-londar_open-source-mac-os-apps" / "applications.json"
    if not f.exists():
        print("skip mac"); return
    a = json.loads(f.read_text(encoding="utf-8"))["applications"]
    for x in a:
        cats = [c.lower() for c in x.get("categories", [])]
        cat, sub = MAC.get(cats[0] if cats else "other", ("system-utils", "Other macOS apps"))
        add(name=x["title"], repo=x["repo_url"], homepage=x.get("official_site") or None, icon=x.get("icon_url") or None, en=clean(x.get("short_description")),
            cat=cat, sub=sub, tags=cats[:4], langs=x.get("languages", [])[:4], platforms=["macos", "desktop"], src="open-source-mac-os-apps")
    print("mac", len(a))


def android():
    f = SRC / "offa_android-foss" / "README.md"
    if not f.exists():
        print("skip android"); return
    section, top, n = None, None, 0
    for line in f.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            top = line[3:].strip(" –-")
            section = None
            if "App Store" in top:
                section = "App Store"
            continue
        if line.startswith("### "):
            section = line[4:].replace("•", "").strip()
            continue
        m = re.match(r"^\s*\*\s+\[\*\*(.+?)\*\*\]\((https?://[^)]+)\)(.*)$", line)
        if not m or not section or (top and ("Tutorial" in top or "Getting more" in top or "Tools" in top or "Rooting" in top)):
            continue
        name, url, rest = m.group(1), m.group(2), m.group(3)
        fd = re.search(r"\(https://f-droid\.org/packages/([\w.]+)\)", rest)
        izzy = re.search(r"\(https://apt\.izzysoft\.de/packages/([\w.]+)\)", rest)
        gp = re.search(r"\(https://play\.google\.com/store/apps/details\?id=([\w.]+)\)", rest)
        is_game = top and "Games" in top
        cat, sub = ANDROID.get(section, ("mobile", section))
        if is_game:
            cat, sub = ("games", ANDROID.get(section, ("games", section + " games"))[1] if section in ANDROID_GAME_SECTIONS else section)
            if section == "Miscellaneous": sub = "Casual games"
            if section == "Music": sub = "Music games"
        add(name=name, repo=url, en="", en_auto=("Open-source Android game" if is_game else "Open-source Android app") + " — " + section + (" (available on F-Droid)" if fd else ""),
            cat=cat, sub=sub, tags=[section], platforms=["android", "mobile"], src="android-foss",
            fdroid=fd.group(1) if fd else None, izzy=izzy.group(1) if izzy else None, play=gp.group(1) if gp else None)
        n += 1
    print("android", n)


def md_list(path, mapping, default, src, platforms, header_re=r"^#{2,3} ", stop=None, start=None):
    if not path.exists():
        print("skip", src); return
    section, n, active, subtopic = None, 0, start is None, None
    for line in path.read_text(encoding="utf-8").splitlines():
        if start and re.match(start, line):
            active = True; continue
        if stop and re.match(stop, line):
            if active and start: break
            if not start: break
        if not active:
            continue
        if re.match(header_re, line):
            section = clean(re.sub(r"^#+\s*", "", line)); subtopic = None; continue
        sm = re.match(r"^- ([A-Z][^\[\]]{2,60})$", line.strip())
        if sm and src == "awesome-python":
            subtopic = sm.group(1).strip()
            continue
        m = re.match(r"^\s*[-*] \[([^\]]+)\]\((https?://[^)\s]+)\)\s*(.*)$", line)
        if not m or not section:
            continue
        name, url, rest = m.group(1), m.group(2), m.group(3)
        if name.lower().startswith("awesome"):
            continue
        desc = clean(re.sub(r"^[^A-Za-z0-9(]*", "", rest))
        cat, sub = mapping.get(section, default)
        tags = [section] + ([subtopic] if subtopic and line.startswith("  ") else [])
        add(name=name, repo=url, en=desc, cat=cat, sub=sub, tags=tags, platforms=list(platforms), src=src)
        n += 1
    print(src, n)


def mcp():
    f = SRC / "punkpeye_awesome-mcp-servers" / "README.md"
    if not f.exists():
        print("skip mcp"); return
    section, per, n = None, collections.Counter(), 0
    for line in f.read_text(encoding="utf-8").splitlines():
        if line.startswith("### "):
            section = clean(re.sub(r"<a[^>]*></a>", "", line[4:])).strip()
            section = re.sub(r"^[^\w]+", "", section).strip(); continue
        m = re.match(r"^- \[([^\]]+)\]\((https?://[^)\s]+)\)(.*)$", line)
        if not m or not section:
            continue
        official = "🎖️" in m.group(3)
        if not official and per[section] >= 4:
            continue
        per[section] += 1
        desc = m.group(3)
        desc = desc.split(" - ", 1)[1] if " - " in desc else desc
        name = m.group(1).split("/")[-1]
        icons = m.group(3)
        plats = []
        if "☁️" in icons: plats.append("cloud")
        if "🏠" in icons: plats.append("local")
        lang = "Python" if "🐍" in icons else "TypeScript" if "📇" in icons else "Go" if "🏎️" in icons else "Rust" if "🦀" in icons else None
        add(name=name, owner=m.group(1).split("/")[0] if "/" in m.group(1) else None, repo=m.group(2), en=clean(desc)[:400], cat="mcp", sub=section, tags=[section] + (["official"] if official else []),
            platforms=["mcp"] + plats, langs=[lang] if lang else [], official=official, src="awesome-mcp-servers")
        n += 1
    print("mcp", n)


def agents():
    f = SRC / "e2b-dev_awesome-ai-agents" / "README.md"
    if not f.exists():
        print("skip agents"); return
    txt = f.read_text(encoding="utf-8")
    s, e = txt.find("# Open-source projects"), txt.find("# Closed-source projects")
    block = txt[s:e]
    parts = re.split(r"^## \[", block, flags=re.M)[1:]
    n = 0
    for p in parts:
        m = re.match(r"([^\]]+)\]\((https?://[^)]+)\)\s*\n([^\n]*)", p)
        if not m:
            continue
        name, url, tagline = m.group(1), m.group(2), clean(m.group(3))
        gh = re.search(r"\[GitHub\]\((https://github\.com/[^)]+)\)", p)
        repo = gh.group(1) if gh else url
        catm = re.search(r"### Category\s*\n([^\n]+)", p)
        cats = catm.group(1).lower() if catm else ""
        cat = "coding-agent" if "coding" in cats else "agent-framework"
        sub = "Coding agents" if cat == "coding-agent" else ("Multi-agent frameworks" if "multi-agent" in cats else "Build-your-own agents" if "build your own" in cats else "Autonomous agents")
        add(name=name, repo=repo, homepage=url if url != repo else None, en=tagline, cat=cat, sub=sub, tags=[c.strip() for c in cats.split(",") if c.strip()][:4], platforms=["library"], src="awesome-ai-agents")
        n += 1
    print("agents", n)


def llm_apps():
    d = SRC / "Shubhamsaboo_awesome-llm-apps"
    if not d.exists():
        print("skip llm-apps"); return
    n = 0
    for rd in sorted(d.glob("*/*/README.md")) + sorted(d.glob("*/*/*/README.md")):
        rel = rd.parent.relative_to(d)
        if rel.parts[0] in ("docs",) or len(rel.parts) > 3:
            continue
        text = rd.read_text(encoding="utf-8", errors="ignore")
        title = re.search(r"^#\s+(.+)$", text, re.M)
        name = clean(title.group(1)) if title else rel.name.replace("_", " ").title()
        name = re.sub(r"^[^\w]+", "", name)[:70]
        para = ""
        for chunk in re.split(r"\n\s*\n", text):
            c = clean(chunk)
            if len(c) > 40 and not chunk.lstrip().startswith(("#", "!", "<", "|", "```")):
                para = c; break
        group = rel.parts[0]
        cat = {"rag_tutorials": "knowledge", "voice_ai_agents": "voice", "mcp_ai_agents": "mcp", "agent_skills": "coding-agent"}.get(group, "agent-framework")
        add(name=name, repo="https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/" + "/".join(rel.parts), en=para[:300],
            cat=cat, sub="LLM app templates", tags=[group.replace("_", " ")], platforms=["template", "python"], src="awesome-llm-apps", template=True)
        n += 1
    print("llm-apps", n)


def curated():
    f = ROOT / "research" / "curated_math_forges.json"
    for row in json.loads(f.read_text(encoding="utf-8"))["apps"]:
        name, repo, home, cat, sub, en, plats, demo = row
        add(name=name, repo=repo, homepage=home, en=en, cat=cat, sub=sub, platforms=plats, src="curated", demo=demo, curated=True)
    print("curated", len(json.loads(f.read_text(encoding="utf-8"))["apps"]))


def main():
    curated()
    selfhosted(); mac(); android()
    md_list(SRC / "agarrharr_awesome-cli-apps" / "readme.md", CLI, ("cli", "Utilities"), "awesome-cli-apps", ["cli"], stop=r"^## Other Resources")
    mcp(); agents()
    md_list(SRC / "vinta_awesome-python" / "README.md", PYTHON, PY_DEFAULT, "awesome-python", ["library", "python"], start=r"^## Projects", stop=r"^## Resources")
    llm_apps()
    # v1 rich apps take precedence
    v1 = []
    for p in sorted((ROOT / "research").glob("yt_part*.json")) + [ROOT / "research" / "github_catalog.json"]:
        if p.exists():
            v1 += json.loads(p.read_text(encoding="utf-8"))
    rich = {key(a["repo"]) for a in v1 if a.get("repo")}
    seen, out, dup = set(rich), [], 0
    ids = {a["id"] for a in v1}
    for a in apps:
        k = key(a["repo"])
        if not a.get("template") and k in seen:
            dup += 1; continue
        seen.add(k)
        base = slug(a["name"] or k.split("/")[-1])
        i = base
        if i in ids:
            owner = k.split("/")[1] if "/" in k else a["src"]
            i = slug(base + "-" + owner)
            j = 2
            while i in ids:
                i = slug(base + "-" + str(j)); j += 1
        ids.add(i)
        a["id"] = i
        if not a.get("en"):
            a["en"] = a.pop("en_auto", "")
        else:
            a.pop("en_auto", None)
        a = {k2: v for k2, v in a.items() if v not in (None, "", [], False)}
        out.append(a)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")
    c = collections.Counter(a["cat"] for a in out)
    print(f"imported {len(out)} (deduplicated {dup}); v1 rich {len(v1)}; total {len(out) + len(v1)}")
    print(dict(sorted(c.items(), key=lambda x: -x[1])))
    print("forges", dict(collections.Counter(a["forge"] for a in out)))
    print("subs", len({(a['cat'], a['sub']) for a in out}))


if __name__ == "__main__":
    main()
