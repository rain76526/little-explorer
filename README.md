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

其他已寫入功能：角色點擊移動、任務 TTS、每次成功 +5 金幣及 +1 星、本機存檔、家長完成數及首次成功數。所有功能尚待驗收。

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
| UI | HTML/CSS/DOM、傳統 JavaScript 模組 | V0.3 起評估 Vite + TypeScript；React 暫緩 |
| 遊戲 | 原生 JavaScript | Phaser 暫不使用，符合重新評估條件時才評估 |
| 建置 | 無 | V0.3 符合條件時評估 Vite + TypeScript |
| 存檔 | localStorage | 儲存介面須可替換；IndexedDB 或其他實作另行評估 |
| 語音 | Web Speech API zh-TW | Web Speech API 或預錄音檔，無 TTS 時仍可操作 |
| 測試 | 尚無自動化 | Node 內建測試及手動驗收 |
| 後端 | 無 | 有跨裝置需求再評估 ASP.NET Core / SQLite |

現有資料 key 為 explorer-v1，含 coins、stars、records、furniture。清除瀏覽器網站資料會失去進度。語音可用性依裝置而異。無登入、無分析追蹤或伺服器端個資收集。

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
- V0.2：零依賴傳統 script 模組化、題庫資料化、可替換存檔與語音介面、完整語音功能、法鬥固定於主角身旁同步移動（簡化版）、測試及正式素材整合。
- V0.3：地圖、拖曳、動畫、事件排序、家園布置、法鬥完整跟隨；評估 Vite + TypeScript（依啟動條件，評估不代表必須遷移）；維持 DOM/CSS 為預設渲染；Phaser 暫不使用。
- V0.4：自適應難度、家長管理、離線生活任務；V0.4 驗收通過後才評估 Capacitor iOS 打包。
- V1.0：完整美術（V1.0 驗收目標，各版本仍可逐步導入正式素材）、PWA 與 iOS 上架準備（兩者不互斥，待 V0.4 完成後評估最終交付形式）、跨裝置驗收與教育內容審查；上架前須使用者明確同意。

### 開發流程
main 保留穩定版本；develop 為整合分支；新功能建議使用 feature/<name>，修正使用 fix/<name>。透過 PR 審查後合併，Commit 採 feat/fix/docs/test/refactor 前綴。每個功能應對應 SPEC 需求 ID，附測試證據與文件更新。不得宣稱未執行的測試已通過；不得擅自公開 Private Repo。

### AI Agent 開發規則
先讀 README、SPEC、ART 及現有程式碼；確認現況後再修改。保留既有存檔相容性，優先分離遊戲規則、內容、UI、儲存。新素材須符合 ART 規格。每次交付說明修改檔案、測試結果、已知限制及未完成項目。不得將金幣、完成率當成學習成效。

## 測試與部署
依 SPEC 測試案例驗收（iPad Safari、Android Chrome、存檔、語音、觸控版面）。repo 維持私人，不公開、不部署公開網址。最終目標為可移植至 Capacitor 並打包成 iOS app；App Store 上架屬公開動作，須使用者明確同意。詳見 [SPEC 第 15 節](docs/SPEC.md)。尚未建立 CI 或部署流程。目前不部署公開網址；未來是否需要部署，於 V0.4 完成後重新評估。未設定專案授權條款，勿假定可對外散布。

## 最新劇情與角色需求
- [主線劇本 STORY.md](docs/STORY.md)：失落的星光島、序章至終章、角色對話與法鬥提示。
- 主角可選男孩或女孩，切換不影響遊戲進度。
- 法鬥見習冒險家為固定夥伴，跟隨、發現線索與提供免費三級提示。
- 正式美術改用圖像生成模型的 PNG 角色與空白地圖；舊 SVG 僅為原型。
- 上述功能尚待實作；PNG 尚待上傳及整合，男孩素材尚待生成。

## 完整遊戲設計
- [GDD.md](docs/GDD.md)：17項遊戲系統、八章任務、背包、日誌、智慧之樹、探索事件、農場、換裝、資料模型與12項驗收案例。
- 開發前需一併閱讀 GDD、SPEC、ART、STORY；GDD 定義玩法，SPEC 定義工程需求。新增玩法尚未實作或驗收。
