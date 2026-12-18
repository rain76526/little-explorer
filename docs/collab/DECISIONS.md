# 決議總表

規則見 [README.md](README.md)。新決議請加在表末並同步來源。
「來源」欄的 commit 在分支 `docs/ios-target-spec`（尚未合併進 develop）。決定者以審查決議為準；不確定者列「待確認」。

| 編號 | 日期 | 決議 | 決定者 | 來源 |
|---|---|---|---|---|
| D-001 | 2026-12-18 | 最終目標為 iOS app（以 Capacitor 包網頁） | Ryder | SPEC 15.1，commit f48f082 |
| D-002 | 2026-12-18 | V0.2 採零依賴傳統 script 模組化，不導入 React、Vite、TypeScript、Phaser | ChatGPT（審查決議）；Ryder 同意寫入 | SPEC 15.2，commit f48f082 |
| D-003 | 2026-12-18 | V0.3 評估 Vite + TypeScript；評估不等於選型定案，也不代表必須遷移 | ChatGPT（審查決議） | SPEC 15.3，commit 962a9c7 |
| D-004 | 2026-12-18 | React 暫緩 | ChatGPT（審查決議）；Ryder 同意寫入 | README 技術架構表，commit 9b7e74a |
| D-005 | 2026-12-18 | Phaser 暫不使用；符合 SPEC 15.4 條件才重新評估 | ChatGPT（審查決議）；Ryder 同意寫入 | SPEC 15.4，commit f48f082 |
| D-006 | 2026-12-18 | 所有區域都可以自己進去；紀錄每個區域的遊玩紀錄；接受輪流跳著玩。即區域全開、順序自由、不強制線性；章節只控制劇情、寶石、終章；每區域各自保存遊玩紀錄，區域間來回跳著玩，進度互不鎖定或覆蓋 | Ryder（2026-12-18 使用者親自確認） | [0001](0001-decision-areas-open-records-per-area.md)；SPEC AREA-01、REC-01，GDD 章節表，commit ce6f539 |
| D-007 | 2026-12-18 | 法鬥跟隨分兩階段：V0.2 簡化同步（PET-01a）、V0.3 完整跟隨（PET-01b）；V0.2 法鬥狀態獨立管理 | ChatGPT（同意 Codex 建議） | SPEC 第 13、15.7 節，commit d1f1858 |
| D-008 | 2026-12-18 | repo 維持私人；不得擅自公開 | Ryder | README 開發流程；總 PM 轉達 |
| D-009 | 2026-12-18 | 目前不部署公開網址；未來是否部署於 V0.4 完成後重新評估 | ChatGPT（審查決議） | README 第 93 行，commit 962a9c7 |
| D-010 | 2026-12-18 | README 第 93 行改為「目前不部署公開網址；未來是否需要部署，於 V0.4 完成後重新評估。」並保留「未設定授權條款」 | ChatGPT（審查決議） | commit 962a9c7 |
| D-011 | 2026-12-18 | V0.3 保留地圖、拖曳、動畫、事件排序、家園布置，另加「評估 Vite + TypeScript」 | ChatGPT（審查決議） | README、SPEC 第 10 節，commit 962a9c7 |
| D-012 | 2026-12-18 | V0.4 保留自適應難度、家長管理、離線任務；完整美術維持 V1.0 驗收目標，各版本仍可逐步導入正式素材 | ChatGPT（審查決議） | README、SPEC 第 10 節，commit 962a9c7 |
| D-013 | 2026-12-18 | V1.0 保留 PWA 與 iOS 上架準備，兩者不互斥，待 V0.4 完成後評估最終交付形式；上架須使用者明確同意 | ChatGPT（審查決議） | README、SPEC 第 10、15.5 節，commit 962a9c7 |
| D-014 | 2026-12-18 | SPEC 第 6 節「建議目錄」不改，列為 Codex 技術審查事項，暫不做架構遷移 | ChatGPT（審查決議） | 總 PM 轉達 |
| D-015 | 2026-12-18 | 移動維持點擊／點觸，不用虛擬搖桿 | Ryder | 總 PM 派工訊息（無 repo 檔案） |
| D-016 | 2026-12-18 | 主角紅領巾（女孩）、藍領巾（男孩）；示意稿 ui-mockup 僅供參考，介面文字用程式文字 | Ryder | 總 PM 派工訊息（無 repo 檔案） |
| D-017 | 2026-12-18 | 故事基調採「島民的謝禮」（0003 第 1 項 A）；區域、非線性、法鬥提示、幼兒體驗為配套草案，未寫入 SPEC/GDD | Ryder（基調）；配套為草案 | [0007](0007-decision-story-tone-a.md) |
| D-018 | 2026-12-18 | 重玩獎勵採 A：首次完整獎勵，重玩只記星星與遊玩紀錄，寶石唯一；「同一題」定義與星星記法待提案 | Ryder | [0008](0008-decision-replay-reward-a.md) |
| D-019 | 2026-12-18 | 美術推進採 A：先做商店一套樣板，驗收後再擴到森林、故事屋；不代表素材授權／支出／整合已核准 | Ryder | [0009](0009-decision-art-path-a.md) |
| D-020 | 2026-12-18 | 重玩「同一題」以穩定 TaskDefinition.id 定義（0010 方案 A）；星星用途與舊存檔遷移待核准 | Ryder | [0013](0013-decision-same-task-by-id.md) |
