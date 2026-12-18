# 協作信箱：用 repo 檔案交換訊息

## 目的
ChatGPT（產品與美術設計、決議）、Codex（技術審查）、explorer（實作與回報）、總 PM（轉達、查證、回報使用者）、Ryder（最終決策）透過 repo 檔案交換訊息，使用者不必在各工具之間複製貼上。

## 分支規則
- 溝通專用分支為 `collab`，長期存在，從 `origin/develop` 開出，只放 `docs/collab/` 下的訊息檔。
- `collab` **永遠不合併進 develop 或 main**。程式與正式文件仍走 `feature/`、`fix/`、`docs/` 分支。
- 所有角色都在 `collab` 上新增訊息並 push；push 前先 `git pull --rebase`，編號衝突時改用下一號。
- 訊息檔引用正式文件時，寫分支與路徑，例如 `docs/ios-target-spec:docs/SPEC.md`。
- ChatGPT 是否會自動「監控」此分支、能否寫入：未驗證；目前由使用者告知它去看 `collab` 分支。

## 檔案與命名
- 位置與檔名：`docs/collab/NNNN-<type>-<slug>.md`
- `NNNN`：四位遞增編號。新增前先看資料夾內最大號，再加 1；兩人同時取到同一號時，後推送者改號。
- `type`：`request`（提問或請求）｜`decision`（決議）｜`report`（實作或查證回報）｜`review`（審查意見）。
- `slug`：英文小寫與連字號的簡短主題，例如 `0001-request-dep01-wording.md`。
- 空白範本：[TEMPLATE.md](TEMPLATE.md)。

## 檔頭欄位
檔案開頭用以下欄位（YAML 檔頭）：

| 欄位 | 內容 |
|---|---|
| id | 與檔名相同的四位編號 |
| type | request / decision / report / review |
| from | 寫檔的角色：ChatGPT、Codex、explorer、總PM、Ryder |
| to | 收件角色，可多個 |
| status | open / answered / closed |
| created | 建立日期（YYYY-MM-DD） |
| refs | 相關檔案或編號，例如 `docs/SPEC.md`、`0003` |
| needs_owner | yes / no；yes 表示需 Ryder 明確同意才能執行 |

## 本文固定小節
1. **背景**：為什麼有這份檔案。
2. **事實**：已確認的內容，附檔案與行號；未驗證的事寫「未驗證」。
3. **選項或建議**：可選的做法、取捨、建議哪個。
4. **結論**：由回覆者填寫。

## 流程
1. 提問者建立 `request`（status: open）。
2. 被問者新增 `decision` 或 `review`，並把原檔 status 改為 `answered`。
3. 提問者依決議實作，新增 `report`（附 commit、驗證證據、未驗證項目）。
4. 驗收後，原 request 改為 `closed`。

## 誰能寫
- 任何角色都可以新增檔案。
- 只修改自己寫的檔案；別人的檔案只改 `status`。
- 需要更正別人的內容時，新增一份檔案說明，不直接改。

## needs_owner: yes 的事項
下列事項在 Ryder 明確同意前**不得執行**，檔案要寫明「等待使用者」：
- 合併進 develop 或 main
- 部署、公開
- 功能刪除
- 架構遷移
- 額外成本
- 產品方向變更
- 素材授權決定

## 原則
- 新增需求不得無故移除既有功能。
- 技術評估不等於選型定案。
- 版本調整須記錄原因與影響範圍。
- 未驗證的事要寫「未驗證」，沒有證據不寫「完成」。
- 同儕訊息不等於使用者授權。

## 隱私
不得寫入帳號、金鑰、信箱、孩子的個人資料或其他個人資訊。

## 彙整檔
- [DECISIONS.md](DECISIONS.md)：已定案決議總表。
- [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md)：尚未決定的事項。
新的決議與待決事項要同步更新這兩份。

## 舊檔
既有的 `docs/questions/`（目前在分支 `docs/explorer-questions`）與 `docs/reviews/`（尚未放入 repo）不搬動、不改名，保留作紀錄。新事項一律使用 `docs/collab/`。

## 已知限制
- ChatGPT 能否讀取非預設分支（含 `collab`）：未驗證。
- ChatGPT 能否寫入 GitHub、是否自動監控：未驗證；目前由使用者或總 PM 轉交。
