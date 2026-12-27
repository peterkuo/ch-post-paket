# ch-post-paket 專案交接

## 專案定位與地區標記
- **產品名稱**：Swiss Post Size & Rate（中文：瑞士郵政信件與包裹運費）
- **Slug / Repo**：`ch-post-paket` / `peterkuo/ch-post-paket`（尚未建倉）
- **地區分類**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`CH`**（`data-region="CH"`，適用瑞士與列支敦斯登國內郵件）。
- **語系政策**：產品內文 UI 提供 `de` + `en`（其餘語系依首選語言回退 `en`）；`tools/directory-names.json` 已填齊全 18 語系簡短在地名稱並註明適用瑞士（`CH`）。
- **目前版本**：`v001 · Beta`（`version.js` 為 `v001`，頁首純文字低調顯示 `v001 · Beta by TaiOne`）。

## 預覽編號與離線單檔
- 執行 `node tools/icons.mjs` 產生圖示、`node tools/prepare-preview.mjs` 確認 `v001` 並建置零 CDN 單檔 `offline.html`。
- `offline.html` 僅保留 `#moreApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/`）精確白名單連結，含完整 MIT License。
- `#share` 按鈕依 R053 置於「？」說明彈窗頂端，守住主頁極簡。

## 本機預覽、測試與驗收指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs ch-post-paket --strict
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs ch-post-paket
```

## GitHub 與公開目錄狀態
- **本機 Git**：已於 `main` 分支完成初始提交（尚未建立 GitHub 遠端）。
- **發布排程狀態**：**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**（嚴格遵守 GH 單線發布解耦，未執行 `gh repo create` 或 `git push`）。
- **Local 測試清單**：已透過 `catalog.mjs --add ch-post-paket "Swiss Post Size & Rate"` 登記。

## 已測項目與結果
- `node tools/icons.mjs`：PASS（產出 `icons/app-180.png`、`192.png`、`512.png`）
- `node tools/prepare-preview.mjs`：PASS（確認 `v001`，建置 `offline.html`）
- `node --test tools/verify.mjs`：19/19 PASS（含 `calc.js` 2025–2026 B5/B4/厚度加價/PostPac/Sperrgut/超規計算測試、`de`+`en` 語系回退、18 語系 `directory-names.json`、雙導流白名單、離線與 SW 一致性）
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs ch-post-paket --strict`：PASS（0 error, 0 warn）
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs ch-post-paket`（於 `concurrency-gate` 保護下執行）：PASS（5/5 gates）

## 免責與法規常數依據
- 主畫面結果區與「？」說明頁均明示「僅供本機試算參考，非正式法律／稅務／財務意見」。
- 費率依據：瑞士郵政（Die Post）2025–2026 國內私人寄件標準費率（B5 Standard 1.00/1.20、Midi 1.40/1.70、2–5 cm 厚度加價 +2.00、B4 Grossbrief 2.00/2.50、PostPac 2kg 9.00/10.50・10kg 12.00/13.50・30kg 21.00/22.50、Sperrgut 31.00/32.50、Online 標籤減 CHF 1.50、最大 250 cm／Gurtmass 400 cm／30 kg；並註記 2027/1/1 預告信件調整）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T22:27:17.539Z
- **GitHub 儲存庫**：https://github.com/peterkuo/ch-post-paket（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/ch-post-paket/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs ch-post-paket --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
