# Little Explorer — 開發規格 v0.1
狀態：原型已提交，尚未實機驗證。以下「應」為目標需求，非已完成聲明。

## 1. 產品定位
5–6 歲幼兒的繁體中文探索養成遊戲。透過居民任務、具象操作與現實活動培養自主學習。單次建議 10–15 分鐘，可隨時退出；不設登入壓力、排行榜、廣告、付費抽獎或答錯懲罰。
角色：幼兒玩家、陪伴與觀察的家長、內容維護者。第一版不需要帳號。

## 2. 教育設計
| 領域 | 目標 | 任務 |
|---|---|---|
| 數學 | 一對一計數、比較、10 以內加減 | 水果商店、分配餐具 |
| 認知 | 分類、排序、規律、因果 | 森林機關、拼圖 |
| 語文 | 聽懂指令、故事理解、敘事 | 故事屋、事件排序 |
| 社會情緒 | 輪流、尊重、表達需求、同理 | 居民合作與衝突情境 |
| 身體健康 | 平衡、手眼協調、生活自理 | 家長確認的離線任務 |
| 美感 | 自由組合、創作 | 家園布置、繪畫 |
| 執行功能（跨領域） | 工作記憶、抑制控制、認知彈性 | 多步驟任務、換方法 |
教育原則：具體物品先於符號；短指令、示範、重試；不將遊戲答題結果等同發展診斷。情緒及生活技能需真實情境觀察。

## 3. 核心循環
村莊 → 選居民 → 聽任務 → 操作 → 回饋 → 獎勵 → 家園 → 自由探索或退出。
場景：水果商店、智慧森林、故事屋、友誼花園、自然農場、我的家園。友誼花園與自然農場尚未實作。

## 4. 功能需求與驗收
| ID | 需求 | 驗收條件 | 現況 |
|---|---|---|---|
| MAP-01 | 地圖及角色移動 | 點空地角色移至該點；點居民開啟對應任務 | 已寫入 |
| MAT-01 | 具象計數 | 目標隨機 2–8；籃中 0–10；相等才完成 | 已寫入 |
| MAT-02 | 比較、加減、分配 | 使用物件操作；正解由程式計算 | 待開發 |
| LOG-01 | AB 規律 | 四種顏色中選出 ABAB 下一項；可重試 | 已寫入 |
| LOG-02 | 分類、圖形配對 | 不依賴顏色單一線索 | 待開發 |
| LAN-01 | 故事理解 | 隨機三個既有情境之一；正解才完成 | 已寫入 |
| LAN-02 | 事件排序、口語敘事 | 拖曳排序；家長確認敘事 | 待開發 |
| SOC-01 | 社交情境 | 理解選擇的後果；接受合理替代答案 | 僅一題社交情境 |
| AUD-01 | 任務朗讀 | NPC 點擊及朗讀按鈕播放 zh-TW；無語音時可操作 | 已寫入，實機待測 |
| AUD-02 | 完整無文字依賴 | 選項及回饋可朗讀；圖像與文字並存 | 待開發 |
| REW-01 | 獎勵 | 每次成功 +5 金幣、+1 星；同一任務實例不得重複領取 | 已寫入 |
| HOME-01 | 家具解鎖 | 4 種家具各 5 金幣；不可重買或負餘額 | 已寫入 |
| HOME-02 | 自由布置 | 家具可移動、旋轉、收納；位置持久化 | 待開發 |
| SAVE-01 | 本機存檔 | 重新整理保留金幣、星星、家具、完成紀錄 | 已寫入，待測 |
| PAR-01 | 家長紀錄 | 依領域顯示完成數及首次成功數 | 已寫入 |
| PAR-02 | 家長管理 | 可清除、匯出紀錄；明確提示與確認 | 待開發 |
| REAL-01 | 現實任務 | 家長確認後發獎勵；不需上傳照片 | 待開發 |
| ADP-01 | 自適應難度 | 依技能獨立調整；提示後成功不視同獨立熟練 | 待開發 |
| DEP-01 | 部署 | HTTPS 靜態站點、可在平板開啟 | 待部署 |

「已寫入」表示程式碼存在，所有功能仍需執行驗收。

## 5. 難度與回饋（目標）
數學 L1 計數 1–5、L2 計數與比較 1–10、L3 具象加減、L4 符號算式、L5 生活應用。邏輯從 AB 到 AAB/ABC、分類與多條件推理；語文從單步指令到三步排序與敘事。
初始規則（待實測）：同技能最近 5 次有 4 次獨立成功才升級；連續 2 次錯誤提供示範，必要時降級；不使用速度評分。家長可固定難度。錯誤不扣資源，不設倒數。現有版本只有通用重試提示，尚未自適應。

## 6. 技術架構
現況：單一 index.html，DOM/CSS、原生 JavaScript、localStorage、Web Speech API；無 API、資料庫、套件依賴。
目標：Vite + React + TypeScript（介面）、Phaser 3（場景與互動）、IndexedDB（版本化本機存檔）、Vitest/Playwright（測試）。先分離 domain 與 UI，再導入遊戲引擎；後端 ASP.NET Core / SQLite 僅於跨裝置需求確認後評估。
建議目錄：
```
src/
  game/          # scenes, entities, interaction
  learning/      # task types, validators, difficulty
  content/       # versioned JSON tasks
  storage/       # repository, migration
  ui/            # parent, settings, HUD
  audio/         # TTS adapter
tests/
docs/
public/assets/
```
遊戲場景不得直接修改存檔；由 domain service 處理任務結算與購買。內容資料與呈現分離。所有隨機題目可注入 seed 供測試。

## 7. 資料規格
現況 localStorage key: explorer-v2（V0.2 步驟 2 起）。舊的 explorer-v1 只在首次升級時讀取並遷移，之後不再被新版寫入、刪除或備份，作為升級前的完整副本。
```json
{"schemaVersion":2,"coins":0,"stars":0,"records":[{"area":"math","taskId":"math.count.fruit","instanceId":"math.count.fruit@<time>-<seq>-<rand>","attempts":1,"date":"2026-12-17T00:00:00.000Z"}],"furniture":[],"firstRewards":["math.count.fruit"],"migration":{"v1Fingerprint":"<hash>-<length>","at":"<ISO time>"}}
```
- area: math / logic / story；attempts 為成功前錯誤提交次數加一。僅記錄完成任務，不包含中途離開。家具目前為圖示字串。
- taskId 必須是 TaskDefinition 表內的固定 id（math.count.fruit、logic.pattern.abab、story.sequence.wash-hands、story.social.help-friend、story.cause-effect.grow-plant）；taskId 與 instanceId 必須成對，instanceId 的 `@` 前段必須等於 taskId；instanceId 不可重複。遷移來的舊紀錄沒有這兩欄。
- records 是歷程的唯一來源；firstRewards 只記「哪些任務已領首次獎勵」，與歷程分開。
- 驗證依 schemaVersion 分流：缺欄位＝v1（舊規則，允許未知欄位）、2＝v2（嚴格，未知欄位視為 unsupported 唯讀，不當作損壞）、大於 2＝未來版本（不載入、不寫入、不可開始任務）。
- v1→v2 遷移（M3）：數學、邏輯區有紀錄就標記該題已領首次獎勵；故事區有三題，舊紀錄分不出是哪題，不猜。coins、stars、furniture 原樣帶過。舊驗證放行的檔都能遷移：缺 date 的紀錄補空字串，area 不是三個領域之一的紀錄不帶入 v2（v1 副本仍保有）。
- 遷移或儲存失敗時為唯讀（可玩但不計分、不寫入）；v2 損壞時保留原檔，若 v1 完整可由家長確認後重建（損壞原檔先備份）。回退舊版後 v1 被改動時，新版只偵測並在家長頁提示，不自動合併（合併策略未決）。
目標資料模型：
- SaveGame: schemaVersion, profileId（本機匿名 ID）, coins, stars, inventory, placements, skillProgress, attempts。
- TaskDefinition: id, version, skillId, difficulty, type, instruction, payload, answerRule, reward。
- TaskAttempt: attemptId, taskId, taskVersion, startedAt, completedAt, status, wrongCount, hintCount, independentSuccess。
- Placement: itemId, x, y, rotation。
範例任務：
```json
{"id":"math.count.001","version":1,"skillId":"count","difficulty":1,"type":"count","instruction":"請放入5顆蘋果","payload":{"target":5,"max":10},"answerRule":"exactCount","reward":{"coins":5,"stars":1}}
```
驗證：整數非負資源、唯一 attemptId、合法題型及範圍；結算須冪等。舊存檔遷移需保留資料，損壞時提示並提供重設，不靜默覆蓋。現況尚未完整驗證存檔或提示儲存失敗。

## 8. UX 與非功能需求
繁體中文 zh-TW；觸控目標至少 48 CSS px；支援手機與平板橫直向、鍵盤操作、清楚焦點、減少動畫設定；顏色題加入形狀或圖案替代線索。語音速度可調、可停止；不自動要求麥克風。初始載入目標 3 秒內（一般網路，待量測）。核心任務離線可用為後續 PWA 目標。
隱私：不收集姓名、生日、照片、錄音或分析追蹤；本機資料可由家長刪除。若導入 AI，僅送匿名任務參數，輸出需 schema 與答案驗證，不提供兒童無限制聊天。

## 9. 測試計畫
| Case | 操作 | 預期 |
|---|---|---|
| T01 | 新存檔進入 | 金幣與星星為 0 |
| T02 | 計數錯誤後修正 | 錯誤不扣分，成功只獎勵一次 |
| T03 | 連點完成 | 不重複發獎 |
| T04 | ABAB 規律 | 正確顏色完成，錯誤可重試 |
| T05 | 故事三題逐一驗證 | 正解一致且無錯誤獎勵 |
| T06 | 購買家具、再次購買 | 扣 5 金幣且不重買 |
| T07 | 重整頁面 | 資源、家具、紀錄保留 |
| T08 | 禁用儲存或損壞 JSON | 不崩潰；目標版本顯示警告 |
| T09 | 無 TTS / 切換任務 | 可繼續操作；目標版本停止舊語音 |
| T10 | iPad Safari / Android Chrome / 桌面 | 無重疊、可觸控、可操作 |
| T11 | 家長紀錄 | 完成與首次成功統計正確 |
| T12 | 兒童陪伴試玩 | 觀察是否理解任務、是否需要成人提示 |
測試狀態：尚未執行；不得宣稱通過。後續 CI 應包含 lint、typecheck、unit、build、E2E。

## 10. 版本路線與完成定義
- V0.1：現有原型；補齊文件、實機驗收及缺陷修正。
- V0.2：React/TS 模組化、題庫模板、測試、圖像及完整語音。
- V0.3：Phaser 地圖、拖曳、事件排序、家園布置。
- V0.4：自適應、家長管理、離線任務。
- V1.0：一致美術、PWA、跨裝置測試、教育內容審查。
每個功能須有需求 ID、測試證據、文件同步、無阻斷缺陷；合併前 PR review。不得把遊戲完成率當教育成效。版本順序可依試玩結果調整。

## 11. 已知限制
單檔耦合、題庫有限、已有初階 SVG 村莊與角色素材，但無正式完整美術、無拖曳、無自適應、無完整語音選項、無家長鎖或資料清除介面；本機資料無跨裝置同步。Private Repo 的 Pages 可用性依帳號方案而定，尚未部署。沒有實機或教育成效驗證。

## 12. 美術規格
詳見 [ART.md](ART.md)。目前村莊與四個角色 SVG 已整合，建築、道具、動畫及任務插畫待開發。美術驗收與功能驗收均未執行。

## 13. 主角自訂與法鬥夥伴（新增需求）
| ID | 需求 | 驗收 |
|---|---|---|
| CHAR-01 | 初次遊玩選擇男孩或女孩，設定可隨時切換 | 重整保留選擇；切換不影響任務、資源、能力或劇情 |
| CHAR-02 | 主角造型與玩家進度分離 | 舊存檔無 avatarVariant 時使用預設值並可修改 |
| PET-01 | 法鬥固定跟隨玩家 | 移動及換場景時保持合理距離，不遮擋互動 |
| PET-02 | 發現線索 | 鄰近可用任務時提示，可由玩家主動查看 |
| PET-03 | 三級提示 | 觀察、具體線索、示範；免費且不扣獎勵 |
| PET-04 | 學習紀錄 | 記錄 hintCount，區分獨立完成及提示後完成 |
| STORY-01 | 主線與章節進度 | 依 STORY.md 解鎖章節，存檔保留進度 |

資料新增 avatarVariant: boy / girl、chapterProgress、hintCount；舊存檔需相容。以上均待實作與測試。主線詳見 [STORY.md](STORY.md)。

## 14. 完整遊戲系統
[GDD.md](GDD.md) 為玩法規格，GDD-01–17 與 G01–12 為新增功能及驗收基準。背包、日誌、智慧之樹、探索事件、農場、換裝均待實作；資料模型及交付順序依 GDD 第5、8節。舊原型狀態不變，新增需求不得標為已完成。
