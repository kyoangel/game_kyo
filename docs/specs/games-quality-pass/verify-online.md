# Online Verification Report — Games Quality Pass (`https://games.kymistudio.tw/`)

- **Verified URL**: `https://games.kymistudio.tw/` (live deploy at commit `37dc7e0`, read-only verification)
- **Date**: `2026-12-14`
- **Method**: Real Playwright Chromium against live production (`https://games.kymistudio.tw/`): desktop `1280x720`, mobile portrait `390x844` and mobile landscape `844x390` with `hasTouch: true, isMobile: true`, locales `en` and `zh-TW`, fresh browser contexts per test, plus visual screenshot inspection.

## Overall Verdict

- **Lobby**: **PASS** (all checks passed, 0 console/page errors).
- **5 Phaser games** (`/chrono-blade/`, `/chrono-rush/`, `/neon-rush/`, `/neon-rush-stages/`, `/puffback/`): **ALL PASS**, including the **Chrono Blade & Chrono Rush camera-scroll HUD fix** (Pause, Mute, and Dash all clickable by both mouse and touch after camera scroll).
- **3 Legacy games**: **3 FAILURES remain live** (unfixed from local verification + 1 runtime audio crossfade error in Pixel Squad):
  1. `/pixel-squad/` — **FAIL** on mobile portrait → landscape rotation (canvas clipped 152px top & bottom) and **FAIL** on battle restart console errors (10× `TypeError: Cannot set properties of null (setting 'volume')`).
  2. `/merge10/` — **FAIL** on corrupt `:v1` localStorage fallback (wipes valid legacy best score on next merge; normal best-score reload passes).
  3. `/merge10x/` — **FAIL** on corrupt `:v1` localStorage fallback (wipes valid legacy best score on next merge; normal best-score reload passes).

---

## Summary Matrix

### Lobby (`https://games.kymistudio.tw/`)

| Check | Result | Evidence |
| --- | --- | --- |
| Grouped Action / Puzzle / Strategy | **PASS** | `#category-action` (5 cards: `Action` / `動作`), `#category-puzzle` (2 cards: `Puzzle` / `益智`), `#category-strategy` (1 card: `Strategy` / `策略`). |
| Variants merged or tagged Advanced | **PASS** | `Neon Rush: Storm Bosses` and `Math Merge 10X` both carry `.advanced` tag (`Advanced` / `進階版`); `Chrono Blade` and `Chrono Rush` are distinct Action cards. |
| One-sentence copy (EN & zh-TW) + true play tags | **PASS** | All 8 cards have uniform one-sentence EN and zh-TW copy and accurate tags (`Touch`, `Endless mode`, `Boss fights`, `Upgrades`, `Advanced`, `Two board sizes`, `Turn-based`). |
| Exactly one `Start here` badge | **PASS** | `.start-badge` count = `1`, on `Neon Rush` (`Start here` / `新手先玩這款`). |
| Best score/time shown after real play + return | **PASS** | Fresh visit shows `0` `.best` lines. Playing `Math Merge 10` (scored `10`) and returning via Pause → Lobby displays `Best · 10` / `最高分 · 10`. Playing `Neon Rush` (settled `3s` run) and returning displays `Best time · 0:03` / `最佳時間 · 0:03`. Verified formatting for all 5 Phaser cards (`125`, `2:05`, `Stage 2 · 25%` / `第 2 關 · 25%`). |
| Language switch (`en` ↔ `zh-TW`) | **PASS** | Clicking/tapping `EN` / `繁中` updates `html[data-lang]`, `localStorage['gk:lang']`, headings, card copy/tags, and Phaser `?lang=` hrefs; persists across reload. |
| No console / page / network errors | **PASS** | `0` console errors, `0` page errors, `0` failed requests on desktop & mobile. |
| Mobile layout (`390x844` & `844x390`) + GA4/sponsor attrs | **PASS** | `0` horizontal overflow (`scrollWidth === clientWidth`), `0` clipped cards; `data-ga-event="game_click"`, `data-ga-name`, and `data-sponsor-location="games_lobby"` intact. |
| All 8 game links work | **PASS** | All 8 URLs return HTTP `200` with `0` load errors. |

### Per-Game Matrix

| Game | First-run hint (<3s) | Start / Pause / Restart / Top-level Lobby | Sound toggle persists | Touch + rotate (no clip) | Cold load (<3s) Desktop / Mobile | Best record survives reload (+ corrupt safety) | Earlier Chrono HUD bug |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/chrono-blade/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (1338 ms / 1063 ms) | **PASS** | **PASS** (fixed) |
| `/chrono-rush/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (888 ms / 1010 ms) | **PASS** | **PASS** (fixed) |
| `/neon-rush/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (795 ms / 804 ms) | **PASS** | N/A |
| `/neon-rush-stages/` | **PASS** | **PASS** | **PASS** | **PASS** *(minor bg note)* | **PASS** (644 ms / 837 ms) | **PASS** | N/A |
| `/puffback/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (2676 ms / 1198 ms) | **PASS** | N/A |
| `/merge10/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (244 ms / 273 ms) | **FAIL** *(normal PASS; corrupt `:v1` wipes `v0`)* | N/A |
| `/merge10x/` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (281 ms / 234 ms) | **FAIL** *(normal PASS; corrupt `:v1` wipes `v0`)* | N/A |
| `/pixel-squad/` | **PASS** | **FAIL** *(10× audio `TypeError` on restart)* | **PASS** | **FAIL** *(clipped on rotate)* | **PASS** (508 ms / 508 ms) | **PASS** | N/A |

---

## Detailed Findings & Repros

### 1. Chrono Blade (`/chrono-blade/`) — **PASS**
- **First-run hint (<3s)**: **PASS** — Desktop shows `WASD / ARROWS: Move • SPACE / CLICK: Dash-Cleave & Parry`; mobile shows `Drag Left: Move • Right Button: Dash-Cleave & Parry` (and localized zh-TW). Writes `gk:chrono-blade:v1:controlsSeen = "1"` + `gk:chrono-blade:controlsSeen = "1"`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — All reachable and clickable in desktop & mobile (`en` & `zh-TW`). `Back to lobby` from inside the game iframe navigates `window.top` (`window.top === window`) to `https://games.kymistudio.tw/`.
- **Sound toggle persists**: **PASS** — In-game HUD Mute sets `gk:chrono-blade:v1:muted = "1"` and `gk:chrono-blade:muted = "1"`, icon flips to muted, and persists across reload.
- **Touch + rotate**: **PASS** — Fits cleanly in `390x844` (`390x219` canvas) and `844x390` (`693x390` canvas), `0` overflow; mobile Gold pill (`0 G`) now sits cleanly clear of the Mute button.
- **Cold load**: **PASS** — `1338 ms` desktop / `1063 ms` mobile (`< 3s`), `0` audio files fetched before first user input, `0` console/page errors. *(Note: the very first cold browser hit of the session including initial DNS/TLS handshake measured `3104 ms`; all subsequent fresh-context cold loads were `1063–1338 ms`.)*
- **Best record survives reload**: **PASS** — `gk:chrono-blade:v1:best` and `gk:chrono-blade:best` survive reload and render on lobby card; corrupt `v1 = "{corrupt"` preserves valid `v0 = "234"` with `0` errors.
- **Earlier HUD bug re-check (Pause / Mute / Dash after camera scroll)**: **PASS** — Verified in `desktop_en`, `desktop_zh`, `mobile_land_en`, and `mobile_port_zh` after moving the hero right (`KeyD` 1.4s on desktop; left-side touch drag 1.2s on mobile) so the camera scrolled past spawn:
  - **HUD Dash** (mouse & touch): triggered Dash-Cleave, visually verified by the cyan cooldown bar draining right beneath `DASH`.
  - **HUD Mute** (mouse & touch): toggled `gk:chrono-blade:v1:muted` to `"1"` and flipped icon to muted.
  - **HUD Pause** (mouse & touch): opened Pause overlay (`PAUSED`), and **Resume**, **Restart**, and **Back to lobby** all responded to mouse & touch.

### 2. Chrono Rush (`/chrono-rush/`) — **PASS**
- **First-run hint (<3s)**: **PASS** — Desktop shows visual `WASD` + `SPACE` + `SLAY ▶ VILLAGE ▶ BOSS` (localized `斬擊 ▶ 村莊 ▶ 魔王` in zh-TW); mobile shows joystick + `DRAG TO MOVE` + `DASH` + `SLAY ▶`. Writes `gk:chrono-rush:v1:controlsSeen = "1"`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — Start, HUD Pause, Pause menu Resume/Restart/Back-to-lobby all work; `Back to lobby` navigates top-level window to `https://games.kymistudio.tw/`.
- **Sound toggle persists**: **PASS** — In-game HUD Mute persists `gk:chrono-rush:v1:muted = "1"` across reload.
- **Touch + rotate**: **PASS** — Fits cleanly in `390x844` (`390x219`) and `844x390` (`693x390`), `0` overflow. Earlier layout issues confirmed fixed visually: `移動或衝刺即開始計時！` / `MOVE OR DASH TO START!` sits inside the `30.0` timer badge clear of `TIME CRYSTAL (+4s)`, and the bottom-left control hint (`WASD / 方向鍵移動 · 空白鍵衝刺 · Esc 暫停` / `Drag on the left to move · Tap Dash`) is localized and clear of the realm progress bar.
- **Cold load**: **PASS** — `888 ms` desktop / `1010 ms` mobile (`< 3s`), `0` audio requests before input, `0` console/page errors.
- **Best record survives reload**: **PASS** — Survives reload, displays on lobby card, and corrupt `v1` preserves valid legacy `v0`.
- **Earlier HUD bug re-check (Pause / Mute / Dash after camera scroll)**: **PASS** — Verified in `desktop_en`, `desktop_zh`, `mobile_land_en`, and `mobile_port_zh` after moving the hero across the map:
  - **HUD Dash** (mouse & touch): fired Dash (cooldown bar visibly drained under `DASH`).
  - **HUD Mute** (mouse & touch): toggled `gk:chrono-rush:v1:muted` to `"1"` and persisted over reload.
  - **HUD Pause** (mouse & touch): opened Pause menu; **Resume**, **Restart**, and **Back to lobby** all worked via mouse & touch.

### 3. Neon Rush (`/neon-rush/`) — **PASS**
- **First-run hint (<3s)**: **PASS** — Desktop shows `Arrow keys or drag` + keycaps; mobile shows `Drag to move` + animated slider; persists `gk:dodge-drop:v1:onboarding = {"shown":1,"completed":true}`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — HUD Pause, Resume, End run, Restart, and Back to lobby (top-level `https://games.kymistudio.tw/`) all work in desktop & mobile (`en` & `zh-TW`).
- **Sound toggle persists**: **PASS** — HUD Mute sets `gk:dodge-drop:v1:muted = "1"` and persists over reload.
- **Touch + rotate**: **PASS** — Adaptive canvas (`390x693` portrait ↔ `693x390` landscape) fits cleanly with `0` overflow in both rotation directions.
- **Cold load**: **PASS** — `795 ms` desktop / `804 ms` mobile (`< 3s`), `0` audio before input, `0` errors.
- **Best record survives reload**: **PASS** — Real run (`5s`) saved to `gk:dodge-drop:v1:bestTime = "5"` and survived reload; lobby renders `2:05` for `125`; corrupt `v1` preserves valid legacy `v0`.

### 4. Neon Rush: Storm Bosses (`/neon-rush-stages/`) — **PASS**
- **First-run hint (<3s)**: **PASS** — Desktop shows `Arrow keys or drag` + keycaps; mobile shows touch drag cue; persists `gk:neon-rush-stages:v1:onboarding = {"shown":1,"completed":true}`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — HUD Pause, Resume, End run, Restart, and Back to lobby (top-level `https://games.kymistudio.tw/`) all work in desktop & mobile (`en` & `zh-TW`).
- **Sound toggle persists**: **PASS** — HUD Mute sets `gk:neon-rush-stages:v1:muted = "1"` and persists over reload.
- **Touch + rotate**: **PASS** *(minor visual polish note)* — Adaptive canvas fits `390x844` (`390x693`) and `844x390` (`693x390`) with `0` overflow and `0` clipped controls in both directions. *Minor non-blocking note*: rotating `390x844` → `844x390` while on the Title screen leaves the purple gradient backdrop texture at its original portrait half-width (right half shows dark background), though all UI controls (`NEON RUSH`, `Boosts`, `Missions`, `Shop`, `Support`) remain unclipped and usable.
- **Cold load**: **PASS** — `644 ms` desktop / `837 ms` mobile (`< 3s`), `0` audio before input, `0` errors.
- **Best record survives reload**: **PASS** — Real run (`1`) saved to `gk:neon-rush-stages:v1:bestProgress` and survived reload; lobby renders `Stage 2 · 25%` / `第 2 關 · 25%` for `125`; corrupt `v1` preserves valid legacy `v0`.

### 5. PUFFBACK (`/puffback/`) — **PASS**
- **First-run hint (<3s)**: **PASS** — Desktop shows `Move with WASD or the arrow keys. Press Space to launch a Wrecker.`; mobile shows `Drag to move. Tap or press Launch to throw a Wrecker.` (and zh-TW). Writes `gk:puffback:v1:controlsSeen = "1"`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — First tap starts live field immediately; HUD Pause button opens panel; Resume, Restart, Sound, Reduce motion, and Back to lobby (top-level `https://games.kymistudio.tw/`) all work in desktop & mobile (`en` & `zh-TW`).
- **Sound toggle persists**: **PASS** — Pause panel `Sound` toggle writes `gk:puffback:v1:muted = "1"` and persists across reload.
- **Touch + rotate**: **PASS** — Rotated both `390x844` → `844x390` and `844x390` → `390x844` mid-play; canvas fits cleanly (`390x693` ↔ `693x390`), `0` overflow, and the sky/cloud layers now redraw seamlessly with no horizontal seam.
- **Cold load**: **PASS** — `2676 ms` desktop / `1198 ms` mobile on cold sweep (`1011 ms` / `948 ms` on second fresh-context sweep; all `< 3s`), `0` audio stems fetched before input, `0` errors.
- **Best record survives reload**: **PASS** — `gk:puffback:v1:bestTime` survives reload, renders `2:05` on lobby card, and corrupt `v1` preserves valid legacy `v0`.

### 6. Math Merge 10 (`/merge10/`) — **FAIL (corrupt `:v1` localStorage wipes legacy best score)**
- **First-run hint (<3s)**: **PASS** — `#control-guide` auto-opens once (`用方向鍵或 WASD 滑動棋盤...` desktop; `在棋盤上滑動...` mobile), sets `mathMerge10ControlsSeen:v1 = "1"`, stays closed after reload.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — Endless start, `#endless-pause`, Resume, Restart, and Back to lobby (`../` → top-level `https://games.kymistudio.tw/`) all work.
- **Sound toggle persists**: **PASS** — `#hud-mute` toggles `🔊` → `🔇`, writes `mathMerge10Muted` + `mathMerge10Muted:v1 = "true"`, persists `🔇` across reload.
- **Touch + rotate**: **PASS** — Canvas fits cleanly in `390x844` (`376x376`) and after rotating to `844x390` (`244x244`), `0` overflow.
- **Cold load**: **PASS** — `244 ms` desktop / `273 ms` mobile (`< 3s`), `0` audio requests before input, `0` errors.
- **Best record survives reload**: **FAIL** *(normal reload PASS, corrupt `:v1` fallback FAIL)*
  - Normal play (`10`) survives reload (`Best: 10`).
  - **Bug (still live)**: `workspace/src/game.ts:109` calls `storage.getItem(BEST_SCORE_KEY)` without a numeric validator, so a corrupt `:v1` value prevents fallback to the valid legacy key and overwrites both keys on the next scoring move.
  - **Repro on live site**:
    1. Open `https://games.kymistudio.tw/merge10/`.
    2. In DevTools Console run:
       `localStorage.setItem('mathMerge10BestScore', '500'); localStorage.setItem('mathMerge10BestScore:v1', 'corrupt-nan');`
    3. Reload and click `修練` (`#mode-endless`).
    4. **Observed**: HUD shows `Best: 0`. Making merges (e.g. `Score: 30`) overwrites BOTH `mathMerge10BestScore` and `mathMerge10BestScore:v1` to `"30"`, permanently wiping `"500"`.

### 7. Math Merge 10X (`/merge10x/`) — **FAIL (corrupt `:v1` localStorage wipes legacy best score)**
- **First-run hint (<3s)**: **PASS** — `#control-guide` auto-opens once on `#size-picker` with desktop (`用方向鍵或 WASD 滑動棋盤，讓相鄰數字湊成 10。`) or touch (`在棋盤上滑動，讓相鄰數字湊成 10。`) wording; persists `merge10xControlsSeen:v1 = "1"`.
- **Start / Pause / Restart / Back-to-lobby**: **PASS** — Size (`4×4`) + rule (`2 個消除`) picker starts play; `#hud-pause`, Resume, Restart, and Back to lobby (`../` → top-level `https://games.kymistudio.tw/`) all work.
- **Sound toggle persists**: **PASS** — `#hud-mute` toggles `🔇`, writes `mathMerge10Muted` + `:v1 = "true"`, persists across reload.
- **Touch + rotate**: **PASS** — Canvas fits cleanly in `390x844` (`366x366`) and after rotating to `844x390` (`264x264`), `0` overflow.
- **Cold load**: **PASS** — `281 ms` desktop / `234 ms` mobile (`< 3s`), `0` audio requests before input, `0` errors.
- **Best record survives reload**: **FAIL** *(normal reload PASS, corrupt `:v1` fallback FAIL)*
  - Normal play (`10`) survives reload (`Best: 10`).
  - **Bug (still live)**: Same missing numeric validator on `storage.getItem(bestScoreKey(size))` (`workspace-merge10x/src/game.ts:103`).
  - **Repro on live site**:
    1. Open `https://games.kymistudio.tw/merge10x/`.
    2. In DevTools Console run:
       `localStorage.setItem('merge10xGridSize', '4'); localStorage.setItem('merge10xMatchLimit', '2'); localStorage.setItem('merge10xControlsSeen:v1', '1'); localStorage.setItem('merge10xBestScore4', '500'); localStorage.setItem('merge10xBestScore4:v1', 'corrupt-nan');`
    3. Reload.
    4. **Observed**: HUD shows `Best: 0`. Completing a 10-point merge overwrites BOTH `merge10xBestScore4` and `merge10xBestScore4:v1` to `"10"`, permanently wiping `"500"`.

### 8. Pixel Squad (`/pixel-squad/`) — **FAIL (mobile rotation clipping + battle restart `TypeError`)**
- **First-run hint (<3s)**: **PASS** — `#control-guide` auto-opens once on Title with desktop (`...用方向鍵選擇，按 Enter 確認。`) or touch (`...點選指令，再點選目標。`) wording; persists `pixelSquadControlsSeen:v1 = "1"`, closed on reload.
- **Start / Pause / Restart / Back-to-lobby**: **FAIL (runtime console errors on battle restart)**
  - Slot 0 starts campaign into Base → World Map → Stage 1-1 Battle; `#battle-pause` opens `#pause-menu`; Resume, Restart, and Back to lobby (`../` → top-level `https://games.kymistudio.tw/`) all function.
  - **Bug (live)**: 10× uncaught `TypeError: Cannot set properties of null (setting 'volume')` thrown during Battle transition / Pause → Restart. Root cause: `workspace-pixel-squad/src/audio/MusicManager.ts:77-92` runs a 10-step `setInterval` crossfade that continues assigning `.volume` to a Phaser sound object after it has been stopped/destroyed.
  - **Repro on live site**:
    1. Open `https://games.kymistudio.tw/pixel-squad/` on desktop (`1280x720`).
    2. Mute SFX & Music on Title (top-right icons), click Slot 1 (`存檔 1`), reload.
    3. Click Slot 1 → click `世界地圖` (bottom-right) → click Stage 1-1 → click `暫停` (`#battle-pause`) → click `重新開始`.
    4. **Observed**: 10× `TypeError: Cannot set properties of null (setting 'volume')` page errors in console.
- **Sound toggle persists**: **PASS** — Title SFX (`pixel-squad:sfxMuted` / `:v1`) and Music (`pixel-squad:musicMuted` / `:v1`) both write `"true"` and persist across reload.
- **Touch + rotate**: **FAIL (canvas permanently clipped after portrait → landscape rotation)**
  - Fresh load at `390x844` fits (`canvas: 390x693` at `x=0, y=75`). Fresh load at `844x390` fits (`canvas: 219x390` at `x=312, y=0`).
  - **Bug (still live)**: Loading in mobile portrait `390x844` (`hasTouch: true, isMobile: true`) and rotating to `844x390` leaves `<canvas>` stuck at `{ x: 227, y: -152, w: 390, h: 693 }` (even after 1.5s), clipping `152px` off both top and bottom under `body { overflow: hidden }`.
  - **Repro on live site**:
    1. Open `https://games.kymistudio.tw/pixel-squad/` in Chromium mobile emulation (`390x844`, `hasTouch: true, isMobile: true`).
    2. Wait for Title canvas (`390x693` at `y=75`).
    3. Rotate viewport to `844x390` and wait 1.5s.
    4. **Observed**: `canvas.getBoundingClientRect()` is `{ x: 227, y: -152, width: 390, height: 693 }` — top and bottom of the game screen are permanently clipped off-screen.
- **Cold load**: **PASS** — `508 ms` desktop / `508 ms` mobile (`< 3s`), `0` audio files fetched before first user input.
- **Best record / save survives reload**: **PASS** — `pixelSquad_save_0` and `pixelSquad_save_0:v1` written on slot start and survive reload.

---

## Re-verification after fix round 2

- **Verified URL**: `https://games.kymistudio.tw/` (live production, read-only re-verification)
- **Date**: `2026-12-14`
- **Method**: Real Playwright Chromium against live production (`1280x720` desktop and `390x844` ↔ `844x390` mobile with `hasTouch: true, isMobile: true`), fresh browser contexts per test, plus visual screenshot inspection of all rotation and battle states.
- **Overall Result**: **ALL 4 LIVE FAILS FIXED — 4/4 PASS + 3/3 SMOKE CHECKS PASS (`0` page errors, `0` console errors across all runs).**

| # | Live Repro / Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `/merge10/` corrupt `:v1` best score & mute fallback | **PASS** | Seeded `mathMerge10BestScore = "500"`, `mathMerge10BestScore:v1 = "corrupt-nan"`, `mathMerge10Muted = "true"`, `mathMerge10Muted:v1 = "not-a-bool"`, reloaded and started `#mode-endless`: HUD displayed `Best: 500` and `#hud-mute` displayed `🔇`. After scoring a 10-point merge (`Score: 10`), HUD remained `Best: 500` and `localStorage['mathMerge10BestScore']` remained `"500"` (not lowered or wiped). Also verified `mathMerge10Muted = "false"` + `mathMerge10Muted:v1 = "garbage"` falls back to `🔊`. `0` page/console errors. |
| 2 | `/merge10x/` corrupt `:v1` best score (`4×4` & `5×5`) & mute fallback | **PASS** | Verified both `merge10xBestScore4` (`4×4`) and `merge10xBestScore5` (`5×5`) with original `"500"` and `:v1 = "corrupt-nan"`: after reload, HUD displayed `Best: 500` for both board sizes; after scoring a 10-point merge (`Score: 10`), HUD remained `Best: 500` and both original keys remained `"500"`. Verified `mathMerge10Muted = "true"` + `:v1 = "not-a-bool"` → `🔇` and `"false"` + `:v1 = "garbage"` → `🔊`. `0` page/console errors. |
| 3 | `/pixel-squad/` mobile touch rotation (`390x844` → `844x390` → `390x844`) | **PASS** | Tested on both Title and mid-Battle (Stage 1-1 `廢城入口`, entered via touch taps) with `hasTouch: true, isMobile: true`: `390x844` canvas `{ x: 0, y: 75, w: 390, h: 693.3 }` → rotated to `844x390` canvas `{ x: 312, y: 0, w: 219.4, h: 390 }` (fully inside viewport, `0` overflow, no clipping) → rotated back to `390x844` canvas `{ x: 0, y: 75, w: 390, h: 693.3 }`. Visual screenshots confirmed the entire battle canvas, character portrait (`倖存者・輸出`), and bottom command menu (`自動`, `▶ 攻擊`, `技能`, `防禦`) remain completely visible in portrait, landscape, and back to portrait. `0` page/console errors. |
| 4 | `/pixel-squad/` battle Pause → Restart & battle transitions | **PASS** | Re-ran the exact muted repro (mute SFX & Music on Title → Slot 1 → reload → Slot 1 → `世界地圖` → Stage 1-1 → `#battle-pause` → `重新開始` + 2s wait) and an unmuted stress flow (Base → World Map → Base → World Map → Stage 1-1 → Pause → Resume → Pause → Restart #1 → Pause → Restart #2 + 2s wait → Pause → Lobby): `0` page errors and `0` console errors (previous 10× `TypeError: Cannot set properties of null (setting 'volume')` is gone). |
| 5 | Smoke checks: `/merge10/`, `/merge10x/`, `/pixel-squad/` | **PASS** | **All 3 pass**: `/merge10/` starts `#mode-endless`, scores `10`, persists `Best: 10` (`mathMerge10BestScore` & `:v1 = "10"`) across reload, pauses (`#endless-pause`), and returns to `https://games.kymistudio.tw/`; `/merge10x/` starts `4×4` (`2 個消除`), scores `10`, persists `Best: 10` (`merge10xBestScore4` & `:v1 = "10"`) across reload, pauses (`#hud-pause`), and returns to `https://games.kymistudio.tw/`; `/pixel-squad/` starts Slot 1, persists `pixelSquad_save_0` & `:v1` across reload, enters Battle, pauses (`#battle-pause`), resumes/restarts, and returns to `https://games.kymistudio.tw/`. |

