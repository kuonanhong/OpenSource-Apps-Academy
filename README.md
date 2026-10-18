# 開源應用學院 v2 · Open-Source Apps Academy

**5,053 個免費開源應用**（GitHub、GitLab、Codeberg、KDE、GNOME…），分成 **33 大分類、415 個子分類**；每個應用一個專頁：
是什麼、應用情境、怎麼用、**一鍵服務**（在瀏覽器直接跑真正的開源碼、下載適合你裝置的最新版、F-Droid 一鍵安裝、官方 Demo、
雲端開發環境、Docker 服務偵測、MCP 設定、AI 安裝精靈）、官方 README、同類應用、筆記與小測驗。
另含 **OpenAI 數學 722**：722 篇 AI 數學手稿的中英導讀，加上每個結果家族的應用與延伸、開源工具與可在瀏覽器執行的 Python 實驗。
介面 **84 種語言**，依觀看者的瀏覽器語言自動切換；手機、平板、筆電、桌機都能用；**AI 師傅**用生成式 AI 回答學徒問題。

> **直接雙擊 `index.html` 就能使用** — 不需要 Python、不需要 start.sh、不需要 127.0.0.1。

---

## 快速開始

| 想做的事 | 指令 |
|---|---|
| 打開學院 | 雙擊 `index.html`（Mac：`start-mac.command`；Windows：`run.bat`；或 `bash academy.sh open`） |
| 手機／平板同 Wi-Fi 開啟 | `bash academy.sh serve` → 開啟顯示的 `http://電腦IP:8020` |
| 發布成自己的網站（GitHub.io） | `bash upload-all.sh 你的帳號/OpenSource-Apps-Academy` → Pages 選 **Deploy from a branch → main → / (root)**（詳見 [docs/GITHUB_PAGES_ZH.md](docs/GITHUB_PAGES_ZH.md)） |
| 加入自己的教材給 AI 師傅 | 檔案放進 `documents/` → `bash upload-all.sh`（`documents/private/` 不會上傳） |
| 下載／上傳模型權重 | `bash academy.sh models --download qwen3-06b` · `bash academy.sh models-upload` |
| 讓所有訪客免設定就能問 AI | `bash academy.sh ai-proxy`（Cloudflare Worker，金鑰不會進網頁；見 [docs/AI_TUTOR_ZH.md](docs/AI_TUTOR_ZH.md)） |
| 檢查環境 | `bash academy.sh doctor` |

### 「需要 Python 3.10+」錯誤怎麼辦？
v2 **看網站完全不需要 Python**。只有維護用的 `bash academy.sh build`（重建 5,053 頁）需要 Python **3.8 以上**——conda base、
macOS 內建的 `/usr/bin/python3`（3.9）都可以；腳本會自動尋找 python3.13…3.8、Homebrew、python.org、pyenv、conda。
`bash academy.sh index` 在沒有 Python 時會改用純 bash 處理 md/txt/csv/json/html。也可以指定：`OSS_PYTHON=/path/to/python3 bash academy.sh build`。

---

## 內容

| 部分 | 數量 | 來源 |
|---|---|---|
| 精選詳解（YouTube @Oraink灵砚、@qingqingwang 短片 + GitHub 熱榜） | 186 | 每個都有中英教學、5 個專屬情境、真實的瀏覽器示範或本機服務 |
| 自架服務 | 1,329 | awesome-selfhosted-data（含 GitLab、Codeberg 專案、星數、授權、Demo） |
| macOS App | 780 | open-source-mac-os-apps |
| Android App | 736 | android-foss（F-Droid／IzzyOnDroid 一鍵安裝） |
| MCP 伺服器 | 630 | awesome-mcp-servers（官方 🎖️ 與各類代表） |
| 命令列工具 | 520 | awesome-cli-apps |
| Python 函式庫 | 496 | awesome-python |
| LLM 應用範本 | 155 | awesome-llm-apps |
| AI Agents | 106 | awesome-ai-agents |
| 數學／科學與 GitLab、Codeberg、KDE、GNOME 等平台專案 | 115 | 本學院整理（SageMath、PARI/GP、Lean、SymPy、Inkscape、KiCad、GIMP、Krita、VLC…） |
| 應用情境 | 4,700+ 頁有情境 | 精選 186×5 + 子分類情境（每類 3 個） |
| OpenAI 數學 722 | 372 家族 / 722 篇 | openai/math + 本學院的應用與延伸、Python 實驗 |

完整清單：[docs/APPS_INDEX.md](docs/APPS_INDEX.md)。

## 一鍵服務真的用到開源碼
- **瀏覽器直接執行**（固定版本的官方 CDN 或內附 WASM）：Pyodide（CPython）、transformers.js（Whisper、影像、文字）、Kokoro TTS、tesseract.js OCR、ffmpeg.wasm、sql.js、pdf.js、Mermaid、KaTeX、three.js、Leaflet、ECharts、Univer 試算表、Paper Shaders、PptxGenJS、Monaco、Excalidraw、tldraw、MediaPipe、OpenCV.js、jsPDF、OpenSCAD WASM、WebLLM、wllama（llama.cpp）。
- **下載最新版**：即時讀 GitHub／GitLab／Codeberg 的 Releases，自動挑出你的作業系統與 CPU 架構的安裝檔。
- **手機一鍵安裝**：F-Droid、IzzyOnDroid、Google Play 連結。
- **官方線上 Demo、雲端開發環境**：github.dev、GitHub Codespaces、Gitpod、StackBlitz。
- **本機服務**：Ollama、ComfyUI、AUTOMATIC1111、whisper.cpp、Stirling-PDF、llama.cpp… 頁面直接呼叫你電腦上的 API，或偵測 Docker 服務並嵌入。
- **MCP**：產生 Claude Desktop／Cursor 設定片段。
- **AI 安裝精靈**（標示「生成式」）：讀官方 README，替你的作業系統寫出步驟。

## AI 師傅（不需要伺服器）
站長 Cloudflare Worker → 自架後端 → 學徒自己的金鑰（Gemini／OpenRouter／Groq 有免費額度；OpenAI、Claude、DeepSeek、Mistral、
自訂端點）→ Chrome 內建 AI → 瀏覽器模型（WebGPU／CPU）→ 本機 Ollama → 教材摘錄（非生成）。回答前會用 BM25 搜尋站長教材
（`documents/` → `data/knowledge.js`）與學徒在「我的教材」上傳的檔案（只存在瀏覽器）。

## 檔案結構
```
index.html                 ← 雙擊這個
public/academy/            ← 網站本體（GitHub Pages 發布這個資料夾）
  index.html  bootstrap.js  config.js（公開設定，絕不放金鑰）  style.css
  i18n.js  common.js  tutor.js  demos.js  app.js  app-page.js  math-ext.js
  i18n/<84 種語言>.js   data/（index-core.js、text-*.js、usecases.js、knowledge.js）
  apps/<5,053 個應用>.html   math722/（index.html、ext.js、math-ext.css）   vendor/wllama/
academy.sh  upload-all.sh  run.sh  run.bat  start-mac.command
tools/（build.py、index-docs.py、import-sources.py、cloudflare-worker/、github-actions/…）
research/（資料來源與翻譯）  documents/（教材）  docs/（說明）  server/（可選的 Python 後端）  models/（權重，不上傳）
```

## 授權與注意
本站介面與腳本為原創；各應用的程式碼、名稱、商標與文件屬原作者並依其授權。來源清單依其授權引用（CC0／CC-BY-SA／MIT 等）。
資安與逆向工具只能用在你有授權的目標。OpenAI 數學手稿由 AI 產生、多數未經同儕審查。

---

## English
**5,053 free open-source apps** from GitHub, GitLab, Codeberg, KDE and GNOME in **33 categories / 415 subcategories**, one page each with
use cases, how-to, and **one-click services** that run the real open-source code (in the browser, from official releases picked for your device,
F-Droid, live demos, cloud IDEs, your local Docker/Ollama services, MCP config) — plus the **OpenAI Math 722** guide with applications,
open-source tools and in-browser Python labs. **84 interface languages** chosen from the visitor's browser. Works on phones, tablets, laptops and desktops.

- **Open:** double-click `index.html` — no Python, no server.
- **Publish to GitHub Pages:** `bash upload-all.sh owner/repo` (signs in via GitHub CLI, SSH or a token and uploads all local files; later runs send only changes), then Settings → Pages → Deploy from a branch → main → / (root).
- **AI tutor:** visitors' own keys, local Ollama, Chrome built-in AI or in-browser models; site owners can deploy the included Cloudflare Worker (`bash academy.sh ai-proxy`). API keys are never put in the website.
- **Rebuild** (only after editing `research/`): `bash academy.sh build` (Python 3.8+).
