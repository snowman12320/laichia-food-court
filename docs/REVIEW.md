# 來企呷飯｜評閱對照

[作品首頁](../README.md)　·　[驗收與重跑](TEST.md)　·　[AI 協作](AI.md)　·　[提案 PDF](LaiChia-Proposal.pdf)

## 1. 交付項目對照

| 題目要求 | 在哪裡 | 備註 |
| --- | --- | --- |
| 產品提案 | [LaiChia-Proposal.pdf](LaiChia-Proposal.pdf)（1 頁） | 只談第一階段 MVP：誰需要、與現有做法比較、範圍、目前缺少的部分 |
| 可執行的前端 MVP | [LaiChia.html](../LaiChia.html) | 單檔離線，免安裝 |
| 原始碼 | [app/app.vue](../app/app.vue)、[app/utils/engine.ts](../app/utils/engine.ts)、[app/components/](../app/components) | Nuxt 4、Vue 3、TypeScript |
| README | [README.md](../README.md) | 首屏有介紹影片、試用、操作截圖、原始碼、文件、測試 |
| 正常與異常驗收 | [TEST.md §1](TEST.md#1-正常與異常驗收) | 每列都有預期、實際輸出與測試位置 |
| 至少三項風險及實際驗證 | 本頁 §3 | 5 項，其中 4 項有實際測試 |
| 2–3 段 AI 協作與本人決策 | [AI.md](AI.md) 01–03 | 決策引用決策表原文 |
| 節省時間處、一次錯誤修正 | [AI.md](AI.md) 後半 | 不估算節省比例（沒有工時紀錄） |
| 成果展示（影片或截圖＋操作步驟） | README「操作截圖」7 張＋「五步試一筆訂單」 | 另有 [1 分鐘動畫介紹](../videos/LaiChia-Short.mp4) |

## 2. 評分權重對照

| 權重 | 建議看 | 能看到的證據 |
| --- | --- | --- |
| 創意 25% | README 截圖 4–7 | 「先確認桌位才送單」＋「占位時保住同一筆訂單」：A17 不變、T01 → T02、只補 5 分、不重收款 |
| 市場 25% | 提案 1、2 | 與桌邊 QR code 點餐、櫃位排隊點餐、同行者守桌的比較表：先看到空位、可選多家店、不必走到櫃位 |
| 工程 25% | README「重點程式位置」；[engine.ts](../app/utils/engine.ts) | 純函式狀態機＋模擬 API；39 項規則測試、9 組 DOM、Chromium 與手機模擬；同一份測試對照修正前 3／10、修正後 10／10 |
| AI 15% | [AI.md](AI.md) | 三段本人決策（附決策表編號）；AI 找到的 7 個 bug 照實寫明；一次製作錯誤與修正 |
| 資安 10% | 本頁 §3；[TEST.md §3](TEST.md#3-輸入與安全相關測試) | 文字輸出不執行 HTML、輸入驗證、舊請求與重複請求、不對外連線、不寫入瀏覽器儲存；並寫明前端無法取代伺服器授權 |

## 3. 風險與實際驗證

| # | 風險 | 目前做法 | 實際驗證 | 尚未處理 |
| --- | --- | --- | --- | --- |
| 1 | 備註被當成 HTML 執行（XSS） | Vue 文字插值；程式中沒有 `v-html`、`innerHTML` | 輸入 `<b id="unsafe">測試</b>`，頁面 `#unsafe` 數量 0（[ui.cjs:158](../test/ui.cjs#L158)、[browser.cjs](../test/browser.cjs)） | 正式後端仍需輸出編碼與內容長度限制 |
| 2 | 舊請求或連按造成重複送單、重複延後 | 操作期間鎖畫面（[app.vue:193](../app/app.vue#L193)）；版本標記＋回應前比對（[engine.ts:225](../app/utils/engine.ts#L225)、[487–493](../app/utils/engine.ts#L487)） | 舊確認被拒；同時兩次延後只生效一次（[acceptance:52](../test/acceptance.test.mjs#L52)、[L63](../test/acceptance.test.mjs#L63)） | 跨裝置需伺服器交易與冪等鍵 |
| 3 | 不合法輸入讓狀態錯亂 | 引擎統一驗證（[engine.ts:111](../app/utils/engine.ts#L111)） | 1.5 份、0 人、81 字備註、不存在的店、負時間都被拒（[engine.test.mjs:38](../test/engine.test.mjs#L38)、[L59](../test/engine.test.mjs#L59)） | — |
| 4 | 個資外洩或對外傳送 | 不收真實資料：測試手機與固定驗證碼；離線單檔 | 手機模擬測試記錄所有請求：對外請求 0、`localStorage`／`sessionStorage` 0 筆（[mobile.cjs](../test/mobile.cjs)） | 正式版要定義手機號碼保存期限與刪除責任 |
| 5 | 任何人都能按「場務」「櫃位」按鈕 | 單頁示範，角色切換只是畫面分頁 | 未做防護，**這是已知限制** | 正式版需登入、角色授權與操作紀錄 |

## 4. 公開來源核對（2026-12-15，無登入瀏覽）

| 來源 | 用在哪 | 核對結果 |
| --- | --- | --- |
| 台北 101 購物中心 B1 頁、《食力》2021-03-10 報導 | 只當空間氛圍參考 | 101 頁面可開但未見美食街內容；作品中的商場與店家為虛構，環景與餐點為 AI 示意 |

沒有引用無法讀取或核對的資料。

## 5. 已知限制

- 無後端：一次一家、單一頁面、單一場次；付款、簡訊、LINE 皆模擬。
