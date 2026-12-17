# 東京跨年 5 日 4 夜｜一家四口家庭行程 SPA

**Live：** https://sailingkay.github.io/tokyo-newyear-2027/  
**Repo：** https://github.com/sailingkay/tokyo-newyear-2027

2026-12-29（二）至 2027-01-02（六）東京跨年建議行程。一家四口（父母＋14 歲、12 歲女兒），香港出發、羽田進出、全程住上野／御徒町。兩個女最想去秋葉原——所以這份行程把 **12/30（三）** 留給秋葉原，其餘日子用「錯峰 + 揀確認開門的景點」排：12/31 明治神宮 → 原宿 → 澀谷 PARCO → 丸之內燈飾；1/1 teamLab Planets → 東京晴空塔 × 北齋 Sanrio；1/2 上野慢早晨回程。

> 資料查證日：**2026-12-17**。機票、酒店、門票均未代訂；本文沒有收取任何酒店、餐廳或航空公司佣金。票價、營業時間、預約安排會變，出發前請再查官方最新公佈。

## 這個 SPA 有咩玩

14 個 view、一條 hash route、唔使 build，GitHub Pages 直接靜態發佈。全站用 **sticky 頂部雙行選單**：任何時候、任何捲動位置都可以一撳轉頁；手機版頂部選單可以左右滑，active 頁自動捲入視野。

視覺以你提供嘅封面繪本《東京五日，一家四口》為中心，加上 **29 幅本地 AI 生成水彩風旅遊插畫**（DreamShaper 8／ComfyUI-ZLUDA），分佈在每日行程 header、每日速寫、秋葉原、門票、住宿、預算、清單同「旅程繪本」 gallery；全部可點擊放大、鍵盤左右翻頁。

| 路由 | 內容 |
|---|---|
| `#/overview` | Hero、旅程倒數、五日總覽、三個關鍵決定、今日就要做 5 件事（可剔）、上野基地車程 |
| `#/day/1` … `#/day/5` | 每日時間表、今日主場、實用提示、B 計劃；可獨立分享（例如 `…/#/day/2`） |
| `#/akiba` | 11 站秋葉原路線、可篩選店舖卡、遊戲機年齡限制、主題 café 比較、零用錢「三信封」互動計算機、安全禮儀 |
| `#/story` | **旅程繪本**：封面原圖中心舞台、29 幅 AI 插畫分類 gallery、group filter、lightbox 放大／翻頁 |
| `#/tickets` | 兩張定時票、年末年始開放時間速查、2026-11-01 退稅新制 5 步＋DO／DON'T |
| `#/stay` | 羽田↔上野交通、IC 卡、市內車費、回程「倒推離開上野」計算機、MIMARU 等住宿報價快照 |
| `#/budget` | 精簡／舒適／寬裕三級預算，可切換睇每項開支；假設與超支風險 |
| `#/checklist` | 倒數預訂時間線＋24 項互動 checklist（localStorage、可清空、可列印） |
| `#/emergency` | 一鍵撥號的緊急聯絡、護照遺失、身體不適、走散、Plan B、簡化版保底行程 |
| `#/sources` | 分組官方來源、免責、PDF／Markdown 下載、版本資料 |

## SPA / 現代 Web 技巧

- **Hash router**：`app.js` 自己處理 `hashchange`、未知路由 fallback、canonical hash、deep link、瀏覽器 back／forward；所有 view 一次過 pre-render 在 `index.html`，唔靠外部框架或 CDN。
- **Sticky top app bar + 水平選單**：`position: sticky` 的 `.masthead`（品牌、日期／東京時鐘、倒數、PDF；下面 14 個 route pill）；active pill `aria-current="page"`，每次轉頁自動 `scrollTo` 置中；手機版 selected item 會捲入可視範圍，唔使開 drawer。舊 sidebar／bottom nav／drawer 已移除。
- **View caching（`content-visibility: hidden`）**：inactive views 保留已渲染狀態、離開 layout 同 paint，切返去幾乎即時；舊瀏覽器 fallback `display: none`。同時用 `inert`＋`aria-hidden` 將非 active view 移出鍵盤／輔助技術。
- **View Transitions API**：支援的瀏覽器用 `document.startViewTransition()` 做 page cross-fade；唔支援就用 CSS `@keyframes` fallback；`prefers-reduced-motion` 時全部停用。 
- **Focus 管理**：切 view 後 focus 去新 view 的標題（`tabindex="-1"`）；更新 `document.title`、`aria-current="page"`、live region 公告；skip link（JS 攔截，唔會破壞 hash router）。
- **Native `<dialog>` lightbox**：`showModal()` focus trap、Esc／backdrop／close 按鈕關閉、focus 回到原本觸發按鈕；← → 或畫面上／下一幅按鈕翻頁。同一個 artwork 在全站多處重用，lightbox 以 `data-full` 去重，只計 30 幅（1 張封面原圖＋29 幅 AI 插畫）。
- **Gallery filter & lazy loading**：`#/story` 用 group filter 篩選 9 個分類（全部／Day 1–5／交通住宿／美食／預算清單）；插畫 `loading="lazy"`、`decoding="async"`，只有首屏 art 用 eager；固定 `width`/`height` 減少 CLS。
- **Progressive enhancement**：HTML 先 render 好；JS 只加行為。無 JS 時仍可讀；有 JS 才有 router／互動。
- **LocalStorage 狀態**：checklist 剔號即時同步總覽頁「今日就要做」5 件事（同一 `data-check` key 在兩處出現）；只存使用者自己部裝置，唔上傳。
- **互動計算機**：秋葉原三信封（JPY→HKD）、回程航班倒推、預算情境切換、店舖分類 filter、路線站跳去店舖卡。
- **容器查詢 responsive tables**：`@container` 將表格在窄容器變 stacked cards，`td::before` 用 `data-label` 顯示欄名；唔會水平爆版。 
- **PWA／離線**：`manifest.webmanifest`＋`sw.js`（只在 HTTPS production 註冊，cache `tokyo-ny-2027-v2`）。App shell network-first（更新即到）、離線 fallback 快取；precache 7 張首屏 art（封面小圖、family-walk、5 日主圖）；其餘 22 幅 art 同 PDF／Markdown 首次睇過／下載後 runtime cache。可「加到主畫面」；PDF／Markdown 首次下載後亦可離線。 
- **列印樣式**：`@media print` 隱藏 top nav／互動工具／大部分 art，只印當前 view；完整 18 頁 PDF 亦可直接下載。
- **A11y**：語義 landmarks、skip link、可見 focus ring、contrast、`prefers-reduced-motion`、touch targets、`tel:` 緊急連結、外部連結 `rel="noopener noreferrer"`。

## 專案結構

```
.
├── index.html               # 14 個 pre-rendered views + shell（唔使 build）
├── styles.css               # design tokens、layout、container queries、print
├── app.js                   # hash router、view caching、互動、localStorage、SW 註冊
├── sw.js                    # offline cache（改 app shell 時 bump CACHE_VERSION）
├── manifest.webmanifest
├── .nojekyll                # 唔行 Jekyll
├── assets/
│   ├── favicon.svg
│   ├── icon-192.png / icon-512.png
│   ├── og-card.png          # 1200×630 social preview
│   └── images/              # 31 個 WebP：封面原圖＋小圖、29 幅 AI 插畫（1024–1152px 長邊）
└── downloads/
    ├── tokyo-newyear-2027-guide.pdf   # 完整 18 頁彩色 PDF 手冊
    └── tokyo-newyear-2027-guide.md    # 完整文字版
```

原始內容由 workspace 的 `site_src/` Python 建構器生成（`content_days.py` 行程、`content_extra.py` 店舖／酒店／預算／清單／來源、`art_manifest.py` 插畫題材與 caption、`build.py`＋`build_part2.py` render 函數）。AI 插畫由 `build/gen_art.py`（ComfyUI-ZLUDA＋DreamShaper 8，24 steps、cfg 7、DPM++ 2M Karras）生成，再由 `build/process_art.py` Lanczos 放大、UnsharpMask 輕微銳化、轉 WebP（quality 84）。本 repo 只放靜態成品，直接 deploy。

## 本地預覽

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory site
# http://127.0.0.1:8765/
```

Service worker 只會在 `https://` 註冊；localhost 預覽唔會被舊 cache 卡住。

## 更新流程

1. 改內容／樣式。
2. 如果改咗 `index.html`／`styles.css`／`app.js`／icons／precache 清單，**bump `sw.js` 的 `CACHE_VERSION`**（現時 `tokyo-ny-2027-v2`，下次 `v3`）；app shell 本身係 network-first，但 bump 可清走舊 cache。
3. 更新 PDF／Markdown 時，同時換 `downloads/` 兩個檔。
4. commit → push `main` → GitHub Pages（legacy build from `main` / root）自動重新 build；約一分鐘。
5. 用 `#/day/2`、`#/akiba` 等 deep link 同 mobile 闊度（390px）再驗收。

## 鍵盤／互動快速驗收

- `Tab` 由 skip link 開始；頂部選單所有連結有 focus ring；不論捲到幾深，top menu 都貼住頂部可即時轉頁。
- 在 `#/overview` 剔「teamLab 1/1 早場」→ 去 `#/checklist` 應見到同一項已剔、進度 1 / 24；清空後兩邊同步清零。
- `#/akiba`：filter「遊戲機・扭蛋」→ 4 間；點路線第 5 站 Mandarake → 自動 reset filter 並 scroll 去 Mandarake 卡；拉動三條 range → 下方輸出即時更新。
- `#/stay`：輸入 `17:00` → 到 T3 `14:00`、離開上野 `12:45`；按 `16:00` preset → `13:00`／`11:45`。
- `#/budget`：切換精簡／舒適／寬裕 → 各自總額 `HK$49,700`／`77,900`／`108,900`。
- `#/story`：按「Day 2」→ 只顯示 Day 2 5 幅；按封面繪本或任何一幅 → `<dialog>` lightbox 開啟，`←`／`→` 翻頁，Esc 關閉；lightbox counter 總數 30。
- 390px 闊：頂部雙行選單 sticky、第二行可左右滑，active item 自動置中；所有 14 個 route 都冇頁面橫向 overflow。
- `prefers-reduced-motion: reduce`：hero／view transition 動畫停用。

## 資料來源與注意

- 官方來源全列在網站「資料來源」頁（teamLab、東京晴空塔、淺草寺、明治神宮、澀谷區、Tokyo Metro、JR 東日本、東京單軌、MIMARU、日本観光庁、JNTO、香港入境處等）。
- 導覽路線車費／時間部分為估算；的士實價未能確認，未列作預算確定數字。
- 未確定：Shibuya PARCO 12/31 時間（官網維修）、GiGO／Mandarake／扭蛋店／Maidreamin／Gratte 年末特別安排、AFURI 12/31 時間、晴空塔浮動票價、teamLab 1/1 餘票、Welcome Suica Mobile 外國卡適用性。
- 2026-11-01 起日本退稅改「リファンド方式」：店內先付含稅價、離境海關確認後才退；免稅品要隨身手提、寄艙前辦；同一單漏帶一件可致全單不退。
- **插畫聲明**：封面繪本原圖由用戶提供；29 幅水彩風插畫由本地 AI 生成，只屬旅遊氣氛示意，並非實際店舖、酒店房間、展覽、角色、航班或現場照片；所有角色、建築與餐點以官方及現場為準。
- 視覺與內容由 DeepSeek Harness 為一家四口整理；非官方旅遊指南。
