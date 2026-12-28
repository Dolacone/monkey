# quick-purchase.js

## 頁面範圍

- `https://www.torn.com/page.php?sid=travel`
  - 旅行社：`body[data-country="torn"]`、不在飛行中、頁面有背包面板。
  - 飛行中：`body[data-traveling="true"]`。
  - 海外：其他情況。

| 頁面 | 訊息列 |
|---|---|
| 旅行社 | 腳本插入的 `div.qp-bar` |
| 飛行中 | `section[class*='flightProgressSection___']` |
| 海外 | `.info-msg-cont .msg` |

## 進入點

- `document-idle` 時執行一次。
- `MutationObserver` 監看 `document.body`。
  - 選項：`childList`、`subtree`、`characterData`。
  - 每次變動插入缺少的設定表與旅行社訊息列。
  - 目前國家改變時，重建設定表。
  - 每次變動讀現金，判斷剛進入旅行社時是否提醒，以及是否解除提醒。
  - 每次變動重新讀目標商品的 stock。
  - 提醒中，每次變動把綠色 class 加回訊息列。
- `setInterval` 每秒更新商品列的補貨時間。
- `document` 的 `click`，在捕獲階段監聽。
  - 點擊落在訊息列內時，執行一個動作。
- `document` 的 `keydown`，在捕獲階段監聽。
  - 條件：頁面有訊息列，且按下 `q` 或空白鍵。
- `document` 的 `keyup`，在捕獲階段監聽。
  - 攔下觸發過的那一次空白鍵的 `keyup`。
- 每個動作結束後，送出 `window` 的 `focus` 事件。

## 設定

- `localStorage` 鍵 `quickPurchase.countries`，值為 JSON `{ "<國家>": { hosp, sell, buy } }`。
  - 例如 `{ "United Kingdom": { "hosp": "", "sell": "Xanax", "buy": "Heather" } }`。
  - 空字串是空白選項。
- 設定表 `div.qp-settings` 插在 `#travel-root` 前面。
  - 內含標題 `Quick Purchase: <國家>` 與三個 `select`：`#qp-hosp`、`#qp-sell`、`#qp-buy`。
  - 目前國家不在 `COUNTRY_ITEMS` 時，只有標題。

## 補貨時間

- 網址 `#qpRestock=<資料>` 由 `torn-intel-priority.user.js` 的 `Torn` 按鈕帶來。
  - 資料是 `<國家代碼>.<商品 ID>.<unix 秒數>`，以逗號分隔，例如 `uni.268.1798481520`。
  - 國家代碼與 Torn 國家名稱的對照是 `COUNTRY_CODES`。
- 啟動時存進 `localStorage` 鍵 `quickPurchase.restock`，值為 JSON `{ "<國家代碼>.<商品 ID>": <unix 秒數> }`。
  - 網址沒有這份資料時，沿用上次存的值。

## Request

路徑 `/page.php?sid=travelData&step=<step>`，由 Torn 的 `window.addRFC` 加上 `rfcv`，header `X-Requested-With: XMLHttpRequest`。

| step | Method | 內容 |
|---|---|---|
| `inventory` | GET | 回傳 `slots`，每格 `{ ID, item }` |
| `searchItem` | POST | `FormData` `q=<名稱>`，回傳 `list`，每項 `{ id, name, faction, disabled }` |
| `addSlotItem` | POST | `{"itemID": <id>}`，派系的加 `"factionItem": "1"` |
| `fillSlotItems` | POST | `{"itemID": <id>}` |
| `useItem` | POST | `{"slotID": <ID>}` |
| `sellItem` | POST | `{"slotID": <ID>, "amount": <n>}` |
| `buy` | GET | `&itemID=<id>&amount=<n>` |

- `inventory` 的空格是 `item: null` 的格子。
- 回應帶 `success: false` 時視為失敗。
- 回應的 `message` 是 HTML。
  - `<span data-time="<秒>">` 換成時長，其餘標籤移除。

## DOM 掛鉤

| 資料 | 選擇器 |
|---|---|
| 是否住院 | `body[data-layout="hospital"]` |
| 商品列 | `[class*='stockTableWrapper___'] li` |
| 商品名稱 | `button[class*='itemNameButton___']` |
| stock | `[class*='cell___']` 中含 `[class*='srOnly___']` 文字 `stock` 的那一格 |
| 購買時的商品 ID | `form#item-<ID>-form` |
| 補貨時間的商品 ID | 商品名稱按鈕的 `aria-controls`，格式 `item-<ID>-itemInfoWrapper` |
| 背包面板 | `ul[aria-label^='Inventory']` |
| 旅行社目的地 | `[class*='destDropdownToggler___'] [class*='fromToValue___']` |
| 飛行中目的地 | 飛行訊息列文字 `<出發地> to <目的地>.` |
| 海外國家 | 海外訊息列文字 `You are in <國家> and have` |
| 現金 | `#user-money` 的 `data-money` |

腳本改動的 DOM：

- 訊息列加 class `qp-active`，隱藏原文字。
- 訊息列內附加 `span.qp-status`，顯示狀態。
- 訊息列加 class `qp-green`，綠色背景。
- 整頁背景改 `document.body.style.backgroundColor`。
  - 補貨提醒與現金不足提醒共用紅色背景。
- 商品名稱按鈕後面插入 `span.qp-restock`，顯示補貨時間。
- `#qp-buy` 的選項文字加上預期時間，`value` 維持商品名稱。
- `#travel-root` 前面插入 `div.qp-settings`。
- 旅行社時，`div.qp-settings` 後面插入 `div.qp-bar`，離開旅行社時移除。

## 選擇器穩定性

- 去程途中 `body[data-abroad]` 已是 `"true"`，飛行判斷只看 `data-traveling`。
- 背包 DOM 的格子標籤 `"<名稱> slot N"` 保留原編號，且在使用道具後不會立刻更新。
  - 背包內容一律讀 `step=inventory`。
- class 名稱帶雜湊後綴。
  - 一律用 `[class*='名稱___']` 子字串比對。
