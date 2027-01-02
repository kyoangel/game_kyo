# Chrono Blade 1.13.0 開場無輸入擊殺

## 重現證據

在乾淨的瀏覽器 context，以桌面 1280×720 開啟遊戲並點一次 **PLAY**。進入 Beginner、Loop 1 的地圖後，保持頁面在前景，10 秒內完全不碰鍵盤、滑鼠或觸控。查看 HUD 的 `Gate` 擊殺數、倒數和開場提示。

- 既有 Chromium 實測在 10 秒時顯示 `Gate 14/66`、`LV 4`、`156 G`、`FEVER MODE!`，倒數從 `35.0` 增至 `45.0`，畫面仍提示移動或按 Space 才開始倒數。[實測紀錄](../../game-design/cg-candidates/agy-playtest.md#13-bugs-polish--confusing-elements-blunt) · [1 秒](../../game-design/cg-candidates/shots/chrono-blade/probe-1s.png) · [5 秒](../../game-design/cg-candidates/shots/chrono-blade/probe-5s.png) · [10 秒](../../game-design/cg-candidates/shots/chrono-blade/probe-10s.png)
- 本次在基準 `886c2f5` 的 1.13.0 原始場景，以固定亂數種子 `0`、零移動向量、60 Hz 推進 600 幀。暫時的 Vitest 驗證替換圖形、音效與結果畫面，呼叫原始地圖建置、場景更新、敵人 AI、斬擊及獎勵邏輯。300 幀已有 7 擊殺，600 幀有 **16 擊殺**。全程 `awaitingFirstInput = true`、`activeSeconds = 0`、`waveElapsed = 0`，角色座標維持 `(1000, 1005)`。本次重現的是相同的無輸入擊殺與倒數增益，14 隻的精確數字來自上述 Chromium 紀錄。

| 推進時間 | 擊殺 | 揮砍 | HUD 剩餘時間 | 等級 | 金幣 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 秒 | 0 | 0 | 35.0 秒 | 1 | 0 |
| 1 秒 | 0 | 1 | 35.0 秒 | 1 | 0 |
| 5 秒 | 7 | 5 | 42.0 秒 | 2 | 56 |
| 10 秒 | 16 | 10 | 45.0 秒 | 4 | 200 |

## 根因

1. `awaitingFirstInput` 只讓 `update()` 跳過倒數及 `activeSeconds` 累計，也讓 `updateWaves()` 提早返回。`worldTime`、`tryAutoCleave()` 和 `updateOverworld()` 在開場等待期間照常執行。[PlayScene.ts](../../../../games/chrono-blade/src/PlayScene.ts#L1029) · [波次入口](../../../../games/chrono-blade/src/PlayScene.ts#L1513)
2. 地圖初始化就放了 17 隻敵人。一般敵人 AI 在等待期間就朝玩家移動，進入範圍後，自動斬擊會在冷卻允許時鎖定最近目標。斬擊可同時命中多隻，整條路徑沒有首輸入條件。固定種子的驗證中，最近敵人距離在首秒內從 183 縮至 61 世界單位，角色原地揮砍一次。[初始敵群](../../../../games/chrono-blade/src/PlayScene.ts#L712) · [敵人追擊](../../../../games/chrono-blade/src/PlayScene.ts#L1809) · [自動斬擊](../../../../games/chrono-blade/src/PlayScene.ts#L1198) · [範圍命中](../../../../games/chrono-blade/src/PlayScene.ts#L1291)
3. `killEnemy()` 照常累計擊殺、增加 Fever 並生成金幣和 XP。Beginner 每次擊殺加 1 秒，地圖倒數上限為 45 秒，因此玩家能在 `activeSeconds = 0` 時取得進度與額外時間。以相同種子在暫時的驗證程式攔住開場自動斬擊，10 秒樣本降為 0 擊殺且維持 35.0 秒，但敵人使角色在 10 秒內陣亡。[擊殺獎勵](../../../../games/chrono-blade/src/PlayScene.ts#L1398) · [加時與上限](../../../../games/chrono-blade/src/sim.ts#L493) · [Beginner 參數](../../../../games/chrono-blade/src/difficulty.ts#L40)

## 待裁決的修法

建議保留「首次有效輸入才開始倒數」的教學承諾，讓倒數、敵人追擊與傷害、自動斬擊及戰鬥獎勵在同一個開場狀態解除後一起生效。等待時照常更新角色待機動畫與教學 UI。裁決後應用實機確認鍵盤移動、Space／觸控防禦及觸控搖桿都能正常解除等待，並確認首次輸入後站定時仍會自動斬擊。

若產品裁決希望按 **PLAY** 就進入戰鬥，也可在進場時同步啟動倒數並改寫開場提示。這個選項仍需處理初始敵群集中送進斬擊範圍的情況，才符合 10 秒無輸入的擊殺上限。

## 回歸測試與驗證狀態

新增 `@manual` Playwright 案例，使用既有 **PLAY** 流程，以瀏覽器的實際時間等待 10 秒並斷言總擊殺 **`< 3`**。暫訂上限容許最多 2 隻，讓設計裁決能保留少量開場擊殺，同時會抓出已觀察到的 14 隻以上。測試附件記錄起訖狀態及實際等待時間，案例維持可直接執行，預期在問題版本上因擊殺超標失敗。[E2E 測試](../../../../e2e/chrono-blade.spec.ts#L133)

```sh
npm run build:local
npx playwright test e2e/chrono-blade.spec.ts --grep 'idle kills'
```

本次單遊戲 local build、TypeScript 檢查和 `@manual` 案例收錄確認均通過。環境阻擋 Playwright 本機伺服器監聽 `127.0.0.1:5180`（`EPERM`），也阻擋獨立 Chromium 啟動，因此本次沒有瀏覽器斷言結果。

驗證預算記錄：無矩陣、無交接等待。執行模型為 Codex（GPT-6）。

## 裁決與修正（2026-12-31）

使用者裁決採建議修法：等待首次輸入期間，怪物、自動攻擊、獎勵與倒數一起暫停，首次輸入後同時開始。

- 修正：`PlayScene.update()` 在 `awaitingFirstInput` 時只更新待機動畫、防禦視覺、音樂與 HUD，隨即返回。其餘戰鬥流程不變。
- 測試：上文的 `@manual` 案例改名為 `holds combat until the first input, then starts everything together`，擊殺上限由 `< 3` 收緊為 0，並斷言遊戲仍在進行、血量未減、金幣／經驗／敵人位置不變。之後按一下移動鍵，確認倒數、敵人與自動斬擊都啟動。
- 既有 E2E 有幾個案例依賴「未輸入也會戰鬥」，改用 `beginCombat()` 明確解除等待。
- 執行指令：`npx playwright test e2e/chrono-blade.spec.ts --grep 'holds combat'`
