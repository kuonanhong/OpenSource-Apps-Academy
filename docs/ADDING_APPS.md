# 新增應用 / Adding applications (v2)

學院的資料都在 `research/`，`bash academy.sh build`（Python 3.8+）會產生 `public/academy/data/*.js` 與每個 `apps/<id>.html`。

## 1. 從開源清單自動匯入（最快）
```bash
bash academy.sh refresh-sources     # 重新下載 awesome-* 清單 → research/imported.json → 重建
```
來源：awesome-selfhosted-data、open-source-mac-os-apps、android-foss、awesome-cli-apps、awesome-mcp-servers、
awesome-ai-agents、awesome-python、awesome-llm-apps。分類規則在 `tools/taxonomy.py`（33 大分類、子分類對照）。
新應用先以英文介紹顯示；繁中／簡中翻譯在 `research/tx/out_*.json`（`{id: [繁中, 簡中]}`）。

## 2. 手動加入一個專案（任何平台：GitHub、GitLab、Codeberg、Gitea、KDE、GNOME…）
在 `research/curated_math_forges.json` 加一列：
```json
["名稱", "https://gitlab.com/owner/repo", "https://homepage.example", "math-science", "子分類（英文）", "English one-line description", ["desktop", "web"], {"kind": "iframe", "params": {"url": "https://demo.example"}}]
```
然後 `python3 tools/import-sources.py && bash academy.sh build`。

## 3. 精選詳解（含中英教學與真實示範）
在 `research/yt_part*.json` 或 `research/github_catalog.json` 加一個物件：
```json
{
 "id": "kebab-case-id", "name": "顯示名稱", "repo": "https://github.com/owner/repo", "homepage": "https://…",
 "category": "ai-chat", "stars": "~12k", "license": "MIT",
 "summary_zh": "一句話（繁中）", "summary_en": "One sentence",
 "how_to_use": ["步驟（命令會自動變成可複製）", "…"],
 "browser_path": "cdn-esm | wasm | local-api | docker | hosted-demo | cli | link-only | github-readme",
 "demo": {"kind": "pyodide", "params": {"packages": ["sympy"]}}, "sources": ["YouTube 影片 id"], "tags": []
}
```
`demo.kind` 可用：repo-oneclick、github-book、cli、skills、docker、iframe、link、openai-compat、ollama、wllama、webllm、transformers、
kokoro、tesseract、ffmpeg、pyodide、sqljs、pdfjs、pdf-to-skill、mermaid、katex、math722、threejs、leaflet-earth、echarts-stock、iptv、
univer、shaders、pptx、html2video、comfyui、screenshot2code、ai-task、openscad、hfdataset、markdown、mediapipe、monaco、excalidraw、
tldraw、whispercpp、sdwebui、stirling、opencv、jspdf、localapi-generic（實作在 `public/academy/demos.js`）。
英文與簡中的步驟放在 `research/v1fix/out_*.json`，5 個專屬情境放在 `research/uc/rich_out_*.json`。

## 4. 介面語言
主字典（繁中＋英文）在 `tools/i18n_master.py`；其他 82 種語言在 `research/i18n/out/<code>.ui.json` 與 `<code>.subs.json`，
用 `python3 tools/i18n-check.py <code>` 檢查。新增語言：加檔案後在 `tools/build.py` 的 `LANGS` 加一行再重建。
