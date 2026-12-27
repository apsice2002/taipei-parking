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
| `lots.json`、`roads.json` | 停車場與路邊格的位置、費率（2026-12-14） |
| `districts.json` | 行政區界線 |
| `wrangler.jsonc`、`worker.js` | Cloudflare Workers 設定 |
| `functions/ntpc/`、`lib/ntpc-proxy.js` | Cloudflare 的新北市資料代轉，被來源防火牆擋下時會重試 |
| `functions/tpe/` | 臺北市資料的備援代轉 |
| `netlify.toml`、`vercel.json` | Netlify、Vercel 的代轉設定 |

## 臺北市即時資料的注意事項

- 停車場讀 `TCMSV_allavailable.xml`。同名的 JSON 版自 2026-10-19 起停更，不要改回去。超過 30 分鐘沒更新就不顯示空位。
- 路邊讀 `TCMSV_roadquery.xml`，假日收錄的路段會大幅減少。
- 路邊的官方空格常有誤，所以保守計算：路段總數與逐格資料取較小值；八成以上有車的路段，只計 60 分鐘內剛變動的空格。其餘標為「存疑」。這兩個門檻是估計值，還沒有經過現場驗證。

## 資料來源

- 即時空位：臺北市停車管理工程處、新北市政府交通局（政府資料開放授權條款第 1 版）
- 停車場與路邊格清單：經 [good-parking-data](https://github.com/alananaone/good-parking-data) 整理的雙北開放資料
- 底圖：內政部國土測繪中心；行政區界線：內政部，經 [taiwan-atlas](https://github.com/dkaoster/taiwan-atlas)（MIT）
