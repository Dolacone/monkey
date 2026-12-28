# DESIGN

Selectors, request formats, and stored keys are in `quick-purchase.md`.

## REQ-001 — 直接送 request

- 每個動作直接送 travel bundle 用的 request，與 Torn Oracle 相同。
  - 確認框與手機的數量面板都不經過，兩種排版走同一條路徑。
- 背包內容每次觸發都重讀 `step=inventory`。
  - 背包 DOM 更新較慢。
- 每個動作結束後送出 `window` 的 `focus` 事件。
  - travel bundle 的 RTK Query 開了 `refetchOnFocus`，會重抓商店、背包與住院狀態。

## REQ-001 — 訊息列狀態文字

- 訊息列由 React 管理。
- 腳本不改它的文字節點。
  - 加 class，用 `font-size:0` 和 `display:none` 隱藏原文字。
  - 再附加自己的 `span`。
- React 之後更新金額時不會衝突。

## REQ-001 — 空白鍵與已取得焦點的按鈕

- 空白鍵 `keyup` 時，瀏覽器會點擊取得焦點的按鈕。
- 腳本在捕獲階段攔下觸發的 `keydown` 與對應的 `keyup`。
  - 兩者都呼叫 `preventDefault()` 與 `stopPropagation()`。
- 結果：一次按鍵只執行腳本的那一步，也不捲動頁面。

## REQ-002 — 設定存放

- 存在 torn.com 的 `localStorage`。
  - Tampermonkey 的 `GM_setValue` 需要 `@grant`，會讓腳本改在沙盒執行，讀不到 `window.addRFC`。
- 每次選擇時，存下該國三個選單的值。
  - 存檔時把目標商品的 stock 讀數重設，新的目標商品以第一次讀數判斷。
- 設定表只在目前國家改變時重建。
  - 選擇後不重建，選單保持焦點與展開狀態。

## REQ-002 — 各國物品清單

- 清單寫死在腳本的 `COUNTRY_ITEMS`。
  - 旅行社頁的 `step=travelAgency` 只有國家與航班，沒有各國商品。
  - 跨站讀 torn-intel 需要 `@grant GM_xmlhttpRequest`，會讓腳本改在沙盒執行。
- 來源是 torn-intel 的 `/api/foreign-stock/live` 與 `/api/foreign-stock/shops`。
  - buy 是 `live` 裡該國 `cost > 0` 的物品。
  - sell 是 `shops.blackMarket` 列出的該國物品。
  - Torn 的商店增減物品時，要手動更新清單。
- 鍵是 Torn 的國家名稱，與旅行社的 `fromToValue___` 文字相同，例如 `United Kingdom`、`UAE`。

## REQ-002 — 目前國家

- 旅行社讀 `To:` 下拉選單按鈕內的 `fromToValue___`。
  - 下拉清單裡的每個國家也有 `fromToValue___`，只有按鈕內的是已選的目的地。
- 飛行中與海外的國家文字，在 travel bundle 裡都取自伺服器回傳的國家名稱。
  - 飛行中：`<出發地> to <目的地>.`，取 `to` 後面的國家。
  - 回程的目的地是 `Torn`，`COUNTRY_ITEMS` 沒有它，因此沒有任何道具。
  - 海外：`You are in <國家> and have ...`。

## REQ-003 — 旅行社打包

- 打包 request 的格式取自頁面原生 Add 與 Fill 按鈕實際送出的內容。
- 旅行社沒有訊息列，腳本插一條在 React 管理的節點之外。

## REQ-003 — 現金不足

- 現金讀側欄 `#user-money` 的 `data-money`。
  - 每次觸發與每次 DOM 變動都重讀。
  - 讀不到時當成未知，不擋打包，也不提醒或解除。
- 「進入旅行社」是 `atAgency()` 由否轉是的那一次 DOM 變動，含頁面載入。
  - 讀不到現金的變動不算，等到第一次讀得到現金的變動才判定。
  - 頁面載入時，背包面板比 `#user-money` 早出現 30 到 60 ms。
- 補貨提醒與現金不足提醒共用紅色背景。
  - 第一個提醒記下原本背景色。
  - 兩個提醒都解除後才恢復。

## REQ-006 — 補貨偵測

庫存變動有三個來源：

- WebSocket `travelShop` / `itemsUpdated` 推送。
- 視窗重新取得焦點或重新連線時，重抓 `step=shop`。
- 購買後重抓。

三者最後都改寫 stock 那一格，因此腳本監看 DOM，不只訂閱 WebSocket。

- 每個目標商品各自保留上一次的 stock 讀數。
- 商店沒有該商品的列時，保留上一次讀數，不算補貨。

## REQ-006 — 提示音

- 瀏覽器的自動播放限制要求使用者先在頁面上互動過。
  - `play()` 被擋時只記 console，不影響變色。
- 第一次讀數發生在頁面剛載入時，使用者通常還沒互動。
  - 這次的提示音最容易被擋。

## REQ-006 — 提醒中再次觸發

- 提醒尚未解除時再次觸發，不覆寫記下的原本背景色。

## REQ-007 — 補貨時間

- 資料由網址帶來，不從 Torn 頁面請求 torn-intel。
  - 原因見 `../torn-intel-planner/DESIGN.md` 的 REQ-010。
- 商品 ID 讀名稱按鈕的 `aria-controls`。
  - travel bundle 每一列都有這個按鈕，售完的列也有。
- 時間放在名稱格的第二行，商品列維持 35px 高。
- buy 選單用寫死的 `ITEM_IDS` 對應商品 ID。
  - 旅行社與飛行中沒有商店列表，頁面上讀不到 ID。
  - `COUNTRY_ITEMS` 的 buy 增加物品時，要同時補上 ID。

## 測試覆蓋

- 自動測試：見 `quick-purchase.test.md`。
- 手動檢查：
  - 打包 request 格式：使用者在旅行社以原生 Add、Fill 打包，頁面上的 fetch 監聽器記錄 body 與回應。
  - `step=useItem`：使用者在飛往日本途中以 console 送出，回應 `success: true`，`body[data-layout]` 變成 `"hospital"`。
  - 日本住院中讀 DOM：訊息列與商店列表仍在。
  - 出院、賣出、購買：使用者以 v1.2.0 在日本實際完成。
  - 現金來源：飛往日本途中，Chrome 旅行頁的 `#user-money` 有 `data-money="1390"`，與顯示的 `$1,390` 相同。
    - 654px 寬的手機排版也有 `#user-money`，元素出現時已帶 `data-money`。
  - 旅行社現金不足時擋下觸發：654px 寬時點擊訊息列與按 `q` 都顯示 `PACK: blocked`，沒有送出打包 request。
  - 載入時的提醒：654px 與 1300px 寬的 iframe 各載入一次以上，背包面板都比 `#user-money` 早出現。
    - 同一份 DOM 順序下，`lowCashStep` 在現金出現的那次變動提醒一次。
  - 旅行社設定表：在 United Kingdom 選擇後 `quickPurchase.countries` 存下該國三個值；目的地切到 Japan 時三個選單為空，切回 United Kingdom 時帶入原本的值。
  - 補貨時間：在 Chrome 1000px 與 500px 寬的模擬海外頁載入整份腳本，售完與有庫存的列都顯示倒數，已過的時間不顯示。
  - buy 選單的補貨時間：在 Chrome 的模擬海外、飛行中、旅行社頁載入整份腳本，選項顯示預期時間，存下的選擇仍是商品名稱。
  - 飛往 United Kingdom 途中載入旅行頁，網址的 `#qpRestock` 沒有被 Torn 移除。
- 尚未檢查：
  - 實際海外頁面與 Torn PDA 的補貨時間顯示，包含 buy 選單。
  - 飛行中與海外讀到的國家名稱和 `COUNTRY_ITEMS` 的鍵相同。
  - 手機版排版的旅行社目的地選擇器。
  - 旅行社點擊訊息列打包。
  - 飛行中點擊訊息列入院。
  - 出院後不重新整理頁面時，`body[data-layout]` 是否變回非住院。
  - 數量小於空格數的 `buy`。
  - 旅行社現金不足：現金回到 $1,000,000 以上時恢復背景。
  - 不重新整理頁面時，`#user-money` 的 `data-money` 是否隨現金即時更新。
