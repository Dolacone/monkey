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

## REQ-006 — Torn PDA 的載入順序

- Torn PDA v4.1.2 關閉瀏覽器時移除所有 userscript 和 `GM_*`，從 shortcut 開啟時先裝回 userscript，再裝回 `GM_*`。
  - 啟動時呼叫 `GM_*` 會拋出 `ReferenceError`，補丁裝不上，重新整理也一樣。
  - 腳本等計算計畫或繪製面板時才讀 `GM_getValue`。
- 測試以沒有 `GM_*` 和 `unsafeWindow` 的環境執行整個腳本；Torn PDA 上的面板要在手機上確認。

## REQ-008 — TickTick 請求

- `api.ticktick.com` 的 CORS 回應 `access-control-allow-origin: *`，允許 `authorization` header。
  - 腳本直接用頁面 `fetch` 呼叫，不用 `GM_xmlhttpRequest`。
- 建 task 不送 `projectId`，task 進使用者的預設清單。
- task 的 content 是 `tiPriority <JSON>`，JSON 是這趟的 key 加上 `kind`（`leave` 或 `restock`）。
  - 第一列的 key：`country`、`itemId`、勾選當下的出發時間 `departAt`。
  - 其他航班的 key：`country`、`itemId`、`restockAt`、`intervalMin`。
- 取消勾選時 GET `/project/inbox/data`，content 的 key 相符的 task 都 DELETE，`projectId` 取自查詢回應。
  - 第一列比對出發時間，其他航班比對補貨週期（`sameCycle`），所以其他瀏覽器建的 task 也找得到。
  - content 沒有 `tiPriority` 前綴的 task 不比對，1.5.10 以前建的 task 因此不會被刪。
  - `inbox` 這個 project id 用 TickTick MCP 查詢有效；用 API Token 查詢還沒在真實帳號驗證。
- TickTick 請求失敗不影響勾選結果和 DM。
- 面板每次重繪會重建 HTML，重繪時保留 API key 和 Xanax 固定價輸入框已輸入的內容和焦點。
- 每個 TickTick 回應都更新 API key 錯誤紀錄：401 記為錯誤，2xx 清除，其他狀態和連線失敗不改變紀錄。
  - 錯誤 token 實測回 401 `invalid_token`。
  - 紀錄存在頁面記憶體 `state.tickTickKeyBad`，重新整理後回到沒有錯誤；按 Save 存 key 時清除。

## REQ-009 — 價格來源

- bazaar 價取 `/api/foreign-stock/bazaar-prices` 的 `bazaar`。
- 買的物品的國外價取候選航班的 `cashRequired / units`。
- 賣的物品只看 `/api/foreign-stock/shops` 的 `blackMarket`，國外價取 `/api/foreign-stock/live` 該國該物品的 `cost`。
- 價格每 120 秒更新，更新後重算面板，網站計畫在網站下一次排程時跟上。
- 網站產生候選航班前，會用 Prices 的價格丟掉每件利潤不大於 0 的物品（`rejections` 的 `unprofitable`）。
  - 航班來源補丁把其中的優先組合用 `objective: "stockUp"` 再產生一次，網站的這個模式不檢查利潤。
  - 網站自己的每件利潤不變。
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
  - 出發時間是 `buildCandidates` 參數的 `max(windowStart, departNotBefore)`，和網站 `:now` 候選航班的出發時間同一算法。
    - 從這個時間出發、Xanax 時間落在 LEAVE（含）到 BACK（不含）之間時，改用 Xanax 時間；BACK 是出發時間加兩倍 `FLIGHT_SEC.uni[ticket]`。
    - Xanax 時間每次讀取後重算計畫，第一列的出發時間和物品跟著更新。
  - 網站的 `departNotBefore` 是 Departure Planner 的 `firstDepartureNotBefore`：回到 Torn 的時間加 rest 分鐘，以及住院結束時間，兩者取晚的。
    - 兩者分別受網站 Options 的 wait for flight 與 wait for hospital 控制。
  - 出發時間不晚於 `windowStart` 時，LEAVE 顯示 `NOW`；否則顯示出發時刻。
  - 飛行時間取 `FLIGHT_SEC.uni[ticket]`，`ticket` 取第一個釘選航班的票種。
- 第一列不受列表範圍（下一次睡眠開始）限制，等 Xanax 時間出發時可以晚於範圍結束。
- 棕色底是 `.row.first` 的 class，和 DM 的藍底、紅底分開。
- 物品從 `/api/foreign-stock/live` 的 UK 物品中，國家 `uni` 的釘選物品挑，不經網站篩選。
  - 抵達時庫存 = 現在庫存 − `currentDrainRatePerMin`（沒有時用 `consumptionRatePerMin`）× 現在到抵達的分鐘，和網站估算貨架存量的消耗率同一來源。
  - 抵達前的補貨：`restockAt` 之後每 `intervalAvgMin` 分鐘補一次，現在之後、抵達之前的每一次都把 `avgRestockQty` 加到剩下的庫存上，剩下的庫存不低於 0，再用同一消耗率扣到抵達。
  - 買的數量 = min(攜帶量, 抵達時庫存)，取 buy earning 總額最高的物品。
  - 沒有物品可買時，這趟只有 sell earning。
- 它只加入可飛判斷和面板，不加入交給 `planDay` 的候選。
  - 可飛判斷的理由是 `afk-departure` 或 `afk-purchase` 時，第一列照樣列出；其他理由照樣排除它。
- 勾選存在頁面記憶體 `state.checkedFirst`：物品、勾選當下的出發時間和回程時間。
  - 第一列的出發時間早於勾選時的回程時間時，算同一趟；之後的第一列是未勾選。
  - 勾選的第一列放進 `planDay` 的 `pinned`，和網站計畫的航班重疊時不放。
  - 勾選不設 DM。
  - restock task 的時間取 `/api/foreign-stock/live` 該物品的 `restockAt`；時間已過或沒有時只建 leave task。
- 沒有物品可買時，`units` 是 0，BUY 顯示 `N/A`。

## REQ-002 — 低於 UK 賣 Xanax 的航班

- 門檻由 `ukXanaxPerHour` 計算：UK Black Market 的 Xanax 價減去使用中的 Xanax 價，乘攜帶量，除以兩倍的 `FLIGHT_SEC.uni`。
  - 攜帶量用該航班出發時間的 `carryMultiplierAt`，和該航班的 sell earning 一致。
  - 還沒讀到價格，或沒有候選航班可判斷機票種類時，門檻是 0，不隱藏任何航班。
- 隱藏開關存在頁面記憶體，重新整理後回到開啟。
- 隱藏只影響面板列表，不影響網站計畫和 footer。

## REQ-005 — 隱藏 LEAVE 到 BUY 之間有 Xanax 時間的航班

- 只影響面板列表，不影響網站計畫和 footer。
- LEAVE 的深橘色和隱藏共用同一個判斷 `xanaxBeforeBuy`，範圍是 LEAVE（含）到 BUY（不含）。

## REQ-003 — 與網站計畫同步

- 排程補丁一律以空的候選呼叫網站的 `planDay`，沒有優先組合航班時也一樣；`pinned` 是網站傳入的 `pinned` 加上勾選的第一列。
- 沒有優先組合航班、網站計畫也沒有航班時，`view.hidden` 為 true，面板不顯示。
- 網站把加入的航班存在 `/api/ui-prefs` 的 `dp_added_trips`，格式是 `[country, itemId, restockAt, intervalMin]`。
  - 網站把它解析成航班，放進 `planDay` 的 `pinned`。
  - 網站自己把值存到伺服器和 `localStorage` 的 `uipref_dp_added_trips`。
- 加入的航班互相重疊時，網站保留較晚加入的一趟，另一趟不放進 `pinned`，但 slot 仍在 `dp_added_trips`。
  - `leftOutTrips` 用 slot 和網站候選航班比對補貨週期，找回被排除的那趟和它的新時間，只收和網站計畫重疊的。
  - 找回的航班只加入面板，不加入交給 `planDay` 的 `pinned`；取消另一趟後，網站自己把它排回計畫。
  - 補貨時間早於下次可出發時間的 slot 是已經飛過的航班，不比對。
  - 被網站篩選排除的物品不在候選航班裡，找不回來。
- 勾選的第一列以勾選當下的出發和回程時間判斷衝突。
- footer 的衝突訊息取代 `Site timeline follows within a minute.`；其他訊息照樣顯示。
- 網站計畫寫入補丁包裝網站的 `usePref`，記下 `dp_added_trips` 最近一次 render 的 `value` 和 `setValue`。
  - 網站的 export 物件載入後凍結，只能在 `document-start` 包裝。
- 第一列以外的航班，勾選時把 slot 加入 `dp_added_trips`，取消時移除同一補貨週期的 slot。
  - 腳本不寫 `dp_removed_trips`：網站把其中的 slot 從候選排除，這趟就不會再出現在面板。
- 網站計畫中的航班（`planDay` 的 `pinned` 中有物品的）不經可飛判斷，也不受利潤、時段、低於 UK 賣 Xanax、Xanax 時間的條件限制。
- 可飛判斷傳給網站的 busy 不含網站計畫中的航班，也不含 Dial 的 kept free 時段。
  - 和網站計畫重疊的列照樣列出，由重疊鎖定處理。
  - kept free 讀自 `localStorage` 的 `uipref_dp_dial_kept_free`，網站把它接在 `busy` 後面。
- 勾選框讀 `planDay` 結果中列在面板上的航班。
- 啟動時刪除舊版存在瀏覽器的 `localStorage` `tiPrioritySelection`、`tiPriorityTickTickTasks`。
- Turbopack chunk 有兩種格式：module list 直接放在 push 的陣列裡，或包在 IIFE 回傳的陣列裡；`usePref` 的 chunk 是後者。

## REQ-010 — 補貨時間經網址帶到 Torn

- Torn 頁面讀不到 torn-intel。
  - Torn 的 CSP `connect-src` 擋下頁面對 torn-intel.com 的請求。
  - Torn PDA 的 app 請求不帶瀏覽器的登入，`/api/foreign-stock/live` 沒有登入時回 401。
  - `/api/travel/cat-assist` 只接受 CAT Script，其他 `source` 回 426。
- 資料放在網址的 `#` 後面，不會送到 Torn 的伺服器。
- 降落後的第一次補貨由網站自己的 `shopItems` 和 `restockAfter` 算出。
  - 網站的飛行卡片用同一組函式。
  - `/api/foreign-stock/live` 的 `restockAt` 只有下一次補貨。
  - 飛行中找不到這兩個函式時，footer 顯示讀取失敗，不開啟 Torn。

## 測試範圍

- `torn-intel-priority.user.test.js` 涵蓋：優先組合比對、列表排序與第一列、第一列的 `NOW` 與出發時刻、第一列略過睡眠時段理由、第一列的物品挑選與抵達時庫存、低於 UK 賣 Xanax 的航班隱藏與已勾選例外、第一列等 Xanax 時間出發、LEAVE 到 BUY 之間有 Xanax 時間的航班隱藏與已勾選和第一列例外、第一列不受範圍限制、只列利潤大於 0 的航班、PROFIT 文字、DEST 縮寫、header 狀態文字、Xanax 與 OC 線的位置、OC 標色範圍、DM 底色、TickTick task 名稱與時間、buy earning 與 sell earning 的計算、網站因虧錢丟掉的優先組合的保留、Black Market 物品的挑選、footer 的 Xanax 價、Xanax 固定價、API 按鈕的顯示條件、網站計畫 slot 的加入與移除、衝突航班的找回與 footer 文字、第一列勾選只對那一趟有效、第一列 BUY 的 `N/A`、網站計畫的航班一律列出、TickTick task content 的 key 與比對、第一列 restock task 的時間、帶到 Torn 的補貨時間格式、飛行中目的地國家的降落後補貨時間、kept free 時段不擋航班。
- 以下在 torn-intel 實際頁面手動確認：
  - 模組補丁是否生效（`window.__tiPriority.patched`）。
  - 排程結果和面板版面。
  - 價格 API 的回應格式、真實候選航班重算後的利潤、第一列通過可飛判斷。
  - 飛往 UK 途中 15:54：第一列出發時間 18:05 與網站 `departNotBefore` 相同，LEAVE 顯示 `18:05`。
  - 睡眠時段 01:00-06:00 內的 04:21：網站對第一列回 `afk-departure`，面板第一列仍顯示 `NOW`。
  - 飛行中、最早 12:54 出發、Xanax 時間 16:35：第一列 12:54 出發、15:26 回來，Xanax 時間在 BACK 之後，LEAVE 顯示 `12:54`，棕色底。
  - Xanax 時間 16:35：LEAVE 在 16:35 前、BUY 在 16:35 後的 JPN 15:09、UK 15:36、15:53、16:11、HAW 16:34 都沒勾選，不列出。
  - API 按鈕與 API key 儲存。
  - 網站計畫同步：勾選 HAW 19:38 後 `dp_added_trips` 多出 20:41 的 slot，Dial 出現 19:38 到 21:44；取消後兩者都移除，這趟仍列出、未勾選；過程中沒有自動排入的航班。
  - 12:37，Dial 加入的 HAW 12:54（id `haw:1485:now`、補貨 13:46）：取消勾選寫出的 `dp_added_trips` 只剩 12:11 的 slot，這趟仍是網站候選、可飛判斷沒有理由；再勾選寫出 12:11 和 13:46 兩個 slot（攔下寫入和 DM 請求，沒送到網站）；kept free 15:09-18:58 內的 JPN 17:21 列出；和 HAW 12:54 重疊的 UK 第一列、ARG 14:06、HAW 14:16 鎖住列出。
  - 14:07 在 iframe 載入這一版（GM storage、`localStorage` 寫入、`dp_added_trips` 的 setter、非 GET 請求和 TickTick 都攔下，沒送出）：
    - `patched` 4 項；舊版三個 key 的刪除被攔下記錄，真實頁面的值仍在。
    - 勾選第一列 UK 16:35：沒有寫 `dp_added_trips`，沒有 DM 請求；建 `16:35 Torn United Kingdom` 和 `14:23 Torn restock`，content 帶 `uni`、198、出發時間。取消勾選：GET inbox，只刪這兩個 task。
    - 取消網站計畫的 HAW 17:24：送兩次 `plan-alerts` 取消 DM，GET inbox，刪除另一個瀏覽器建的同補貨週期 task，`dp_added_trips` 寫出移除 18:02 的 slot；沒有 `tiPriority` 前綴的 task 保留。
    - 釘選清空時：`planDay` 結果只有網站計畫的 HAW 17:24 和 JPN 19:37，面板只列這兩趟，沒有第一列。
  - 在 iframe 載入這一版（寫入都攔下），`dp_added_trips` 換成 HAW 22:57（slot 存 22:32）和 JPN 23:36：兩趟都亮紅底、可取消，footer 顯示 `JPN 21:34 overlaps HAW 21:54. Uncheck one.`；取消 JPN 後 HAW 回到網站計畫並恢復藍底。
  - 飛往 Japan 途中在 iframe 載入這一版（寫入都攔下、不開啟 Torn），按 `Torn`：Japan 的 Xanax 16:44 和網站飛行卡片相同，Chopsticks 帶降落後的 20:08，UK 的商品帶下一次補貨。
