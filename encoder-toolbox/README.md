# 工程師工具站

硬體、韌體與軟體開發用的學習與計算工具，純 HTML，不需要建置。

- `index.html`：工具站首頁（左側選單 + 工具卡片，工具直接在頁面內開啟）
- `catalog.js`：工具目錄。新增大項或工具只要改這個檔案
- `sensors.html`：讀頭與磁軌感測器（8 顆差動霍爾的排列與讀值）
- `atan2.html`：atan2 單位圓（sin、cos 怎麼變成角度）
- `nonius.html`：Nonius 雙磁軌絕對角度計算
- `capacitive.html`：電容式編碼器（四相激勵、同步解調、粗 / 細通道）
- `inductive.html`：電感式編碼器（振幅調變、同步解調、16 / 15 雙軌）
- `adc.html`：ADC 電壓換算器

硬體量測計算（大項 `bench`，由原本的 Excel 小工具改寫，共用 `bench.css`、`bench.js`）：

- `freq.html`：頻率 Trim value 與 PPM
- `voltage.html`：電壓容差 ±% 與電壓下降對照表
- `stats.html`：量測統計（Max / Min / 平均 / 標準差 / ±3σ）
- `cable.html`：RF Cable Loss（線材 + 接頭 + 組裝）
- `roi.html`：影像取樣範圍座標
- `pit.html`：KL27 PIT LDVAL 計算
- `battery.html`：電池續航（容量、耗電流、每個 % 的電壓）
- `soundcheck.html`：Soundcheck Log 分析（選資料夾批次讀取 Soundcheck 匯出的 Tab 分隔 log；每個測項一張表和圖，中位數 / MAD 排除離群後算 μ ± Nσ 上下限，可設分段規則（每段選「基準 ± 寬度」或「固定值」）與手動上下限，調整後即時算出各測項與整體不良率（可每個測項另設小數位數），同序號多份 log 會標示重測並列出每次結果（只用最新一筆計算），圖表可用滑鼠滾輪縮放、拖曳平移、Shift＋拖曳框選放大，並可拖曳下緣調整高度，匯出 Excel（工作表名稱和表頭用 log 原文，如測項名稱、Serial # / Time、單位，不隨網頁語言翻譯）。log 只在瀏覽器裡處理，不會上傳；設定存在 localStorage，可匯出／匯入 JSON。不共用 `bench.css`，樣式寫在頁面內）

軟體設計（大項 `dev`）：

- `design-board.html`：設計草稿板（ER 圖預設是四欄「資料地圖」，可直接在圖上改表、欄位、型別、鍵，拖欄位的 ● 到另一張表建立關係，點表會亮起相關的表；也可切成 Mermaid 或「程式碼」：產生 SQLAlchemy 2.0／EF Core 8 model，改程式碼再套用回 ER；心智圖可在樹狀圖上直接編輯（Tab 子項目、Enter 同層）；「範例資料」分頁依 ER 產生假資料並可在圖上改值，「清除資料」一次清空（可復原）；Ctrl＋滾輪縮放、空白鍵拖曳；資料存在瀏覽器 localStorage，「檔案」選單可存成／開啟 JSON。從 claude.ai 版本轉出：claude.ai 版本另有存到 Google Drive，這裡沒有。英文介面在 `i18n/design-board.js`，產生的程式碼註解和假資料在英文介面下也會換成英文）
- `scenario-mapper.html`：情境對照板（Example Mapping：故事 → 規則 → 例子／問題，例子展開成 Given／When／Then，可勾選完成；故事轉成泳道流程圖、匯出 Markdown 情境文件、測試骨架、BPMN、JSON；資料存在瀏覽器 localStorage。介面目前只有中文，沒有 `i18n/` 字典；存到 Google Drive 只在 claude.ai 上的版本能用）

學習（大項 `learn`）：

- `epaper-architecture.html`：病床電子紙系統架構（HIS → 中介伺服器 → Wi‑Fi → RTL8720DN 電子紙，含通訊方式、確認清單、圖片處理流程、資料量與 SPI 試算、參考資料）
- `epaper-bits.html`：點陣編碼示範（自訂寬、高與 1 / 2 / 4 bpp，看每個點落在哪個 byte 的哪個 bit）
- `linked-list.html`：環狀雙向串列動畫（連續加入、插到最前面／最後面、漏改的錯誤、初始化、移除；一行一行播放，附 C 程式。共用 `bench.css`）

生活（大項 `life`）：

- `trip-map.html`：網頁景點地圖與路線（貼上旅遊文章網址 → 抓出店名、地址、營業時間 → 標在地圖上 → 排出建議路線，點選就畫出來；可改順序、增減站、修正位置、檢查公休）。邏輯在 `trip-map.js`（解析文章、分群、排順序、營業時間），畫面在 `trip-map.html`。用到的免費公用服務：Jina Reader（讀網頁文字）、Esri World Geocoder 與 Nominatim（定位；Esri 結果只放記憶體，不存檔）、FOSSGIS OSRM（沿路路線）、OpenStreetMap 圖磚。可用 `?url=文章網址` 直接開啟某篇文章

## 語言設定（中文 / English）

- 預設依瀏覽器（作業系統）語言：`zh-*` 顯示中文，其他語言一律顯示英文。
- 首頁右上角、獨立開啟的工具頁右下角有齒輪「設定」鍵，面板裡可選語言；選過的語言存在 localStorage（`lang`），之後都用它。之後要加其他設定，改 `i18n.js` 的 `settings()`。
- 網址可加 `?lang=zh` 或 `?lang=en` 指定語言；首頁內嵌工具時會自動帶上。
- `i18n.js`：共用的語言判斷與翻譯程式。頁面本身照樣用中文寫，英文放在 `i18n/<頁面名稱>.js`：
  - `I18N.add({ "中文": "English" })`：完全相符的文字、屬性（title、placeholder、aria-label）或整段 innerHTML
  - `I18N.rules([[/^共 (\d+) 筆$/, "$1 values"]])`：含數字等變動內容的文字
  - `I18N.frags({ "// 中文註解": "// English comment" })`：程式碼區塊裡的片段
  - JS 裡要直接選字串（例如複製到剪貼簿的表頭、canvas 文字）用 `I18N.pick("中文", "English")`
- 目錄的英文在 `catalog.js` 下方的 `CATALOG_EN`。

新增工具頁時，在 `<meta charset>` 後面加上：

```html
<script src="i18n.js"></script><script src="i18n/新頁面.js"></script>
```

## 新增大項

在 `catalog.js` 的 `CATALOG` 陣列加一個物件：

```js
{ id: "motor", name: "馬達選型", icon: "motor", summary: "說明", tools: [] }
```

## 新增工具

把工具頁面（.html）放進這個資料夾，再到對應大項的 `tools` 加一筆：

```js
{ id: "torque", name: "力矩計算", href: "torque.html", summary: "說明", tags: ["N·m"], points: ["重點"] }
```

英文版在 `CATALOG_EN` 加一筆（鍵是 `"大項id/工具id"`，沒寫的欄位會沿用中文）：

```js
"bench/torque": { name: "Torque", summary: "...", tags: ["N·m"], points: ["..."] }
```

工具頁面可在 `<head>` 加入讀取 `?embed=1&theme=dark` 的小段 script（參考 `nonius.html`），在工具站內嵌時會自動換成深色並隱藏返回連結。

線上版：https://geraldwang-spec.github.io/encoder-toolbox/

## 更新目錄後

改完 `catalog.js` 後，把 `index.html` 裡 `catalog.js?v=...` 的版本號改成新的（例如日期加時間），瀏覽器才會抓到新目錄。
