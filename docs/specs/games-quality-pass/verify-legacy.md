# Local Verification Report — Legacy Games Quality Pass

- **Verified commit**: `f576608f` (`ae00a3c8..f576608f`, read-only verification; no source edits, no `dist/` builds)
- **Method**: Live Playwright Chromium (desktop `1280x720`, mobile portrait `390x844` & `360x640`, mobile landscape `844x390` with `hasTouch: true, isMobile: true`) against each legacy workspace's Vite dev server (`npx vite --port 5211..5213`, no `dist/` writes), plus code inspection of `workspace/`, `workspace-merge10x/`, and `workspace-pixel-squad/`.
- **Lobby root links**: `site/legacy-games.json` mounts the 3 legacy games directly at `./merge10/`, `./merge10x/`, and `./pixel-squad/` (matching their Vite `base` paths), so `href="../"` resolves cleanly to the lobby root (`/`).

## Summary

| Legacy Game | 1. First-run tutorial | 2. Flow (start/pause/restart/lobby) | 3. Sound toggle & persist | 4. Mobile touch & portrait/landscape | 5. First screen load | 6. localStorage survival & corruption |
| --- | --- | --- | --- | --- | --- | --- |
| **Math Merge 10** (`workspace/`) | **PASS** | **PASS** | **PASS** *(see #6 note)* | **PASS** | **PASS** (71 ms) | **FAIL** |
| **Math Merge 10X** (`workspace-merge10x/`) | **PASS** | **PASS** | **PASS** *(see #6 note)* | **PASS** | **PASS** (46 ms) | **FAIL** |
| **Pixel Squad** (`workspace-pixel-squad/`) | **PASS** | **PASS** | **PASS** | **FAIL** | **PASS** (309 ms) | **PASS** |

---

## 1. Math Merge 10 (`workspace/`, `http://localhost:5211/merge10/`)

- **1. First-run tutorial — PASS**
  - Desktop opens `#control-guide` once with `用方向鍵或 WASD 滑動棋盤，讓相鄰數字湊成 10。冒險中可點選法術與目標。`; mobile (`(pointer: coarse)`) shows `在棋盤上滑動，讓相鄰數字湊成 10。冒險中可點選法術與目標。` (`workspace/src/flow.ts:27-33`).
  - Clear within 3s, persisted via `mathMerge10ControlsSeen` / `:v1`, closed on reload (`guideOpenSecond: false`), and reopenable/dismissible via `<summary>` (`guideReopened: true`).

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Mode menu has Adventure, Endless, and lobby link (`href="../"`).
  - Endless: `#endless-pause` and `P` key open `#pause-menu`, blocking board movement (`movementBlockedWhilePaused: true`); Resume, Restart, and Back to lobby (`href="../"`) all work. Endless Game Over shows Play Again + Back to lobby (`href="../"`).
  - Adventure: Pause button works on both offer modals (`#adv-offers [data-pause]`) and battle HUD (`#adv-top [data-pause]`), Restart starts a fresh Adventure run, and Adventure results (`#adv-result .lobby-link`, `workspace/index.html:949`) link to `../`.

- **3. Sound toggle persists across reload — PASS** *(corrupt `:v1` fallback issue logged under #6)*
  - Clicking `#hud-mute` writes `mathMerge10Muted = "true"` and `mathMerge10Muted:v1 = "true"` (`workspace/src/audio.ts:29`) and persists muted (`🔇`) across reload. Adventure shares the same `AudioEngine` instance.

- **4. Mobile touch + portrait/landscape — PASS**
  - Endless portrait (`390x844`) and landscape (`844x390`): canvas & wrapped HUD fit inside viewport (`endlessPortFit.fits: true`, `endlessLandFit.fits: true`), `#endless-pause` does not overlap `#endless-home`, `#hud`, or `#game` (`overlaps: false`), and touch swipe scores after rotating to landscape (`scoreAfterSwipe: 10`).
  - Adventure portrait (`390x844`) and landscape (`844x390`): board sits beside enemy/hero/spells in landscape (`advLandFit.fits: true`, `advPortFit.fits: true`, zero overflow/cut-off).

- **5. First screen load time — PASS**
  - `71 ms` to interactive `#mode-menu` (`< 3s`), `0` audio requests before input (Web Audio synth), `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — FAIL**
  - *Working*: Fresh best score (`130`) persists across reload (`v0` & `v1`); legacy-only `mathMerge10BestScore = "500"` reads `Best: 500`; future/unreadable `mathMerge10AdventureRun` (`version: 99`) is preserved when starting a new Adventure run (`workspace/src/storage.ts:17-21`); trophies/stats use validated `readObject` (`workspace/src/storage.ts:47-60`).
  - **FAIL — Corrupted `:v1` best score is not validated, ignores valid original key, and WIPES the original best score on the next scoring move**:
    - **File:line**: `workspace/src/game.ts:109` (`Number(storage.getItem(BEST_SCORE_KEY))`), `workspace/src/storage.ts:25-27` (`getItem` calls `readItem(key, () => true)`), `workspace/src/game.ts:241-243` (`updateBestScore`).
    - **Root cause**: `storage.getItem` passes `valid = () => true`, so a corrupted `mathMerge10BestScore:v1 = "corrupt-nan"` short-circuits `readItem` instead of falling back to the valid original `mathMerge10BestScore = "500"`. `loadBestScore()` computes `Number("corrupt-nan") → NaN → 0`. On the very next scoring move (`10 > 0`), `storage.setItem(BEST_SCORE_KEY, "10")` overwrites BOTH `mathMerge10BestScore:v1` AND `mathMerge10BestScore`, permanently wiping `"500"` to `"10"`.
    - **Same missing validator**: `workspace/src/audio.ts:20` (`storage.getItem(MUTE_KEY) === "true"`) fails to fall back to valid original `mathMerge10Muted = "true"` when `mathMerge10Muted:v1 = "corrupt-bool"` (reverts to unmuted `🔊`). Same for `PLAY_COUNT_KEY` (`game.ts:223`) and `LIFETIME_ELIM_KEY` (`game.ts:227`).
    - **Repro**: On `http://localhost:5211/merge10/`, set `localStorage.setItem('mathMerge10BestScore', '500')` and `localStorage.setItem('mathMerge10BestScore:v1', 'corrupt-nan')` → reload → click Endless → HUD displays `Best: 0` → make a 10-point merge → `localStorage.getItem('mathMerge10BestScore')` becomes `"10"`.

---

## 2. Math Merge 10X (`workspace-merge10x/`, `http://localhost:5212/merge10x/`)

- **1. First-run tutorial — PASS**
  - Fresh visit opens `#control-guide` once on `#size-picker` with desktop (`用方向鍵或 WASD 滑動棋盤，讓相鄰數字湊成 10。`) or touch (`在棋盤上滑動，讓相鄰數字湊成 10。`) copy (`workspace-merge10x/src/game.ts:823-833`). Does not reopen on reload (`guideOpenSecond: false`).
  - Returning players with `merge10xGridSize` already set (and unseen controls) get `#info-modal` opened once with `.control-help` (`returningInfoOpened: true`), and it remains reopenable via `#hud-info`.

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Board size + match rule picker starts play (`href="../"` lobby link on picker).
  - `#hud-pause` and `P` key open `#pause-menu`, blocking moves (`movementBlockedWhilePaused: true`); Resume, Restart (resets board with chosen rules), and Back to lobby (`href="../"`) all work.
  - Game Over overlay shows Play Again (verified restarts cleanly) and Back to lobby (`href="../"`).

- **3. Sound toggle persists across reload — PASS** *(corrupt `:v1` fallback issue logged under #6)*
  - `#hud-mute` writes `mathMerge10Muted` and `mathMerge10Muted:v1` (`workspace-merge10x/src/audio.ts:29`) and persists `🔇` across reload.

- **4. Mobile touch + portrait/landscape — PASS**
  - Portrait (`390x844`) and rotated landscape (`844x390`): canvas and wrapped HUD fit cleanly (`portFit.fits: true`, `landFit.fits: true`), setup picker scrolls cleanly in landscape, and touch swipe works.

- **5. First screen load time — PASS**
  - `46 ms` to interactive `#size-picker` (`< 3s`), `0` audio requests before input (Web Audio synth), `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — FAIL**
  - *Working*: Fresh best score persists across reload; legacy-only `merge10xBestScore4 = "500"` reads `Best: 500`; trophy JSON uses a strict validator in `workspace-merge10x/src/trophies.ts:31-40`.
  - **FAIL — Corrupted `:v1` best score is not validated, ignores valid original key, and WIPES the original best score on the next scoring move**:
    - **File:line**: `workspace-merge10x/src/game.ts:103` (`Number(storage.getItem(bestScoreKey(size)))`), `workspace-merge10x/src/storage.ts:4` (`valid = () => true`), `workspace-merge10x/src/game.ts:274, 654`.
    - **Root cause**: `loadBestScore` omits the `valid` predicate on `storage.getItem`, so corrupted `merge10xBestScore4:v1 = "corrupt-nan"` is returned instead of falling back to valid original `merge10xBestScore4 = "500"`, resetting `bestScore` to `0`. Once a 10-point elimination completes, `saveBestScore` overwrites BOTH `merge10xBestScore4:v1` AND `merge10xBestScore4` with `"10"`, wiping `"500"`.
    - **Same missing validator**: `workspace-merge10x/src/audio.ts:20` (`storage.getItem(MUTE_KEY) === "true"`) fails to fall back when `mathMerge10Muted:v1 = "corrupt-bool"` (reverts to `🔊`). Same for `PLAY_COUNT_KEY` (`game.ts:112`).
    - **Repro**: On `http://localhost:5212/merge10x/`, set `merge10xGridSize = '4'`, `merge10xMatchLimit = '2'`, `merge10xControlsSeen:v1 = '1'`, `merge10xBestScore4 = '500'`, `merge10xBestScore4:v1 = 'corrupt-nan'` → reload → HUD shows `Best: 0` → complete a 10-point merge → `localStorage.getItem('merge10xBestScore4')` becomes `"10"`.

---

## 3. Pixel Squad (`workspace-pixel-squad/`, `http://localhost:5213/pixel-squad/`)

- **1. First-run tutorial — PASS**
  - `#control-guide` opens once on Title with desktop (`點選存檔開始。戰鬥時用方向鍵選擇，按 Enter 確認。`) or touch (`點選存檔開始。戰鬥時點選指令，再點選目標。`) wording (`workspace-pixel-squad/src/ui/legacyControls.ts:6-20`).
  - Persisted via `pixelSquadControlsSeen` / `:v1`, closed on reload (`guideOpenSecond: false`), reopenable via `<summary>` (`guideReopened: true`), and hidden once leaving Title (`guideHiddenAfterStart: true`).

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Save slots start a new campaign cleanly into `BaseScene`.
  - In `BattleScene`, `#battle-pause` and `P` key open `#pause-menu`, pausing Phaser (`scene.scene.pause()`); Resume, Restart (restarts battle from entry snapshot), and Back to lobby (`href="../"`) all work (`workspace-pixel-squad/src/ui/legacyControls.ts:22-50`).
  - Fixed `#lobby-link` (`href="../"`, `workspace-pixel-squad/index.html:46`) keeps lobby exit reachable across Title, Base, Battle, and Result screens. Ordinary defeats offer direct Retry in `ResultScene.ts:152-160` (campaign chapter defeat / victory / Hard Mode wipeout exceptions documented in `report.md`).

- **3. Sound toggle persists across reload — PASS**
  - Title SFX (`🔊` at `336, 16`) and Music (`🎵` at `336, 40`) icons write `pixel-squad:sfxMuted` / `pixel-squad:musicMuted` (+ `:v1`), persist muted icons (`🔇`) across reload, and fall back cleanly to valid legacy `'true'` when `:v1` is corrupt (`SfxManager.ts:18`, `MusicManager.ts:29`).

- **4. Mobile touch + portrait/landscape — FAIL**
  - **FAIL — Rotating from mobile portrait to mobile landscape cuts off the top and bottom of the game canvas permanently**:
    - **File:line**: `workspace-pixel-squad/index.html:19-28`, `workspace-pixel-squad/src/main.ts:21-24`.
    - **Observed**: Fresh load at `844x390` fits cleanly (`canvas: 219.375x390` at `x: 312, y: 0`). However, loading in mobile portrait (`390x844` or `360x640`, `hasTouch: true, isMobile: true`) and rotating to `844x390` leaves `#game` at `844x390` while `<canvas>` remains stuck at portrait size (`width: 390px; height: 693.333px; margin-left: 227px; margin-top: -152px;`), even after waiting 3+ seconds or restarting the battle. With `body { overflow: hidden }`, 152px is clipped off both top and bottom — cutting off the stage title at the top and the bottom battle action row (`技能` / `防禦`) and lower portrait.
    - **Repro**: Open `http://localhost:5213/pixel-squad/?e2e=1` with `viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true` → wait for canvas (`390x693` at `y=75`) → `page.setViewportSize({ width: 844, height: 390 })` → wait 1–3s → `canvas.getBoundingClientRect()` stays `{ x: 227, y: -152, width: 390, height: 693.33 }` and bottom action commands are cut off.
  - *Minor secondary note*: On tight 9:16 portrait viewports (`360x640`), fixed `#lobby-link` (`top: 4px; left: 4px`) and `#battle-pause` (`top: 4px; right: 4px`) overlap the top corners of the full-bleed canvas (`index.html:33-35`). On taller `390x844` phones they sit cleanly in the top letterbox bar (`y = 0..75`).

- **5. First screen load time — PASS**
  - `309 ms` to interactive Title (`< 3s`), `0` audio files fetched before first user input, `51` audio assets loaded only after first interaction (`AudioLoadScene`), `0` console/page/network errors.

- **6. localStorage save survival & corruption safety — PASS**
  - New slot 0 save writes both `pixelSquad_save_0:v1` and `pixelSquad_save_0` and survives reload.
  - Corrupted `pixelSquad_save_0:v1 = "{broken-v1"` falls back cleanly to valid original `pixelSquad_save_0` and loads into `BaseScene` (`slot0Loaded: true`) without wiping original data (`SaveSystem.ts:15-28`, `save/storage.ts:8-22`).
  - Corrupted-only `pixelSquad_save_1 = "{broken-only"` renders as `無法讀取存檔 / 存檔已保留` with a Delete button, is NOT overwritten when clicked (`slot1Preserved: true`), and does not crash TitleScene.
