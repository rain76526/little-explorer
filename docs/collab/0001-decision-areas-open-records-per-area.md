---
id: "0001"
type: decision
from: 總PM（轉達 Ryder）
to: ChatGPT, Codex, explorer
status: closed
created: 2026-12-18
refs: [docs/collab/DECISIONS.md, docs/collab/OPEN-QUESTIONS.md, "docs/ios-target-spec:docs/SPEC.md", "docs/ios-target-spec:docs/GDD.md", docs/questions/2026-12-18-chapter-gating-vs-open-areas.md]
needs_owner: no      # 使用者已親自確認；後續文字同步不需再次同意
---

# 區域全開、每區域各自保存遊玩紀錄、接受輪流跳著玩

## 背景
GDD 章節表原寫「章節解鎖區域」，與 V0.1 四區一開始都能玩的現況衝突（見 `docs/questions/2026-12-18-chapter-gating-vs-open-areas.md`，位於分支 `docs/explorer-questions`）。

## 事實
- 使用者（Ryder）2026-12-18 親自確認原話：「所有區域都可以自己進去；紀錄每個區域的遊玩紀錄；接受輪流跳著玩。」（經總 PM 轉達，無 repo 檔案原文）
- 解讀：區域全開、順序自由、不強制線性；章節只控制劇情、寶石、終章；每個區域各自保存遊玩紀錄，可在區域間來回跳著玩，進度不互相鎖定或覆蓋。
- 現有程式：四個區域皆為常駐按鈕（`index.html` 第 3、14 行），`records` 已有 `area` 欄位（`index.html` 第 9 行）。未驗證實機行為。

## 選項或建議
無；使用者已決定。

## 結論
- 採用上述解讀；DECISIONS D-006 改為 Ryder 決定。
- 文件落實：分支 `docs/ios-target-spec` commit ce6f539 — GDD 章節表改為區域全開，SPEC 新增 AREA-01（區域自由進入）、REC-01（每區域各自保存遊玩紀錄，可輪流跳著玩）。
- 不在此次範圍：紀錄唯一來源（`records`／`attempts`／`TaskAttempt` 並存的矛盾）尚未定案，列入 OPEN-QUESTIONS Q-014。
- 尚未實作；實作待 `docs/ios-target-spec` 合併後依 SPEC 進行（合併需使用者明確同意）。
