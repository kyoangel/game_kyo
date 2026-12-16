# Neon Rush / Chrono Rush 復活評估

> **更新（2026-12-16）**：使用者已補充退件理由，兩款都是「品質未達標準」。本報告的「退件原因」與「分輪計劃」由 `20261216-132100-rush-rejection-reason.md`（repo 內為 `report-2-rejection-reason.md`）取代。

## 結論：先打磨 Chrono Rush，Neon Rush 留在網站
- Chrono 已有 50 關、5 個世界、營地升級，較有機會讓人玩到 10 分鐘；隨意玩會卡在第 2 關，表示它有真正的難度。
- **條件：一定要改計時機制。** 現在太像《Half-Minute Hero》，只改名字不夠。第 1 輪改完若還是像，就停下來，不再投入。
- Neon Rush 內容太薄，而且 `docs/STATUS.md` 記載使用者 12/2 已決定它只留自家網站，送審改用關卡版 `neon-rush-stages`。
- 三方一致：Codex 第一輪選 Neon（78%），agy 選 Chrono（68%）；互相反駁並看到補充事實後，兩邊都選 Chrono（74%、72%）。lead 同意。信心數字是他們的主觀估計。

**等使用者點頭的事：** 是否開始 Chrono Rush 第 1 輪。另外，如果手上有 Chrono 的退件信，請提供：repo 裡沒有它的送審或退件紀錄，只有 Neon 的。

## 兩款盤點
| | Neon Rush（`games/dodge-drop`，3.11.3） | Chrono Rush（`games/chrono-rush`，1.1.0） |
|---|---|---|
| 一句話 | 小飛機左右閃雷雲，看能撐多久 | 30 秒內練等、買裝備、打倒魔王 |
| 操作 | 拖曳、方向鍵、手機傾斜 | WASD／方向鍵＋空白鍵衝刺；觸控拖曳＋衝刺鈕 |
| 單局 | 一般 30～120 秒（專案文件記載） | 基本 30 秒倒數，進村會暫停 |
| 內容 | 單一無盡模式、6 項升級、造型、輪替任務 | 50 關、5 種魔王、9 項天賦、裝備、Boss Rush |
| 手機 | 直向、橫向都能用 | 橫向可以；直向只剩中間一小條 |
| 本機版大小 | 3.5 MB | 5.1 MB |
| 封面 | 還是舊的方塊版，和遊戲不符 | 主角對魔王，縮圖清楚 |
| 每日獎勵／挑戰 | 無 | 無 |

## 首局實測（腳本操作，不是真人）
- **Neon**：桌面隨意左右移動 10 局，全部在 6.9～10.4 秒結束，沒有一局拿到 15 秒的第一面獎牌。手機 1 局 12 秒。
- **Chrono 手機**：只往右拖約 12 秒就打倒魔王，接著出現「THE END／THANKS FOR PLAYING」片尾，等玩家點擊才繼續。像是遊戲結束了。
- **Chrono 桌面**：路過村莊就跳出商店，身上 10 金，最便宜的要 13 金，什麼都買不起。
- **Chrono 4 分鐘亂衝**：第 1 關第 3 次才過，第 2 關 6 次都沒過。

## 退件原因
- **Neon（有紀錄）**：v2.8.4 於 11/22 送出後被退，理由是「The overall quality of the game does not yet meet the expectations of our platform」。**推測**原因：當時只有直向、美術是幾何圖形、首局目標不清、只有一個模式。前三項之後已大改。
- **Chrono（無紀錄，以下全是推測）**：太像《Half-Minute Hero》、首局就出現片尾、買不起東西的商店、手機直向太小。CrazyGames FAQ 明列「clones or asset flips」為退件理由。

## QA 風險對照
| 項目 | Neon | Chrono |
|---|---|---|
| 目標清楚 | 清楚 | 清楚，但片尾會誤導 |
| 操作直覺 | 好 | 尚可；手機跳躍要往上拖，沒有按鈕 |
| 原創性 | 中：閃避遊戲常見，擦邊集護盾有特色 | **高風險**：30 秒、村莊停時鐘、時間女神花錢倒轉、魔王，都和《Half-Minute Hero》重疊；可玩角色 ALUCARDO 也像《惡魔城》的 Alucard |
| bug／停頓 | 沒看到錯誤 | 沒看到錯誤；視窗失焦時不會自動暫停 |
| 英文 | 有 | 有 |
| PEGI 12 | 未發現問題，未正式分級 | 同左 |
| 外部連結、全螢幕鈕 | CrazyGames 版設定為關閉 | 同左 |
| 共同問題 | 選擇是否復活時，尚未通知平台「遊玩已停止」（讀碼確認，平台是否在意未知） | 同左 |

## Basic Launch 數據潛力（推測）
| 指標（平台參考值） | Neon | Chrono |
|---|---|---|
| 玩滿 1 分鐘 80%+ | 弱：首局約 10 秒，需連玩多局 | 中：修掉片尾和商店後有機會 |
| 平均 10 分鐘以上 | 弱：沒有關卡可推進 | 較強：關卡與升級已存在 |
| 隔日回訪 10～15% | 弱 | 中：有下一關和營地，缺每日內容 |
| 縮圖點擊 | 目前弱，需重做 | 較強 |

## 競品差距（2026-12-16 讀取遊戲頁）
| 對標 | 遊戲 | 評分（票數） | 它們有、我們缺的 |
|---|---|---|---|
| Neon | [Space Waves](https://www.crazygames.com/game/space-waves) | 8.6（610 萬） | 3 個世界、無盡與競速模式、練習 |
| Neon | [Ultimate Plane Upgrade](https://www.crazygames.com/game/ultimate-plane-upgrade-ies)（飛機＋升級，玩法是發射不是閃避） | 9.2（約 2 萬） | 6 部位各 12 級、9 個地帶、任務 |
| Chrono | [Pixel Survivor](https://www.crazygames.com/game/pixel-survivor-ppr) | 9.5（1,265） | 自動攻擊，上手更快 |
| Chrono | [Thornwake](https://www.crazygames.com/game/thornwake) | 9.2（236） | 4 名英雄、20+ 技能、19 個挑戰 |
| Chrono | [Hell Forge](https://www.crazygames.com/game/hell-forge) | 8.5（475） | 每個房間都有能力選擇 |

Neon 缺的是整個內容主幹；Chrono 的內容量接近同類，缺的是原創性、首局順暢度和局內選擇。

## 工作量（估計）
| | 必補（QA 門檻） | 加分（數據） | 合計 |
|---|---|---|---|
| Neon | 封面影片重做、開場放慢、首頁簡化：約 2 輪 | 關卡主幹、每日挑戰：2 輪以上 | 4 輪以上，且會和 `neon-rush-stages` 重複 |
| Chrono | 計時機制、首局、改名、手機、暫停：2 輪 | 前 10 關節奏、每日內容、素材：2 輪 | 4 輪 |

## Chrono Rush 分輪計劃
### 第 1 輪：原創性＋前 30 秒（決定要不要繼續）
- 把時間變成貨幣：打倒怪物賺秒數；進村不再停時鐘，強化和補血要花秒數；拿掉花錢倒轉時間。先模擬平衡，再實作前 5 關。
- 第 1 關打完直接顯示「下一關」，片尾只留在大結局。買不起東西時，村莊不彈商店。
- **驗收**：模擬中「會選擇何時花秒數」比「只衝」和「全買」都明顯好；第 1 關勝利後 2.5 秒內能進下一關；前 5 關都打得過；舊存檔可讀。
- **停損**：使用者試玩後仍覺得像《Half-Minute Hero》，就停止，Chrono 留在網站。

### 第 2 輪：其餘 QA 門檻
- TIME GODDESS、ALUCARDO、CHRONO QUEST 等名稱與外觀換成原創設定；加跳躍鈕；手機直向提示轉橫；失焦自動暫停；復活畫面正確通知平台。
- **驗收**：玩家看得到的文字沒有舊名稱；800×450 與手機橫向可讀、可玩；自動測試全過；無錯誤訊息。

### 第 3 輪：局間進度與留存
- 調整前 10 關節奏，每關至少一個新目標或新選擇；加每日挑戰（同一天大家同一關）。
- **驗收**：模擬的一般玩家 10 分鐘內持續有解鎖；找 5～8 位沒玩過的人，多數能在 2 分鐘內自己進到第 2 關，並記錄實際遊玩時間。

### 第 4 輪：送審素材與提交包
- 封面拿掉副標、錄橫直兩支影片、更新說明與提交清單，跑 CrazyGames Preview。
- **驗收**：`publish:prep` 通過、Preview 無警告、使用者實機試玩通過。**是否送出由使用者決定。**

## Neon Rush 的處置
- 留在網站當作品，不再以原版重送。
- 「擦邊有獎勵」可借給 Chrono 的魔王戰，自動暫停也可沿用。
- 若之後想再送霓虹系列，用 `neon-rush-stages`，不要改原版。它目前是 0.1.0，五關計劃尚未完成。

## 已驗證
- 兩款桌面與手機首局的實際操作和截圖；Neon 10 局、Chrono 4 分鐘的腳本結果。
- 片尾、村莊商店、復活流程、失焦暫停、CrazyGames 版關閉外部連結：讀源碼確認。
- 競品評分、CrazyGames 退件與重送規則：讀公開頁面（[FAQ](https://docs.crazygames.com/faq/)、[品質規範](https://docs.crazygames.com/requirements/quality/)）。
- 《Half-Minute Hero》的 30 秒、時間女神收錢倒轉、村莊：公開資料搜尋結果（[Wikipedia](https://en.wikipedia.org/wiki/Half-Minute_Hero)、[RPGFan](https://www.rpgfan.com/review/half-minute-hero/)），沒有逐頁細讀，也沒有實際玩過。

## 僅自述／推測
- Chrono 曾被退件：來自任務檔，repo 無法佐證。
- 數據潛力、退件機率、輪數都是估計，沒有真人數據。
- 沒有測：實體手機、聲音、CrazyGames Preview、PEGI 分級、完整 50 關。
- 沒有實際玩競品，完成度差距依遊戲頁說明判斷。

## 截圖與證據
`/Users/kyolai/Projects/Personal/game-factory/docs/specs/game-design/rush-revival/`
- 實時首局：`realsheet-*.png`
- 各版面（8 個瀏覽器同時跑，時鐘偏慢，只看外觀）：`sheet-*.png`
- 800×450：`chrono-800x450.png`、`neon-800x450.png`；封面與縮圖：`covers.png`
- 兩輪評估原文：`eval-*.md`、`rebut-*.md`；共同事實：`FACTS.md`

本輪沒有改遊戲、沒有部署、沒有提交 CrazyGames。
