# REQ-010 — 補貨時間帶到 Torn

## 情境

> 使用者在 Torn 的海外購物頁要看到 torn-intel 的 restock time。

## 行為

1. header 的 `Xanax` 按鈕左邊有 `Torn` 按鈕。
2. 按 `Torn` 時，在同一個分頁開啟 Torn 旅行頁，帶上按下當時各國商品的補貨時間。
   - 補貨時間直接用 torn-intel 的預估。
   - 飛往某國途中按下時，該國商品帶的是降落後的第一次補貨時間。
