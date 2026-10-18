# 開源應用學院 v2 · 使用手冊 / Academy guide

## 怎麼開啟（不需要 Python、不需要伺服器）
- 解壓縮整個 ZIP，雙擊最外層的 `index.html`（或 `public/academy/index.html`）即可。Mac 也可以雙擊 `start-mac.command`，Windows 雙擊 `run.bat`。
- 不要只抽出單一 HTML：網站由 `public/academy/` 內的 .js 資料檔組成，需要整個資料夾。
- 想讓手機、平板在同一個 Wi-Fi 開啟：`bash academy.sh serve`，再開啟畫面顯示的 `http://電腦IP:8020`。最方便的是發布到 GitHub Pages，任何裝置都能用網址開。
- 舊版（v1）的 `bash run.sh` 會出現「需要 Python 3.10+」：v2 已經不需要 Python 才能看網站；`build`／`index` 這兩個維護步驟只需要 Python 3.8 以上（conda base 的 3.9 也可以），沒有 Python 時 `index` 會改用純 bash 處理 md/txt/csv/json/html。

## How to open (no Python, no server)
- Extract the whole ZIP and double-click `index.html` (or `public/academy/index.html`). macOS: `start-mac.command`; Windows: `run.bat`.
- Phones and tablets on the same Wi-Fi: `bash academy.sh serve`, then open the `http://<computer-ip>:8020` address it prints — or publish to GitHub Pages.
- Python is only needed for `bash academy.sh build` (3.8+). `bash academy.sh index` falls back to pure bash for md/txt/csv/json/html.

## 每個應用頁有什麼 / What each app page has
1. 這是什麼、開源資訊（即時從 GitHub／GitLab／Codeberg API 讀星數、授權、最新版本）。
2. 應用情境：精選應用有 5 個專屬情境，其他應用顯示該子分類的 3 個典型情境。
3. 怎麼用：依平台產生步驟（Android 用 F-Droid、Mac 用 Releases/Homebrew、自架用 Docker、MCP 伺服器怎麼接 Claude/Cursor、Python 函式庫怎麼 pip 安裝…）。
4. 一鍵服務：瀏覽器直接跑真正的開源碼（Pyodide、transformers.js、ffmpeg.wasm、sql.js、pdf.js、three.js、Univer、OpenSCAD…）、自動挑出適合你裝置的最新安裝檔、F-Droid／IzzyOnDroid 一鍵安裝、官方線上 Demo、雲端開發環境（github.dev、Codespaces、Gitpod、StackBlitz）、Docker 服務偵測與嵌入、MCP 設定片段、AI 安裝精靈（讀官方 README 後寫出你的作業系統的步驟）。
5. 官方 README 即時載入、同類應用、筆記、小測驗（全對自動標記完成）。

## AI 師傅的回答路線 / AI tutor routes
- 自動：站長 AI（Cloudflare Worker）→ 自架後端 → 你的 API 金鑰 → Chrome 內建 AI → 教材摘錄（非生成）。
- 你的金鑰（Gemini、OpenRouter、Groq 有免費額度；也支援 OpenAI、Claude、DeepSeek、Mistral、自訂 OpenAI 相容端點）：金鑰只存在瀏覽器，直接送到 AI 供應商。
- 本機 Ollama：`OLLAMA_ORIGINS="*" ollama serve`，`ollama pull qwen3:4b`，在「AI 師傅設定」選 Ollama。
- 瀏覽器模型：WebGPU（WebLLM，約 0.4–1 GB）或 CPU（wllama + GGUF，約 0.5–0.6 GB），第一次下載後離線可用。
- 站長共用：`bash academy.sh ai-proxy` 部署 Cloudflare Worker，把金鑰存成 Worker secret，網址寫進 config.js 的 aiProxyUrl。金鑰永遠不寫進網頁。
- 教材：站長把檔案放進 `documents/`（`documents/private/` 不會上傳），執行 `bash academy.sh index`；學徒也可以在「我的教材」上傳自己的檔案（只存在自己的瀏覽器）。

## 上傳到 GitHub.io / Publish to GitHub Pages
1. 在 GitHub 建立 Public 倉庫（例如 OpenSource-Apps-Academy），不要勾選 README。
2. 在解壓後的資料夾執行 `bash upload-all.sh 帳號/OpenSource-Apps-Academy`（輸入「帳號/倉庫名」最簡單；網址、空白、方向鍵亂碼都會自動清理）。
3. 登入自動選擇：GitHub CLI（瀏覽器登入）→ SSH 金鑰 → HTTPS 個人存取權杖（Password 要貼權杖，不是密碼；github.com/settings/tokens 建立並勾 repo）。
4. 腳本上傳所有本地檔案（models/、.env、documents/private/ 除外），之後只傳變更。
5. Settings → Pages → Source：Deploy from a branch → Branch：main、/ (root) → Save（倉庫是空的時候 Branch 只有 None；上傳成功後才會出現 main）。已登入 GitHub CLI 時會自動設定。
6. 1–3 分鐘後打開 `https://帳號.github.io/OpenSource-Apps-Academy/`。之後更新只要再執行 `bash upload-all.sh`。
7. 錯誤對照：「does not appear to be a git repository」= 倉庫網址打錯；「Permission denied (publickey)」= 沒有 SSH 金鑰（會自動改用 HTTPS）；「Authentication failed」= 密碼欄要貼權杖；404 = 等幾分鐘並確認 Pages 設定。

## OpenAI 數學 722
- `math722/index.html`：722 篇 AI 數學手稿的中英導讀，加上本學院的「應用與延伸」：每個結果家族的真實世界連結、先修知識、延伸探索、思考題、對應的開源工具（連到學院的應用頁）與一個可在瀏覽器執行的 Python 小實驗（Pyodide）。每個領域另有「這個領域在哪裡有用」。
- 這些手稿由 AI 產生、多數未經同儕審查；「應用與延伸」說明的是該領域與技巧的用途，不代表新結果已被實際應用。

## 常見問題 / FAQ
- 頁面顯示「暫時無法取得即時資料」：GitHub API 未登入每小時 60 次，到「AI 師傅設定」填 GitHub token（只存在瀏覽器）即可提高上限。
- 本機服務偵測不到：Ollama 需 `OLLAMA_ORIGINS=*`；ComfyUI 需 `--enable-cors-header`；AUTOMATIC1111 需 `--api --cors-allow-origins=*`。
- 介面語言：共 84 種，依瀏覽器語言自動選擇；應用介紹以繁中、簡中、英文撰寫，其他語言由瀏覽器內建翻譯（Chrome 138+）或 AI 師傅即時翻譯。
- 進度、收藏、筆記存在這個瀏覽器：在「我的進度」匯出 JSON 備份。
- 雙擊開啟（file://）時，少數需要背景執行緒的示範（大型瀏覽器模型、影片轉檔）建議改用 GitHub Pages 網址。
- 資安與逆向工具只能用在你有授權的目標。
