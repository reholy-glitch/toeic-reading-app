# TOEIC Reading 互動練習平台（KEN 專屬全端版）

本專案為專為 **KEN** 設計的 TOEIC Reading Q101–200 互動練習平台，包含專屬登入保護、全狀態存檔與完整操作紀錄追蹤，並支援部署於 **Vercel + Supabase**。

## 核心功能

- **KEN 專屬登入保護**：進入網站需先登入 `KEN`（可透過環境變數 `KEN_PASSWORD` 自訂密碼），未登入無法存取題庫、存檔與紀錄 API。
- **全方位學習存檔**：作答紀錄、錯題重測佇列、連對數、目前題號、篩選分類與檢視模式皆自動存檔。
- **完整操作紀錄時間軸（Activity Logs）**：記錄登入、登出、切回測驗、作答對錯、診斷作答、跳題、篩選與重置等所有操作，可於右上角「📜 操作紀錄」檢視。

## 專案結構

- `public/index.html`：前端互動介面（含登入畫面、雲端存檔狀態與操作紀錄面板）
- `api/auth.js`：KEN 身份驗證與 HMAC-SHA256 Session 管理
- `api/tests.js`：取得測驗清單與題庫解析（需登入）
- `api/progress.js`：KEN 的學習進度與 UI 狀態讀寫（需登入）
- `api/logs.js`：KEN 的所有操作紀錄寫入與查詢（需登入）
- `api/health.js`：後端健康檢查
- `supabase/schema.sql`：Supabase PostgreSQL 建表 SQL（含 `toeic_tests`、`toeic_progress`、`toeic_activity_logs`）
- `server.mjs`：本機開發伺服器（`npm start`）

## 本機啟動

```bash
npm start
```

啟動後開啟 `http://localhost:3000`，以帳號 `KEN` 登入。

## 線上部署環境變數（Vercel）

| 變數名稱 | 說明 |
| --- | --- |
| `KEN_PASSWORD` | 自訂 KEN 登入密碼 |
| `AUTH_SECRET` | Session 簽章密鑰（建議於正式環境設定隨機長字串） |
| `GEMINI_API_KEY` | Google Gemini API Key（啟用「AI 隨堂老師」即時問答） |
| `GEMINI_MODEL` | Gemini 模型名稱（選填，預設 `gemini-4-hydrogen`） |
| `SUPABASE_URL` | Supabase 專案 URL（設定後啟用永久雲端存檔與操作紀錄） |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Key |
