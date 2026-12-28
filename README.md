# 雙北停車

臺北市與新北市停車場、路邊格即時空位、費率、導航與停車計時。純靜態網頁，沒有建置步驟。

## 部署

- **Cloudflare Workers**：匯入這個 repository，Build command 留空，Deploy command 用 `npx wrangler deploy`。`wrangler.jsonc` 和 `worker.js` 會處理其餘設定。
- **Cloudflare Pages**：匯入這個 repository，Framework preset 選 None，Build command 留空，輸出目錄填 `/`。`functions/ntpc/` 會代轉新北市的資料。
- **Netlify**：匯入這個 repository，Build command 和 Publish directory 都留空。`netlify.toml` 會代轉新北市的資料。
- **Vercel**：匯入這個 repository，Framework 選 Other。`vercel.json` 會代轉新北市的資料。

GitHub Pages 無法代轉，所以放在那裡只看得到臺北市的即時空位。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 整個 app |
| `lots.json` | 停車場的位置、費率（臺北市每週更新） |
| `roads.json` | 路邊格的位置、費率（2026-12-14） |
| `districts.json` | 行政區界線 |
| `special.json` | 臺北市路邊專用格（身心障礙、貨車裝卸、計程車、大型車等），由 `scripts/build-cells.py` 從市府圖資產生 |
| `cams.json` | 路口攝影機位置，由 `scripts/build-cams.py` 產生 |
| `wrangler.jsonc`、`worker.js` | Cloudflare Workers 設定 |
| `functions/ntpc/`、`lib/ntpc-proxy.js` | Cloudflare 的新北市資料代轉，被來源防火牆擋下時會重試 |
| `functions/tpe/` | 臺北市資料的備援代轉 |
| `netlify.toml`、`vercel.json` | Netlify、Vercel 的代轉設定 |

## 臺北市即時資料的注意事項

- 停車場讀 `TCMSV_allavailable.xml`。同名的 JSON 版自 2026-10-19 起停更，不要改回去。超過 30 分鐘沒更新就不顯示空位。
- 路邊讀 `TCMSV_roadquery.xml`，假日收錄的路段會大幅減少。
- 路邊的官方空格常有誤，所以保守計算：路段總數與逐格資料取較小值；先扣掉一般車不能停的專用格；自己八成以上有車、或 400 公尺內其他路段平均七成五以上有車的路段，只計 60 分鐘內剛變動的空格；其他路段若相鄰 2 格以上都空滿 2 小時（從開始收費起算），也不計。其餘標為「存疑」。這些門檻是估計值，還沒有經過現場驗證。

## 路邊紀錄與假空格

`.github/workflows/record-roads.yml` 執行 `scripts/record-roads.mjs`，每次啟動連續記錄 4 小時、每 30 分鐘一輪（臺北時間 06:00–23:40），結果存在 `data` 分支，該分支只保留最新一個 commit。

- `raw/日期.csv`：每個路段的格數、有車、空格與變動數，保留 120 天。
- `state.json.gz`：每一格的最新狀態與累計的可疑時間。
- `phantom.json`：假空格名單，網站載入路邊資料時會排除。

假空格的條件：路段有八成以上的格子有車，某格卻連續 2 小時顯示空格、狀態時間也沒變。之後只要停過車就會移出名單。

## 資料來源

- 即時空位：臺北市停車管理工程處、新北市政府交通局（政府資料開放授權條款第 1 版）
- 臺北市停車場清單：停管處「臺北市停車場資訊V2」，由 `scripts/build-lots.py` 產生，`.github/workflows/update-lots.yml` 每週一更新
- 新北市停車場與雙北路邊格清單：經 [good-parking-data](https://github.com/alananaone/good-parking-data) 整理的雙北開放資料
- 路口攝影機：臺北市交通管制工程處「臺北市CCTV設施」；畫面只連到 [livecam.tw](https://livecam.tw/)，本站不擷取影像
- 底圖：內政部國土測繪中心；行政區界線：內政部，經 [taiwan-atlas](https://github.com/dkaoster/taiwan-atlas)（MIT）
