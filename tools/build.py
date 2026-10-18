#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the static site of 開源應用學院 v2 (Open-Source Apps Academy).

Everything it writes is plain files that work when public/academy/index.html is double-clicked (file://) and on
GitHub Pages: data ships as classic scripts (window.OSS_*), every app gets public/academy/apps/<id>.html with its
data inline. Python 3.8+ and the standard library only.

  python3 tools/build.py            # full build
  python3 tools/build.py --check    # build + consistency checks (non-zero exit on problems)
"""
import collections
import hashlib
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
R = ROOT / "research"
PUB = ROOT / "public" / "academy"
DATA, APPS, I18N = PUB / "data", PUB / "apps", PUB / "i18n"
sys.path.insert(0, str(ROOT / "tools"))
from taxonomy import CATEGORIES  # noqa: E402
from i18n_master import ZH, EN  # noqa: E402
from v1_catalog import load_v1, BROWSER_KINDS  # noqa: E402

VERSION = "2.1.0"
FEATURED = "Featured picks"
FEATURED_ZH = ["精選推薦（YouTube 短片與 GitHub 熱榜）", "精选推荐（YouTube 短片与 GitHub 热榜）"]
BROWSER = set(BROWSER_KINDS) | {"math722", "katex", "openscad"}
FLAG = {"browser": 1, "selfhost": 2, "docker": 4, "desktop": 8, "macos": 16, "android": 32, "cli": 64, "library": 128,
        "mcp": 256, "web": 512, "gitlab": 1024, "rich": 2048, "demo": 4096, "fdroid": 8192, "codeberg": 16384,
        "template": 32768, "windows": 65536, "linux": 131072, "ios": 262144}
SRC_LISTS = {
    "awesome-selfhosted": ("awesome-selfhosted", "https://github.com/awesome-selfhosted/awesome-selfhosted-data", "CC-BY-SA-3.0"),
    "open-source-mac-os-apps": ("open-source-mac-os-apps", "https://github.com/serhii-londar/open-source-mac-os-apps", "CC0-1.0"),
    "android-foss": ("android-foss", "https://github.com/offa/android-foss", "CC0-1.0"),
    "awesome-cli-apps": ("awesome-cli-apps", "https://github.com/agarrharr/awesome-cli-apps", "CC0-1.0"),
    "awesome-mcp-servers": ("awesome-mcp-servers", "https://github.com/punkpeye/awesome-mcp-servers", "MIT"),
    "awesome-ai-agents": ("awesome-ai-agents", "https://github.com/e2b-dev/awesome-ai-agents", "—"),
    "awesome-python": ("awesome-python", "https://github.com/vinta/awesome-python", "CC-BY-4.0"),
    "awesome-llm-apps": ("awesome-llm-apps", "https://github.com/Shubhamsaboo/awesome-llm-apps", "Apache-2.0"),
    "curated": ("開源應用學院 curated (math / GitLab / Codeberg / KDE / GNOME)", "https://github.com/kuonanhong/OpenSource-Apps-Academy", "—"),
}
EXTRA_DESC = {  # list entries that came without a description
    "localtunnel": ("Expose a local web server to the internet with a public URL for quick testing and sharing.", "把本機網站暫時公開成一個網址，方便測試與分享。", "把本机网站临时公开成一个网址，方便测试与分享。"),
    "tunnelmole": ("Open-source tunnelling tool that gives a local server a public HTTPS URL.", "開源的通道工具，替本機服務產生公開 HTTPS 網址。", "开源的隧道工具，为本机服务生成公开 HTTPS 网址。"),
    "ngrok": ("Tunnel that exposes local servers behind NATs and firewalls to the public internet (the v1 agent is open source).", "把 NAT／防火牆後的本機服務公開到網際網路的通道工具（v1 用戶端開源）。", "把 NAT／防火墙后的本机服务公开到互联网的隧道工具（v1 客户端开源）。"),
    "wttr-in": ("Console-oriented weather forecast service: curl wttr.in shows the forecast in your terminal.", "終端機天氣預報服務：curl wttr.in 就能在終端機看天氣。", "终端天气预报服务：curl wttr.in 就能在终端看天气。"),
    "wego": ("Weather client for the terminal with ASCII-art forecasts.", "以 ASCII 圖案顯示預報的終端機天氣用戶端。", "以 ASCII 图案显示预报的终端天气客户端。"),
    "weather-cli": ("Check the weather from the command line.", "在命令列查詢天氣。", "在命令行查询天气。"),
}


def rj(p, default=None):
    p = Path(p)
    if not p.exists():
        return default
    return json.loads(p.read_text(encoding="utf-8"))


def merged(pattern):
    out = {}
    for p in sorted(R.glob(pattern)):
        try:
            out.update(json.loads(p.read_text(encoding="utf-8")))
        except Exception as e:  # noqa: BLE001
            print("  ! skip", p.name, e)
    return out


def jdump(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def js_assign(expr, obj):
    return expr + "=" + jdump(obj) + ";\n"


def write(p, text):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    old = p.read_text(encoding="utf-8") if p.exists() else None
    if old != text:
        p.write_text(text, encoding="utf-8")
        return 1
    return 0


def stars(v):
    if isinstance(v, (int, float)):
        return int(v)
    m = re.search(r"([\d.]+)\s*([kKmM]?)", str(v or ""))
    if not m:
        return 0
    try:
        n = float(m.group(1))
    except ValueError:
        return 0
    return int(n * {"k": 1e3, "m": 1e6}.get(m.group(2).lower(), 1))


def slug(s):
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", str(s).lower()))


def seeded(key, n):
    return int(hashlib.md5(key.encode("utf-8")).hexdigest()[:8], 16) % max(n, 1)


def v1_platforms(a):
    k = (a.get("demo") or {}).get("kind")
    p = []
    if k in BROWSER:
        p.append("browser")
    if a.get("docker_cmd") or k == "docker":
        p += ["selfhost", "docker"]
    if k in ("openai-compat", "ollama", "comfyui", "sdwebui", "whispercpp", "stirling", "localapi-generic"):
        p.append("local")
    if k in ("cli", "skills") or a.get("category") == "coding-agent":
        p.append("cli")
    if k == "iframe" or (a.get("homepage") and k == "link"):
        p.append("web")
    if a.get("category") in ("agent-framework",) and "cli" not in p:
        p.append("library")
    if not p:
        p.append("library")
    out = []
    for x in p:
        if x not in out:
            out.append(x)
    return out


def how_template(a):
    P = set(a.get("platforms") or [])
    repo = a["repo"]
    if a.get("template"):
        s = [["template"], ["templateRun"]]
    elif "mcp" in P:
        s = [["readme"], ["mcp"], ["mcpKey"]]
    elif "android" in P:
        s = [["android"] if a.get("fdroid") else ["androidAlt"], ["androidAlt"] if a.get("fdroid") else ["readme"], ["androidSource", {"repo": repo}]]
    elif "macos" in P:
        s = [["mac"], ["macBrew"], ["macOpen"]]
    elif P & {"selfhost", "docker"}:
        s = [["readme"], ["docker"] if "docker" in P else ["selfhost"], ["selfhostOpen"]]
    elif "cli" in P:
        s = [["readme"], ["cli"], ["cliRun"]]
    elif "library" in P:
        s = [["readme"], ["pip", {"name": slug(a["name"]) or a["id"]}], ["import"]]
    elif a.get("cat") in ("agent-framework", "coding-agent"):
        s = [["readme"], ["agent"], ["clone", {"repo": repo}]]
    elif P & {"desktop", "windows", "linux"}:
        s = [["desktop"], ["readme"]]
    elif P & {"web", "cloud"}:
        s = [["web"], ["readme"]]
    else:
        s = [["readme"], ["clone", {"repo": repo}]]
    return s + [["ask"]]


def flags(a):
    f, P, k = 0, set(a.get("platforms") or []), (a.get("demo") or {}).get("kind")
    on = lambda n: FLAG[n]  # noqa: E731
    if k in BROWSER or "browser" in P:
        f |= on("browser")
    if P & {"selfhost", "docker"} or k == "docker":
        f |= on("selfhost")
    if "docker" in P or a.get("docker_cmd"):
        f |= on("docker")
    if P & {"desktop", "macos", "windows", "linux"}:
        f |= on("desktop")
    for n in ("macos", "android", "cli", "library", "mcp", "windows", "linux", "ios", "template"):
        if n in P or (n == "template" and a.get("template")):
            f |= on(n)
    if a.get("fdroid"):
        f |= on("fdroid") | on("android")
    if P & {"web", "cloud"}:
        f |= on("web")
    forge = a.get("forge") or ""
    if forge in ("gitlab", "kde", "gnome", "freedesktop") or re.search(r"gitlab|invent\.kde|salsa\.debian|code\.videolan", a["repo"]):
        f |= on("gitlab")
    if forge in ("codeberg", "gitea", "forgejo") or "codeberg.org" in a["repo"]:
        f |= on("codeberg")
    if a.get("rich"):
        f |= on("rich")
    if a.get("demo_url") or k == "iframe":
        f |= on("demo")
    return f


def main(check=False):
    tx = merged("tx/out_*.json")
    rich_uc = merged("uc/rich_out_*.json")
    subs_out = merged("uc/subs_out_*.json")
    v1fix = merged("v1fix/out_*.json")
    imported = rj(R / "imported.json", [])
    yt = rj(R / "youtube_sources.json", {"channels": {}, "sources": []})
    print("inputs: imported %d · tx %d · rich uc %d · subs %d · v1fix %d" % (len(imported), len(tx), len(rich_uc), len(subs_out), len(v1fix)))

    order = [c[0] for c in CATEGORIES]
    cat_icon = {c[0]: c[1] for c in CATEGORIES}
    videos = collections.defaultdict(list)
    for ch in yt.get("channels", {}).values():
        for v in ch.get("videos", []):
            for aid in v.get("apps", []):
                videos[aid].append([v["id"], v.get("title", "")])

    apps = []
    # ---- v1 rich apps (YouTube shorts + trending): authored zh/en lessons, real demos ----
    for a in load_v1():
        fx = v1fix.get(a["id"], {})
        rec = {"id": a["id"], "name": a["name"], "repo": a["repo"].rstrip("/"), "homepage": a.get("homepage") or None,
               "cat": a["category"] if a["category"] in order else "selfhost", "sub": FEATURED, "rich": True,
               "license": a.get("license"), "stars": stars(a.get("stars")), "starsTxt": a.get("stars"),
               "s": {"zh": a.get("summary_zh", ""), "en": a.get("summary_en", ""), "cn": fx.get("cn") or ""},
               "how": a.get("how_to_use") or [], "howEn": fx.get("how_en"), "howCn": fx.get("how_cn"), "howLang": "zh",
               "demo": a.get("demo"), "docker_cmd": a.get("docker_cmd"), "api_example": a.get("api_example"),
               "local_port": a.get("local_port"), "source_note": a.get("source_note"), "tags": a.get("tags") or [],
               "videos": videos.get(a["id"], []), "src": "v1", "forge": "github" if "github.com" in a["repo"] else "other"}
        if fx.get("name_en") and fx["name_en"] != a["name"]:
            rec["nm"] = [a["name"], fx.get("name_cn") or a["name"], fx["name_en"]]
        rec["platforms"] = v1_platforms(a)
        uc = rich_uc.get(a["id"])
        if uc:
            rec["uc"] = uc
        apps.append(rec)
    # ---- imported lists (awesome-* / curated forges) ----
    for a in imported:
        rec = dict(a)
        rec["repo"] = a["repo"].rstrip("/")
        en = a.get("en") or ""
        z = tx.get(a["id"])
        if a["id"] in EXTRA_DESC:
            en, zt, zc = EXTRA_DESC[a["id"]]
            z = [zt, zc]
        rec["s"] = {"en": en, "zh": (z or ["", ""])[0], "cn": (z or ["", ""])[1]}
        rec["stars"] = stars(a.get("stars"))
        rec["rich"] = False
        apps.append(rec)

    # ---- real in-browser demos (Pyodide) for popular Python libraries ----
    pyd = {k: v for k, v in (rj(R / "pyodide_demos.json", {}) or {}).items() if not k.startswith("_")}
    for a in apps:
        if a["id"] in pyd and not (a.get("demo") or {}).get("kind"):
            a["demo"] = {"kind": "pyodide", "params": pyd[a["id"]]}
            if "browser" not in (a.get("platforms") or []):
                a["platforms"] = list(a.get("platforms") or []) + ["browser"]

    # ---- subcategories ----
    counts = collections.Counter((a["cat"], a["sub"]) for a in apps)
    subs = []
    for c in order:
        pairs = sorted([k for k in counts if k[0] == c], key=lambda k: (k[1] != FEATURED, -counts[k], k[1].lower()))
        subs += pairs
    sub_idx = {k: i for i, k in enumerate(subs)}

    def sub_names(k):
        if k[1] == FEATURED:
            return FEATURED_ZH
        o = subs_out.get(k[0] + "|" + k[1]) or {}
        n = o.get("name") or []
        return [n[0] if len(n) > 0 else k[1], n[1] if len(n) > 1 else (n[0] if n else k[1])]

    X_subs = [[k[0], k[1]] + sub_names(k) for k in subs]
    uc_by_sub = {}
    for k in subs:
        o = subs_out.get(k[0] + "|" + k[1]) or {}
        if o.get("uc"):
            uc_by_sub[sub_idx[k]] = o["uc"]

    # Android template descriptions → localized with the subcategory name
    for a in apps:
        if not a["s"].get("zh") and a.get("src") == "android-foss":
            zt, zc = sub_names((a["cat"], a["sub"]))
            a["s"]["zh"] = "開源 Android App —「%s」類，可從 F-Droid 等開源商店安裝。" % zt
            a["s"]["cn"] = "开源 Android App —「%s」类，可从 F-Droid 等开源商店安装。" % zc
        if not a["s"].get("cn"):
            a["s"]["cn"] = a["s"].get("zh") or ""
        if not a["s"].get("en"):
            a["s"]["en"] = a["s"].get("zh") or a["name"]

    # ---- order: category order, then rich first, then stars ----
    oi = {c: i for i, c in enumerate(order)}
    apps.sort(key=lambda a: (oi.get(a["cat"], 99), not a["rich"], -(a.get("stars") or 0), a["name"].lower()))
    ids = collections.Counter(a["id"] for a in apps)
    dup = [i for i, n in ids.items() if n > 1]
    if dup:
        sys.exit("duplicate ids: " + ", ".join(dup[:20]))
    by_sub = collections.defaultdict(list)
    by_cat = collections.defaultdict(list)
    for a in apps:
        by_sub[(a["cat"], a["sub"])].append(a)
        by_cat[a["cat"]].append(a)

    # ---- index ----
    cat_count = collections.Counter(a["cat"] for a in apps)
    X = {"v": VERSION, "cats": [[c, cat_icon[c], cat_count[c]] for c in order if cat_count[c]], "subs": X_subs, "apps": [], "nm": {}}
    ci = {row[0]: i for i, row in enumerate(X["cats"])}
    texts = {"en": [], "zh-TW": [], "zh-CN": []}
    for i, a in enumerate(apps):
        a["flags"] = flags(a)
        X["apps"].append([a["id"], a["name"], ci[a["cat"]], sub_idx[(a["cat"], a["sub"])], a.get("stars") or 0, a["flags"]])
        if a.get("nm"):
            X["nm"][i] = a["nm"]
        texts["en"].append(a["s"]["en"])
        texts["zh-TW"].append(a["s"]["zh"] or a["s"]["en"])
        texts["zh-CN"].append(a["s"]["cn"] or a["s"]["zh"] or a["s"]["en"])
    src_n = collections.Counter(a.get("src") for a in apps)
    X["sources"] = [{"name": "YouTube Shorts @Oraink灵砚 · @qingqingwang + GitHub trending (v1)", "url": "https://www.youtube.com/@Oraink%E7%81%B5%E7%A0%9A/shorts", "n": src_n.get("v1", 0), "license": "—"}]
    for k, (n, u, lic) in SRC_LISTS.items():
        if src_n.get(k):
            X["sources"].append({"name": n, "url": u, "n": src_n[k], "license": lic})
    idset = set(ids)
    X["shorts"] = {"channels": [{"name": ch["name"], "url": ch["url"], "videos": [{"id": v["id"], "title": v.get("title", ""), "apps": [x for x in v.get("apps", []) if x in idset]} for v in ch.get("videos", [])]} for ch in yt.get("channels", {}).values()]}

    n = 0
    n += write(DATA / "index-core.js", "/* generated by tools/build.py — do not edit */\n" + js_assign("window.OSS_INDEX", X))
    for L, arr in texts.items():
        n += write(DATA / ("text-%s.js" % L), "window.OSS_TEXT=window.OSS_TEXT||{};" + js_assign("window.OSS_TEXT[%s]" % json.dumps(L), arr))
    n += write(DATA / "usecases.js", js_assign("window.OSS_UC", {str(k): v for k, v in uc_by_sub.items()}))

    # ---- app pages ----
    src_of = {k: [v[0], v[1]] for k, v in SRC_LISTS.items()}
    keep = set()
    for a in apps:
        k = (a["cat"], a["sub"])
        rel = [x for x in by_sub[k] if x["id"] != a["id"]][:8]
        if len(rel) < 4:
            rel += [x for x in by_cat[a["cat"]] if x["id"] != a["id"] and x not in rel][: 6 - len(rel)]
        others = [c for c in order if c != a["cat"] and cat_count[c]]
        oc = []
        for j in range(3):
            c = others[seeded(a["id"] + str(j), len(others))]
            while c in oc:
                c = others[(others.index(c) + 1) % len(others)]
            oc.append(c)
        A = {"id": a["id"], "name": a["name"], "repo": a["repo"], "homepage": a.get("homepage"), "forge": a.get("forge"),
             "cat": a["cat"], "catIcon": cat_icon[a["cat"]], "sub": a["sub"], "subIdx": sub_idx[k], "subN": sub_names(k),
             "s": a["s"], "platforms": a.get("platforms") or [], "license": a.get("license"), "stars": a.get("stars") or None,
             "updated": a.get("updated"), "release": a.get("release"), "rich": bool(a.get("rich")), "nonfree": bool(a.get("nonfree")),
             "related": [[x["id"], x["name"]] for x in rel], "otherCats": oc, "flags": a["flags"]}
        if a.get("nm"):
            A["nm"] = a["nm"]
        for f in ("demo", "docker_cmd", "api_example", "local_port", "source_note", "fdroid", "izzy", "play", "langs", "official",
                  "template", "demo_url", "icon", "videos", "tags", "owner"):
            if a.get(f):
                A[f] = a[f]
        if a.get("how"):
            A["how"], A["howLang"] = a["how"], "zh"
            if a.get("howEn"):
                A["howEn"] = a["howEn"]
            if a.get("howCn"):
                A["howCn"] = a["howCn"]
        else:
            A["howT"] = how_template(a)
        if a.get("uc"):
            A["uc"] = a["uc"]
        elif sub_idx[k] in uc_by_sub:
            A["uc"], A["ucFrom"] = uc_by_sub[sub_idx[k]], True
        if a.get("src") in src_of:
            A["srcList"] = src_of[a["src"]]
        keep.add(a["id"] + ".html")
        n += write(APPS / (a["id"] + ".html"), app_html(A))
    stale = [p for p in APPS.glob("*.html") if p.name not in keep]
    for p in stale:
        p.unlink()

    n += write(ROOT / "docs" / "APPS_INDEX.md", apps_index(apps, X_subs, sub_idx, cat_count))
    n += build_i18n(X_subs)
    n += build_math({a["id"]: [a["name"], cat_icon[a["cat"]]] for a in apps})
    n += write(PUB / "manifest.webmanifest", json.dumps({"name": "開源應用學院 · Open-Source Apps Academy", "short_name": "OSS Academy", "start_url": "./index.html", "scope": "./", "display": "standalone", "background_color": "#f5f6f2", "theme_color": "#153c35", "icons": [{"src": "assets/brand/logo.svg", "sizes": "any", "type": "image/svg+xml"}]}, ensure_ascii=False, indent=1) + "\n")
    print("apps %d · categories %d · subcategories %d · rich %d · with use cases %d · files changed %d · stale removed %d" % (
        len(apps), len(X["cats"]), len(subs), sum(1 for a in apps if a.get("rich")), sum(1 for a in apps if a.get("uc") or sub_idx[(a["cat"], a["sub"])] in uc_by_sub), n, len(stale)))
    if check:
        return checks(apps, X, uc_by_sub)
    return 0


def apps_index(apps, X_subs, sub_idx, cat_count):
    by = collections.defaultdict(list)
    for a in apps:
        by[sub_idx[(a["cat"], a["sub"])]].append(a)
    out = ["# 應用總表 / Apps index", "", "%d 個開源應用 · %d 大分類 · %d 個子分類（由 tools/build.py 產生）。每個應用的專頁在 `public/academy/apps/<id>.html`。" % (len(apps), len(cat_count), len(X_subs)), ""]
    for cid, icon, zh, cn, en in CATEGORIES:
        if not cat_count.get(cid):
            continue
        out += ["## %s %s / %s (%d)" % (icon, zh, en, cat_count[cid]), ""]
        for i, row in enumerate(X_subs):
            if row[0] != cid:
                continue
            items = by.get(i, [])
            out.append("**%s / %s** (%d): " % (row[2], row[1], len(items)) + " · ".join("[%s](%s)" % (a["name"].replace("|", "/").replace("[", "(").replace("]", ")"), a["repo"]) for a in items))
            out.append("")
    return "\n".join(out) + "\n"


NAV = [("home", "⌂", "nav.home", "探索應用"), ("cats", "◫", "nav.categories", "分類目錄"), ("scenarios", "💡", "nav.scenarios", "應用情境"),
       ("math", "∑", "nav.math", "OpenAI 數學 722"), ("docs", "📎", "nav.docs", "我的教材"), ("ai", "✳", "nav.ai", "AI 師傅設定"),
       ("progress", "◷", "nav.progress", "我的進度"), ("publish", "🚀", "nav.publish", "上傳 GitHub.io"), ("settings", "⚙", "nav.settings", "設定")]


def app_html(A):
    e = html.escape
    data = jdump(A).replace("</", "<\\/")
    nav = "".join('<a href="../%s"><span>%s</span><b data-t="%s">%s</b></a>' % ("math722/index.html" if p == "math" else "index.html#" + p, ic, k, zh) for p, ic, k, zh in NAV)
    desc = (A["s"].get("en") or "")[:220]
    return """<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#153c35">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>%(name)s · 開源應用學院 Open-Source Apps Academy</title>
<meta name="description" content="%(desc)s">
<link rel="icon" href="../assets/brand/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../style.css">
</head>
<body data-page="app">
<a href="#main" class="skip" data-t="skip">Skip to content</a>
<aside class="sidebar" id="sidebar"><a class="brand" href="../index.html"><img src="../assets/brand/logo.svg" alt="" width="42" height="42"><span><b data-t="brand">開源應用學院</b><small>OSS APPS ACADEMY</small></span></a><div class="side-label" data-t="side.label">學徒工作室</div><nav class="main">%(nav)s</nav><div class="side-note"><span class="eyebrow">LEARN BY RUNNING</span><h3 data-t="side.title">真的跑起來，才算學會。</h3><p data-t="side.desc">每個應用都連到真實的開源碼、官方線上版或你自己的服務。</p></div></aside>
<div class="shell">
<header class="topbar"><button class="mobile-menu" id="menu" aria-label="Menu">☰</button><div class="breadcrumb"><a href="../index.html" data-t="academy">開源應用學院</a><span class="sep">/</span><strong id="pageTitle">%(name)s</strong></div><div class="top-actions"><button id="mentorButton" class="button" data-t="btn.tutor">✳ AI 師傅</button><select id="language" class="lang" aria-label="Language"></select><button id="themeButton" class="icon-btn hide-m" aria-label="Theme">◐</button></div></header>
<main id="main" tabindex="-1"><div class="page-head"><h1>%(name)s</h1><p class="sub">%(zh)s</p><p class="sub">%(en)s</p><p><a href="%(repo)s" rel="noopener">%(repo)s</a></p></div></main>
<footer><span>OPEN-SOURCE APPS ACADEMY</span><a href="../index.html#sources" data-t="nav.sources">來源與授權</a><a href="../index.html#publish" data-t="nav.publish">上傳 GitHub.io</a></footer>
</div>
<nav class="bottom-nav"><a href="../index.html#home"><span>⌂</span><em data-t="nav.homeShort">首頁</em></a><a href="../index.html#cats"><span>◫</span><em data-t="nav.catsShort">分類</em></a><a href="#tutor" id="bottomTutor"><span>✳</span><em data-t="nav.tutor">AI 師傅</em></a><a href="../index.html#progress"><span>◷</span><em data-t="nav.progressShort">進度</em></a><a href="../index.html#settings"><span>⚙</span><em data-t="nav.settingsShort">設定</em></a></nav>
<div id="toast" role="status" aria-live="polite"></div>
<dialog id="dialog"><div class="dialog-head"><h2 id="dialogTitle"></h2><button id="closeDialog" class="icon-btn" aria-label="Close">×</button></div><div class="dialog-body" id="dialogBody"></div></dialog>
<div id="tutorHost"></div>
<script type="application/json" id="app-data">%(data)s</script>
<script src="../bootstrap.js"></script>
</body>
</html>
""" % {"name": e(A["name"]), "desc": e(desc), "nav": nav, "zh": e(A["s"].get("zh") or ""), "en": e(A["s"].get("en") or ""), "repo": e(A["repo"]), "data": data}


# ---------------------------------------------------------------- i18n
LANGS = [
    ("zh-TW", "繁體中文"), ("zh-CN", "简体中文"), ("en", "English"), ("ja", "日本語"), ("ko", "한국어"), ("es", "Español"),
    ("pt-BR", "Português (Brasil)"), ("pt", "Português (Portugal)"), ("fr", "Français"), ("de", "Deutsch"), ("it", "Italiano"),
    ("nl", "Nederlands"), ("ru", "Русский"), ("uk", "Українська"), ("pl", "Polski"), ("tr", "Türkçe"), ("ar", "العربية"),
    ("he", "עברית"), ("fa", "فارسی"), ("ur", "اردو"), ("hi", "हिन्दी"), ("bn", "বাংলা"), ("pa", "ਪੰਜਾਬੀ"), ("gu", "ગુજરાતી"),
    ("mr", "मराठी"), ("ta", "தமிழ்"), ("te", "తెలుగు"), ("kn", "ಕನ್ನಡ"), ("ml", "മലയാളം"), ("si", "සිංහල"), ("ne", "नेपाली"),
    ("th", "ไทย"), ("vi", "Tiếng Việt"), ("id", "Bahasa Indonesia"), ("ms", "Bahasa Melayu"), ("fil", "Filipino"),
    ("km", "ខ្មែរ"), ("lo", "ລາວ"), ("my", "မြန်မာ"), ("mn", "Монгол"), ("kk", "Қазақ тілі"), ("uz", "Oʻzbekcha"),
    ("ky", "Кыргызча"), ("tg", "Тоҷикӣ"), ("az", "Azərbaycanca"), ("ka", "ქართული"), ("hy", "Հայերեն"), ("el", "Ελληνικά"),
    ("bg", "Български"), ("mk", "Македонски"), ("sr", "Српски"), ("hr", "Hrvatski"), ("bs", "Bosanski"), ("sl", "Slovenščina"),
    ("cs", "Čeština"), ("sk", "Slovenčina"), ("hu", "Magyar"), ("ro", "Română"), ("be", "Беларуская"), ("lt", "Lietuvių"),
    ("lv", "Latviešu"), ("et", "Eesti"), ("fi", "Suomi"), ("sv", "Svenska"), ("no", "Norsk"), ("da", "Dansk"), ("is", "Íslenska"),
    ("ga", "Gaeilge"), ("cy", "Cymraeg"), ("eu", "Euskara"), ("ca", "Català"), ("gl", "Galego"), ("sq", "Shqip"), ("mt", "Malti"),
    ("af", "Afrikaans"), ("sw", "Kiswahili"), ("am", "አማርኛ"), ("ha", "Hausa"), ("yo", "Yorùbá"), ("ig", "Igbo"), ("zu", "isiZulu"),
    ("so", "Soomaali"), ("ps", "پښتو"), ("eo", "Esperanto"),
]


def build_i18n(X_subs):
    out = R / "i18n" / "out"
    n, avail = 0, []
    sub_en = {}
    for row in X_subs:
        sub_en["s." + slug(row[1])] = row[1]
    zh_subs = {"s." + slug(r[1]): r[2] for r in X_subs}
    for code, name in LANGS:
        if code == "en":
            d = dict(EN)
        elif code == "zh-TW":
            d = dict(EN)
            d.update(ZH)
            d.update(zh_subs)
        else:
            ui, sb = out / (code + ".ui.json"), out / (code + ".subs.json")
            if not ui.exists():
                continue
            d = dict(EN)
            try:
                d.update({k: v for k, v in json.loads(ui.read_text(encoding="utf-8")).items() if k in EN and isinstance(v, str) and v.strip()})
                if sb.exists():
                    d.update({k: v for k, v in json.loads(sb.read_text(encoding="utf-8")).items() if isinstance(v, str) and v.strip()})
            except Exception as e:  # noqa: BLE001
                print("  ! i18n", code, e)
                continue
            if d.get("scen.card"):
                d["scen.card"] = re.sub(r"1([\s,.\u00a0\u202f\u066c\u2009']?)200", lambda m: "2" + m.group(1) + "100", d["scen.card"])
            if code == "zh-CN":
                d.update({"s." + slug(r[1]): r[3] for r in X_subs if r[3]})
        avail.append({"code": code, "name": name})
        n += write(I18N / (code + ".js"), "window.OSS_I18N=window.OSS_I18N||{};" + js_assign("window.OSS_I18N[%s]" % json.dumps(code), d))
    n += write(I18N / "index.js", js_assign("window.OSS_LANGS", avail))
    print("i18n: %d languages" % len(avail))
    return n


# ---------------------------------------------------------------- math 722
def build_math(tools):
    src = R / "math" / "math722_standalone.html"
    if not src.exists():
        print("  ! math722_standalone.html missing — math module skipped")
        return 0
    s = src.read_text(encoding="utf-8")
    head_add = '<link rel="icon" href="../assets/brand/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="math-ext.css">\n'
    s = s.replace("</head>", head_add + "</head>", 1) if "</head>" in s else s.replace("<title>", head_add + "<title>", 1)
    tail = '<div id="toast" role="status" aria-live="polite"></div><div id="tutorHost"></div>\n<script>document.body.setAttribute("data-page","math")</script>\n<script src="../bootstrap.js"></script>\n'
    s = s.replace("</html>", tail + "</html>") if s.rstrip().endswith("</html>") else s + tail
    n = write(PUB / "math722" / "index.html", s)
    ext = merged("math/ext_out_*.json")
    disc = rj(R / "math" / "disc_apps.json", [])
    used = set()
    for v in ext.values():
        v["tools"] = [t for t in (v.get("tools") or []) if t in tools]
        used.update(v["tools"])
    for d in disc:
        d["tools"] = [t for t in d.get("tools", []) if t in tools]
        used.update(d["tools"])
    E = {"f": ext, "d": disc, "tools": {k: tools[k] for k in sorted(used)}}
    n += write(PUB / "math722" / "ext.js", js_assign("window.OSS_MATH_EXT", E))
    print("math722: %d families with extensions · %d labs" % (len(ext), sum(1 for v in ext.values() if v.get("lab"))))
    return n


def checks(apps, X, uc):
    bad = 0
    for a in apps:
        if not re.match(r"^https?://", a["repo"]):
            print("  ✖ bad repo", a["id"], a["repo"])
            bad += 1
        if not a["s"].get("en"):
            print("  ✖ no en text", a["id"])
            bad += 1
    no_zh = [a["id"] for a in apps if not a["s"].get("zh")]
    if no_zh:
        print("  ⚠ %d apps without zh text, e.g. %s" % (len(no_zh), no_zh[:8]))
    no_uc = [r for i, r in enumerate(X["subs"]) if i not in uc and r[1] != FEATURED]
    if no_uc:
        print("  ⚠ %d subcategories without use cases, e.g. %s" % (len(no_uc), [r[1] for r in no_uc[:6]]))
    print("checks:", "OK" if not bad else "%d problems" % bad)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(check="--check" in sys.argv))
