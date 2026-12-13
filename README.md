# TOEIC Reading 互動練習平台（前後端全端版）

本專案將 TOEIC Reading Q101–200 互動練習網頁升級為支援 **線上瀏覽 + 後端 API + 雲端資料庫同步** 的全端架構，可直接部署於 **Vercel** 並搭配 **Supabase** 實現跨裝置作答進度同步與題庫管理。

## 專案結構

- `public/index.html`：前端互動介面（支援雲端同步代碼、自動同步進度與離線快取降級）
- `api/tests.js`：取得測驗清單與題庫解析 API（優先讀取 Supabase，若未設定則自動使用 `data/*.json`）
- `api/progress.js`：跨裝置同步作答紀錄、連對數與錯題佇列 API（`GET` / `POST` / `DELETE`）
- `api/health.js`：後端健康檢查與儲存引擎狀態
- `data/test2.json`、`data/test3.json`：TEST 2 與 TEST 3 題庫與解析資料（各 100 題）
- `supabase/schema.sql`：Supabase PostgreSQL 建表 SQL
- `scripts/seed-supabase.mjs`：將本機題庫匯入 Supabase 的腳本
- `server.mjs`：本機開發伺服器（`npm start`）

## 本機啟動

需要 Node.js 18+（無需安裝任何第三方套件）：

```bash
npm start
```

啟動後開啟瀏覽器前往 `http://localhost:3000`。

## 線上部署（Vercel + Supabase）

1. **建立 Supabase 專案**（可選，未設定時後端會以暫存記憶體運行）：
   - 在 Supabase Dashboard 的 **SQL Editor** 執行 `supabase/schema.sql`。
   - 執行匯入題庫指令（需設定 `SUPABASE_URL` 與 `SUPABASE_SERVICE_ROLE_KEY`）：
     ```bash
     npm run seed
     ```
2. **部署至 Vercel**：
   - 前往 [Vercel](https://vercel.com) 匯入此 GitHub Repository。
   - 若有使用 Supabase，於 Vercel 專案 **Settings → Environment Variables** 加入：
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`（或 `SUPABASE_ANON_KEY`）
   - 點擊 **Deploy** 即可在線上瀏覽與同步作答進度。
