# 來企呷飯｜帶孩子的家長，不用派人守桌

[![來企呷飯：先選座位，再點餐](docs/images/cover.jpg)](https://snowman12320.github.io/laichia-food-court/)

**▶ 線上試用：[snowman12320.github.io/laichia-food-court/](https://snowman12320.github.io/laichia-food-court/)**（免安裝、免帳號，電腦或手機瀏覽器直接開）

### ▶ 1 分鐘介紹影片

https://github.com/user-attachments/assets/9c11b33d-c2d2-47a8-8414-dc1085e93361

### ▶ 操作示範影片（分 9 步看實際操作）

https://github.com/user-attachments/assets/393c8aaa-dcdb-47db-b387-e0a215fc54bd

> 影片有旁白與背景音樂，播放時請開聲音。原始高畫質檔與字幕在 [videos/](videos/)。

選好餐、先確認桌位才送單；餐點備妥才開始算 60 分鐘。回到桌邊若被人坐走，場務換桌時**取餐號不變、只補回等待的分鐘、不會再收一次錢**。

前端工程初試作品 · Nuxt 4 ／ Vue 3 ／ TypeScript · 單館三店、一次一家的離線前端原型（無後端）

| 先看 | 再試 | 想深入 |
| --- | --- | --- |
| ▶ [1 分鐘介紹影片](videos/LaiChia-Short.mp4)：動畫圖解看重點（有旁白，另附 [字幕](videos/LaiChia-Short.srt)） | 🖱 [線上試用](https://snowman12320.github.io/laichia-food-court/)：點開就能操作；也可下載 [LaiChia.html](LaiChia.html) 離線開啟 | 💻 原始碼：[app/app.vue](app/app.vue) → [app/utils/engine.ts](app/utils/engine.ts) |
| 🎬 [操作示範影片](videos/LaiChia-Steps.mp4)：分 9 步看 `LaiChia.html` 實際怎麼操作（有旁白與背景音樂，另附 [字幕](videos/LaiChia-Steps.srt)）· 📸 下方 7 張截圖 | 📋 下方「五步試一筆訂單」 | 📄 [產品提案（1 頁 PDF）](docs/LaiChia-Proposal.pdf) · [評閱對照與風險](docs/REVIEW.md) |
| | ✅ [驗收紀錄與重跑指令](docs/TEST.md) | 🤝 [AI 協作與本人決策](docs/AI.md) |

> 建議直接用 [線上試用](https://snowman12320.github.io/laichia-food-court/)。若要離線使用：點進 `LaiChia.html` 後按右上角下載鍵（Download raw file），再用 Chrome 或 Safari 開啟。

## 五步試一筆訂單（約 2 分鐘）

桌機左邊是顧客，右邊是櫃位與場務；手機寬度用頂端按鈕切換角色。三個角色共用同一頁的資料，時間只靠按鈕推進。「重來」或重新整理會清空。

| 步驟 | 操作 | 應該看到 |
| --- | --- | --- |
| 1 顧客 | 「重來」→ 阿福牛肉麵 → 保留 2 人、1 份、不勾設備 →「以測試手機驗證並選位」→ T01 →「確認送單」 | 取餐號 **A17**，等待接單 |
| 2 櫃位 | 「接單」→「餐點備妥」（中間不要快轉） | 12:00 備妥，T01 保留到 **13:00** |
| 3 櫃位 | 「付款失敗」→「核對付款並領取」 | 先顯示付款失敗；重試成功後付款按鈕消失 |
| 4 顧客＋場務 | 顧客「桌位被占用，請場務協助」→ 場務「+5 分」→「核實換桌並補時」 | **A17 不變，T01 → T02，13:00 → 13:05**，沒有再付款按鈕 |
| 5 場務 | 「T02 確認離席」→「T02 清潔完成」 | 先待清潔，清潔後才重新開放；T01 另外處理 |

**想看滿座與候位**：驗證後由場務按「模擬滿座」，顧客「加入候位」，場務按兩次「釋出一桌」（第一次先給前一組）。若勾了兒童椅，換桌會改配 T03，不是 T02。查訂單示範碼 `123456`，輸入 `000000` 可看錯誤；請勿輸入真實個資。

## 操作截圖（成果展示）

以下 7 張取自本機 Chromium 實際操作 `LaiChia.html` 的錄影畫面，沒有另做假介面。左邊綠框是顧客端（家長手機畫面），右邊橘框是店家端（櫃位與場務）。

| | |
| --- | --- |
| ![首頁：360° 環景選櫃位](docs/images/01-lobby.jpg) **1. 首頁**：拖曳環景找櫃位（環景為 AI 示意圖） | ![選好餐點](docs/images/02-menu.jpg) **2. 選餐**：份量、備註、用餐人數、是否需要兒童椅 |
| ![選擇座位](docs/images/03-seat.jpg) **3. 先選桌**：確認桌位後才能送單 | ![等待接單](docs/images/04-confirmed.jpg) **4. 送單**：取餐號 A17、預約 T01，櫃位收到新訂單 |
| ![可以取餐了](docs/images/05-ready.jpg) **5. 餐點備妥**：12:00 才開始計時，T01 保留到 13:00；櫃位可試「付款失敗」再重試 | ![回報桌位被占](docs/images/06-report.jpg) **6. 桌位被占**：家長回報後計時暫停，場務核實（模擬時間 12:05） |
| ![換桌完成](docs/images/07-moved.jpg) **7. 換桌完成**：A17 不變，T01 → T02，13:00 → 13:05，不用再付一次錢 | |

## 重點程式位置

| 功能 | 程式 |
| --- | --- |
| 選櫃位、選餐；操作期間鎖住畫面 | [choose](app/app.vue#L167) · [run](app/app.vue#L193) |
| 找空桌、滿座時候位與釋出桌位 | [available](app/utils/engine.ts#L103) · [allocate](app/utils/engine.ts#L135) |
| 確認桌位才送單 | [confirm](app/utils/engine.ts#L302) |
| 餐點備妥才開始計時 | [ready](app/utils/engine.ts#L356) |
| 付款失敗，原單重試 | [payFail／pay](app/utils/engine.ts#L397) |
| 回報占位、換桌 | [report](app/utils/engine.ts#L411) · [move](app/utils/engine.ts#L427) |
| 換桌只補損失的分鐘（現在 − 回報時刻） | [engine.ts 437–441](app/utils/engine.ts#L437) |
| 晚回來的舊請求會被拒絕（版本標記比對） | [engine.ts 225](app/utils/engine.ts#L225) · [487–493](app/utils/engine.ts#L487) |
| 離席、清潔後才重新開放 | [leave／clean](app/utils/engine.ts#L457) |
| 情境測試 | [acceptance.test.mjs](test/acceptance.test.mjs) |

1 分鐘介紹片以程式繪製的親子風動畫圖解為主，附一張實際操作畫面；旁白是 Google Gemini 合成的台灣腔中文語音（AI 合成）。環景與餐點圖是 AI 示意，商場與三間店都是虛構，沒有使用台北 101 或任何商場的實拍。

## 驗收摘要

| 層級 | 本版實際重跑（2026-12-15） |
| --- | --- |
| 規則與導覽 `npm test` | 39／39 通過（含 10 項新增情境） |
| 新增情境回測 | 同一份 10 項測試套在上一版引擎：3 過 7 失敗；本版 10／10 |
| 模擬 DOM `npm run ui` | 9 組流程通過 |
| Chromium 瀏覽器 `npm run e2e` | 1440 與 390 寬各跑完整流程，通過 |
| 手機觸控模擬 `npm run test:mobile` | iPhone 13、Pixel 7 裝置描述，換桌後 A17・T02・13:05 |
| 建置 | Nuxt 靜態建置、vue-tsc 型別檢查、離線單檔打包皆通過 |

各層範圍有重疊，**不能相加**。細節與重跑指令見 [docs/TEST.md](docs/TEST.md)。

## 從原始碼啟動

建議 Node.js 24 與 npm 11，首次安裝需要網路。

```sh
npm ci
npm test
npm run dev
```

## 作品範圍與聲明

- 單一前端場次：一頁同時模擬顧客、櫃位、場務；手機驗證、付款、LINE 通知都是模擬，沒有後端、帳號或金鑰。
- 跨店不合併結帳：每筆訂單各自向一家店結帳。家人在不同店點餐時，可申請併桌，桌主同意後共用同一張桌（規則已定，畫面還沒做）。
- 目前缺少：伺服器端授權與訂單歸屬、跨裝置同步、以交易鎖定桌位、付款去重與核帳。
- 構想延續個人舊作「來企排隊」。產品規則（目標家庭、計時起點、例外處理）由本人決定；程式、測試、示意圖與影片由 AI 協助產生，本人負責選擇與驗收，詳見 [docs/AI.md](docs/AI.md)。
