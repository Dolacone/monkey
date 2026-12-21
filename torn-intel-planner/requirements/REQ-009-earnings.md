# REQ-009 — 利潤計算

## 情境

> 航班利潤跟著網站的價格設定，而且只算從國外買回來的收益，看不到「UK 賣 xanax 也很賺」這種帶出去賣的收益。使用者要「物品價格固定採用 bazaar price & overseas price」：buy earning = bazaar price - overseas price，sell earning = overseas - bazaar。「每個行程都改用 buy and sell」，UK 的現在出發是「現在過去能買到的 + Xanax sell price」。每趟帶出去賣的物品，自動挑該國 sell earning 最高的 Black Market 物品。footer 看不到利潤用的是哪個 Xanax 價格：使用者要在總利潤旁顯示「xanax current price (the price you used for calculation)」，例如 `1 selected +$2.5m (with Xanax $825,000)`。Xanax 價只能跟著 bazaar 價：使用者要「add a setting button for user to config the xanax fixed price ( affects all calculations)」。

## 行為

1. 每趟航班的利潤是 buy earning 加 sell earning。
   - 面板的 PROFIT、footer 總利潤和 priority 模式的排程，都用這個利潤。
   - 不採用網站 Prices 的價格設定。
2. buy earning 是 bazaar 價減國外價，乘上這趟買的數量。
   - 例如 Japan Xanax 國外價 $700,302、bazaar 價 $815,000、買 28 個時，buy earning 是 $3,211,544。
3. 每趟航班帶目的地 sell earning 最高的 Black Market 物品去賣：sell earning 是該物品的國外價減 bazaar 價，乘上這趟的攜帶量。
   - 例如 UK 的 Black Market 物品中 Xanax 最高：國外價 $858,986、bazaar 價 $815,000、攜帶量 28 時，sell earning 是 $1,231,608。
   - 立即航班和等補貨的航班都加。
   - 目的地沒有國外價高於 bazaar 價的 Black Market 物品時，這趟不帶物品出去，sell earning 是 0。
4. footer 的總利潤後面顯示利潤計算用的 Xanax 價。
   - 例如 `1 selected · +$2.5m (with Xanax $825,000)`。
5. 使用者設定 Xanax 固定價時，所有利潤計算的 Xanax 價改用固定價，取代 bazaar 價。
   - 例如固定價 $810,000、Japan Xanax 國外價 $700,302、買 28 個時，buy earning 是 $3,071,544。
   - 例如固定價 $810,000、UK Xanax 國外價 $858,986、攜帶量 28 時，sell earning 是 $1,371,608。
   - footer 顯示固定價，例如 `(with Xanax $810,000)`。
   - 清空固定價並儲存時，改回 bazaar 價。
6. header 的 `<NOW` 按鈕左邊有 `Xanax` 按鈕。
   - 按 `Xanax` 時，面板顯示 Xanax 固定價輸入框和 Save 按鈕。
   - 按 Save 時，存下固定價，輸入框收起。
