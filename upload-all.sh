#!/usr/bin/env bash
# 一鍵上傳 / One-click upload — 開源應用學院 Open-Source Apps Academy (v2.1)
#
#   bash upload-all.sh                                   # first time it asks for your repository once
#   bash upload-all.sh kuonanhong/OpenSource-Apps-Academy # or give it directly (any form works, see below)
#   bash upload-all.sh --models                          # also upload models/ (Hugging Face / GitHub Release)
#   bash upload-all.sh --ssh | --https                   # force a login method (default: automatic)
#   bash upload-all.sh --no-build                        # skip the optional rebuild
#
# The repository may be typed as  owner/repo · https://github.com/owner/repo(.git) · git@github.com:owner/repo.git
# (spaces, arrow-key codes and other typing slips are cleaned up automatically).
#
# What it does:
#   1. index documents/ for the AI tutor · 2. rebuild if Python 3.8+ is present (optional, the site is prebuilt)
#   3. check the repository exists · 4. log in to GitHub automatically (GitHub CLI → SSH key → personal access token)
#   5. upload ALL local files except models/, .env, documents/private/ (git sends only what changed)
#   6. turn on GitHub Pages: Deploy from a branch → main → / (root)   · 7. wait until the site is online
# Works with macOS bash 3.2, Linux, Windows Git Bash and WSL. Settings are kept in ~/.oss-academy.conf.
set -u
( set -o pipefail ) 2>/dev/null && set -o pipefail
ROOT="$(cd "$(dirname "$0")" && pwd -P)"
SITE="$ROOT/public/academy"
CONF="${OSS_ACADEMY_CONF:-$HOME/.oss-academy.conf}"
SITE_REPO=''; BRANCH='main'; HF_REPO=''; HF_PRIVATE='0'; MODELS_REPO=''; RELEASE_TAG='models'; PAGES_URL=''; AUTH=''
# shellcheck disable=SC1090
[ -f "$CONF" ] && . "$CONF" 2>/dev/null
if [ -t 1 ]; then G=$'\033[1;32m'; Y=$'\033[1;33m'; Rd=$'\033[1;31m'; B=$'\033[1m'; C=$'\033[36m'; N=$'\033[0m'; else G=''; Y=''; Rd=''; B=''; C=''; N=''; fi
say(){ printf '%s▶ %s%s\n' "$G" "$*" "$N"; }
warn(){ printf '%s! %s%s\n' "$Y" "$*" "$N" >&2; }
die(){ printf '%s✖ %s%s\n' "$Rd" "$*" "$N" >&2; exit 1; }
step(){ printf '\n%s[%s] %s%s\n' "$B" "$1" "$2" "$N"; }
have(){ command -v "$1" >/dev/null 2>&1; }

# ---------------------------------------------------------------- arguments
ARG_REPO=''; WANT_MODELS=0; NO_BUILD=0; FORCE_AUTH=''; CONFIG_ONLY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --models) WANT_MODELS=1 ;;
    --no-build) NO_BUILD=1 ;;
    --config-only) CONFIG_ONLY=1 ;;
    --ssh) FORCE_AUTH=ssh ;;
    --https) FORCE_AUTH=https ;;
    --branch) shift; BRANCH="${1:-main}" ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) ARG_REPO="$1" ;;
  esac
  shift
done

# ---------------------------------------------------------------- repository name: clean up anything the user typed
normalize_repo(){  # prints owner/repo, or nothing when it cannot be understood
  local s
  s="$(printf '%s' "$1" | LC_ALL=C sed -e $'s/\033\\[[0-9;?]*[A-Za-z~]//g' -e $'s/\033O[A-Za-z]//g' -e $'s/\033[A-Za-z]//g' | LC_ALL=C tr -d '[:cntrl:][:space:]' | tr -d "'\"<>")"
  s="${s%/}"; s="${s%.git}"; s="${s%/}"
  s="$(printf '%s' "$s" | sed -E 's#^.*github\.com?[:/]*##; s#^(ssh|https?|git)://##; s#^[^/]*@[^:/]*:##; s#^.*:##')"
  s="$(printf '%s' "$s" | awk -F/ 'NF>=2 {print $1 "/" $2}')"
  s="${s%.git}"
  case "${s%%/*}" in you|YOU|owner|OWNER|username|USER|user) s='' ;; esac
  if printf '%s' "$s" | grep -Eq '^[A-Za-z0-9]([A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}$'; then printf '%s' "$s"; fi
}
ask_repo(){
  local v slug
  while :; do
    printf '%s\n' "${B}你的 GitHub 倉庫是？/ Your GitHub repository?${N}  例 / e.g.  ${C}kuonanhong/OpenSource-Apps-Academy${N}" >&2
    printf '%s\n' "  （也可以貼上 https://github.com/… 或 git@github.com:… 網址 / a full URL also works）" >&2
    if [ -t 0 ]; then read -e -r -p "> " v || v=''; else read -r v || v=''; fi
    slug="$(normalize_repo "$v")"
    [ -n "$slug" ] && { printf '%s' "$slug"; return 0; }
    warn "看不懂這個名稱，請輸入「帳號/倉庫名」/ please type owner/repo"
    [ -t 0 ] || return 1
  done
}
SLUG=''
[ -n "$ARG_REPO" ] && SLUG="$(normalize_repo "$ARG_REPO")"
[ -n "$ARG_REPO" ] && [ -z "$SLUG" ] && die "看不懂倉庫名稱 / cannot understand repository: $ARG_REPO（請用 帳號/倉庫名）"
[ -z "$SLUG" ] && [ -n "$SITE_REPO" ] && SLUG="$(normalize_repo "$SITE_REPO")"
[ -z "$SLUG" ] && SLUG="$(ask_repo)"
[ -n "$SLUG" ] || die "沒有倉庫名稱 / no repository"
OWNER="${SLUG%%/*}"; REPO="${SLUG#*/}"
owner_lc="$(printf '%s' "$OWNER" | tr 'A-Z' 'a-z')"
if [ "$(printf '%s' "$REPO" | tr 'A-Z' 'a-z')" = "$owner_lc.github.io" ]; then PAGES_URL="https://$owner_lc.github.io/"; else PAGES_URL="https://$owner_lc.github.io/$REPO/"; fi
HTTPS_URL="https://github.com/$SLUG.git"; SSH_URL="git@github.com:$SLUG.git"
[ -n "${OSS_TEST_REMOTE:-}" ] && { HTTPS_URL="$OSS_TEST_REMOTE"; SSH_URL="$OSS_TEST_REMOTE"; }   # for automated tests only

save_conf(){
  umask 077
  cat > "$CONF" <<EOF
SITE_REPO='$SLUG'
BRANCH='$BRANCH'
HF_REPO='$HF_REPO'
HF_PRIVATE='$HF_PRIVATE'
MODELS_REPO='$MODELS_REPO'
RELEASE_TAG='$RELEASE_TAG'
PAGES_URL='$PAGES_URL'
AUTH='$AUTH'
EOF
}
set_config(){  # public, non-secret values in public/academy/config.js
  local f="$SITE/config.js" k="$1" v="$2" ve
  [ -f "$f" ] || return 0
  case "$v" in *"'"*|*'\'*) return 0 ;; esac
  ve="$(printf '%s' "$v" | sed 's/[&|]/\\&/g')"
  sed "s|^\(  $k: \)'[^']*'|\1'$ve'|" "$f" > "$f.tmp" && mv "$f.tmp" "$f"
}

printf '%s\n' "${B}開源應用學院 · 一鍵上傳 / one-click upload${N}"
printf '  倉庫 / repository : %s\n  網址 / site       : %s\n' "${C}https://github.com/$SLUG${N}" "${C}$PAGES_URL${N}"
have git || die "需要 git / git is required — macOS: xcode-select --install · Windows: https://git-scm.com/download/win"
[ -f "$SITE/index.html" ] || die "找不到 public/academy/index.html — 請在解壓後的資料夾內執行 / run this inside the extracted folder"
save_conf; set_config siteRepo "https://github.com/$SLUG"
if [ "$CONFIG_ONLY" = 1 ]; then
  if GIT_TERMINAL_PROMPT=0 git ls-remote "$HTTPS_URL" >/dev/null 2>&1; then say "倉庫存在 / repository found"; else warn "GitHub 上暫時找不到 https://github.com/$SLUG（請建立 Public 倉庫，或稍後再試）"; fi
  say "設定已存到 / saved: $CONF — 上傳請執行 / to upload run: bash upload-all.sh"; exit 0
fi

# ---------------------------------------------------------------- 1–2 documents + optional rebuild
PY=''
for c in "${OSS_PYTHON:-}" python3.13 python3.12 python3.11 python3.10 python3.9 python3.8 python3 python /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3 py; do
  [ -n "$c" ] || continue
  if { have "$c" || [ -x "$c" ]; } && "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' >/dev/null 2>&1; then PY="$c"; break; fi
done
step 1/7 "整理教材給 AI 師傅 / indexing documents/"
if [ -f "$ROOT/academy.sh" ]; then OSS_PYTHON="$PY" bash "$ROOT/academy.sh" index || warn "教材索引略過 / indexing skipped"; else warn "academy.sh 不在，略過 / skipped"; fi
step 2/7 "重建網站（可選）/ optional rebuild"
if [ "$NO_BUILD" = 1 ]; then say "略過 / skipped (--no-build)"
elif [ -n "$PY" ] && [ -f "$ROOT/tools/build.py" ]; then "$PY" -I "$ROOT/tools/build.py" --check || warn "重建失敗，改用 ZIP 內建好的網站 / build failed — using the prebuilt site"
else say "沒有 Python 3.8+：直接使用 ZIP 內建好的網站（不影響上傳）/ no Python — using the prebuilt site"; fi

# GitHub Pages (Deploy from a branch) serves the repository root: index.html there redirects to public/academy/.
touch "$ROOT/.nojekyll" "$SITE/.nojekyll"
if [ -f "$ROOT/.github/workflows/pages.yml" ]; then   # not needed with branch deploy; avoids token "workflow" scope errors
  mkdir -p "$ROOT/tools/github-actions" && mv "$ROOT/.github/workflows/pages.yml" "$ROOT/tools/github-actions/pages.yml"
  rmdir "$ROOT/.github/workflows" "$ROOT/.github" 2>/dev/null || true
fi
if [ ! -f "$ROOT/.gitignore" ]; then printf '%s\n' '.env' 'models/' '*.part' '.sync/' 'documents/private/' '__pycache__/' '.DS_Store' 'sources' > "$ROOT/.gitignore"; fi
for p in 'models/' '.env' 'documents/private/' '.sync/' '__pycache__/' '.DS_Store'; do grep -qxF "$p" "$ROOT/.gitignore" || echo "$p" >> "$ROOT/.gitignore"; done
{ echo "${PAGES_URL}public/academy/index.html"; echo "${PAGES_URL}public/academy/math722/index.html"; ls "$SITE/apps" 2>/dev/null | grep '\.html$' | sed "s#^#${PAGES_URL}public/academy/apps/#"; } > "$SITE/sitemap.txt"
printf 'User-agent: *\nAllow: /\nSitemap: %spublic/academy/sitemap.txt\n' "$PAGES_URL" > "$ROOT/robots.txt"

# ---------------------------------------------------------------- 3 the repository must exist
step 3/7 "檢查 GitHub 倉庫 / checking the repository"
lsr="$(GIT_TERMINAL_PROMPT=0 git ls-remote "$HTTPS_URL" 2>&1)"; lsr_rc=$?
if [ $lsr_rc -ne 0 ]; then
  if printf '%s' "$lsr" | grep -qiE 'not found|does not exist|Authentication failed|could not read Username'; then
    warn "找不到公開倉庫 https://github.com/$SLUG（或它是 Private）/ repository not found (or private)"
    if have gh && gh auth status -h github.com >/dev/null 2>&1; then
      printf '要現在幫你建立公開倉庫 %s 嗎？/ create it now? [Y/n] ' "$SLUG"; read -r a || a=''
      case "${a:-y}" in [Yy]*) gh repo create "$SLUG" --public -y >/dev/null 2>&1 || gh repo create "$SLUG" --public >/dev/null && say "已建立 / created https://github.com/$SLUG" ;; esac
    else
      warn "請先到 https://github.com/new 建立 Public 倉庫「$REPO」（不要勾 README），或確認名稱拼字 / create it first"
      warn "若倉庫是 Private，免費帳號無法使用 GitHub Pages，請改成 Public（Settings → General → Danger Zone → Change visibility）"
    fi
  else warn "暫時連不到 GitHub（網路？）/ cannot reach GitHub: $(printf '%s' "$lsr" | head -2)"; fi
else say "倉庫存在 / repository found"; fi
remote_empty=0; [ $lsr_rc -eq 0 ] && [ -z "$(printf '%s' "$lsr" | grep 'refs/heads/')" ] && remote_empty=1

# ---------------------------------------------------------------- 4 login method
step 4/7 "登入 GitHub / signing in"
ssh_ok(){ have ssh && ssh -T -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new git@github.com 2>&1 | grep -qi 'successfully authenticated'; }
gh_ok(){ have gh && gh auth status -h github.com >/dev/null 2>&1; }
use_https_gh(){ gh auth setup-git -h github.com >/dev/null 2>&1; AUTH=gh; URL="$HTTPS_URL"; say "使用 GitHub CLI 登入（HTTPS）/ using GitHub CLI"; }
URL=''
if [ "$FORCE_AUTH" = ssh ]; then AUTH=ssh; URL="$SSH_URL"
elif [ "$FORCE_AUTH" = https ]; then AUTH=https; URL="$HTTPS_URL"
elif gh_ok; then use_https_gh
elif ssh_ok; then AUTH=ssh; URL="$SSH_URL"; say "使用 SSH 金鑰 / using your SSH key"
else
  if ! have gh && have brew && [ -t 0 ]; then
    printf '建議安裝 GitHub CLI 來登入（只需一次）。現在用 Homebrew 安裝嗎？/ install GitHub CLI with Homebrew now? [Y/n] '; read -r a || a=''
    case "${a:-y}" in [Yy]*) brew install gh || true ;; esac
  fi
  if have gh && [ -t 0 ]; then
    say "開啟瀏覽器登入 GitHub（複製畫面上的一次性代碼貼到網頁）/ a browser window will ask you to sign in"
    gh auth login -h github.com -p https -w && use_https_gh || true
  fi
  if [ -z "$URL" ]; then
    AUTH=https; URL="$HTTPS_URL"
    warn "改用 HTTPS + 個人存取權杖（Personal access token）。待會 git 會問："
    printf '    Username: %s\n    Password: %s\n' "${C}$OWNER${N}" "${C}貼上權杖（不是 GitHub 密碼）/ paste a token, not your password${N}"
    printf '  建立權杖 / create a token: %s\n' "${C}https://github.com/settings/tokens/new?scopes=repo&description=OSS-Academy-upload${N}"
    printf '  （勾選 repo → Generate token → 複製；Mac 會記在鑰匙圈，下次不用再輸入）\n'
  fi
fi
save_conf

# ---------------------------------------------------------------- 5 upload every local file (git sends only differences)
step 5/7 "上傳所有本地檔案 / uploading all local files"
cd "$ROOT" || die "cannot cd $ROOT"
big="$(find . -type f -size +95M ! -path './.git/*' ! -path './models/*' ! -path './.sync/*' 2>/dev/null | head -5)"
[ -z "$big" ] || die "這些檔案超過 95 MB（GitHub 不接受），請移到 models/ 或 Hugging Face / too large: $big"
leak="$(grep -RIlE --exclude-dir=vendor --exclude-dir=.git --exclude-dir=models --exclude-dir=private --exclude-dir=sources --exclude=.env --exclude=.env.example "(AIza[0-9A-Za-z_-]{35}|sk-ant-[0-9A-Za-z_-]{20,}|sk-proj-[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{40,}|hf_[0-9A-Za-z]{30,})" public documents tools server 2>/dev/null | head -5)"
[ -z "$leak" ] || die "這些檔案裡好像有 API 金鑰／權杖，為了安全先停止上傳，請刪掉金鑰再試 / possible API keys found — remove them first: $leak"
if [ ! -d .git ]; then git init -q && say "已建立本地 git 倉庫 / git initialised"; fi
git symbolic-ref HEAD "refs/heads/$BRANCH" 2>/dev/null || true
git config core.quotepath false; git config http.postBuffer 524288000; git config core.autocrlf false 2>/dev/null || true
if git remote get-url origin >/dev/null 2>&1; then git remote set-url origin "$URL"; else git remote add origin "$URL"; fi
NAME="$(git config user.name 2>/dev/null || true)"; MAIL="$(git config user.email 2>/dev/null || true)"
[ -n "$NAME" ] || NAME="$OWNER"; [ -n "$MAIL" ] || MAIL="$OWNER@users.noreply.github.com"
commit(){ git -c user.name="$NAME" -c user.email="$MAIL" commit -q -m "$1"; }
if [ "$remote_empty" = 1 ] && git rev-parse HEAD >/dev/null 2>&1; then
  # nothing was ever uploaded: publish one clean commit (drops earlier local attempts)
  git checkout -q --orphan oss-upload-tmp && git add -A && commit "開源應用學院 · first upload $(date '+%Y-%m-%d %H:%M')" \
    && { git branch -D "$BRANCH" >/dev/null 2>&1 || true; git branch -m "$BRANCH"; } && say "已整理成一次乾淨的提交 / prepared one clean commit"
else
  git add -A
  if git rev-parse HEAD >/dev/null 2>&1 && git diff --cached --quiet; then say "沒有新的變更 / nothing new to commit"
  else commit "academy update $(date '+%Y-%m-%d %H:%M')" && say "已提交 / committed: $(git show --stat --format= HEAD | tail -1)"; fi
fi
git symbolic-ref HEAD "refs/heads/$BRANCH" 2>/dev/null || true
say "推送中，第一次約 40–100 MB，請稍候 / pushing (first time 40–100 MB)…"
push_log="$(mktemp 2>/dev/null || echo /tmp/oss-push-$$)"
try_push(){ git push -u origin "$BRANCH" 2>&1 | tee "$push_log"; return "${PIPESTATUS[0]}"; }
ok=0
for attempt in 1 2 3; do
  if try_push; then ok=1; break; fi
  log="$(cat "$push_log")"
  if printf '%s' "$log" | grep -qiE 'rejected|fetch first|non-fast-forward'; then
    warn "遠端有你在網頁上建立的檔案，先合併 / merging files created on the website"
    git -c user.name="$NAME" -c user.email="$MAIL" pull --no-rebase --allow-unrelated-histories -X ours --no-edit origin "$BRANCH" || true
  elif printf '%s' "$log" | grep -qiE 'publickey|Permission denied|Host key verification'; then
    warn "SSH 金鑰無法使用，改用 HTTPS 登入 / SSH key not accepted — switching to HTTPS"
    if gh_ok || { have gh && [ -t 0 ] && gh auth login -h github.com -p https -w; }; then use_https_gh; else AUTH=https; URL="$HTTPS_URL"; warn "Username 輸入 $OWNER，Password 貼上權杖：https://github.com/settings/tokens/new?scopes=repo"; fi
    git remote set-url origin "$URL"; save_conf
  elif printf '%s' "$log" | grep -qiE 'Authentication failed|could not read Username|403|Invalid username or password'; then
    warn "登入失敗：Password 要貼「權杖」，不是 GitHub 密碼 / use a token as the password"
    printf '  %s\n' "https://github.com/settings/tokens/new?scopes=repo&description=OSS-Academy-upload"
    if have gh && [ -t 0 ]; then gh auth login -h github.com -p https -w && use_https_gh && git remote set-url origin "$URL"; fi
  elif printf '%s' "$log" | grep -qiE 'workflow'; then
    warn "權杖缺少 workflow 權限：移除 .github/workflows 後重試 / token lacks workflow scope — removing workflow files"
    git rm -r -q --cached .github 2>/dev/null; rm -rf .github; commit "remove workflow files" || true
  elif printf '%s' "$log" | grep -qiE 'not appear to be a git repository|Repository not found|not found'; then
    die "GitHub 上找不到 $SLUG：請到 https://github.com/new 建立同名 Public 倉庫，或重新執行並輸入正確名稱：bash upload-all.sh 帳號/倉庫名"
  elif printf '%s' "$log" | grep -qiE 'RPC failed|HTTP 400|HTTP 413|early EOF|unexpected disconnect'; then
    warn "大量檔案傳輸中斷，再試一次 / transfer interrupted — retrying"; git config http.version HTTP/1.1
  else break; fi
done
rm -f "$push_log"
[ "$ok" = 1 ] || die "上傳失敗 / upload failed — 把上面的訊息截圖給 AI 師傅或我，或改用：bash upload-all.sh --https"
say "全部檔案已上傳 / all files uploaded → https://github.com/$SLUG"

# ---------------------------------------------------------------- 6 GitHub Pages: Deploy from a branch → main → / (root)
step 6/7 "開啟 GitHub Pages / turning on GitHub Pages"
pages_ok=0
if gh_ok; then
  if gh api "repos/$SLUG/pages" >/dev/null 2>&1; then
    gh api -X PUT "repos/$SLUG/pages" -f build_type=legacy -f "source[branch]=$BRANCH" -f "source[path]=/" >/dev/null 2>&1 && pages_ok=1
  else
    gh api -X POST "repos/$SLUG/pages" -f build_type=legacy -f "source[branch]=$BRANCH" -f "source[path]=/" >/dev/null 2>&1 && pages_ok=1
  fi
fi
if [ "$pages_ok" = 1 ]; then say "GitHub Pages 已設定：$BRANCH / (root) / Pages enabled"
else
  printf '%s\n' "  ${B}請在網頁上做一次（只需一次）/ do this once on the website:${N}"
  printf '  1. 打開 / open  %s\n' "${C}https://github.com/$SLUG/settings/pages${N}"
  printf '  2. Source 選 / choose  %s\n' "${B}Deploy from a branch${N}"
  printf '  3. Branch 選 / choose  %s，資料夾 / folder  %s，按 / click  %s\n' "${B}$BRANCH${N}" "${B}/ (root)${N}" "${B}Save${N}"
  printf '     （上傳成功後，Branch 選單才會出現 %s / the branch appears after the upload）\n' "$BRANCH"
  case "$(uname -s 2>/dev/null)" in Darwin) [ -t 0 ] && open "https://github.com/$SLUG/settings/pages" 2>/dev/null || true ;; esac
fi

# ---------------------------------------------------------------- optional: models
if [ "$WANT_MODELS" = 1 ] && [ -f "$ROOT/academy.sh" ]; then
  step + "上傳模型 / uploading models"
  bash "$ROOT/academy.sh" models-upload || warn "模型上傳未完成 / model upload incomplete"
elif ls "$ROOT/models/"*.gguf >/dev/null 2>&1; then
  say "models/ 有權重沒有上傳（網站倉庫不放模型）。要上傳請加 --models / weights stay local; add --models to upload them"
fi

# ---------------------------------------------------------------- 7 wait for the site
step 7/7 "等待網站上線 / waiting for the site (1–3 min)"
code=000
if have curl && [ -z "${OSS_NO_WAIT:-}" ]; then
  for i in $(seq 1 36); do
    code="$(curl -s -o /dev/null -w '%{http_code}' -L "${PAGES_URL}public/academy/index.html" 2>/dev/null || echo 000)"
    if [ "$code" = 200 ]; then say "網站已上線 / your site is online"; break; fi
    [ "$i" = 1 ] && printf '  '; printf '.'; sleep 5
  done; echo
fi
printf '\n%s✓ 完成 / done%s\n  網站 / site       : %s\n  倉庫 / repository : %s\n  之後每次更新只要再執行 / next time just run:  %sbash upload-all.sh%s\n' "$G" "$N" "${C}$PAGES_URL${N}" "https://github.com/$SLUG" "$B" "$N"
[ "$code" = 200 ] 2>/dev/null || printf '  （若還沒上線：確認上面第 6 步已在 Pages 設定 %s / (root)，等 1–3 分鐘再重新整理）\n' "$BRANCH"
