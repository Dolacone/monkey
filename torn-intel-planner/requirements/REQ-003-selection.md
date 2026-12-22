# REQ-003 — 勾選航班進計畫

## 情境

> 使用者「will only use widget for managing plan, and it should always be first priority truth」：在列表上「select which trip to include into plan」，網站計畫跟著改。計畫要「store the user plan into intel website setup (including plan fact and alerts)」，並「store minimal information in browser as possible」。網站計畫一律只有使用者挑的航班，「完全沒有自動排程」。補貨時間改變、讓已勾選的航班互相衝突時，網站會把其中一趟排除在行程外，面板上那趟跟著消失，提醒卻還在，「使用者也不知道出了什麼事情」。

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
10. 補貨時間改變，讓兩趟已勾選的航班時間重疊（含 rest 時間）時，兩趟都留在面板，維持勾選。
    - 兩趟整列以亮紅底加框顯示，取代原本的底色。
    - LEAVE、BUY、BACK 顯示新的時間。
    - footer 顯示衝突的兩趟，例如 `HAW 17:37 overlaps JPN 19:13. Uncheck one.`。
    - 兩趟的勾選框都不鎖住，由使用者取消其中一趟。
    - 使用者取消之前，兩趟的 DM 和 TickTick task 都保留。
11. 衝突的航班時間不再重疊時，恢復成一般已勾選的航班，footer 的衝突訊息消失。
