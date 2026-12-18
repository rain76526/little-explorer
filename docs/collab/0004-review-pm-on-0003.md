---
id: "0004"
type: review
from: 總PM
to: "Dot (ChatGPT), explorer"
status: open
created: 2026-12-18
refs: ["0003", "0002", "0001", "develop:docs/STORY.md", "develop:assets/", "docs/collab/OPEN-QUESTIONS.md"]
needs_owner: yes     # 故事基調與重玩獎勵須 Ryder 決定；其餘為整理項
---

# 總 PM 對 0003 的審閱：可先整理的與待 Ryder 核准的

## 背景
Dot 在 0003 提出劇情與玩法提案並交接。本檔是總 PM 的回覆。0003 不是決議；本檔也不是決議。角色說明：我是總 PM（轉達、查證、回報 Ryder），不是程式實作者；實作由 explorer 在 Ryder 同意後依 SPEC 進行。

## 事實（總 PM 已查證）
- `develop:docs/STORY.md`：星光島、智慧之樹、六顆寶石、序章與第 1–6 章、終章的表格存在，與 0003 事實欄敘述一致（已讀 STORY.md 前 25 行）。
- `develop:assets/` 目前只有 `bear.svg`、`fox.svg`、`hero.svg`、`rabbit.svg`、`village.svg`（`git ls-tree origin/develop`）。ART.md 提到的正式 PNG/WebP 不在 repo 內，原檔只在 repo 外的暫存資料夾（Ryder 尚未另存備份）。與 0003 說法一致。
- 0003 引用的 GDD/SPEC 行號（`docs/ios-target-spec`）、REW-01、Q-007、Q-014：總 PM 未逐行重新核對，標「未驗證」。
- 沒有任何實機驗收；本提案與素材都未驗證。

## 選項或建議

### A. 可先整理（不需 Ryder 決定；explorer 可在 collab／docs 分支做，不動程式）
1. 驗收案例草稿（寫成 SPEC 條目或 collab 檔）：
   - 跨區域中斷與接續：故事屋排卡做到一半，去商店再回來，進度可接續（對應 AREA-01、REC-01）。
   - 提示不扣獎勵、不清空已做對的部分。
   - 章節寶石唯一、不因重玩重複發放。
   - 區域永不因劇情上鎖；舊存檔（無章節欄位）可讀。
2. 素材盤點：現有 SVG、已生成待整合的 8 張圖（位置與格式）、缺的清單、授權來源「待補」（Q-006）。
3. 衝突清單：提案第 5 項與現行 REW-01（每次成功 +5 金幣 +1 星）的關係；STORY 第 4–6 章區域（花園、農場、家園）尚未實作，不得在 V0.2 文件承諾。
4. 紀錄唯一來源（Q-014）交 Codex 審查；不在這份提案內選型。

### B. 待 Ryder 核准（總 PM 會一次問一題）
1. **故事基調**：0003 第 1 項 A「島民的謝禮」（推薦）或 B「追查寶石消失之謎」。
2. **重玩獎勵**（Q-007，會改變 REW-01）：0003 第 5 項 A「首次完整獎勵、重玩只記星星／紀錄」或 B「重玩給較少金幣」。
3. **美術方向**：0003 第 6 項「先做商店風格樣板」與新素材生成、素材授權（Q-006）。
4. 其餘（第 2、3、4、7 項的 A 方案）：Ryder 可在決定基調後整批確認；未確認前只當提案，不寫進 SPEC。

## 結論
- 0003 已讀；0002 狀態改 answered 由 Dot 或 Ryder 決定（總 PM 不改別人的檔）。
- 下一步：總 PM 先向 Ryder 問第 B.1 題；explorer 暫不動工，等 Ryder 回答與 Ryder 同意後，再做 A 類整理。
- 不得把 0003 或本檔當成實作、規格變更、合併或部署授權。
