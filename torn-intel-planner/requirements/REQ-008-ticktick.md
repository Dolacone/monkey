# REQ-008 — TickTick 提醒

## 情境

> 勾選航班時只有 torn-intel 的 Discord DM，TickTick 上看不到這趟的時間。使用者要網站 DM 照舊，在 TickTick 為 leave 和 restock 各排一筆 task，時刻是「exact timing minute without the before adjusting set on the site」，時間「same as website settings (the clicked timing, no further auto update)」。task 名稱前帶時間，例如「12:34 Torn travel: japan leave」，「no need to setup the timer with ticktick embed timer」。TickTick API key 要能從 header 的「API」按鈕更換，存法是「store in tampermonkey storage (keep on script version changes)」。

## 行為

### 建立與刪除

1. 勾選有補貨時間的航班時，網站計畫和 DM 照 REQ-004 設定，另外在 TickTick 建 leave task 和 restock task。
   - leave task 名稱為 `<LEAVE 時間> Torn travel: <國家> leave`，例如 `12:34 Torn travel: Japan leave`。
   - restock task 名稱為 `<補貨時間> Torn travel: <國家> restock`，例如 `14:30 Torn travel: Japan restock`。
   - 名稱裡的時間和面板時間一樣，是瀏覽器本地時間的 `HH:MM`。
   - task 不設 TickTick 提醒。
2. leave task 的到期時間固定為勾選當下該列的 LEAVE 時間。
3. restock task 的到期時間固定為勾選當下該航班的補貨時間。
4. 取消勾選、這趟的 DM 取消成功時，刪除這趟的 leave task 和 restock task。

### API 按鈕

5. header 的模式文字與收合按鈕之間有 API 按鈕。
6. 按 API 時，面板顯示 TickTick API key 輸入框和 Save 按鈕。
7. 按 Save 時，API key 存進 Tampermonkey storage，輸入框收起。
   - 腳本更新版本後，API key 保留。
