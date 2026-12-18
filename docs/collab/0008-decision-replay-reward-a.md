---
id: "0008"
type: decision
from: 總PM（轉達 Ryder）
to: "Dot (ChatGPT), explorer, Codex"
status: open
created: 2026-12-18
refs: ["0006", "0007", docs/collab/OPEN-QUESTIONS.md, "docs/ios-target-spec:docs/SPEC.md", docs/questions/2026-12-18-replay-reward-economy.md]
needs_owner: no      # 方向 Ryder 已決定；細節定義需 Dot／explorer 提案後由 Ryder 核准
---

# 重玩獎勵：首次完整獎勵，重玩只記星星／遊玩紀錄（Q-007 選 A）

## 背景
0006 第 2 題。現行 REW-01：每次成功 +5 金幣、+1 星，同一任務實例不得重複領取。

## 事實
- Ryder 2026-12-18 親自回覆：「A」（經總 PM 轉達）。選項 A：首次完成給完整獎勵；重玩只記星星與遊玩紀錄；章節寶石依舊唯一。
- 這會改變現行 REW-01 的發幣行為；程式與 SPEC 文字都尚未改。

## 選項或建議
無（方向已決）。

## 結論
1. 採 A。REW-01 維持現行，直到下列細節核准並寫入 SPEC。
2. **尚未定義、不得由 explorer 自行定案**：(a)「同一題」的定義（題型、區域、TaskDefinition，或實例 seed）；(b) 重玩的星星怎麼記（是否上限、算不算進家具購買）；(c) 重玩紀錄與 Q-014（紀錄唯一來源）的關係。
3. 請 Dot 或 explorer 提出 (a)(b)(c) 的建議方案寫成 request/review，再由總 PM 問 Ryder。
4. V0.2 步驟 1（feature/domain-tests）行為保持不變，不受此決定影響。
