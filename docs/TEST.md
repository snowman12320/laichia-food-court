# 來企呷飯｜驗收與重跑

[作品首頁](../README.md)　·　[評閱對照與風險](REVIEW.md)　·　[AI 協作](AI.md)

**2026-12-15 在本機實際重跑**：Node.js 24.2.0、npm 11.3.0、Playwright 1.62.1（Chromium 151，無頭模式）。下列每一項都有執行紀錄；沒跑的會直接寫「未測」。

## 1. 正常與異常驗收

每次先按「重來」，選阿福牛肉麵、2 人、1 份、不勾設備，以測試手機選 T01 並確認送單。

| 類型 | 路徑 | 預期 | 實際（自動測試輸出） | 測試位置 |
| --- | --- | --- | --- | --- |
| 正常 | 接單 → 備妥 → 付款領取 → 確認離席 → 清潔 | 送單時防連按；備妥才起算 60 分；清潔後才開放 | 「處理中…」出現；A17 T01，12:00 備妥，保留至 13:00，離席後待清潔，清潔後空桌 | [ui.cjs:88](../test/ui.cjs#L88) |
| 異常 | 付款失敗 → 重試 → 回報占位 → +5 分 → 核實換桌 | 可重試；同一取餐號；只補 5 分；不能再付款 | 顯示「模擬付款失敗，請重試」；A17 T01 13:00 → A17 T02 13:05，無付款按鈕 | [ui.cjs:113](../test/ui.cjs#L113) |
| 異常 | 付款後先過 10 分鐘才回報，再過 5 分鐘換桌 | 只補「回報到換桌」的 5 分，不是 15 分 | 本機錄影最終狀態：時鐘 12:15、A17・T02・13:05 | [engine.ts:437](../app/utils/engine.ts#L437) |
| 異常 | 滿座 → 候位 → 取消後重排 → 釋出兩桌 | 重排不插隊；第一桌給前一組；輪到才可送單 | 「前面 1 組」→「前面 0 組」→「輪到你了」；第一次釋出時沒有送單按鈕 | [ui.cjs:158](../test/ui.cjs#L158) · [browser.cjs](../test/browser.cjs) |
| 異常 | 需兒童椅＋有四人家庭候位時被占位 | 受害家庭優先，但仍須有兒童椅，排除原桌 | A17 移至 T03，13:05 到期，13:10 複查 | [engine.test.mjs:353](../test/engine.test.mjs#L353) |
| 異常 | 查訂單輸入 `000000` | 查不到 | 顯示「驗證碼不符」；改輸 `123456` 取回 A17 | [ui.cjs:235](../test/ui.cjs#L235) · [app.vue:145](../app/app.vue#L145) |
| 異常 | 3D 場景載入失敗或逾時 | 改從餐廳清單選店 | 兩例都能選到海味小食堂 | [fallback.cjs](../test/fallback.cjs) |

## 2. 新增十項情境：修正前後對照

同一份 [acceptance.test.mjs](../test/acceptance.test.mjs) 套在上一版引擎（`f6296f3`）與本版：

| 引擎 | 通過 | 失敗 |
| --- | --- | --- |
| 上一版 | 3 | 7 |
| 本版 | 10 | 0 |

上一版失敗的 7 項：舊確認請求替新一輪送單（[L52](../test/acceptance.test.mjs#L52)）、同時兩次延後都生效（[L63](../test/acceptance.test.mjs#L63)）、舊催單提示未失效（[L72](../test/acceptance.test.mjs#L72)）、付款重試後提示處理錯誤（[L82](../test/acceptance.test.mjs#L82)）、未到場改入座後舊複查仍有效（[L97](../test/acceptance.test.mjs#L97)）、換桌期間仍引導回舊桌（[L106](../test/acceptance.test.mjs#L106)）、到期後原倒數未失效（[L113](../test/acceptance.test.mjs#L113)）。

另一組較早的回測要分開看：再前一版引擎（`4ba172b`）跑上一版的規則測試，20 過 5 失敗，失敗集中在占位換桌與四人候位的優先順序（[engine.test.mjs:353](../test/engine.test.mjs#L353)、[L377](../test/engine.test.mjs#L377)）、售完延長、到期後的操作限制、份量與設備型別。兩組回測的測試檔不同，**不要合計**。

## 3. 輸入與安全相關測試

| 風險 | 怎麼測 | 實際結果 |
| --- | --- | --- |
| 備註被當成 HTML 執行（XSS） | 在備註輸入 `<b id="unsafe">測試</b>` 後送單 | 櫃位看到的是原字串，頁面上 `#unsafe` 元素數量為 0（[ui.cjs:158](../test/ui.cjs#L158)、[browser.cjs](../test/browser.cjs) 兩層都測） |
| 不合法輸入 | 直接呼叫引擎：1.5 份、0 人、81 字備註、不存在的店、負的時間 | 全部被拒；含標記的備註保留為純文字（[engine.test.mjs:38](../test/engine.test.mjs#L38)、[L59](../test/engine.test.mjs#L59)） |
| 重複請求／舊請求 | 模擬 220 ms 延遲期間推進狀態、同時送兩次延後 | 舊請求回「狀態已更新，請重新確認」；兩次延後只生效一次（[acceptance:52](../test/acceptance.test.mjs#L52)、[L63](../test/acceptance.test.mjs#L63)、[engine.test.mjs:289](../test/engine.test.mjs#L289)） |

限制：以上都在同一頁、同一個瀏覽器內。角色切換只是畫面分頁，不是權限控管；版本標記只保護本機場次。正式服務需由伺服器驗證身分、訂單歸屬、桌位交易與付款去重。

## 4. 各層自動測試

| 指令 | 範圍 | 本次結果 |
| --- | --- | --- |
| `npm test` | 25 項規則、4 項導覽、10 項新增情境 | 39／39 |
| `npm run build` | Nuxt 靜態建置 | 通過 |
| `./node_modules/.bin/vue-tsc --noEmit --project .nuxt/tsconfig.app.json` | 型別檢查 | 通過 |
| `npm run offline` | 打包成單一 `LaiChia.html` | 通過，SHA-256 `66a40aab…07ffd91` |
| `npm run check:offline` | 產生內嵌自測頁 `LaiChia-Check.html` | 通過，SHA-256 `a63abe23…41cb8db1` |
| `npm run ui` | 模擬 DOM，9 組流程 | 9 組 PASS |
| `npm run test:panorama` | 環景拖曳、縮放、三店、全螢幕替代（3 種畫布） | 3 組 PASS |
| `npm run test:court` | 3D 走道繞行、小地圖、選店（2 種寬度） | 2 組 PASS |
| `npm run test:fallback` | 場景載入失敗、逾時 | 2 組 PASS |
| `npm run e2e` | Chromium 實際瀏覽器，1440 與 390 寬各跑完整長流程 | PASS 1440、PASS 390 |
| `npm run test:mobile` | Playwright 的 iPhone 13、Pixel 7 裝置描述（觸控、DPR、行動版 UA），tap 操作換桌路徑 | 兩種都 PASS，A17・T01→T02・13:00→13:05，頁面無橫向捲動、無 JS 錯誤 |

**範圍有重疊，數字不能相加。** 例如換桌在規則、DOM、Chromium、手機模擬四層都有測。

## 5. 重跑方式

```sh
npm ci
npm test
npm run build
./node_modules/.bin/vue-tsc --noEmit --project .nuxt/tsconfig.app.json
npm run offline
npm run check:offline
npm install --prefix test
npx --prefix test playwright install chromium
npm run ui
npm run test:panorama
npm run test:court
npm run test:fallback
npm run e2e
npm run test:mobile
```

`npm run offline` 會覆寫根目錄的 `LaiChia.html`。本次重建結果與交件檔逐位元相同。

## 6. 還沒驗證的部分

- **手機實機未測**：手機測試是 Chromium 的裝置模擬，不是 iOS Safari（WebKit）。虛擬鍵盤、安全區、實際觸控手感與效能仍需真機確認。截圖中按鈕外的淡藍色方框是 Chromium 模擬的點擊高亮。
- **Safari 自測頁**：`LaiChia-Check.html` 可在桌機 Safari 打開後自動點按並檢查 16 個項目。本檔與上一版交件檔逐位元相同；上一版曾在 macOS Safari 跑出 16／16，**這次沒有重跑 Safari**。
- **多裝置同時搶桌、真實付款、簡訊與 LINE**：沒有後端，未測。
- **家庭試辦**：尚未進行。
