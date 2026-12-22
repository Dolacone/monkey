# REQ-005 — Xanax 時間顯示

## 情境

> 列表上看不到 Xanax CD 何時結束，也看不出它落在哪一趟的哪一段。使用者要「在 flight check box 的地方加上 Xanax CD timing」，並以 BUY 時間為中心決定位置，落在航班內時把對應的時間標色。LEAVE 標色的航班仍然列出：使用者要「if drug cd is between LEAVE & BUY (which will mark red in LEAVE time for now), hide this entry」，並選擇已勾選的照樣顯示。

## 行為

1. 面板讀取目前的藥物冷卻，作為 Xanax 時間。
2. 列表中插入一條深橘色虛線，文字為 `HH:MM Xanax`。
3. 這條線放在「BUY 時間不晚於 Xanax 時間」的最後一列之後。
4. 沒有任何一列的 BUY 時間不晚於 Xanax 時間時，這條線放在所有航班列之前。
5. 冷卻已經結束時，文字改為 `HH:MM Xanax ready`，HH:MM 是現在時間，線放在所有航班列之前。
6. Xanax 時間在某列的 BUY（含）到 BACK（不含）之間時，該列的 BACK 時間顯示為同一深橘色。
7. Xanax 時間在某列的 LEAVE（含）到 BUY（不含）之間時，面板不列出這一列。
   - 已勾選的航班和第一列照樣列出，LEAVE 時間顯示為同一深橘色。
8. 沒有 Xanax 時間時，不顯示這條線，也不標色。
9. 讀到的回應沒有藥物冷卻值時，清除 Xanax 時間。
10. 讀取失敗時，保留上一次讀到的 Xanax 時間。
11. Xanax 時間每 2 分鐘更新一次。
12. 除了第一列的出發時間，Xanax 時間不影響排程和勾選。
