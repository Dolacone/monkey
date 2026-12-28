# quick-purchase.test.js

Tests for the pure rules in `quick-purchase.js`, loaded through the script's `module.exports` branch.

- Requests, DOM reading, key suppression, color, and sound are not covered.
  - `DESIGN.md` records how they were checked.

Run with `node --test` in this folder.

## Coverage

- `itemsFor`（REQ-002 條件 2-4、6）：
  - `Blood Bag A+ & O+` 對應入院 `Blood Bag : A+` 與出院 `Blood Bag : O+`。
  - 空白與沒選過的選單都沒有道具。
- `barCountry`（REQ-002 條件 1）：飛行中取目的地，回程取到 `Torn`；海外取所在國家。
- `COUNTRY_ITEMS`（REQ-002 條件 1、3、4）：鍵與旅行社的 11 個目的地名稱相同；United Kingdom 的 sell 有 Xanax、buy 有 Heather。
- `restockFromHash`（REQ-007 條件 1）：讀出網址帶的補貨時間；網址沒有這份資料時是 `null`。
- `COUNTRY_CODES`（REQ-007 條件 2）：和 `COUNTRY_ITEMS` 的國家相同。
- `restockText`（REQ-007 條件 2）：剩 13 秒顯示 `00:13 (18:21)`，剩 190 分鐘顯示 `190:00 (18:21)`；時間已過或沒有時間時是空字串。
- `ITEM_IDS`（REQ-007 條件 3）：每個 buy 選項都有各自的商品 ID。
- `buyOptionText`（REQ-007 條件 3）：顯示 `Heather (18:21)`；時間已過或沒有時間時只有商品名稱。
- `parseStock`：stock 格文字解析成數字，含 `stock` 標籤與千分位逗號。
- `isRestock`（REQ-006 條件 1）：第一次讀數大於 0、任何增加都觸發。
  - 減少與不變不觸發。
- `checkRestock`（REQ-006 條件 1）：目標商品和上一次讀數比，第一次讀數大於 0 或增加時觸發。
  - 商店沒有該商品的列時，保留上一次讀數。
- `packStep`（REQ-003 條件 1）：入院道具、出院道具、填滿賣出道具，最後顯示已打包。
  - self-hosp 空白時直接填滿；sell 空白時不填滿。
- `abroadStep`（REQ-005 條件 1）：
  - 住院中，有出院道具且目標商品有庫存才出院。
  - 不在醫院，先賣出，再在目標商品有庫存時購買。
  - 背包留有出院道具不影響購買。
- `buyPlan`（REQ-005 條件 1）：
  - 數量取空格數與 stock 的較小值。
  - 沒有庫存、不在這間商店、或沒選目標商品時不買。
- `pickOwned`（REQ-003 條件 2）：同名道具優先選派系的。
- `isLowCash`（REQ-003 條件 1、4）：現金低於 $1,000,000 擋下打包，剛好 $1,000,000 不擋。
  - 讀不到現金時不擋。
- `lowCashStep`（REQ-003 條件 5、6）：
  - 進入旅行社且現金不足時提醒，之後被擋的觸發不再提醒。
  - 背包面板比現金早出現時，等讀得到現金再判定進入旅行社。
  - 現金回到 $1,000,000 以上時解除，仍不足時不解除。
- `messageText`（REQ-001 條件 11）：`useItem` 實際回應的 HTML 轉成純文字，冷卻 13714 秒顯示為 `3h 48m`。
- `isTriggerKey`（REQ-001 條件 5-8）：
  - `q`、`Q`、空白鍵觸發，其他按鍵不觸發。
  - 文字輸入框、文字區域、可編輯區域內不觸發，焦點在按鈕上仍觸發。
  - Ctrl、Cmd、Alt、Shift 任一按住都不觸發。
  - 自動重複的按鍵不觸發。
