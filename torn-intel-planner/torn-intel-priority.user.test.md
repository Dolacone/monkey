# torn-intel-priority.user.test.js

Tests for the pure rules in `torn-intel-priority.user.js`, loaded through the script's `module.exports` branch.

- Startup without `GM_*` is covered by running the whole script in a `node:vm` context.
- Other module patching, planning through the site's `planDay`, DM requests, TickTick requests, and panel DOM are not covered.
  - `DESIGN.md` records how they were checked.

Run with `node --test` in this folder.

## Coverage

- `pinsFrom`（REQ-001 條件 1）：網站釘選 `{ code, itemId }` 轉成國家 + 物品組合，沒有釘選時是空清單。
- `isPinned`（REQ-001 條件 1）：國家和物品都相同才算優先組合。
  - 同物品不同國家、同國家不同物品都不算。
- `byLeaveThenBack`（REQ-002 條件 9）：依 LEAVE 排序，LEAVE 相同時依 BACK 排序。
- `byListOrder`（REQ-002 條件 9、19）：第一列排最前面，即使它的 LEAVE 比較晚；其他列不論網站的 id，都照 LEAVE 排序。
- `leaveText`（REQ-002 條件 19）：
  - 第一列在網站計畫起點出發時，LEAVE 顯示 `NOW`；其他列顯示時間。
  - 飛往 UK 途中，第一列 18:05 才能出發時，LEAVE 顯示 `18:05`。
- `canFly`（REQ-002 條件 9、19）：睡眠時段內 04:05，網站回 `afk-departure` 或 `afk-purchase` 時，第一列可飛，其他列不可飛；`cash-cap` 時第一列也不可飛。
- `withEarnings`（REQ-009 條件 1、2、3）：
  - Japan Xanax 的利潤是 bazaar 價減國外價乘 28，加上 Vicodin 的 sell earning。
  - UK 買 Inkwell 的航班也加上 Xanax 的 sell earning。
  - sell earning 乘攜帶量，buy earning 乘購買數量；`expectedProfit` 的 buy earning 乘 `expectedUnits`。
  - 目的地沒有賺錢的 Black Market 物品時，只有 buy earning。
  - 網站原本的利潤被取代。
  - 買的物品沒有 bazaar 價時沿用網站的 buy 利潤，價格還沒讀到時航班不變。
- `ukNowTrip`（REQ-002 條件 19）：網站沒有 UK 候選航班也產生第一列；挑 UK 釘選物品中抵達時還有庫存、buy earning 最高的物品，例如 Heather 勝過 Inkwell；Heather 現在有貨但飛行中賣完時改挑 Inkwell，只買剩下的數量；沒有物品可買時只算 sell earning。
  - 釘選的 Nessie Plushie、Heather、Red Fox Plushie 抵達前都賣完時，有庫存但沒釘選的 Ketamine 不買，BUY 顯示 `N/A`；Ketamine 釘選在 UK 時才買，釘選在其他國家不算。
  - 14:28 時三樣釘選物品現在的庫存都撐不到 17:51 落地，算進落地前的補貨後買得到，挑 Red Fox Plushie；沒有補貨量時 BUY 是 `N/A`。
  - 補貨量加到剩下的庫存上，每隔補貨間隔再補一次；已過的補貨時間和落地後的補貨不算。
  - 晚出發時，庫存消耗從現在算到抵達：Heather 撐得過 76 分鐘的飛行，撐不過等 2 小時 16 分鐘再飛，改挑 Inkwell。
  - REQ-008 條件 3：帶上買的物品的補貨時間，物品沒有補貨時間時是 `null`。
- `sellPick`（REQ-009 條件 3）：挑國外價高於 bazaar 價最多的 Black Market 物品，UK 是 Xanax 而不是 Cannabis，沒有賺錢的物品時不挑。
- `marketFrom`（REQ-009 條件 3）：從 torn-intel 的回應取 bazaar 價和各國 Black Market 物品的國外價，非 Black Market 物品和沒有 bazaar 價的物品不收。各國全部物品另外保留現在庫存、每分鐘消耗量、補貨時間、平均補貨量和補貨間隔，消耗量優先取 `currentDrainRatePerMin`，沒有補貨時間時是 `null`。
- `withLossSources`（REQ-009 條件 1）：網站因虧錢丟掉的 CAN Xanax 已釘選時保留；沒釘選的虧錢物品和沒有價格的物品照樣丟掉。
- `footerText`（REQ-009 條件 4）：總利潤後面加上 Xanax 的 bazaar 價，例如 `1 selected · +$2.5m (with Xanax $825,000)`；只有其他物品的 bazaar 價或價格還沒讀到時，不加括號。
- `withXanaxPrice`（REQ-009 條件 5）：固定價 $810,000 時，Japan Xanax 的 buy earning 是 $3,071,544，UK 航班的 Xanax sell earning 是 $1,371,608，footer 顯示 `$810,000`；原本的價格表不被改動；沒有固定價時用 bazaar 價。
- `xanaxPriceFrom`（REQ-009 條件 5）：`810000` 和 `$810,000` 都讀成 810000，空白輸入清除固定價。
- `showApiButton` 與 `keyBadAfter`（REQ-008 條件 5）：確認正確的 key 不會留下 API 按鈕，只有 401 會讓它出現，5xx 不會；沒有 key 時它出現，才能輸入第一個 key。
- `isProfitable`（REQ-002 條件 9）：該趟利潤大於 0 才列出，利潤為 0 或負數的航班不列。
- `ukXanaxPerHour`（REQ-002 條件 20）：Xanax 的 UK 收購價減去使用中的 Xanax 價，乘攜帶量，除以 UK 來回時數；固定價會改變結果；UK 沒有收購 Xanax 時是 0。
- `shownRows`（REQ-002 條件 9、13、20、21）：隱藏開啟時，標準 521k/h 下 CAN 470k/h 不列出，HAW 645k/h、JPN 839k/h 和 UK 航班列出；只賣 Xanax 的 UK 航班等於標準，照樣列出；已勾選的 CAN 照樣列出；隱藏關閉時列出範圍內所有賺錢的航班。
  - REQ-005 條件 7：Xanax 13:40 時，13:32 出發、15:26 購買的 JPN 沒勾選就不列出，勾選後照樣列出；13:40 等 Xanax 出發的第一列、13:40 購買的 HAW 照樣列出；沒有 Xanax 時間時全部列出。
  - REQ-002 條件 19：第一列等 Xanax 到 23:30 出發，晚於 23:00 的睡眠開始也照樣列出，範圍外的其他航班不列出。
  - REQ-002 條件 9：網站計畫中虧錢的航班和範圍外的航班照樣列出；不在網站計畫時不列出。
- `ukDepartAt`（REQ-002 條件 19）：13:00 出發、15:32 回來時，Xanax 13:40 或 15:31 改為等 Xanax 出發，LEAVE 顯示 `13:40`；Xanax 15:32 或 18:00 時照樣 13:00 出發，LEAVE 顯示 `NOW`；最早 18:05、Xanax 17:30 時維持 18:05；沒有 Xanax 時間時不變。
- `xanaxBeforeBuy`（REQ-005 條件 7）：Xanax 時間等於 LEAVE 時算，等於 BUY 時不算。
- `withSlot`（REQ-003 條件 3、4）：勾選時加入 `[country, itemId, restockAt, intervalMin]`，同一補貨週期（相差不到半個補貨間隔）的舊 slot 被取代；取消時只移除同週期的 slot，同物品的下一週期和其他物品保留。
- `leftOutTrips`（REQ-003 條件 10、11）：HAW 補貨從 18:00 變成 18:40、和 JPN 重疊而被網站排除時，以新的時間找回 HAW；不重疊、已在網站計畫、補貨早於下次可出發時間時都不算衝突，rest 時間算進重疊。
- `conflictPairs` 與 `conflictText`（REQ-003 條件 10）：衝突的兩趟依 LEAVE 排序，顯示 `HAW 17:37 overlaps JPN 19:13. Uncheck one.`。
- `firstRowChecked`（REQ-003 條件 5）：13:00 勾選、15:32 回來的第一列，13:40 或換了物品的 14:00 第一列仍是勾選；15:32 以後出發的第一列、沒有勾選、其他國家的列都不是。
- `withoutKeptFree`（REQ-002 條件 9）：只移除和 kept free 完全相同的 busy 時段，其他 busy 保留。
- `profitText` 與 `money`（REQ-002 條件 7）：該趟利潤加上括號內的每小時利潤，3 小時 $3m 顯示 `$3.0m (1.0m/h)`，金額單位是小寫 `k`、`m`。
- `destOf`（REQ-002 條件 5）：`jap` 顯示 `JPN`，`haw` 顯示 `HAW`。
- `lineIndex`（REQ-005 條件 3、4，REQ-007 條件 3、4）：線放在 BUY 不晚於該時間的最後一列之後，沒有這種列時放在最前面，沒有時間時不放。
- `inFlight`（REQ-007 條件 6）：OC 時間在 LEAVE（含）到 BACK（不含）之間才標色。
- `dmTone`（REQ-004 條件 7、8、9）：兩種 DM 都設好是藍底，設定失敗或只設好一種是紅底，其他不加底色。
  - 兩種都設好時，即使先前失敗過也是藍底。
- `tickTickTasks`（REQ-008 條件 1、2、3、4）：
  - 名稱是 `<HH:MM> Torn <國家>` 與 `<HH:MM> Torn restock`，`jap` 是 Japan，`uni` 是 United Kingdom。
  - 名稱的時間和到期時間，leave task 是 LEAVE 本身，restock task 是補貨時間本身。
  - task 不帶提醒。
  - content 帶這趟的 key，名稱不帶；`taskKeyFrom` 讀回 key，其他 task 的 content 和壞掉的 JSON 讀成 `null`。
  - 沒有補貨時間時只建 leave task。
- `taskRestockAt`（REQ-008 條件 1、3）：第一列用買的物品還沒到的補貨時間，已過或沒有時是 `null`；其他航班用這趟的補貨時間。
- `sameTaskKey`（REQ-008 條件 4）：第一列只比對勾選時的出發時間，其他航班比對補貨週期，物品不同不算；其他 task 不算。
- `buyText`（REQ-002 條件 8）：第一列沒有物品可買時 BUY 顯示 `N/A`，有物品時和其他列一樣顯示時間。
- `statusText`（REQ-002 條件 16）：
  - 飛行中顯示目的地和抵達時間，例如 `Torn at 11:12`。
  - 人在國外顯示所在國家和最晚回程時間：Hawaii 的 WLT 在 14:25 出發顯示 `return at 15:28`，Japan 的 airstrip 顯示 `16:55`。
  - 人在 Torn 顯示 `in Torn`。
  - 還沒讀到飛行狀態時不顯示。
- `restockHash`（REQ-010 條件 2）：各國商品的補貨時間轉成 Quick Purchase 讀的格式，沒有補貨時間的商品不收。
- `landingRestocks`（REQ-010 條件 2）：飛往某國途中，該國商品改用網站預估的降落後第一次補貨；回程和沒有飛行時不改。
- 啟動（REQ-006 條件 1）：`GM_*` 和 `unsafeWindow` 還不存在時，腳本不出錯，`249186.X` 補丁照樣裝上。
