# 設計草圖：每關一個故事（取代選關頁）＋章節完成的寶石儀式

狀態：草圖，未寫程式。範本：`SCRIPT-OPENING-CH1.md`（§2.1、§3–§9）。對應 Ryder 回饋 B（三點）與 D（寶石太快）。

## 1 現況（讀過程式後的事實）

選關頁
- 舊頁：`src/ui/round-ui.js` `showArea(area)`（約第 10–46 行）。每個 task 一列 `.node` 按鈕，資料來自 `LE.unlock.taskProgress(levels, taskId)`。
- 場景版：同一函式最後呼叫 `LE.scene.ensure(area)`；NPC 念 `SCENES[area].lines.pick`（`src/content/scenes.js`），列表仍是同一排 `.node`。
- 小遊戲屋：`src/minigame/ui/zone-ui.js`（三張卡＋級別＋關卡格）。另一條線，下面第 6 項列為待決定。

「還沒開」的判斷（`src/domain/unlock.js`）
- 第 1 關永遠開；第 n 關要前一關 `levels[id].bestStars >= 1`。派生值，不存檔。
- `LE.levels.has(id)` 為假（內容還沒做）→ 按鈕顯示「尚未開放」＋🔒。
- 點到鎖住的關：`round-ui.js` 的 row click 念 `ui.area.locked`（「這一關還沒開，先玩前面的。」）。Ryder 說的錯就在這裡。

存檔 `explorer-v6`（`src/domain/save.js`）會用到的欄位
- `levels{ <levelId>: { bestStars, coinsEarned } }`：完成＝`bestStars>=1`；下一關也由它派生。
- `gems{ id: { date, source } }`、`tree{ restoredOn }`：寶石與樹。寶石在 `store.commitWin` 的同一次狀態變更寫入（`gems.afterWin`），所以寶石發放與畫面演出本來就分開。
- `coins`、`stars`、`certificates`、`furniture/placements/hero`、`records`、`migration`：結算與家，不動。
- 沒有任何「章節」「故事」「看過開場」的欄位。

固定限制
- 目前 5 個 task × 4 關＝20 個關卡 id（`<task>.L1..L4`，`LEVELS_PER_TASK=4`，存檔驗證用 regex `L[1-4]`）；寶石對應表 `gems.js TASK_GEM` 5 顆＋創作寶石（來自家）。劇本是「六章 × 4 ＋ 終章」＝24 關：第 6 章對不上現有 task（見「需決定」）。
- 章節完成現在只有 `gems-ui.js` `celebrate()`：寶石在中間出現→飛進上方寶石列（約 4 秒上限），就是 Ryder 看到的「閃一下」。

## 2 設計總覽

原則：故事資料與程式分開；關卡 id、存檔裡的星星／金幣／寶石一律不改。「現在該玩哪一關」是派生值，不存檔。

進入地點（取代選關頁）
1. `storyFlow.resolve(state, area)`（純函式）→ 該地點章節中第一個「`bestStars==0` 且已解鎖」的故事；全部做完 → `mode:'free'`。
2. 第一次進場：NPC 出場 → `entry.problem`（1–2 句）→ `entry.request` →（若有）`entry.point` → 直接進關卡。沒有 `ui.area.pick`、沒有關卡格、沒有任何「鎖」字樣。
3. 同一次開啟 app 內再回來（離開又進入）：只說 `replay`（短版）→ 進關卡，不重講困難。重新整理頁面＝重新開始，講完整入口（安全、簡單）。
4. 贏了：`complete.thanks` → `complete.result`（場景結果，由完成事件驅動）→ 共用星星句（`common.result.N`）→ 圖示按鈕。按鈕：下一個故事（箭頭）、再玩一次、回村莊；拿掉「回關卡」。下一個故事自動接 `entry.problem`。
5. 還沒輪到的故事：不產生任何節點、不出現在任何畫面。網址或舊存檔指到未輪到的關 → 當作進入「目前的故事」。
6. 全部做完（`mode:'free'`）→ 故事書：純圖片縮圖（只有圖，無文字，`aria-label` 給讀屏）。點圖 → NPC 說 `replay` → 玩；重玩不動 `bestStars`（只會變大）、不發寶石、不改章節狀態。

資料（新增 `src/content/stories.js`，只有資料）
```
chapter: { id:'ch01', area:'math', npcId:'rabbit', gemId:'math',
           transitions:{ start:[beat..], problem:[beat..], reward:[beat..], end:[beat..] },
           storyIds:['math.market.order','math.market.sort','math.market.restock','math.market.picnic'] }
story:   { id:'math.market.order', chapterId:'ch01', levelId:'math.count.fruit.L1',   // 關卡 id 不變
           entryBeatIds:[問題1,問題2,請求,指向], replayBeatIds:[...], completeBeatIds:[感謝,結果,收尾],
           sceneResultId:'market.order.done', nextStoryId:'math.market.sort', thumbAssetId:'story.thumb.order' }
beat:    { id, speaker:'rabbit'|'cream'|'mayor', pose, ids:[voice id], image?:assetId, holdMs?:number, point?:'#selector' }
```
- 24 關：`chapters[]` 與 `stories[]` 純陣列，沒有 4 關或 5 章的寫死；`LEVELS_PER_TASK`、regex `L[1-4]` 只約束 levelId，要擴就一起改（見 3）。
- 台詞帶變數（`{appleCount}`）：`beat.vars` 由關卡資料帶入；語音檔缺就退回文字＋計時（現有 `noVoice` 機制）。
- 台詞 id 全進 `voice-lines-*.js`，現有「待錄」機制照舊；不用 TTS 生成。

## 3 狀態與存檔

答案：建議 v7，純新增、可從 v6 無損遷移；星星／金幣／寶石／樹／衣櫃／家一個欄位都不改。

新增唯一欄位：
```
story: { prologueSeen: bool, chapters: { ch01: { ceremonyDone: ISO|null } } }
```
- 「目前故事」不存（由 `levels` 派生）→ 沒有第二份真相。
- 「儀式待播」＝`gems[chapter.gemId]` 已有且 `ceremonyDone` 為空。孩子在儀式中途關掉 app，下次回地圖補播；寶石本身早已寫入存檔，不依賴演出。
- 遷移 v6→v7（照 v5→v6 的做法：讀舊 key、寫新 key `explorer-v7`、不刪 v6、冪等）：
  - 所有欄位原樣複製；`story.chapters[ch].ceremonyDone` = 已持有該章寶石者設為遷移當日（他們看過舊的閃現，不重播儀式）；
  - `prologueSeen`：已有進度者預設 true（需決定：或讓老玩家也看一次，可略過）。
- 驗證：`save.js` 的「未知欄位＝unsupported」規則要認得 `story`；`validStory`：布林＋ISO 或 null，章節 id 必須是已知章節。
- 備案（較小）：另一把 key `explorer-story-v1`。不碰存檔 schema，但備份／重建／家長頁都要多知道一把 key，兩份存檔不原子。**我不建議，列為需決定。**

## 4 章節完成與寶石儀式（回饋 D）

分流（`win()` 之後，由完成事件驅動，不由畫面猜）
- `store.commitWin` 回傳加 `chapterDone`：這一次勝利讓該章最後一個故事首次 `bestStars>=1`（前後狀態比較，不是「目前狀態為真」）。
- 單關完成（含重玩、含章節中間的關）：只播結果場景（`complete.*`）＋星星句。
- `chapterDone`：結果場景播完後，才播儀式；寶石只在這裡演出。

章節過場播放器 `story-player`（新，類似 `dialogue`，重用它）
- 輸入：beats 陣列。每幕＝一張圖＋說話者＋姿勢＋台詞；背景用章節過場圖（`transition.ch01.*`，橫／直），圖缺 → 退回場景背景加文字。
- 每幕念完才換幕：用 `dialogueFactory` 的「念完才下一句」，另加 `holdMs`（`dialogue.js` 的一行加一個選用欄位，不改現有行為）：最短停留（劇本要求 `ch01.result` 每幕 ≥7 秒），語音失敗時用文字長度估時，且和這次 A 的 `voice-gate` 一樣有上限，不卡死。
- 控制：沿用場景的 ◀（上一幕）、喇叭（從頭重播）、▼（下一幕）；加一個圖示「略過」（長按或明確的圖示，避免誤觸）。
- 重播：喇叭鍵。儀式結束後仍可 ◀／喇叭回看，直到孩子按「下一步」。

不可漏發（保證，不是靠小心）
- 寶石與解鎖在 `commitWin` 當下寫入存檔；播放器沒有任何寫存檔的路徑，只有最後 `ceremonyDone` 一個旗標（結束或略過時寫）。所以略過、關頁、重新整理都不會漏寶石或解鎖。
- 中途離開：旗標沒寫 → 「儀式待播」→ 下次回地圖補播一次。
- 存檔不可用（`store.canSettle()` 假）：沿用現有「目前存檔無法使用，這次不計分」，不播寶石儀式。

寶石視覺（`reward.take → offer → receive → glow → tree`）
- `take/offer/receive`：純分鏡圖（跳跳遞寶石、小冒險家雙手收下），不動存檔。
- `glow → tree`：紅寶石飛進樹的凹槽。樹圖用現有 `tree.stage-N`（N＝`gems.count`），最後一幕後上方 `#gemrow` 該顆點亮。原 `gems-ui.celebrate()` 的「中間放大再飛」改成只更新寶石列＋短亮光，避免和分鏡重複。
- 「背包」：產品上沒有；我把「收進背包」解讀為「進 `gems{}` 並顯示在寶石列」。若要有背包畫面，是新範圍，需決定。
- 六顆集滿的樹終章（現有 `finale()`）不動；之後可改成同一個播放器的終章分鏡。

重玩
- `chapterDone` 只在首次完成觸發；`gems.check` 本來就「已擁有不再給」，雙重保險；重玩不會重播儀式、不重發寶石。

## 5 例外與退路

- 語音失敗／無語音：`dialogue` 現有 `noVoice` 文字計時；入口與儀式一樣能走完；沒有語音也不卡。
- iOS 語音 `end` 事件不可靠：播放器每幕有上限（語音長度估計＋緩衝）；這次的 `voice-gate`（上限 6 秒、第二次點立即前進）也套用。
- 中途離開（回村莊）：入口／結果中途離開不寫任何狀態；儀式中途離開見上（待播）。
- 重新整理：入口重新開始；結果場景若寫入已成功，重整後不重播結果、直接回目前故事入口；儀式依旗標補播。
- 圖片壞掉：該幕只剩文字與語音。
- 存檔損壞／不可寫：沿用既有警告；故事照玩，不計分，不儀式。

## 6 要改／新增的檔案

新增（我）
- `src/content/stories.js`（章節＋故事＋幕，資料）、`src/content/voice-lines-story-ch01.js`（劇本台詞，待錄）
- `src/domain/story-flow.js`（純：`resolve`、`afterWin`→`{nextStoryId, chapterDone}`、`pendingCeremony`）
- `src/ui/story-player.js`（播放器工廠，可 node 測）、`src/ui/story-ui.js`（入口／結果／儀式／故事書的接線）
- `docs/DESIGN-STORY-FLOW.md`（本文件定稿）

修改（我）
- `src/ui/round-ui.js`（`showArea` 改自動入口；`win()` 分流；按鈕組）
- `src/ui/scene.js`、`src/content/scenes.js`（`ensure` 吃入口幕；不再念 pick）
- `src/ui/dialogue.js`（選用 `holdMs`）
- `index.html`（單獨一個 commit）

修改（explorer-b 的範圍，需他們做或同意）
- `src/domain/save.js`、`migrate.js`、`src/storage/save-store.js`（v7、遷移、`story` 驗證）
- `src/domain/gems.js`（章節→寶石對應、`chapterDone`）、`src/ui/gems-ui.js`（`celebrate` 改成只更新列，加 `onChapterComplete` 掛鉤）

## 7 測試清單

單元
- `story-flow.resolve`：新玩家→第 1 故事；做完 1→第 2；做完全章→`free`；跳著玩不跳過順序；重玩不改結果；資料完整性（id 唯一、`nextStoryId` 成鏈、每個 beat 的語音 id 存在、每句 ≤15 字、不含「選關／按鈕／步驟」等詞）。
- `chapterDone`：只在首次；重玩 false；寶石已有 false。
- 播放器：每幕等語音 end；語音失敗用文字計時；`holdMs` 最短停留；略過／上一幕／重播；取消後無遲到 callback；上限逾時。
- 遷移 v6→v7：星星、金幣、寶石、樹、家、髮型、衣櫃原樣；已有寶石的章節 `ceremonyDone` 已填；冪等；舊 key 不刪；壞資料→既有保護。
瀏覽器（假語音有時長，並有「永不結束」版）
- 首次入口：順序＝問題→請求→關卡；畫面沒有 `.node`／🔒／「還沒開」；任何地方都找不到 `ui.area.locked`。
- 回來：短版；重整：完整版。
- 贏→結果→下一故事自動接；「回關卡」不存在。
- 儀式：每幕等語音；各幕略過、關頁、重整後寶石／解鎖不變；中途離開→補播一次；重玩不再發。
- 故事書：只有圖；點圖重玩；不改 `bestStars` 以外欄位。
- 突變：拿掉 `chapterDone` 判斷（重發儀式）、拿掉幕等待、拿掉上限，都要被抓到。

## 8 分工（避免衝突）

契約（先寫死，兩邊各做各的）：
- `LE.storyFlow`（我，純函式，不碰存檔）：`resolve`、`afterWin`、`pendingCeremony`。
- 存檔欄位：`state.story`（explorer-b：schema／遷移）。
- 掛鉤：`LE.sceneHooks.onChapterComplete({chapterId, gemId, container}) → Promise`（我呼叫，explorer-b 的 `gems-ui` 實作寶石最後兩幕的視覺：進樹、列點亮）。

順序（每步獨立可驗、可 revert）
1. 資料結構＋`story-flow`＋單元測試（我）；v7 schema＋遷移（explorer-b）——兩邊並行，檔案不重疊。
2. 入口流程取代選關頁（我）。
3. 結果場景＋下一故事接續（我）。
4. 播放器＋章節儀式（我）＋寶石視覺（explorer-b）。
5. 故事書（我；縮圖等美術）。
6. 開場分鏡播放（我；14 幕，同播放器）。
- `index.html` 改動各自單獨 commit；`scene.css` 只有我動。

## 9 需決定（我不自己決定）

1. 存檔：v7（建議）或獨立 key？
2. 第 6 章與創作寶石：現有 5 個 task＋家＝6 寶石；劇本 6 章×4 ＝24 關，第 6 章要不要新 task？`LEVELS_PER_TASK`／regex／`TASK_GEM` 要不要一起放寬？
3. 劇本 M01–M04（`math.market.*`）對現有 `math.count.fruit.L1–L4` 的對應：我預設一對一（關卡內容會變，id 不變）。確認？
4. 老玩家要不要看一次開場／已完成章節的儀式？（預設都不重播）
5. 「再進來」是否一律說完整入口？（預設：同一次開啟只說短版）
6. 小遊戲屋（水滴分類）仍用現在的分級選關？它不是故事線；Ryder 的「不要選關頁」要不要也套用到這裡？
7. 儀式長度：CH1 的獎勵＋結尾約 50 秒，5–6 歲是否太長？是否提供「略過」圖示（預設有）。
8. 「背包」要不要是新畫面？（預設：只有寶石列＋樹）
9. 美術：每章 `transition.*` 橫直圖、`reward.01–06`、縮圖；台詞變數的錄音版本（劇本 §6.4）。
