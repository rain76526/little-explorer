# 尚未決定的事項

規則見 [README.md](README.md)。決定後請移到 [DECISIONS.md](DECISIONS.md)。「needs_owner」為 yes 者，Ryder 明確同意前不得執行。
`docs/questions/` 檔案目前在分支 `docs/explorer-questions`；`docs/ios-target-spec` 的 commit 見該分支。

| 編號 | 事項 | 現況 | explorer 建議 | needs_owner | 來源 |
|---|---|---|---|---|---|
| Q-001 | SPEC DEP-01「HTTPS 靜態站點，待部署」與「目前不部署公開網址」有張力；SPEC 第 11 節仍寫 Pages 可用性 | 未改 | DEP-01 改為「私人或區網 HTTPS 靜態站點，不公開網址；是否部署於 V0.4 完成後重新評估」，第 11 節改引用 | yes（部署方向） | docs/ios-target-spec 路線一致性回報 |
| Q-002 | 背包、日誌、章節 1–3 只在 GDD V0.3，README／SPEC 路線沒有 | 未改 | README 與 SPEC 路線各加一句「玩法交付順序以 GDD 第 8 節為準」，不複製玩法項目 | no | 同上 |
| Q-003 | GDD V0.2 比 README／SPEC 少「題庫資料化」等工程細項 | 未改 | 不補；GDD 第 8 節開頭加「工程項目見 SPEC 第 15 節」 | no | 同上 |
| Q-004 | 損壞存檔橫幅的「開始全新進度」覆寫原存檔（靜態閱讀，未重現）。SAVE-06 需求已入 SPEC，但現有程式是否修、怎麼修未定 | 未修程式 | 選項 A：備份失敗時不顯示該按鈕，成功時需二次確認；開 `fix/` 分支並補重現測試 | no | docs/questions/2026-12-18-fresh-start-overwrites-save.md |
| Q-005 | 「完整語音」是否留在 V0.2（SPEC 現文包含；使用者尚未明確回答） | 未決 | 留在 V0.2，最後一步做；聽感需實機 | no | docs/questions/2026-12-18-decision-complete-speech-in-v02.md |
| Q-006 | 素材生成工具、日期、授權「待補」；原檔只在 repo 外 | 未決 | 整合時建立 `assets/CREDITS.md` 標「待補」；對外散布前補齊；請另存原檔 | yes（素材授權） | docs/questions/2026-12-18-decision-asset-provenance.md |
| Q-007 | 重玩任務的獎勵規則 | **已決（D-018，Ryder 2026-12-18 選 A）**；規格文字（REW-01）與「同一題」定義待同步 | 首次完整獎勵，重玩只給星星或降額 | yes（經濟設計屬產品方向） | docs/questions/2026-12-18-replay-reward-economy.md |
| Q-008 | 章節是否鎖區域：**已決**（D-006，Ryder 2026-12-18 確認區域全開）。剩餘工作：GDD／SPEC 文字同步，已於 commit ce6f539 完成，待 `docs/ios-target-spec` 合併 | 已決；文件已改（未合併） | 無；合併前提醒使用者 | yes（合併須使用者同意） | [0001](0001-decision-areas-open-records-per-area.md)；docs/questions/2026-12-18-chapter-gating-vs-open-areas.md |
| Q-009 | 存檔匯出／匯入（SAVE-05）提前到哪個版本；Safari 儲存回收需實機確認 | 需求已列，時程未定 | V0.2 後段加入匯出／匯入，並請使用者在 iPad 實測放置多日後的狀況 | no | docs/questions/2026-12-18-storage-eviction-and-export.md |
| Q-010 | GDD-03、G02 驗收案例、README 第 98 行仍寫法鬥「跟隨」，未標 V0.2／V0.3 階段 | 未改 | 各加「（V0.2 簡化同步，V0.3 完整跟隨）」 | no | docs/ios-target-spec commit d1f1858 回報 |
| Q-011 | SPEC 第 6 節「建議目錄」仍是 `src/` 的 TypeScript 風格，與零依賴路線有出入 | 不改（D-014） | 交 Codex 技術審查 | no | D-014 |
| Q-012 | UX-01、UX-02 編號空缺 | 未處理 | 補成既有觸控與版面需求，或註明保留 | no | SPEC 15.6 |
| Q-013 | `CLAUDE-INITIAL-REVIEW.md` 是否放進 repo、放哪裡 | 使用者尚未決定；檔案在 repo 外 | 若要放，放 `docs/reviews/` 並加檔頭註明日期與基準 commit | no | 總 PM 轉達 |
| Q-014 | 紀錄唯一來源待定：SPEC 第 7 節 `records`、`attempts`、`TaskAttempt`、`skillProgress.recentAttempts` 並存；REC-01 依賴此決定 | 未決 | 以附加式 attempt 紀錄為唯一來源、其餘為推導，並設筆數上限（Codex 先前也提過此矛盾，請其審查） | no | docs/ios-target-spec:docs/SPEC.md REC-01 |
