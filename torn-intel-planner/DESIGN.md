# DESIGN

Module ids, request formats, and stored keys are in `torn-intel-priority.user.md`.

## REQ-001 — 優先組合來源

- 優先組合讀自 `localStorage` 的 `uipref_dp_favorites`，不讀 `/api/ui-prefs`。
  - `localStorage` 在 `document-start` 就能同步讀取。
  - `/api/ui-prefs` 要等網路回應。
- 每次排程都重新讀取，釘選變更在網站下一次排程時生效。

## REQ-001 — 已知限制：網站篩選

- 網站先套用 Departure Planner 的篩選，排程補丁才拿到候選航班。
  - 篩選條件：停用國家、停用類型、黑名單、only items、物品清單、每件最低利潤。
  - 被篩掉的釘選組合不會出現在面板和網站計畫。
- 釘選新組合時，網站篩選也要放行該國家和物品。
- 腳本不替換網站篩選函式。
  - 網站傳給篩選函式的 flight book 狀態，腳本因此讀不到。
  - DM 請求的 `flightBook` 固定送 `false`。

## REQ-002 — header 狀態

- 狀態讀自 `/api/foreign-stock/my-travel`，每 120 秒更新一次。
- 人在 Torn 時，回應只有 `traveling: false` 和 `lastAction`。
- 人在國外時，回應有 `abroad: true`、`abroadCode`、`abroadName`。
- 最晚回程時間是現在時間加上 `FLIGHT_SEC[abroadCode][ticket]`。
  - `FLIGHT_SEC` 抄自 torn-intel 的國家表，網站改表時要同步。
  - `ticket` 取候選航班的 `ticket`，也就是 Departure Planner 所選的機票。
  - header 每 30 秒重繪，回程時間跟著現在時間更新。

## REQ-004 — 設定失敗的紅底

- 設定失敗的航班 id 存在記憶體的 `state.dmFailed`，不寫入 `localStorage`。
  - 重新整理後清除，兩種都沒設的航班回到不加底色。
- 取消勾選成功，或再次設定成功時，從 `state.dmFailed` 移除。

## REQ-008 — Tampermonkey storage 與頁面存取

- API key 存在 Tampermonkey storage，需要 `@grant GM_getValue`、`GM_setValue`。
  - 有 `@grant` 時，腳本跑在 Tampermonkey sandbox，`window` 不是頁面的 window。
  - `TURBOPACK` 補丁和 `__tiPriority` 改掛在 `unsafeWindow`，REQ-006 的 console 檢查才看得到。

## REQ-008 — TickTick 請求

- `api.ticktick.com` 的 CORS 回應 `access-control-allow-origin: *`，允許 `authorization` header。
  - 腳本直接用頁面 `fetch` 呼叫，不用 `GM_xmlhttpRequest`。
- 建 task 不送 `projectId`。
  - DELETE 用的 `projectId` 取自建立時的回應。
- task id 依 slot 存在 `localStorage`，取消勾選時用同一套比對找回這趟的 task。
- TickTick 請求失敗不影響勾選結果和 DM。
- 面板每次重繪會重建 HTML，重繪時保留 API key 和 Xanax 固定價輸入框已輸入的內容和焦點。
- 每個 TickTick 回應都更新 API key 錯誤紀錄：401 記為錯誤，2xx 清除，其他狀態和連線失敗不改變紀錄。
  - 錯誤 token 實測回 401 `invalid_token`。
  - 紀錄存在 Tampermonkey storage，重新整理後沿用；按 Save 存 key 時清除。

## REQ-009 — 價格來源

- bazaar 價取 `/api/foreign-stock/bazaar-prices` 的 `bazaar`。
- 買的物品的國外價取候選航班的 `cashRequired / units`。
- 賣的物品只看 `/api/foreign-stock/shops` 的 `blackMarket`，國外價取 `/api/foreign-stock/live` 該國該物品的 `cost`。
- 價格每 120 秒更新，更新後重算面板，網站計畫在網站下一次排程時跟上。
- 價格讀到之前，候選航班沿用網站的利潤。
- 買的物品沒有 bazaar 價時，buy earning 沿用網站的利潤。
- footer 的 Xanax 價是 item 206 的 bazaar 價，和利潤計算同一來源；價格讀到之前，footer 只顯示趟數和總利潤。
- Xanax 固定價存在 Tampermonkey storage；排程和 footer 使用的價格表把 item 206 的 bazaar 價換成固定價，buy earning、sell earning、Black Market 物品的挑選和第一列的物品挑選都跟著換。
  - 按 Save 後立即重算面板，網站計畫在網站下一次排程時跟上。
  - 輸入框接受 `810000`、`$810,000`；空白或不是正數時清除固定價。

## REQ-009 — 攜帶量

- sell earning 的攜帶量取 `carry × carryMultiplierAt(departAt)`，和 DM 請求的攜帶量同一來源。

## REQ-002 — 第一列

- 第一列是腳本自己產生的 `uni` `:now` 航班，不讀網站候選航班裡的 `uni` `:now` 航班。
  - 出發時間是 `buildCandidates` 參數的 `max(windowStart, departNotBefore)`，和網站立即航班的出發時間同一算法。
    - 從這個時間出發、Xanax 時間落在 LEAVE（含）到 BACK（不含）之間時，改用 Xanax 時間；BACK 是出發時間加兩倍 `FLIGHT_SEC.uni[ticket]`。
    - Xanax 時間每次讀取後重算計畫，第一列的出發時間和物品跟著更新。
  - 網站的 `departNotBefore` 是 Departure Planner 的 `firstDepartureNotBefore`：回到 Torn 的時間加 rest 分鐘，以及住院結束時間，兩者取晚的。
    - 兩者分別受網站 Options 的 wait for flight 與 wait for hospital 控制。
  - 出發時間不晚於 `windowStart` 時，LEAVE 顯示 `NOW`；否則顯示出發時刻。
  - 飛行時間取 `FLIGHT_SEC.uni[ticket]`，`ticket` 取第一個釘選航班的票種。
- 第一列不受列表範圍（下一次睡眠開始）限制，等 Xanax 時間出發時可以晚於範圍結束。
- 棕色底是 `.row.first` 的 class，和 DM 的藍底、紅底分開。
- 物品從 `/api/foreign-stock/live` 的 UK 全部物品挑，不經網站篩選。
  - 抵達時庫存 = 現在庫存 − `currentDrainRatePerMin`（沒有時用 `consumptionRatePerMin`）× 現在到抵達的分鐘，和網站估算貨架存量的消耗率同一來源。
  - 抵達前的補貨不計入。
  - 買的數量 = min(攜帶量, 抵達時庫存)，取 buy earning 總額最高的物品。
  - 沒有物品可買時，這趟只有 sell earning。
- 它只加入可飛判斷和面板，不加入交給 `planDay` 的候選。
  - 可飛判斷的理由是 `afk-departure` 或 `afk-purchase` 時，第一列照樣列出；其他理由照樣排除它。
  - 勾選後存在瀏覽器，放進 `planDay` 的 `pinned`。
  - 這趟沒有補貨時間，勾選不設 DM，也不建 TickTick task。

## REQ-002 — 低於 NOW 的航班

- 門檻取可飛航班中第一列（`uni` `:now`）的每小時利潤；沒有這一列時不隱藏任何航班。
- 隱藏開關存在頁面記憶體，重新整理後回到開啟。
- 隱藏只影響面板列表，不影響網站計畫和 footer。

## REQ-005 — 隱藏 LEAVE 到 BUY 之間有 Xanax 時間的航班

- 只影響面板列表，不影響網站計畫和 footer。
- LEAVE 的深橘色和隱藏共用同一個判斷 `xanaxBeforeBuy`，範圍是 LEAVE（含）到 BUY（不含）。

## REQ-003 — 與網站計畫同步

- 排程補丁一律以空的候選呼叫網站的 `planDay`，`pinned` 是網站傳入的 `pinned` 加上勾選的立即航班。
- 網站把加入的航班存在 `/api/ui-prefs` 的 `dp_added_trips`，格式是 `[country, itemId, restockAt, intervalMin]`。
  - 網站把它解析成航班，放進 `planDay` 的 `pinned`。
  - 網站自己把值存到伺服器和 `localStorage` 的 `uipref_dp_added_trips`。
- 網站計畫寫入補丁包裝網站的 `usePref`，記下 `dp_added_trips` 最近一次 render 的 `setValue`。
  - 網站的 export 物件載入後凍結，只能在 `document-start` 包裝。
- 有補貨時間的航班，勾選時把 slot 加入 `dp_added_trips`，取消時移除同一補貨週期的 slot。
  - 判斷依 BUY 和補貨時間，不依 id：BUY 不早於補貨時間的航班存在網站計畫，其他是立即航班。
  - 網站把加入的 slot 解析成 id 結尾是 `:now` 的航班時，這趟 BUY 在補貨之後，例如 HAW 12:54、BUY 13:57、補貨 13:46。
  - 網站的 `:now` 候選都帶下一次補貨時間；BUY 早於它時買的是現有庫存，slot 會被網站解析成之後的另一趟。
  - 腳本不寫 `dp_removed_trips`：網站把其中的 slot 從候選排除，這趟就不會再出現在面板。
- 可飛判斷傳給網站的 busy 不含網站計畫中的航班，也不含 Dial 的 kept free 時段。
  - 和網站計畫重疊的列照樣列出，由重疊鎖定處理。
  - kept free 讀自 `localStorage` 的 `uipref_dp_dial_kept_free`，網站把它接在 `busy` 後面。
- 勾選框讀 `planDay` 結果中列在面板上的航班。
- 立即航班的勾選存在 `tiPrioritySelection`，放進 `pinned`。
- Turbopack chunk 有兩種格式：module list 直接放在 push 的陣列裡，或包在 IIFE 回傳的陣列裡；`usePref` 的 chunk 是後者。

## 測試範圍

- `torn-intel-priority.user.test.js` 涵蓋：優先組合比對、列表排序與第一列、第一列的 `NOW` 與出發時刻、第一列略過睡眠時段理由、第一列的物品挑選與抵達時庫存、低於 NOW 的航班隱藏與已勾選例外、第一列等 Xanax 時間出發、LEAVE 到 BUY 之間有 Xanax 時間的航班隱藏與已勾選和第一列例外、第一列不受範圍限制、只列利潤大於 0 的航班、PROFIT 文字、DEST 縮寫、header 狀態文字、Xanax 與 OC 線的位置、OC 標色範圍、DM 底色、TickTick task 名稱與時間、buy earning 與 sell earning 的計算、Black Market 物品的挑選、footer 的 Xanax 價、Xanax 固定價、API 按鈕的顯示條件、網站計畫 slot 的加入與移除、勾選存在網站或瀏覽器的判斷、kept free 時段不擋航班。
- 以下在 torn-intel 實際頁面手動確認：
  - 模組補丁是否生效（`window.__tiPriority.patched`）。
  - 排程結果和面板版面。
  - 價格 API 的回應格式、真實候選航班重算後的利潤、第一列通過可飛判斷。
  - 飛往 UK 途中 15:54：第一列出發時間 18:05 與網站 `departNotBefore` 相同，LEAVE 顯示 `18:05`。
  - 睡眠時段 01:00-06:00 內的 04:21：網站對第一列回 `afk-departure`，面板第一列仍顯示 `NOW`。
  - 飛行中、最早 12:54 出發、Xanax 時間 16:35：第一列 12:54 出發、15:26 回來，Xanax 時間在 BACK 之後，LEAVE 顯示 `12:54`，棕色底。
  - Xanax 時間 16:35：LEAVE 在 16:35 前、BUY 在 16:35 後的 JPN 15:09、UK 15:36、15:53、16:11、HAW 16:34 都沒勾選，不列出。
  - TickTick task 的建立與刪除、API 按鈕與 API key 儲存。
  - 網站計畫同步：Dial 加入的 HAW 12:44 網站回 `too-early`，不列出；勾選 HAW 19:38 後 `dp_added_trips` 多出 20:41 的 slot，Dial 出現 19:38 到 21:44；取消後兩者都移除，這趟仍列出、未勾選；過程中沒有自動排入的航班。
  - 12:37，Dial 加入的 HAW 12:54（id `haw:1485:now`、補貨 13:46）：取消勾選寫出的 `dp_added_trips` 只剩 12:11 的 slot，這趟仍是網站候選、可飛判斷沒有理由；再勾選寫出 12:11 和 13:46 兩個 slot（攔下寫入和 DM 請求，沒送到網站）；kept free 15:09-18:58 內的 JPN 17:21 列出；和 HAW 12:54 重疊的 UK 第一列、ARG 14:06、HAW 14:16 鎖住列出。
