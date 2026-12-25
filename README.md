# 小小探險家 | Little Explorer

> 讓 5–6 歲孩子透過探索、操作、故事與生活任務學習的 2D 教育冒險遊戲。

**版本：V0.1 開發原型｜語言：繁體中文｜狀態：已提交，尚未實機驗收**

![村莊地圖](assets/village.svg)

## 專案目標
以孩子自主探索為核心，結合數學、認知、語文、社會情緒、生活自理與創作。每次建議 10–15 分鐘，無廣告、排行榜、答錯懲罰或強制每日登入。遊戲紀錄僅供家長觀察，不作兒童發展診斷。

## 開始遊玩
需要現代瀏覽器；無 npm 套件、後端或資料庫。Private Repo 需先具備 GitHub 存取權限。
```bash
git clone https://github.com/rain76526/little-explorer.git
cd little-explorer
git checkout develop
python -m http.server 8000
```
瀏覽 http://localhost:8000 。Windows 若無 python 指令，可使用 py -m http.server 8000。
同一區域網路平板測試可使用 python -m http.server 8000 --bind 0.0.0.0，再開啟電腦的區網 IP:8000；需允許防火牆且僅在可信網路使用。正式部署尚未完成。

## 遊戲流程
村莊 → 選擇 NPC → 聽取任務 → 操作與重試 → 獲得星星及金幣 → 布置家園。

| 區域 | 教育內容 | 進度 |
|---|---|---|
| 水果商店 | 2–8 顆蘋果計數 | 已寫入 |
| 智慧森林 | AB 顏色規律 | 已寫入 |
| 故事屋 | 三個故事及社交情境 | 已寫入 |
| 我的家園 | 4 種家具解鎖 | 已寫入 |
| 友誼花園 | 情緒、合作、尊重 | 規劃 |
| 自然農場 | 自然探索、生活任務 | 規劃 |

其他已寫入功能：角色點擊移動、任務 TTS、首次完成 +5 金幣及獎狀、每輪 3 星起算答錯扣星且 3 次錯誤重來、本機存檔、家長完成數及一次全對數與獎狀清單。所有功能尚待驗收。

## 美術
2D 童話繪本風格，柔和森林色、圓潤角色、大型觸控按鈕。

| 兔子 | 狐狸 | 小熊 | 玩家 |
|---|---|---|---|
| <img src="assets/rabbit.svg" width="90" alt="兔子"> | <img src="assets/fox.svg" width="90" alt="狐狸"> | <img src="assets/bear.svg" width="90" alt="小熊"> | <img src="assets/hero.svg" width="90" alt="玩家"> |

目前為初階 SVG 素材；家具、道具仍有 Emoji，尚無逐格動畫或正式場景插畫。

## 開發規格
- [完整產品及工程 SPEC](docs/SPEC.md)：需求 ID、教育設計、驗收條件、資料模型、難度、測試、版本路線。
- [美術及 UI SPEC](docs/ART.md)：色彩、素材清單、動畫規格、授權及視覺驗收。

### 技術架構
| 層級 | 現況 | 目標 |
|---|---|---|
| UI | HTML/CSS/DOM | React + TypeScript |
| 遊戲 | 原生 JavaScript | Phaser 3 |
| 建置 | 無 | Vite |
| 存檔 | localStorage | IndexedDB + migration |
| 語音 | Web Speech API zh-TW | 可替換 TTS adapter |
| 測試 | 尚無自動化 | Vitest + Playwright |
| 後端 | 無 | 有跨裝置需求再評估 ASP.NET Core / SQLite |

現有資料 key 為 explorer-v8（schemaVersion 8：coins、stars、records、furniture、levels、certificates、placements、hero、gems、tree、story、migration；story 記「開場是否看過」與每章寶石儀式是否播完，第二章起另有 mainlineCeremonyDone）；舊版的 explorer-v7、v6、v5、v4、v3、v2、v1 只在升級時讀取，不會被新版改動（載入順序 v8 → v7 → v6 → … → v1，有合法 v8 就只用 v8）。舊存檔在記憶體中遷移，第一次真正存檔才寫入 v8；v7 升 v8 時所有欄位原樣複製；v6 升 v7 時已持有寶石的章節視為儀式已播；v5 升 v6 時，已完成的任務與已布置好的家會補發對應寶石（日期取該任務最後一筆紀錄）。智慧寶石六顆（數學、認知、語文、社交、自然、創作），各只給一次、不收回：五個任務各一顆（四關全部至少 1 星，與獎狀的三顆星無關），創作寶石＝我的家五個地面位置（地毯、桌、椅、燈、植物）都有擺放。六顆齊全後可在智慧之樹頁做一次終章，樹復甦（tree.restoredOn）；寶石不鎖任何區域。詳見 docs/SPEC.md 7.00。每關記最佳星數與已領金幣（1 星 1 枚、2 星 3 枚、3 星 5 枚，重玩只補差額，每關最多 5 枚）；獎狀需同一任務四關全部三顆星，不含星數。所有語音文字集中在 src/content/voice-lines.js，播放順序為音檔、語音合成（zh-TW）、僅顯示文字。清除瀏覽器網站資料會失去進度。語音可用性依裝置而異。無登入、無分析追蹤或伺服器端個資收集。

### 專案結構
```text
little-explorer/
  README.md
  index.html
  assets/
    village.svg
    rabbit.svg
    fox.svg
    bear.svg
    hero.svg
  docs/
    SPEC.md
    ART.md
```

### 版本路線
- V0.1：原型、美術基礎、文件、實機驗收與修正。
- V0.2：React/TS 模組化、題庫、完整語音、測試。
- V0.3：Phaser 地圖、拖曳、動畫、家園布置。
- V0.4：自適應難度、家長管理、離線生活任務。
- V1.0：完整美術、PWA、跨裝置驗收與教育內容審查。

### 開發流程
main 保留穩定版本；develop 為整合分支；新功能建議使用 feature/<name>，修正使用 fix/<name>。透過 PR 審查後合併，Commit 採 feat/fix/docs/test/refactor 前綴。每個功能應對應 SPEC 需求 ID，附測試證據與文件更新。不得宣稱未執行的測試已通過；不得擅自公開 Private Repo。

### AI Agent 開發規則
先讀 README、SPEC、ART 及現有程式碼；確認現況後再修改。保留既有存檔相容性，優先分離遊戲規則、內容、UI、儲存。新素材須符合 ART 規格。每次交付說明修改檔案、測試結果、已知限制及未完成項目。不得將金幣、完成率當成學習成效。

## 測試與部署
目前需依 SPEC 的 T01–T12 手動驗收，尤其 iPad Safari、Android Chrome、存檔、語音及重複獎勵。尚未建立 CI 或部署流程；GitHub Pages 是否可用需確認 Private Repo 方案，亦可評估其他私人靜態部署。未設定專案授權條款，勿假定可對外散布。

## 最新劇情與角色需求
- [主線劇本 STORY.md](docs/STORY.md)：失落的星光島、序章至終章、角色對話與法鬥提示。
- 主角可選男孩或女孩，切換不影響遊戲進度。
- 法鬥見習冒險家為固定夥伴，跟隨、發現線索與提供免費三級提示。
- 正式美術改用圖像生成模型的 PNG 角色與空白地圖；舊 SVG 僅為原型。
- 上述功能尚待實作；PNG 尚待上傳及整合，男孩素材尚待生成。

## 完整遊戲設計
- [GDD.md](docs/GDD.md)：17項遊戲系統、八章任務、背包、日誌、智慧之樹、探索事件、農場、換裝、資料模型與12項驗收案例。
- 開發前需一併閱讀 GDD、SPEC、ART、STORY；GDD 定義玩法，SPEC 定義工程需求。新增玩法尚未實作或驗收。
