# ch-post-paket 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes ch-post-paket`，核對收件匣和適用範圍。無可靠基準時重讀完整原文。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- 只有本產品負責窗口可依授權改本產品。直接討論、指定文件化、疑慮、取捨與回顧依共用庫規範辦理。
- 每次交付內容修改後先核對 `origin/main`，第一次預覽前執行 `node tools/prepare-preview.mjs` 編下一版並建置單檔，再跑 `node --test tools/verify.mjs`，確認離線檔與來源同步。用 `node tools/preview.mjs` 預覽。

## 本專案特有規範與地區豁免（CH / (A) 類硬地區限定）

- **地區分類**：本專案屬於 `webapp-kit/languages.md` 定義之 **(A) 類硬法規／硬格式地區限定 App**，地區代碼（ISO 3166-1 alpha-2）為 **`CH`**，公開清單 `webApps` 投遞標記為 `data-region="CH"`。
- **介面語系豁免**：Beta 期依指示產品內文 UI **僅提供德文（`de`）與英文（`en`）**，其餘首選語系自動回退至 `en`；公開清單 `tools/directory-names.json` 維持完整 18 語系簡短名稱並註明適用瑞士（CH）。待轉正前視需要補齊全 18 語系。
- **目前版號狀態**：首版標記為 `v001 · Beta`（`version.js` 為 `v001`，頁首顯示 `v001 · Beta by TaiOne`）。
- **免責與法規依據**：結果區與「？」說明頁須清楚標示「僅供本機試算參考，非正式法律／稅務／財務或郵政意見」及計算依據（Die Post 2025–2026 瑞士／列支敦斯登國內私人寄件標準費率）。
