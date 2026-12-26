# ch-post-paket 專案知識庫

> 最後更新日期：2026-12-27
> 本檔為 `ch-post-paket` 專案專屬知識（純標準 Markdown、隨專案 Git 保存）。

## 🎯 第一層：願景、憲法與真人原話

- **專案願景**：讓在瑞士（CH）寄信或寄包裹的使用者，量完長寬高與重量後 1 秒看懂會落在 B5/B4 信件、PostPac 2/10/30 kg 還是直接跳成 CHF 31+ 的 Sperrgut（超規大件），並比較 A-Post / B-Post 與 Online 標籤折扣。
- **憲法原則**：
  - **(A) 類硬地區限定 (`CH`)**：公開清單標記 `data-region="CH"`，介面與說明清楚標示適用瑞士／列支敦斯登國內郵件。
  - **語系**：UI 支援 `de` + `en`（自動回退 `en`），`tools/directory-names.json` 維持全 18 語系。
  - **雙導流與隱私**：`#moreApps` 放「？」彈窗底部、`#share` 放「？」彈窗頂端；100% 本機計算、零 CDN、零上傳。

## 💡 第二層：技術真相與法規細節

- `2026-12-27`｜B5 厚度 2–5 cm 加價與 B4 跳級規則｜瑞士郵政 B5（≤ 25 × 17.6 cm）厚度超過 2 cm 且 ≤ 5 cm 時加收 `CHF 2.00` Formatzuschlag；若超過 5 cm 或 B4（35.3 × 25 cm）厚度超過 2 cm，則跳入 PostPac 包裹級距（CHF 9.00+）。
- `2026-12-27`｜Sperrgut 觸發與 Gurtmass 計算｜任一邊 > 100 cm、或第二長邊 > 60 cm（亦即至少兩邊 > 60 cm）、或未包裝／圓筒異形，即觸發 Sperrgut（Economy CHF 31.00 / Priority CHF 32.50）；國內最大上限為最長邊 250 cm、Gurtmass（`L + 2W + 2H`）400 cm、重 30 kg。
- `2026-12-27`｜Online `-CHF 1.50` 僅適用包裹｜線上製單折扣適用於 PostPac 與 Sperrgut，不適用信件（信件在 UI 自動停用此開關避免誤導）。
