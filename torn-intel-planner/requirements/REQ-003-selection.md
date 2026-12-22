# REQ-003 — 勾選航班進計畫

## 情境

> 使用者不能自己挑要飛哪幾趟：要能在列表上「select which trip to include into plan」，網站計畫跟著改。
>
> 勾選存在瀏覽器，其他裝置看不到；在 Dial 加入的航班也不會出現在面板。使用者要「make your trip based on that timeline as source of truth」：「when I add something in that timeline, that plan should also appear in widget」，「when I check a plan in widget, it should also add in that dial timeline」。網站計畫一律只有使用者挑的航班，「完全沒有自動排程」。

## 行為

1. 頁面載入時，勾選框與網站計畫一致：在網站計畫中的航班打勾。
2. 網站計畫只包含勾選的航班，加上網站自己固定的行程。
   - 從沒勾選過的瀏覽器也一樣，script 不自動排入航班。
3. 使用者在網站計畫加入航班時，面板列出這趟並打勾。
   - 不是優先組合的航班也列出。
   - 這趟利潤不大於 0 或不符合網站限制時，不列出。
4. 勾選有補貨時間的航班時，以網站的 Add a flight 方式把這趟加進網站計畫。
   - 加入的航班存在網站，其他裝置打開網站時也在網站計畫中。
5. 取消勾選有補貨時間的航班時，把這趟從網站計畫移除。
6. 立即航班的勾選存在瀏覽器，重新整理後保留。
7. 立即航班的勾選紀錄不會被移除。
8. 勾選過某個優先組合的立即航班後，之後同組合的立即航班都自動打勾。
9. 勾選後，面板立即更新。
10. 網站的時間軸和卡片在一分鐘內跟上勾選結果。
11. 勾選變更後沒有其他訊息時，footer 顯示 `Site timeline follows within a minute.`。
