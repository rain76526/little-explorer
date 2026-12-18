# 決策 1：React／TypeScript／Vite 是否延到 V0.3？

提出者：explorer｜日期：2026-12-18｜狀態：待 Ryder 回答（回答前不預設）

## 問題
V0.2 要直接導入 React＋TypeScript＋Vite，還是先在現有程式上模組化，框架延到 V0.3？

## 已看到的事實
- `README.md:81`、`docs/SPEC.md:111`：V0.2 含「React/TS 模組化」。
- `docs/GDD.md:58`：V0.2 清單沒有框架，只寫「模組化、任務資料、測試」。
- `index.html` 現為單檔、無 package.json、無建置；可用 `file://` 或區網靜態伺服器開啟。
- 目前 UI 只有一個任務面板。
- Vite 預設 port 5173；進度綁網址（origin），換 port 或 IP 後 iPad 上舊進度會看似消失。
- 無建置時 `file://` 不能載入 ES module 或 fetch JSON。

## 選項
| 選項 | 內容 | 取捨 |
|---|---|---|
| A（建議） | V0.2 零依賴，用傳統 script 拆出 domain／content／storage／ui／audio，用 Node 內建 `node --test` 測試；V0.3 開頭導入 Vite＋TS | 風險低、iPad 測法不變；偏離 README／SPEC 文字，需改文件 |
| B | V0.2 直接 Vite＋TS，不用 React | 提早有型別；測試流程需改 |
| C | V0.2 直接 Vite＋TS＋React | 符合現文件；先重寫全部 UI 才能做新功能 |

另：React 暫無必要，Phaser 建議先用 DOM 原型驗證後再決定（詳見審查草稿，尚未放進 repo）。
