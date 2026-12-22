# REQ-008 — TickTick 提醒

## 情境

> 勾選航班時只有 torn-intel 的 Discord DM，TickTick 上看不到這趟的時間。使用者要網站 DM 照舊，在 TickTick 為 leave 和 restock 各排一筆 task，時刻是「exact timing minute without the before adjusting set on the site」，時間「same as website settings (the clicked timing, no further auto update)」。leave task 名稱是「12:34 Torn <country>」，restock task 名稱是「12:34 Torn restock」，「no need to setup the timer with ticktick embed timer」。TickTick API key 要能從 header 的「API」按鈕更換，存法是「store in tampermonkey storage (keep on script version changes)」。API key 能用時 API 按鈕佔位置：使用者要「when ticktick api key is normal working, the button "API" setting should be hidden」。設定了正確的 API key，API 按鈕仍然顯示：使用者要「API button exists only when API call failed due to incorrect api key」，沒有 API key 時也顯示。

## 行為

### 建立與刪除

1. 勾選航班時，在 TickTick 建 leave task 和 restock task。
   - leave task 名稱為 `<LEAVE 時間> Torn <國家>`，例如 `12:34 Torn Japan`。
   - restock task 名稱為 `<補貨時間> Torn restock`，例如 `14:30 Torn restock`。
   - 名稱裡的時間和面板時間一樣，是瀏覽器本地時間的 `HH:MM`。
   - task 不設 TickTick 提醒。
   - 立即航班落地時沒有可買的物品時，只建 leave task。
2. leave task 的到期時間固定為勾選當下該列的 LEAVE 時間。
3. restock task 的到期時間固定為勾選當下該航班的補貨時間。
   - 立即航班用買的物品下一次補貨的時間。
4. 取消勾選、這趟的 DM 取消成功時，刪除這趟的 leave task 和 restock task。
   - 在其他裝置建立的 task 也會刪除。

### API 按鈕

5. 沒有 API key，或這次開啟頁面後最近一次 TickTick 請求因 API key 錯誤失敗時，header 的狀態文字與收合按鈕之間有 API 按鈕。
   - 其他情況不顯示 API 按鈕。
   - 例如 TickTick 回 `invalid_token` 時顯示；連線失敗、TickTick 回 5xx、還沒發過請求時不顯示。
   - 按 Save 存新的 API key 後，API 按鈕隱藏，直到這個 key 的請求失敗。
6. 按 API 時，面板顯示 TickTick API key 輸入框和 Save 按鈕。
7. 按 Save 時，API key 存進 Tampermonkey storage，輸入框收起。
   - 腳本更新版本後，API key 保留。
