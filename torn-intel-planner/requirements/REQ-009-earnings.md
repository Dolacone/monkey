# REQ-009 — 利潤計算

## 情境

> 航班利潤跟著網站的價格設定，而且只算從國外買回來的收益，看不到「UK 賣 xanax 也很賺」這種帶出去賣的收益。使用者要「物品價格固定採用 bazaar price & overseas price」：buy earning = bazaar price - overseas price，sell earning = overseas - bazaar。「每個行程都改用 buy and sell」，UK 的現在出發是「現在過去能買到的 + Xanax sell price」。每趟帶出去賣的物品，自動挑該國 sell earning 最高的 Black Market 物品。footer 看不到利潤用的是哪個 Xanax 價格：使用者要在總利潤旁顯示「xanax current price (the price you used for calculation)」，例如 `1 selected +$2.5m (with Xanax $825,000)`。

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
4. footer 的總利潤後面顯示利潤計算用的 Xanax bazaar 價。
   - 例如 `1 selected · +$2.5m (with Xanax $825,000)`。
