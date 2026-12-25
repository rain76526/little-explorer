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
| REW-01 | 獎勵 | 每次遊玩從 3 星起算，答錯一次少 1 星（全對 3、錯 1 次 2、錯 2 次 1）；第 3 次錯誤＝本輪失敗，顯示「沒關係，再試一次」，同一題重來，不給金幣、星星、獎狀也不留紀錄。首次完成某題（以 TaskDefinition.id 判斷同一題）給固定 5 金幣＋一張獎狀（星數＝該輪星數）；重玩同一題不再給金幣，只記歷程與星星；之後任何一次全對把該題獎狀升到 3 星（只升不降）。星星是歷程累計，不能花費；家具只用金幣買。同一任務實例不得重複領取 | 已寫入，待驗收 |
| HOME-01 | 家具解鎖 | 6 個位置 × 3 款 = 18 款，標價見 LEVEL-SPEC-20 §4（合計 96 金幣，只能用金幣，星星不能花）；點未擁有的款式付全額並立即擺上，不可重買、不扣一半、不為負 | 已實作（P2-C） |
| HOME-02 | 自由布置 | 家具可移動、旋轉、收納；位置持久化 | 待開發 |
| SAVE-01 | 本機存檔 | 重新整理保留金幣、星星、家具、完成紀錄、獎狀 | 已寫入，待測 |
| PAR-01 | 家長紀錄 | 依領域顯示完成數及「一次全對」數（該輪沒有答錯）；列出已獲得的獎狀與星數 | 已寫入 |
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
### 7.001 v8 補充（第二章起的主線章節；覆蓋下方 v7 敘述中與之衝突的部分）
現況 key 為 explorer-v8（schemaVersion 8）。載入順序 explorer-v8 → v7 → v6 → … → v1，有合法 v8 就只用 v8。舊 key（含 v7）永不被新版改寫、刪除或備份；沒有 v8 時於記憶體遷移，第一次真正存檔才寫入 v8。為什麼升版而不是在 v7 加欄位：新關卡 ID、新寶石來源、新儀式欄位，舊版程式都會當成損壞；升版後舊分頁或退版只會遇到「較新存檔」的既有保護，v7 原檔也留著。
- v8 只改兩件事。一，`story.chapters.chNN` 變成 `{ ceremonyDone, mainlineCeremonyDone }`，兩個都必須存在，各自是 null 或日期。第一章只看 `ceremonyDone`（已完成第一章但沒看過儀式的孩子補播一次）；第二章起只看 `mainlineCeremonyDone`，舊遷移為舊寶石寫的 `ceremonyDone` 不算看過。二，寶石來源可以是 `chapter:<新 task id>`：`cognition` 可來自舊 `task:logic.pattern.abab` 或 `chapter:story.forest.return-home`，其餘各寶石同理（見 gems.js GEM_SOURCES）；`math` 只有舊來源。舊來源永遠合法。`chapter:` 來源要求該新 task 四關都至少 1 星。
- 章節寶石由 `gems.chapterAward` 給：章節四關完成才給；已持有該寶石（任一合法來源）就不給第二顆、不覆寫來源，但仍算「章節完成」，所以只在新章第一次完成時播一次儀式。家具舊規則（`creative`，來源 home）不變。
- 新 task 與 area（`forest storyhouse garden farm home cloudhouse`）由 tasks.js 登錄；存檔只驗證它們存在。獎狀牆 `home.wallCertificates` 先排舊五格、再接主線六格（tasks.js 認得才出現）。
- 遷移 v7 → v8（唯讀、記憶體內）：所有欄位原樣複製（星星、金幣、寶石、獎狀、家具、紀錄、關卡、衣櫃、樹、開場旗標），章節項各補 `mainlineCeremonyDone: null`；`migration` 多一個 `v7Fingerprint`（共七個來源指紋）。v6 以前的存檔經 v7 一路遷到 v8，保證相同。重複遷移結果不變。
- 回退舊版：舊版讀 explorer-v7，看不到 v8，繼續玩自己的 v7；再升回新版時 v7 若被改過，家長頁提示（v7Changed），不合併。
- 重建（v8 損壞時）可由完整的 v7 或更舊的版本重建。

### 7.000 v7 補充（故事流程的存檔：story；覆蓋下方 v6 敘述中與之衝突的部分）
現況 key 為 explorer-v7（schemaVersion 7）。載入順序 explorer-v7 → v6 → v5 → v4 → v3 → v2 → v1，有合法 v7 就只用 v7，不回讀、不合併舊 key。舊 key（含 v6）永不被新版改寫、刪除或備份；沒有 v7 時於記憶體遷移，第一次真正存檔才寫入 v7（v1 僅有時立即遷移寫入）。
- v7 只新增一欄 `story`：`{ prologueSeen: bool, chapters: { chNN: { ceremonyDone: ISO 時間 | null } } }`。v6 的其他欄位（coins、stars、records、furniture、levels、certificates、placements、hero、gems、tree）一個都不改。`migration` 多一個 `v6Fingerprint`（共六個來源指紋）。
- 「目前該玩哪一關」「儀式待播」都不存：前者由 `levels` 推導；後者＝該章寶石已持有（`gems`）且 `ceremonyDone` 為空。寶石與解鎖在勝利的同一次存檔寫入，儀式只是演出；播放器唯一寫存檔的路徑是 `store.markCeremonyDone(state, chapterId)`（結束或略過時），所以略過、關頁、重整都不會漏發寶石。
- 驗證只看形狀：`prologueSeen` 必須是布林；章節 id 必須符合 `ch` 加兩位數字；`ceremonyDone` 必須是可解析的時間字串或 null；多出的欄位（頂層、story、章節項）＝unsupported（唯讀、原檔保留）。**章節 id 是否「已知」不在存檔規則判斷**（規則層不依賴內容檔 stories.js）：沒人認得但格式正確的章節 id 照樣保留，不會讓存檔變 damaged。schemaVersion > 7 ＝ future（擋下、不讀不寫）。
- 章節表是資料（`LE.stories.chapters`：`{ id, gemId, levelIds[] }`；沒有時由五個任務寶石派生 ch01～ch05）。`gems.chapterDone(before, after, chapter)` 只在這一次勝利首次完成該章時為真；`store.commitWin` 回傳的 `chapterDone` 是 `{ chapterId, gemId }`，只在「首次完成該章且寶石是這次新給的」才非 null（重玩、章節中間的關、已有寶石、存不了＝null）。
- 遷移 v6 → v7（唯讀、記憶體內）：原 v6 位元組不動；v7 的 migration.v6Fingerprint ＝ v6 原文指紋。已持有某章寶石者，該章 `ceremonyDone` 填遷移時間（他們看過舊的閃現，不補播）；沒有寶石的章節不建項；`prologueSeen` 一律 false（老玩家也看一次開場，可略過）。v5 以前的存檔經 v6 一路遷到 v7，保證相同。重複遷移結果不變（v7 原樣回傳）。
- 回退舊版：舊版讀 explorer-v6，看不到 v7，繼續玩自己的 v6，兩邊各玩各的；再升回新版時 v6 若被改過，家長頁提示、不合併。
- 重建（v7 損壞時）可由完整的 v6 重建；重建預覽的比較列目前不含 story（儀式旗標與開場旗標遺失只會多看一次儀式／開場，不影響星星、金幣、寶石）。

### 7.00 v6 補充（智慧寶石與智慧之樹；覆蓋下方 v4／v3 敘述中與之衝突的部分）
現況 key 為 explorer-v6（schemaVersion 6）。key 名稱就是版本；載入順序 explorer-v6 → v5 → v4 → v3 → v2 → v1，有合法 v6 就只用 v6，不回讀、不合併舊 key。舊 key（含 v5）永不被新版改寫、刪除或備份；只有 v6 本身損壞時才會產生備份。
- v5 起有 `hero`（gender、outfits、worn）。v6 新增兩欄：`gems`（物件，鍵為寶石 id，值 `{date, source}`；source 為 `task:<taskId>` 或 `home`）與 `tree`（`{restoredOn}`，未復甦為 null）。`migration` 多一個 `v5Fingerprint`。
- 寶石 id 固定：math、cognition、language、social、nature、creative。對應：math＝math.count.fruit、cognition＝logic.pattern.abab、language＝story.sequence.wash-hands、social＝story.social.help-friend、nature＝story.cause-effect.grow-plant、creative＝我的家。
- 取得條件：任務寶石＝該任務四關 bestStars 皆 ≥ 1（與獎狀需要的三顆星無關）；創作寶石＝五個地面位置（rug、table、chair、lamp、plant）都有擺放。取得只發生一次，重玩或拆家具都不重給、不收回。任務寶石在 `settleLevelWin` 同一次狀態變更中發出（結果帶 `gem`），家的寶石在 `home.tap` 之後發出。
- 智慧之樹：六顆寶石齊全才能做終章；終章只做一次，寫入 `tree.restoredOn`，之後樹圖固定為復甦版。寶石不鎖任何區域。
- 驗證：寶石 id 必須已知、`source` 必須與該寶石相符、任務寶石必須真的四關都過、`restoredOn` 非 null 時六顆寶石必須齊全；任何未知欄位（頂層、寶石項、tree、hero）＝unsupported（唯讀、原檔保留）；schemaVersion ＞ 6＝future（擋下、零寫入）；缺欄位或規則不符＝damaged。
- 遷移 v5 → v6（唯讀、記憶體內）：原 v5 位元組不動；v6 的 migration.v5Fingerprint ＝ v5 原文指紋。回補：每個已四關過關的任務發一顆寶石（日期取該任務最後一筆紀錄，沒有紀錄則為遷移時間）；家已五個地面件齊全則發創作寶石（遷移時間）；tree.restoredOn 一律 null。v4 以下先走原有遷移再接 v6。
- 回退舊版：舊版讀 explorer-v5，看不到 v6，繼續玩自己的 v5，兩邊各玩各的；再升回新版時 v5 若被改過，家長頁提示、不合併。
- 家長頁顯示「寶石 n/6」與智慧之樹是否復甦；重建預覽多 gems、tree 兩列。

### 7.0 v4 補充（關卡框架第一階段，覆蓋下方 v3 敘述中與之衝突的部分）
現況 key 為 explorer-v4（schemaVersion 4）。載入順序 explorer-v4 → v3 → v2 → v1；舊 key 永不被改寫，沒有 v4 時於記憶體遷移、第一次存檔才寫入 v4（v1 僅有時立即遷移寫入）。
```json
{"schemaVersion":4,"coins":0,"stars":0,"furniture":[],"records":[{"area":"math","taskId":"math.count.fruit","levelId":"math.count.fruit.L1","instanceId":"math.count.fruit.L1-…","attempts":1,"date":"…"}],"levels":{"math.count.fruit.L1":{"bestStars":3,"coinsEarned":5}},"certificates":[{"taskId":"math.count.fruit","date":"…"}],"placements":{},"migration":null}
```
- 關卡 id＝`<taskId>.L1`～`.L4`（共 20 關）。levels 只記最佳星數（1～3）與該關已領金幣（0～5，不得超過該星數對應上限）。
- 金幣：1 星 1 枚、2 星 3 枚、3 星 5 枚；重玩只補與已領金幣的差額，每關最多 5 枚；較差的重玩不降低最佳也不扣幣。stars 仍為歷程累計，只增不減、不可花費。
- 獎狀：同一任務四關全部三顆星才建立，每任務一張，不含星數；舊存檔不追溯補發，關卡進度從 0 開始，金幣與紀錄保留。v3 的 firstRewards 與舊獎狀不帶入 v4（仍在未動的 explorer-v3 內）。
- 失敗（第三次不同的錯誤答案）整輪不寫入任何東西；重試是同一關、同一種子（同樣的候選順序與規則）。
- 回退舊版：舊版讀 explorer-v3，看不到 explorer-v4，不會被擋也不會認為存檔損壞，會繼續玩自己的 v3 存檔，兩邊各玩各的；再升回新版時只會提示「舊版存檔在升級後被改過」，不合併。（這與先前「舊版把 v4 判為較新版而擋下」的設想不同。）
- 已知限制（沿用先前接受並記載的「不原子、盡力而為」）：第一次寫入 explorer-v4 前會檢查「v4 還不存在、較新的 key 沒出現、來源沒變」，但檢查與寫入之間不是原子操作。若另一個分頁剛好在這個空檔建立了 explorer-v4，本分頁的寫入會蓋掉它，且不會被偵測到；寫入讀回驗證之後才落地的別分頁寫入也一樣，採「最後寫入者勝」，不合併。較舊的 key 在任何情況下都不會被改寫。單元測試（save-store-k4.test.js 的 KNOWN LIMIT 兩項）描述這個現況，並不要求消除。家用單一裝置、兒童單人操作下，同時開兩個分頁的機會很低。
- 待辦（等 Codex 修正後的 LEVEL-SPEC-20.md，與關卡內容一起處理；Codex 審查第 6～8 項）：
  1. 水果 L1 太空泛：6 顆同一種蘋果、任放 3 顆必過，無法失敗，也看不出孩子是否真的會數。
  2. 三個故事暫代關是 3 選 1，只有 2 個錯誤選項，永遠湊不到第三個不同的錯誤，因此不可能失敗；正式關卡需要至少 4 個選項或其他判定。
  3. 目前只有 5 個 L1 關卡，沒有 L2～L4、解鎖與選關流程；進入區域直接開始第一關（故事區隨機三題之一）。
- 解鎖（P2-A）：不存檔，由 levels 推導。每個任務的 L1 永遠開放；第 n 關在前一關 bestStars ≥ 1 時開放；已通過的關卡可重玩；各任務互相獨立。尚未有內容的關卡在關卡列表顯示「尚未開放」。
- 水果店（P2-A 之後）：計數關的完成鍵只在桌上完全沒放東西時停用，少放、放錯、放太多都能按完成並判錯；畫面不顯示計數（目標用圖示與語音）。L1 四顆蘋果、兩根香蕉、兩片葉子選恰好三顆蘋果；L2 兩個籃子（蘋果籃 4、香蕉籃 2）；L3 架上固定兩顆紅蘋果，補到六顆且不放香蕉；L4 籃子 5 格，三顆蘋果＋兩根香蕉。窮舉驗證：L1 4/255、L3 5/255、L4 10/637 與規格 §5.5 相符；L2 規格表寫 1/64，依規格文字（籃子上限 4 與 2）實測為 1/482（全部放滿則 1/15），已回報待 Codex 確認。
- 作答互動（P2-A）：點一下把候選放進唯一可放的槽；候選可放入多個槽時先「拿起」再點槽（或拖曳）放下；放在佔用的單格槽會與原本的交換；點已放的候選或把它拖離所有槽即拿出，都不算錯。答案由清單式子句（count、min-kind、one-of、sequence、match）全部成立才算對，資料見 src/content/levels*.js。
- 故事屋 12 關（P2-B）：排序題每個步驟一個位置槽（答案為 sequence，完成鍵在槽未滿時停用並寫「還要放 N 張」）；干擾卡可以放進槽，按完成才判錯，被換下或拿出的卡回候選區。配對題每個情境一個槽（答案為 match），干擾卡留在候選區才算對。兩題一畫面的 L1 用兩個各自只收自己那組候選的槽，一個完成鍵判兩題。每張候選卡各有獨立 kind，所以不同的錯誤選擇算不同的錯誤。三種亂點通過率與 LEVEL-SPEC-20 §5.5 一致（窮舉測試 tests/unit/levels-story.test.js）。
- 我的家（P2-C）：規則全在 src/domain/home.js（純函式）。一次點擊：已擺放→收回（免費、不退款）；已擁有→換上（免費、不確認）；未擁有→付全額並擺上，金幣不足只提示、不改任何東西。牆永遠有免費預設牆，買牆只換樣式，收回牆回到預設。家具 id 如 rug.rainbow，存在 furniture；每個位置現在擺的存在 placements（位置→id）。獎狀牆五格固定依任務順序，格子是否填滿由 certificates 推導，不另存。存檔檢查：已知位置下的已知家具必須屬於該位置且已擁有，否則整份存檔判不合法；未知位置或未知 id（V0.1 的四個 emoji 家具、新版本加的）照原樣保留、不畫、不動。V0.1 的 emoji 家具已買的不退款、也不會顯示（待 Ryder 決定要不要補償）。同一件家具 350 毫秒內連點算一次。
- 修飾（P2-D）：失敗文字在 voice-lines 的 common.fail；家具飛入、植物長高、燈發光、獎狀掛牆是 src/ui/motion.js 的純裝飾，狀態與存檔先完成才播，播放出錯不影響購買；prefers-reduced-motion 或弱裝置（核心數 ≤2 或記憶體 ≤2 GB）不加任何動畫。剛拿到的獎狀只記在頁面記憶體，下次進我的家掛一次，重新整理就不播，不寫存檔。互動元素至少 48px、相鄰至少 8px（iPad 直橫兩種尺寸量過）。語音句清單與待 Codex 補的缺口見 VOICE-GAPS.md；示範模式只做成本評估，見 DEMO-MODE-COST.md。
- placements（家具擺放）欄位先預留，只做形狀驗證，第一階段沒有擺放畫面。
- 語音：文字在 src/content/voice-lines.js；播放器先找音檔（目前沒有任何音檔），再用 speechSynthesis（zh-TW），再不行只顯示文字。

現況 localStorage key: explorer-v3（V0.2 步驟 2-4 起；key 名稱就是版本）。explorer-v2 與 explorer-v1 只在升級時讀取並遷移，新版永遠不寫入、不刪除、不備份它們，作為升級前的完整副本。
```json
{"schemaVersion":3,"coins":0,"stars":0,"records":[{"area":"math","taskId":"math.count.fruit","instanceId":"math.count.fruit@<time>-<seq>-<rand>","attempts":1,"date":"2026-12-17T00:00:00.000Z"}],"furniture":[],"firstRewards":["math.count.fruit"],"certificates":[{"taskId":"math.count.fruit","stars":3,"date":"2026-12-17T00:00:00.000Z"}],"migration":{"v1Fingerprint":"<hash>-<length>|null","v2Fingerprint":"<hash>-<length>|null","at":"<ISO time>"}}
```
- area: math / logic / story；attempts 為成功前錯誤提交次數加一（成功的輪次才有，所以是 1~3；V0.2-2 以前的舊紀錄可能更大）。僅記錄完成任務，失敗輪與中途離開不記錄。家具目前為圖示字串。
- taskId 必須是 TaskDefinition 表內的固定 id（math.count.fruit、logic.pattern.abab、story.sequence.wash-hands、story.social.help-friend、story.cause-effect.grow-plant）；taskId 與 instanceId 必須成對，instanceId 的 `@` 前段必須等於 taskId；instanceId 不可重複。遷移來的舊紀錄沒有這兩欄。
- records 是歷程的唯一來源；firstRewards 只記「哪些任務已領首次金幣」，與歷程分開。certificates 每個 taskId 最多一筆，stars 為 1~3 的最高星數，date 為首次取得日；不變式：每張獎狀的 taskId 必須已在 firstRewards（反過來不要求）。金幣看 firstRewards，獎狀看 certificates，兩者各自判斷。
- stars（頂層）語意：歷程累計星數，每次有效勝利加上該輪星數，只增不減、不可花費。V0.2-2 以前存的舊值（當時每勝 +1）原樣保留。商店只讀 coins。
- 驗證依 schemaVersion 分流：缺欄位＝v1（舊規則，允許未知欄位）、2＝v2（嚴格，只用來遷移）、3＝v3（嚴格；certificates 必填；未知欄位視為 unsupported 唯讀，不當作損壞）、大於 3＝未來版本（不載入、不寫入、不可開始任務）。結算（settleWin）與寫入（store.save）都會先驗證狀態是合法 v3，不合法就拒絕。
- 載入順序：explorer-v3 → explorer-v2 → explorer-v1。有合法 v3 就用 v3，不回讀、不合併 v2/v1；v2 或 v1 在 v3 建立後又被舊版改動，只在家長頁提示（v1Changed／v2Changed，以內文指紋比對），合併策略未決。沒有 v3 但有合法 v2：在記憶體遷移成 v3，不寫入；第一次真正存檔（結算或買家具）才寫 v3（讀回驗證），寫之前會重讀 v3（必須仍不存在）與 v2（必須仍是載入時那份原文），任一不符就不寫、回報失敗，狀態留在記憶體（同寫入失敗規則）。v1 直接遷移同樣在寫入前重讀 v1 與 v3。沒有 v3、v2 也沒有，有合法 v1：遷移並直接寫 v3。
- v1→v2（M3）：數學、邏輯區有紀錄就標記該題已領首次獎勵；故事區有三題，舊紀錄分不出是哪題，不猜。coins、stars、furniture 原樣帶過。舊驗證放行的檔都能遷移：缺 date 的紀錄補空字串，area 不是三個領域之一的紀錄不帶入（舊檔副本仍保有）。v2→v3：欄位原樣帶過，certificates 為空，不回填（舊紀錄不知道當時的星數）；已領首次金幣但沒有獎狀的題，下次成功時不給金幣、補發獎狀（星數＝那一輪）。遷移函式是純函式，不改輸入、重複執行結果相同。
- 回退舊版：舊版（讀 explorer-v2）看不到 explorer-v3，會繼續用 v2 存檔，兩邊各玩各的、互不覆蓋；再升回新版時 v2 若被改過，家長頁提示 v2Changed，v3 為準。
- 存檔寫入失敗（空間不足、無法寫入、讀回不符）時沿用 V0.1 行為：顯示「進度可能無法保存」並照常結算、繼續遊玩，不降為唯讀。已知後果：此時關頁或重新整理會丟掉已顯示、但沒存成功的進度；那一題可以重新領首次獎勵，也就是持久結果是「少一次、需重做」，不會多領。重載後同一題可能在畫面上先後顯示兩次獎勵（第一次沒存成功、第二次才是持久結果），持久結果仍不會雙發。是否改為連續失敗 N 次後降級，待 Ryder 決定。
- 每次存檔寫入後會讀回比對；不符時採 best-effort 先比對再還原（compare-before-restore，非原子操作）：只在「寫入前的內容已知」且「還原前再讀一次，內容仍是剛讀回的那份」才還原，否則（內容未知或別的分頁已寫入新資料）不動它並回報失敗。再讀與還原之間仍有極小的競態窗口；對外 conflict 目前折疊成 failed 且維持 rw。跨分頁同時寫入的完整處理尚未做。
- 遷移或儲存失敗時為唯讀（可玩但不計分、不寫入）。v3 損壞時原檔保持不動；若上一版 v2 或最舊版 v1 完整，家長可重建：先看「損壞檔與重建後」逐欄比較（金幣、累計星數、家具、完成紀錄、首次獎勵、獎狀；紀錄比對包含 taskId、instanceId、attempts、日期），任何一欄讀不到或損壞檔有重建後沒有的內容，預設按鈕是「先不要重建」並加不可逆警告；不做自動 salvage 合併。確認重建時重新讀三個 key，期間有變動就中止；損壞原文先備份到以內文指紋命名的專用 key（逐字讀回驗證、不修剪、不覆蓋、最多 3 份；同名但內容不同或空間已滿就中止），再只寫入 v3。v2 損壞（沒有 v3）時重建只寫 v3，損壞的 v2 原檔保留、不改動，但不另外備份（它本身就是保留的那份，再備份只會多占空間；家長頁文字照實寫明）。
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
| T02 | 計數錯誤後修正 | 錯誤不扣金幣，每個不同的錯誤少 1 顆星；3 次錯誤本輪失敗重來；成功只獎勵一次 |
| T03 | 連點完成 | 不重複發獎 |
| T04 | ABAB 規律 | 正確顏色完成，錯誤可重試 |
| T05 | 故事三題逐一驗證 | 正解一致且無錯誤獎勵 |
| T06 | 購買家具、再次購買 | 扣 5 金幣且不重買 |
| T07 | 重整頁面 | 資源、家具、紀錄保留 |
| T08 | 禁用儲存或損壞 JSON | 不崩潰；目標版本顯示警告 |
| T09 | 無 TTS / 切換任務 | 可繼續操作；目標版本停止舊語音 |
| T10 | iPad Safari / Android Chrome / 桌面 | 無重疊、可觸控、可操作 |
| T11 | 家長紀錄 | 完成與「一次全對」統計、獎狀清單正確 |
| T12 | 兒童陪伴試玩 | 觀察是否理解任務、是否需要成人提示 |
| T13 | 首次完成：全對／錯 1 次／錯 2 次 | 金幣各 +5；星數 3／2／1；獎狀 3／2／1 顆星 |
| T14 | 同一輪錯 3 次 | 顯示「沒關係，再試一次」；金幣、星星、獎狀、紀錄與存檔都不變；故事題重來仍是同一題 |
| T15 | 重玩已完成的題 | 金幣 +0；星星加進累計；全對時獎狀升到 3 星；獎狀不會降 |
| T16 | 同一個錯誤選項連按 | 選項按過即停用，只算一次錯誤 |
| T17 | 舊存檔（v1／v2）升級 | 金幣、星星、家具、紀錄不變；舊 key 位元組不變；已領首次獎勵的題下次成功補發獎狀、不給金幣 |
| T18 | v3 損壞且有舊存檔 | 家長頁先顯示逐欄比較與不可逆警告；確認期間存檔有變動就中止 |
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
