# AI 師傅：怎麼讓學徒的問題得到生成式 AI 回答

AI 師傅不需要任何伺服器。網頁會依序嘗試可用的路線（「AI 師傅設定」可手動指定）：

| 路線 | 誰設定 | 需要 | 說明 |
|---|---|---|---|
| 站長 AI（Cloudflare Worker） | 站長 | Cloudflare 免費帳號 + 一把金鑰 | 所有訪客免設定；金鑰存在 Worker secret，網頁只知道 Worker 網址 |
| 自架後端 | 站長 | Python 3.8+、`.env` | `bash academy.sh backend`，在 config.js 填 backendUrl；也搜尋 documents/ |
| 我的 API 金鑰 | 學徒 | Gemini／OpenRouter／Groq（有免費額度）、OpenAI、Claude、DeepSeek、Mistral、自訂 | 瀏覽器直接呼叫供應商；金鑰預設只存到關閉分頁 |
| Chrome 內建 AI | 學徒 | Chrome 138+ 支援的裝置 | 完全在裝置上執行 |
| 瀏覽器模型 WebGPU | 學徒 | 支援 WebGPU 的瀏覽器 | WebLLM，第一次下載 0.4–1 GB |
| 瀏覽器模型 CPU | 學徒 | 任何現代瀏覽器 | wllama（llama.cpp WASM）+ GGUF，約 0.5–0.6 GB |
| 本機 Ollama | 學徒 | 安裝 Ollama | `OLLAMA_ORIGINS="*" ollama serve`；選供應商 Ollama |
| 教材摘錄 | — | 無 | 沒有任何 AI 路線時，顯示站方教材原文（標示「非生成」） |

## 站長：部署 Cloudflare Worker
```bash
bash academy.sh ai-proxy
```
1. 會用 `npx wrangler@4` 登入 Cloudflare 並部署 `tools/cloudflare-worker/ai-proxy.js`。
2. 選擇金鑰種類（Gemini 有免費額度）並貼上金鑰 → 存成 Worker secret。
3. 貼上 Worker 網址 → 自動寫進 `public/academy/config.js` 的 `aiProxyUrl`。
4. `bash upload-all.sh` 發布。

`wrangler.toml` 的 `ALLOWED_ORIGINS` 會自動設成你的 GitHub Pages 網域與 `null`（雙擊開啟的頁面），避免別人盜用你的額度；
也建議在 Cloudflare → Security → WAF 為 `/chat` 加一條速率限制規則。

## 站長：讓 AI 師傅讀你的教材
1. 把講義、筆記、PDF、Word、簡報、試算表放進 `documents/`（`documents/private/` 不會被索引或上傳）。
2. `bash academy.sh index` → 產生 `public/academy/data/knowledge.js`。
3. `bash upload-all.sh`。
學徒提問時，AI 師傅會先用 BM25 搜尋這些段落並標示檔名；PDF 需要 `pip install pypdf` 或系統有 `pdftotext`。

## 安全原則
- **永遠不要**把 API 金鑰寫進 HTML、config.js 或倉庫；upload-all.sh 上傳前會掃描常見的金鑰／權杖格式，發現就停止上傳。
- 學徒的金鑰只存在自己的瀏覽器（可選擇記住）。
- AI 可能出錯：AI 師傅會提醒以官方 README／文件為準。
