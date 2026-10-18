# 把開源應用學院發布成你自己的網站（GitHub.io）· v2.1

完成後網址：`https://你的帳號.github.io/OpenSource-Apps-Academy/`（手機、平板、筆電、桌機都能開）。
**不需要 Python、不需要伺服器**，只要 `git`（Mac 內建；Windows 裝 Git for Windows）。

---

## 最快的做法（3 步）

### 1. 在 GitHub 建立空的 Public 倉庫
<https://github.com/new> → Repository name：`OpenSource-Apps-Academy` → 選 **Public** → **不要**勾 README → Create repository。
（你已經建好了：`kuonanhong/OpenSource-Apps-Academy`。）

### 2. 一鍵上傳全部本地檔案
在解壓後的資料夾（有 `upload-all.sh` 的那層）開終端機：
```bash
cd ~/Downloads/OpenSource_Apps_Academy_v2          # 換成你的路徑
bash upload-all.sh kuonanhong/OpenSource-Apps-Academy
```
- 倉庫名稱用「帳號/倉庫名」最簡單；貼 `https://github.com/…` 或 `git@github.com:…` 也可以，空白與方向鍵亂碼會自動清掉。
- 登入方式**自動選擇**：
  1. 有 GitHub CLI（`gh`）→ 開瀏覽器登入（Mac 沒有的話，腳本會問要不要用 Homebrew 安裝：`brew install gh`）。
  2. 有 SSH 金鑰 → 直接用金鑰。
  3. 都沒有 → 用 HTTPS，git 會問：
     - `Username`：你的 GitHub 帳號（例如 `kuonanhong`）
     - `Password`：貼上**個人存取權杖**（不是 GitHub 密碼）。建立：<https://github.com/settings/tokens/new?scopes=repo&description=OSS-Academy-upload> → 勾 **repo** → Generate token → 複製。Mac 會存在鑰匙圈，下次不用再輸入。
- 上傳全部檔案（`models/`、`.env`、`documents/private/` 除外），第一次約 40–100 MB，之後只傳有變更的檔案。
- 若你在 GitHub 網頁上先建了 README，腳本會自動合併後再上傳。

### 3. 開啟 GitHub Pages（只需一次）
已登入 GitHub CLI 時，第 2 步會自動完成。否則：
倉庫 **Settings → Pages → Build and deployment**
- **Source**：`Deploy from a branch`
- **Branch**：`main`，資料夾：`/ (root)` → **Save**

> 你之前看到 Branch 只有 `None`，是因為倉庫還是空的（上傳沒成功）。上傳成功後選單就會出現 `main`。

約 1–3 分鐘後（Actions 分頁出現綠色勾勾的「pages build and deployment」）打開
`https://kuonanhong.github.io/OpenSource-Apps-Academy/` — 會自動進到學院首頁。

---

## 之後每次更新
新增教材放進 `documents/`（不想公開的放 `documents/private/`），或改設定之後：
```bash
bash upload-all.sh
```
（倉庫名稱已記住，不必再輸入。）

## 可選
| 想做的事 | 指令 |
|---|---|
| 一併上傳模型權重（Hugging Face／GitHub Release） | `bash upload-all.sh --models`（先 `bash academy.sh config` 填 Hugging Face 倉庫） |
| 強制用 HTTPS 或 SSH | `bash upload-all.sh --https` · `bash upload-all.sh --ssh` |
| 讓所有訪客免設定就能問 AI 師傅 | `bash academy.sh ai-proxy` 後再 `bash upload-all.sh` |
| 改用 GitHub Actions 發布 | 把 `tools/github-actions/pages.yml` 複製到 `.github/workflows/`，Pages Source 選 GitHub Actions（權杖需有 workflow 權限） |

## 常見問題
| 狀況 | 解法 |
|---|---|
| `does not appear to be a git repository` | 倉庫網址打錯（例如多了空白或方向鍵亂碼）。直接執行 `bash upload-all.sh kuonanhong/OpenSource-Apps-Academy`，名稱會被重新檢查並記住 |
| `Permission denied (publickey)` | SSH 金鑰沒設定；腳本會自動改用 HTTPS／GitHub CLI 再試一次 |
| `Authentication failed` / 要密碼 | Password 要貼**權杖**，不是 GitHub 密碼；或 `brew install gh` 後重跑 |
| `Repository not found` | 名稱拼錯，或倉庫是 Private（免費帳號的 Pages 需要 Public）|
| 網址 404 | 等 1–3 分鐘；確認 Pages 是 `Deploy from a branch → main → / (root)`；網址大小寫要和倉庫名稱一致 |
| 檔案超過 100 MB | 模型放 `models/`（不上傳）或用 `--models` 上傳到 Hugging Face |
| 不小心按了 Ctrl+Z | 終端機顯示 `suspended`：輸入 `kill %1` 結束它，再重新執行 |
