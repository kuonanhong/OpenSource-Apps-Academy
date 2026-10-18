#!/usr/bin/env bash
# 開源應用學院 · Open-Source Apps Academy v2 — maintenance & publishing
# Works with macOS bash 3.2, Linux, Windows Git Bash and WSL.  Viewing the site needs NOTHING:
# just double-click index.html (or public/academy/index.html). Python is optional (3.8+, only for rebuilding).
#
#   bash academy.sh open                       open the academy in your default browser (no server, no Python)
#   bash academy.sh doctor                     check git / gh / Python / Node / Ollama / settings / site files
#   bash academy.sh config                     set / change your GitHub repository, Hugging Face repo, model backup repo
#   bash academy.sh index                      index documents/ for the AI tutor (Python, or a pure-bash fallback)
#   bash academy.sh build                      rebuild data + 5,000 app pages + 84 languages from research/ (Python 3.8+)
#   bash academy.sh refresh-sources            re-download the awesome-* lists → re-import → rebuild (Python 3.8+)
#   bash academy.sh publish [owner/repo]       = bash upload-all.sh: index → build → upload all files → GitHub Pages
#   bash academy.sh pages                      how to turn on GitHub Pages (Deploy from a branch → main → / root)
#   bash academy.sh models [--list | --download ID|all | --verify]   local GGUF weights (curl, resumable, SHA-256)
#   bash academy.sh models-upload              upload models/ → Hugging Face (browser mirror) · GitHub Release · private repo chunks
#   bash academy.sh ai-proxy                   deploy the Cloudflare Worker so every visitor can ask the AI tutor
#   bash academy.sh set-proxy URL              write the Worker URL into config.js (aiProxyUrl)
#   bash academy.sh serve [PORT]               optional: serve on your Wi-Fi so phones/tablets can open it (http://IP:PORT)
#   bash academy.sh backend [PORT]             optional: Python backend (AI key in .env + RAG over documents/)
#   bash academy.sh docker                     optional: Ollama + Open WebUI + Stirling-PDF + n8n sample stack
#   bash academy.sh all                        publish + models-upload            (= bash upload-all.sh)
#
# Your settings are saved in ~/.oss-academy.conf (never uploaded). API keys are NEVER written into the website.
set -eu
( set -o pipefail ) 2>/dev/null && set -o pipefail
ROOT="$(cd "$(dirname "$0")" && pwd -P)"
SITE="$ROOT/public/academy"
CONF="${OSS_ACADEMY_CONF:-$HOME/.oss-academy.conf}"
SITE_REPO=''; BRANCH='main'; HF_REPO=''; HF_PRIVATE='0'; MODELS_REPO=''; RELEASE_TAG='models'; PAGES_URL=''
# shellcheck disable=SC1090
[ -f "$CONF" ] && . "$CONF"
if [ -t 1 ]; then G=$'\033[1;32m'; Y=$'\033[1;33m'; Rd=$'\033[1;31m'; B=$'\033[1m'; N=$'\033[0m'; else G=''; Y=''; Rd=''; B=''; N=''; fi
say(){ printf '%s▶ %s%s\n' "$G" "$*" "$N"; }
warn(){ printf '%s! %s%s\n' "$Y" "$*" "$N" >&2; }
die(){ printf '%s✖ %s%s\n' "$Rd" "$*" "$N" >&2; exit 1; }
have(){ command -v "$1" >/dev/null 2>&1; }

# ---------------------------------------------------------------- Python (optional, 3.8+)
PY=''
find_python(){
  local c
  for c in "${OSS_PYTHON:-}" python3.13 python3.12 python3.11 python3.10 python3.9 python3.8 python3 python \
           /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3 \
           /Library/Frameworks/Python.framework/Versions/Current/bin/python3 \
           "$HOME/.pyenv/shims/python3" "$HOME/miniconda3/bin/python3" "$HOME/anaconda3/bin/python3" py; do
    [ -n "$c" ] || continue
    if have "$c" || [ -x "$c" ]; then
      if "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' >/dev/null 2>&1; then PY="$c"; return 0; fi
    fi
  done
  return 1
}
find_python || true
need_python(){
  [ -n "$PY" ] && return 0
  warn "找不到 Python 3.8+（這個步驟才需要；看網站不需要）/ Python 3.8+ not found (only this step needs it)"
  warn "  macOS: xcode-select --install   或 / or  brew install python   ·   conda: conda create -n academy python=3.12 && conda activate academy"
  warn "  Windows: https://www.python.org/downloads/ (勾選 Add to PATH)   ·   指定路徑 / set a path: OSS_PYTHON=/path/to/python3 bash academy.sh ..."
  return 1
}

save_conf(){
  umask 077
  cat > "$CONF" <<EOF
SITE_REPO='$SITE_REPO'
BRANCH='$BRANCH'
HF_REPO='$HF_REPO'
HF_PRIVATE='$HF_PRIVATE'
MODELS_REPO='$MODELS_REPO'
RELEASE_TAG='$RELEASE_TAG'
PAGES_URL='$PAGES_URL'
EOF
  say "設定已存到 / settings saved: $CONF"
}
repo_slug(){ printf '%s' "$1" | sed -E 's#^(git@github\.com:|ssh://git@github\.com/|https?://(www\.)?github\.com/)##; s#\.git$##; s#/+$##'; }
pages_url_for(){
  local slug owner repo; slug="$(repo_slug "$1")"; owner="${slug%%/*}"; repo="${slug#*/}"
  [ -n "$owner" ] && [ "$owner" != "$slug" ] || { printf ''; return; }
  owner="$(printf '%s' "$owner" | tr 'A-Z' 'a-z')"
  if [ "$(printf '%s' "$repo" | tr 'A-Z' 'a-z')" = "$owner.github.io" ]; then printf 'https://%s.github.io/' "$owner"; else printf 'https://%s.github.io/%s/' "$owner" "$repo"; fi
}
set_config(){  # set_config key 'value'  → edits public/academy/config.js (public, non-secret settings only)
  local f="$SITE/config.js" k="$1" v="$2" ve
  case "$v" in *"'"*|*'\'*) die "invalid value: $v";; esac
  ve="$(printf '%s' "$v" | sed 's/[&|]/\\&/g')"
  sed "s|^\(  $k: \)'[^']*'|\1'$ve'|" "$f" > "$f.tmp" && mv "$f.tmp" "$f"
  grep -q "^  $k: '$v'" "$f" && say "config.js → $k = '$v'" || warn "could not set $k in config.js"
}

# ---------------------------------------------------------------- open / doctor
open_page(){
  local f="$SITE/${1:-index.html}"
  [ -f "$f" ] || die "找不到 $f — 請完整解壓縮 ZIP / please extract the whole ZIP"
  case "$(uname -s 2>/dev/null || echo unknown)" in
    Darwin) open "$f" ;;
    Linux) if grep -qi microsoft /proc/version 2>/dev/null && have wslpath; then explorer.exe "$(wslpath -w "$f")" >/dev/null 2>&1 || true; elif have xdg-open; then xdg-open "$f" >/dev/null 2>&1 & else echo "file://$f"; fi ;;
    MINGW*|MSYS*|CYGWIN*) start "" "$f" 2>/dev/null || cmd.exe /c start "" "$(cygpath -w "$f" 2>/dev/null || echo "$f")" ;;
    *) echo "file://$f" ;;
  esac
  say "已開啟 / opened: $f"
}
doctor(){
  say "bash ${BASH_VERSION:-?} · $(uname -s 2>/dev/null) $(uname -m 2>/dev/null)"
  local n; n="$(ls "$SITE/apps" 2>/dev/null | grep -c '\.html$' || true)"
  [ -f "$SITE/data/index-core.js" ] && say "網站檔案 / site files: $n app pages · $(ls "$SITE/i18n" 2>/dev/null | grep -c '\.js$' || true) language files" || warn "public/academy/data/index-core.js 不存在 — 執行 bash academy.sh build"
  if [ -n "$PY" ]; then say "Python: $("$PY" --version 2>&1) ($PY)"; else warn "Python 3.8+ 未找到（可選：只有 build/index 需要；index 有純 bash 備援）"; fi
  have git && say "git: $(git --version)" || warn "git 未安裝（上傳需要）/ git missing — macOS: xcode-select --install · Windows: https://git-scm.com"
  if have gh; then gh auth status >/dev/null 2>&1 && say "gh: 已登入 / logged in" || warn "gh 已安裝但未登入：gh auth login"; else warn "gh 未安裝（可選，最簡單的登入方式）/ optional: brew install gh"; fi
  if have ssh && ssh -T -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=accept-new git@github.com 2>&1 | grep -qi 'successfully authenticated'; then say "SSH 金鑰可用 / SSH key works"; else warn "SSH 金鑰未設定（沒關係，upload-all.sh 會改用 GitHub CLI 或權杖）"; fi
  have curl && say "curl: ok" || warn "curl 未安裝（下載模型需要）"
  have node && say "node: $(node --version) (ai-proxy 部署用 / for ai-proxy)" || warn "Node.js 未安裝（只有 ai-proxy 需要）/ optional"
  if have curl && curl -fsS -m 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then say "Ollama 運行中 / running :11434"; else warn "Ollama 未運行（可選）/ optional: https://ollama.com  →  OLLAMA_ORIGINS='*' ollama serve"; fi
  ls "$ROOT/models/"*.gguf >/dev/null 2>&1 && say "本地模型 / local weights: $(cd "$ROOT/models" && ls *.gguf | tr '\n' ' ')" || say "models/ 沒有權重（可選）: bash academy.sh models --download qwen3-06b"
  say "教材 / documents: $(find "$ROOT/documents" -type f ! -name '.*' 2>/dev/null | grep -vc '/private/' || true) files"
  [ -n "$SITE_REPO" ] && say "SITE_REPO=$SITE_REPO → ${PAGES_URL:-$(pages_url_for "$SITE_REPO")}" || warn "尚未設定上傳目標：bash upload-all.sh 帳號/倉庫名"
  if [ -d "$ROOT/.git" ] && have git; then say "git remote: $(git -C "$ROOT" remote get-url origin 2>/dev/null || echo none) · branch $(git -C "$ROOT" symbolic-ref --short HEAD 2>/dev/null || echo -)"; fi
  local big; big="$(find "$ROOT" -type f -size +95M ! -path '*/.git/*' ! -path '*/models/*' ! -path '*/.sync/*' 2>/dev/null | head -5)"
  [ -z "$big" ] || warn "超過 95 MB 的檔案（GitHub 不接受）/ files over 95 MB: $big"
  grep -q "aiProxyUrl: ''" "$SITE/config.js" && say "AI 師傅：訪客自備金鑰／本機 Ollama／瀏覽器模型（站長代理未設定：bash academy.sh ai-proxy）" || say "AI 師傅站長代理 / owner proxy: $(grep "aiProxyUrl:" "$SITE/config.js" | sed "s/.*aiProxyUrl: //")"
  say "檢查完成 / doctor finished"
}

# ---------------------------------------------------------------- config
config(){  # set / change the GitHub repository (same clean-up rules as upload-all.sh), plus optional model targets
  local v
  echo "${B}目前設定 / current settings${N} ($CONF)"
  echo "  SITE_REPO=$SITE_REPO  BRANCH=$BRANCH  HF_REPO=$HF_REPO  MODELS_REPO=$MODELS_REPO  RELEASE_TAG=$RELEASE_TAG"
  printf '%s\n' "GitHub 倉庫（帳號/倉庫名，例 kuonanhong/OpenSource-Apps-Academy）/ repository (owner/repo):"
  read -e -r -p "> " v || v=''
  [ -n "$v" ] && SITE_REPO="$v"
  printf 'Hugging Face 模型倉庫（可選）/ HF model repo, e.g. you/oss-academy-models [%s]: ' "$HF_REPO"; read -e -r v || v=''; [ -n "$v" ] && HF_REPO="$(printf '%s' "$v" | tr -d '[:space:][:cntrl:]')"
  printf '私人模型備份倉庫（可選）/ private git repo for weight chunks [%s]: ' "$MODELS_REPO"; read -e -r v || v=''; [ -n "$v" ] && MODELS_REPO="$(printf '%s' "$v" | tr -d '[:space:][:cntrl:]')"
  save_conf
  # upload-all.sh normalises the repository name, checks it on GitHub and stores the clean form
  OSS_CONFIG_ONLY=1 bash "$ROOT/upload-all.sh" "$SITE_REPO" --config-only
}

# ---------------------------------------------------------------- build / index
build(){
  need_python || { warn "略過 build：ZIP 內已附預先建好的網站 / skipped: the ZIP already contains the built site"; return 0; }
  say "重建網站資料 / building data, app pages and languages…"
  "$PY" -I "$ROOT/tools/build.py" --check
}
index_bash(){  # pure-bash/awk fallback: md/txt/csv/json/html → data/knowledge.js
  local out="$SITE/data/knowledge.js" list; list="$(mktemp 2>/dev/null || echo "/tmp/oss-index-$$")"
  find "$ROOT/documents" -type f \( -name '*.md' -o -name '*.markdown' -o -name '*.txt' -o -name '*.csv' -o -name '*.json' -o -name '*.html' -o -name '*.htm' \) ! -name '.*' 2>/dev/null | grep -v '/private/' | sort > "$list" || true
  awk -v root="$ROOT/" -v LIST="$list" '
    function esc(s){ gsub(/\\/, "\\\\", s); gsub(/"/, "\\\"", s); gsub(/[[:cntrl:]]/, " ", s); return s }
    function flush(){ if (buf != "") { printf "%s{\"f\":\"%s\",\"t\":\"%s\",\"c\":%d,\"x\":\"%s\"}", (n++ ? "," : ""), esc(rel), esc(title), c++, buf; buf = "" } }
    BEGIN {
      printf "/* generated by academy.sh index (bash fallback) */\nwindow.OSS_KNOWLEDGE={\"docs\":["
      while ((getline f < LIST) > 0) {
        rel = f; sub(root, "", rel); title = rel; sub(/.*\//, "", title); sub(/\.[^.]*$/, "", title); c = 0; buf = ""
        while ((getline line < f) > 0) { if (f ~ /\.html?$/) gsub(/<[^>]*>/, " ", line); line = esc(line); if (length(buf) + length(line) > 900) flush(); buf = buf (buf == "" ? "" : "\\n") line }
        close(f); flush()
      }
      printf "],\"n\":%d};\n", n
    }' > "$out.tmp" && mv "$out.tmp" "$out"
  rm -f "$list"
  say "knowledge.js（bash 備援）: $(grep -o '"c":' "$out" | wc -l | tr -d ' ') passages · docx/pptx/xlsx/pdf 需要 Python"
}
refresh_sources(){  # re-download the open-source lists and re-import them (then rebuild)
  have git || die "需要 git"; need_python || return 1
  mkdir -p "$ROOT/sources"; local r d
  for r in awesome-selfhosted/awesome-selfhosted-data serhii-londar/open-source-mac-os-apps offa/android-foss agarrharr/awesome-cli-apps \
           punkpeye/awesome-mcp-servers e2b-dev/awesome-ai-agents vinta/awesome-python Shubhamsaboo/awesome-llm-apps; do
    d="$ROOT/sources/$(printf '%s' "$r" | tr '/' '_')"
    if [ -d "$d/.git" ]; then git -C "$d" pull -q --depth 1 2>/dev/null && say "updated $r" || warn "could not update $r"
    else git clone -q --depth 1 "https://github.com/$r.git" "$d" && say "cloned $r" || warn "could not clone $r"; fi
  done
  "$PY" -I "$ROOT/tools/import-sources.py" && build
}
index(){
  mkdir -p "$ROOT/documents"
  if [ -n "$PY" ]; then "$PY" -I "$ROOT/tools/index-docs.py" ${1+"$@"}; else warn "沒有 Python：改用 bash 備援（只處理 md/txt/csv/json/html）"; index_bash; fi
}

# ---------------------------------------------------------------- models (no Python needed)
sha256(){ if have shasum; then shasum -a 256 "$1" | awk '{print $1}'; elif have sha256sum; then sha256sum "$1" | awk '{print $1}'; else openssl dgst -sha256 "$1" | awk '{print $NF}'; fi; }
models(){
  local mode="${1:---list}" want="${2:-}" id file bytes sum url label ok=0
  mkdir -p "$ROOT/models"
  case "$mode" in
    --list|-l|list)
      while IFS=$'\t' read -r id file bytes sum url label; do case "$id" in ''|\#*) continue ;; esac
        if [ -f "$ROOT/models/$file" ]; then m='✓'; else m='·'; fi; printf '  %s %-11s %6s MB  %s\n' "$m" "$id" "$((bytes / 1000000))" "$label"; done < "$ROOT/tools/models.tsv"
      echo "  下載 / download: bash academy.sh models --download qwen3-06b   (或 all)" ;;
    --download|-d|download)
      [ -n "$want" ] || die "請指定模型 id / give a model id (bash academy.sh models --list)"
      have curl || die "需要 curl / curl required"
      while IFS=$'\t' read -r id file bytes sum url label; do case "$id" in ''|\#*) continue ;; esac
        [ "$want" = all ] || [ "$want" = "$id" ] || continue; ok=1
        local dst="$ROOT/models/$file"
        if [ -f "$dst" ] && [ "$(sha256 "$dst")" = "$sum" ]; then say "$id 已存在且驗證通過 / present & verified"; continue; fi
        say "下載 / downloading $id ($((bytes / 1000000)) MB, resumable) …"
        curl -fL --retry 3 -C - -o "$dst.part" "$url" || die "下載失敗，再執行一次會續傳 / download failed — re-run to resume"
        [ "$(sha256 "$dst.part")" = "$sum" ] || { rm -f "$dst.part"; die "SHA-256 不符，已刪除 / checksum mismatch"; }
        mv "$dst.part" "$dst"; say "✓ $id → models/$file"
      done < "$ROOT/tools/models.tsv"
      [ "$ok" = 1 ] || die "找不到模型 / unknown model: $want" ;;
    --verify|verify)
      for f in "$ROOT/models/"*; do [ -f "$f" ] || continue; printf '  %s  %s\n' "$(sha256 "$f")" "$(basename "$f")"; done ;;
    *) die "用法 / usage: bash academy.sh models [--list | --download ID|all | --verify]" ;;
  esac
}
model_files(){ find "$ROOT/models" -maxdepth 1 -type f \( -name '*.gguf' -o -name '*.onnx' -o -name '*.safetensors' -o -name '*.bin' -o -name '*.task' -o -name '*.tflite' \) 2>/dev/null | sort; }
models_upload(){
  local files; files="$(model_files)"
  [ -n "$files" ] || { say "models/ 沒有權重需要上傳 / no weights in models/"; return 0; }
  local did=0
  # 1) Hugging Face — public model repos can be loaded by browsers directly (CORS), so the site can use them as a mirror
  if [ -n "$HF_REPO" ]; then
    local hfcli=''; have hf && hfcli=hf; [ -z "$hfcli" ] && have huggingface-cli && hfcli=huggingface-cli
    if [ -n "$hfcli" ]; then
      say "上傳到 Hugging Face / uploading to huggingface.co/$HF_REPO (只傳變更 / changed files only)"
      local priv=''; [ "$HF_PRIVATE" = 1 ] && priv='--private'
      # shellcheck disable=SC2086
      "$hfcli" upload "$HF_REPO" "$ROOT/models" . --repo-type model $priv --include '*.gguf' '*.onnx' '*.safetensors' '*.bin' '*.task' '*.tflite' '*.json' --commit-message "academy models $(date +%F)" && did=1
      [ "$HF_PRIVATE" = 1 ] || { set_config modelMirror "https://huggingface.co/$HF_REPO/resolve/main/"; }
    else warn "需要 Hugging Face CLI：pip install -U huggingface_hub，然後 hf auth login（或 huggingface-cli login）"; fi
  fi
  # 2) GitHub Release on your site repository (each file ≤ 2 GB; good for backups / downloads)
  if [ -n "$SITE_REPO" ] && have gh && gh auth status >/dev/null 2>&1; then
    local slug; slug="$(repo_slug "$SITE_REPO")"
    gh release view "$RELEASE_TAG" -R "$slug" >/dev/null 2>&1 || gh release create "$RELEASE_TAG" -R "$slug" -t "Model weights" -n "Local model weights for 開源應用學院 (uploaded by academy.sh). Restore: download into models/." >/dev/null
    say "上傳到 GitHub Release / uploading to $slug release '$RELEASE_TAG'"
    # shellcheck disable=SC2086
    echo "$files" | while IFS= read -r f; do [ -n "$f" ] || continue; local s; s=$(wc -c < "$f" | tr -d ' '); if [ "$s" -gt 2000000000 ]; then warn "略過（超過 2 GB）/ skip >2 GB: $(basename "$f")"; else gh release upload "$RELEASE_TAG" "$f" -R "$slug" --clobber && echo "  + $(basename "$f")"; fi; done
    did=1
  fi
  # 3) Private git repository with 40 MiB chunks (works with any git host, no LFS needed)
  if [ -n "$MODELS_REPO" ]; then
    have git || die "需要 git"
    local work="$ROOT/.sync/models"; mkdir -p "$ROOT/.sync"
    if [ ! -d "$work/.git" ]; then git clone -q --depth 1 "$MODELS_REPO" "$work" 2>/dev/null || { mkdir -p "$work"; git -C "$work" init -q; git -C "$work" checkout -q -b "$BRANCH" 2>/dev/null || true; git -C "$work" remote add origin "$MODELS_REPO"; }; fi
    mkdir -p "$work/weights"; local man="$work/weights/MANIFEST.tsv"; touch "$man"
    echo "$files" | while IFS= read -r f; do
      [ -n "$f" ] || continue; local name sum; name="$(basename "$f")"; sum="$(sha256 "$f")"
      if grep -q "^$name	$sum	" "$man" 2>/dev/null; then echo "  = $name (unchanged)"; continue; fi
      rm -f "$work/weights/$name".part-*; split -b 40m -a 3 "$f" "$work/weights/$name.part-"
      grep -v "^$name	" "$man" > "$man.tmp" 2>/dev/null || true; printf '%s\t%s\t%s\n' "$name" "$sum" "$(wc -c < "$f" | tr -d ' ')" >> "$man.tmp"; mv "$man.tmp" "$man"
      echo "  + $name → $(ls "$work/weights/$name".part-* | wc -l | tr -d ' ') chunks"
    done
    cat > "$work/weights/RESTORE.sh" <<'EOS'
#!/usr/bin/env bash
# Rebuild the weights from their 40 MiB chunks:  bash RESTORE.sh [output-dir]
set -eu; cd "$(dirname "$0")"; out="${1:-../../models}"; mkdir -p "$out"
while IFS=$'\t' read -r name sum bytes; do [ -n "$name" ] || continue; cat "$name".part-* > "$out/$name"
  got=$( (shasum -a 256 "$out/$name" 2>/dev/null || sha256sum "$out/$name") | awk '{print $1}'); [ "$got" = "$sum" ] && echo "✓ $name" || echo "✖ $name checksum mismatch"; done < MANIFEST.tsv
EOS
    ( cd "$work" && git add -A && if git diff --cached --quiet; then say "模型備份沒有變更 / no new chunks"; else git -c user.name="${GIT_AUTHOR_NAME:-academy}" -c user.email="${GIT_AUTHOR_EMAIL:-academy@localhost}" commit -q -m "weights $(date +%F)" && git push -q -u origin "$(git symbolic-ref --short HEAD 2>/dev/null || echo "$BRANCH")" && say "模型分片已上傳 / chunks pushed to $MODELS_REPO"; fi )
    did=1
  fi
  [ "$did" = 1 ] || warn "尚未設定模型上傳目標（HF_REPO / gh 登入 / MODELS_REPO）：bash academy.sh config"
}

# ---------------------------------------------------------------- publish to GitHub (+ Pages) → upload-all.sh
publish(){ exec bash "$ROOT/upload-all.sh" ${1+"$@"}; }
pages(){
  local slug; slug="$(printf '%s' "$SITE_REPO" | sed -E 's#^.*github\.com?[:/]*##; s#\.git$##')"
  echo "  1. 打開 / open  https://github.com/${slug:-<帳號>/<倉庫>}/settings/pages"
  echo "  2. Source: ${B}Deploy from a branch${N}   3. Branch: ${B}$BRANCH${N} · ${B}/ (root)${N} → ${B}Save${N}"
  echo "  （或 / or: gh auth login 之後執行 bash upload-all.sh，會自動設定 / sets it automatically）"
}

# ---------------------------------------------------------------- AI proxy (Cloudflare Worker)
ai_proxy(){
  local dir="$ROOT/tools/cloudflare-worker"
  if ! have npx; then
    warn "沒有 Node.js：可用網頁手動部署 / no Node.js — deploy by hand:"
    echo "  1. https://dash.cloudflare.com → Workers & Pages → Create → Worker → Edit code，貼上 tools/cloudflare-worker/ai-proxy.js → Deploy"
    echo "  2. Settings → Variables and Secrets → 新增 Secret：GEMINI_API_KEY（或 ANTHROPIC_API_KEY / OPENAI_API_KEY）"
    echo "  3. bash academy.sh set-proxy https://oss-academy-ai.<你的子網域>.workers.dev   然後 bash upload-all.sh"
    return 0
  fi
  cd "$dir"
  npx --yes wrangler@4 whoami >/dev/null 2>&1 || npx --yes wrangler@4 login
  local origins="*"; [ -n "$SITE_REPO" ] && origins="$(pages_url_for "$SITE_REPO" | sed -E 's#^(https://[^/]+).*#\1#'),null"
  sed "s|^ALLOWED_ORIGINS = .*|ALLOWED_ORIGINS = \"$origins\"|" wrangler.toml > wrangler.toml.tmp && mv wrangler.toml.tmp wrangler.toml
  npx --yes wrangler@4 deploy
  echo "選擇金鑰 / which key: 1) GEMINI_API_KEY (免費額度 / free tier)  2) ANTHROPIC_API_KEY  3) OPENAI_API_KEY"
  local c k; read -r c || true; case "${c:-1}" in 2) k=ANTHROPIC_API_KEY;; 3) k=OPENAI_API_KEY;; *) k=GEMINI_API_KEY;; esac
  npx --yes wrangler@4 secret put "$k"
  printf 'Worker 網址 / Worker URL (https://oss-academy-ai.<you>.workers.dev): '; local u; read -r u || true
  [ -n "${u:-}" ] && set_config aiProxyUrl "${u%/}" && say "完成：執行 bash upload-all.sh 讓網站使用它 / now run bash upload-all.sh"
}

# ---------------------------------------------------------------- optional local servers
lan_ip(){ (ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null || echo 127.0.0.1) | awk '{print $1}'; }
serve(){
  local port="${1:-8020}"; say "手機／平板（同一 Wi-Fi）/ phones & tablets on the same Wi-Fi: http://$(lan_ip):$port   ·   本機 / this computer: http://127.0.0.1:$port   (Ctrl+C 結束)"
  if [ -n "$PY" ]; then exec "$PY" -m http.server "$port" --bind 0.0.0.0 --directory "$SITE"
  elif have php; then exec php -S "0.0.0.0:$port" -t "$SITE"
  elif have ruby; then cd "$SITE" && exec ruby -run -e httpd . -p "$port" -b 0.0.0.0
  elif have npx; then exec npx --yes serve@14 -l "$port" "$SITE"
  else die "需要 Python、PHP、Ruby 或 Node 其中之一；或直接雙擊 index.html / need one of python, php, ruby, node — or just double-click index.html"; fi
}
backend(){ need_python || exit 1; exec "$PY" "$ROOT/server/server.py" --port "${1:-8020}"; }
docker_stack(){ have docker || die "Docker 未安裝 / Docker missing"; (cd "$ROOT" && docker compose up -d) && say "Ollama :11434 · Open WebUI :3000 · Stirling-PDF :8080 · n8n :5678"; }

cmd="${1:-help}"; [ $# -gt 0 ] && shift
case "$cmd" in
  open) open_page ${1+"$@"} ;;
  doctor) doctor ;;
  config) config ;;
  build) build ;;
  index) index ${1+"$@"} ;;
  refresh-sources) refresh_sources ;;
  publish|upload) publish ${1+"$@"} ;;
  pages) pages ;;
  models) models ${1+"$@"} ;;
  models-upload) models_upload ;;
  ai-proxy) ai_proxy ;;
  set-proxy) [ -n "${1:-}" ] || die "用法 / usage: bash academy.sh set-proxy https://…workers.dev"; set_config aiProxyUrl "${1%/}" ;;
  serve) serve ${1+"$@"} ;;
  backend) backend ${1+"$@"} ;;
  docker) docker_stack ;;
  all) publish --models ${1+"$@"} ;;
  help|-h|--help|*) sed -n '2,23p' "$0" | sed 's/^# \{0,1\}//' ;;
esac
