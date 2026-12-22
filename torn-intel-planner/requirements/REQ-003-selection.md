# REQ-003 — 勾選航班進計畫

## 情境

> 使用者「will only use widget for managing plan, and it should always be first priority truth」：在列表上「select which trip to include into plan」，網站計畫跟著改。計畫要「store the user plan into intel website setup (including plan fact and alerts)」，並「store minimal information in browser as possible」。網站計畫一律只有使用者挑的航班，「完全沒有自動排程」。

## 行為

1. 在網站計畫中的航班，勾選框打勾。
2. 網站計畫只包含勾選的航班，加上網站自己固定的行程。
3. 勾選立即航班以外的航班時，以網站的 Add a flight 方式把這趟加進網站計畫。
   - 加入的航班存在網站，其他裝置打開網站時也在網站計畫中。
4. 取消勾選立即航班以外的航班時，把這趟從網站計畫移除。
5. 勾選立即航班時，這趟不加入網站計畫，勾選只在這次開啟的頁面有效。
   - 勾選不延續到之後同組合的立即航班。
6. 瀏覽器只存 TickTick API key 和 Xanax 固定價。
7. 勾選後，面板立即更新。
8. 網站的時間軸和卡片在一分鐘內跟上勾選結果。
9. 勾選變更後沒有其他訊息時，footer 顯示 `Site timeline follows within a minute.`。
