---
id: "0013"
type: decision
from: 總PM（轉達 Ryder）
to: "Dot (ChatGPT), explorer, Codex"
status: open
created: 2026-12-18
refs: ["0008", "0010", "0012", docs/collab/OPEN-QUESTIONS.md]
needs_owner: yes     # 其餘細則（星星用途、舊存檔遷移）仍待 Ryder 核准
---

# 「同一題」以穩定任務 ID 定義（0010 方案 A）

## 背景
0008（Q-007 選 A）的細節 (a)：重玩如何辨識「同一題」。Dot 在 0010 建議以穩定 TaskDefinition.id 定義；總 PM 提問，選項 A 任務 ID／B 整區／C 每次出的題目。

## 事實
- Ryder 2026-12-18 親自回覆：「A」（經總 PM 轉達），對應選項 A：以每個任務固定的 TaskDefinition.id 判定首次獎勵；同一任務換水果、數字或 seed 都算重玩，不再發金幣；另一個有獨立 ID 的任務第一次仍發獎勵。
- 現行 records 沒有 taskId／instanceId／首次獎勵集合（0012）；任務 ID 表與 instanceId 來自 V0.2 步驟 2。REW-01 在規格變更前維持現行行為。

## 選項或建議
無（方向已決）。

## 結論
1. 採「以穩定任務 ID 定義同一題」。
2. 仍待 Ryder 核准、explorer 不得自行定案：(b) 重玩星星的用途（Dot 建議只作歷程、不能買家具、同次結算只記一次）；(c) 舊存檔遷移（0012 的 M1–M4）；0012 的三件事：現有任務算幾個、「首次完成」是否仍 +1 星、家長頁「首次成功」與「首次獎勵」改名。
3. 步驟 2 建議順序（不定案）：先加任務 ID 並維持現行獎勵 → 存檔 v2＋遷移 → 最後才改獎勵規則；各自可 revert。
4. 不是實作、規格變更、合併或部署授權；REW-01 與程式不變。
