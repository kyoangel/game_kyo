# Local Verification Report — Games Quality Pass

- **Verified commit**: `8fd78c97` (`dae2a6e..HEAD`, read-only verification; no source edits, no `dist/` builds)
- **Method**: Live Playwright Chromium (desktop `1280x720`, mobile portrait `390x844` & mobile landscape `844x390` with `hasTouch: true, isMobile: true`, locales `en-US` and `zh-TW`) against each game's Vite dev server (`npx vite --port 5201..5205`, no `dist/` writes), plus code inspection of `packages/game-kit`, `packages/platform`, and `games/*`.
- **Site `lobbyUrl` check**: `packages/platform/src/adapters/site.ts:14` sets `lobbyUrl: '../../'`. Combined with `scripts/build-site.ts:17` (`<public-path>/game/index.html`), `new URL('../../', window.location.href).href` resolves to the lobby root (`https://games.kymistudio.tw/`), and `packages/game-kit/src/kit.ts:210` navigates `window.top ?? window`. (Under `local` dev adapter, `lobbyUrl` is `https://games.kymistudio.tw/`, verified via Playwright request interception.)

## Summary

| Game | 1. First-run tutorial | 2. Flow (start/pause/restart/lobby) | 3. Sound toggle & persist | 4. Mobile touch & portrait/landscape | 5. First screen load | 6. localStorage survival & corruption |
| --- | --- | --- | --- | --- | --- | --- |
| `chrono-blade` | **PASS** | **FAIL** | **FAIL** | **FAIL** | **PASS** (610 ms) | **PASS** |
| `chrono-rush` | **PASS** | **FAIL** | **FAIL** | **FAIL** | **PASS** (691 ms) | **PASS** |
| `dodge-drop` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (727 ms) | **PASS** |
| `neon-rush-stages` | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** (902 ms) | **PASS** |
| `puffback` | **PASS** | **PASS** | **PASS** | **PASS** (minor notes) | **PASS** (1049 ms) | **PASS** |

---

## 1. `chrono-blade` (`http://localhost:5201/`)

- **1. First-run tutorial — PASS**
  - Desktop shows `WASD / ARROWS: Move • SPACE / CLICK: Dash-Cleave & Parry`; mobile (`(pointer: coarse)`) shows `Drag Left: Move • Right Button: Dash-Cleave & Parry` (and localized zh-TW equivalents).
  - Clear within 3s, skippable by clicking/tapping the banner (`packages/game-kit/src/kit.ts:229-233`), auto-expires after 5s, persisted via `gk:chrono-blade:v1:controlsSeen = "1"` + `gk:chrono-blade:controlsSeen = "1"`, and does not reappear on a 2nd run after reload.

- **2. Flow (start / pause / restart / back-to-lobby) — FAIL**
  - **Title → Start**: PASS (clicking/tapping PLAY enters `Play` scene).
  - **In-game Pause & Pause menu (HUD Pause, Resume, Restart, Back to lobby)**: **FAIL**.
    - **Root cause**: `games/chrono-blade/src/ui.ts:97, 152-153` — `addFantasyButton` calls `container.setScrollFactor(opts.scrollFactor)`, but never calls `hit.setScrollFactor(opts.scrollFactor)` on the interactive child `Zone` (`scene.add.zone(0, 0, w, h)`). In Phaser 3, hit-testing uses each interactive object's own `scrollFactor` (defaults to `1`). Because `PlayScene` spawns the hero in the center of the world and calls `cameras.main.startFollow(...)` (`games/chrono-blade/src/PlayScene.ts:281`), `camera.scrollX/Y` is non-zero from frame 1, shifting every screen-locked button's hit zone off-screen.
    - **Affected controls**:
      - HUD Pause button (`games/chrono-blade/src/PlayScene.ts:583`) — unclickable by mouse or touch (only keyboard `Esc`/`P` opens Pause).
      - Pause menu `RESUME [ESC]` (`PlayScene.ts:1707`), `RESTART [R]` (`PlayScene.ts:1719`), and `Back to lobby` (`PlayScene.ts:1733`) — all unclickable by mouse or touch.
    - **Repro**: Open `http://localhost:5201/`, click `PLAY`, click top-right Pause button `(1222, 42)` → nothing happens. Press `Esc` to open Pause → click `RESUME [ESC]` `(640, 328)` → menu stays open; click `Back to lobby` `(640, 464)` → no navigation fires.
  - **Game Over**: PASS (`Tap anywhere to retry`, `PLAY AGAIN [R]`, `Enter`, `KeyR`, `Home`, and `Back to lobby` all work because `GameOverScene` has `camera.scroll = 0`; `Back to lobby` navigated to `https://games.kymistudio.tw/`).

- **3. Sound toggle persists across reload — FAIL**
  - **Title mute button** (`packages/game-kit/src/scenes/TitleScene.ts:92`): PASS — writes `gk:chrono-blade:v1:muted = "1"` and `gk:chrono-blade:muted = "1"`, persists across reload.
  - **In-game HUD mute button** (`games/chrono-blade/src/PlayScene.ts:563`): **FAIL** — uses `addFantasyButton(..., { scrollFactor: 0 })`, so clicking `(1158, 42)` in-game does nothing (`gk:chrono-blade:v1:muted` stays `"0"`). Same root cause as above (`games/chrono-blade/src/ui.ts:152-153`).

- **4. Mobile touch + portrait/landscape — FAIL**
  - **Touch controls**: **FAIL** — because of `games/chrono-blade/src/ui.ts:152-153`, touch players (no keyboard) cannot tap HUD Pause (`PlayScene.ts:583`), HUD Mute (`PlayScene.ts:563`), bottom-right `DASH` (`PlayScene.ts:603`), or any Pause menu button.
  - **Mobile HUD overlap**: On mobile (`isMobile === true`), `games/chrono-blade/src/PlayScene.ts:560-564` widens the mute button to `76px` at `width - 142` (left edge `1100`), overlapping the right edge of the Gold pill (`PlayScene.ts:552`, `width - 256`, width `166`, right edge `1107`).
  - **Portrait/landscape scaling**: Fixed `1280x720` canvas (`games/chrono-blade/src/main.ts:13-14`, `orientation: "landscape"`) fits cleanly via `Phaser.Scale.FIT` (`390x219` in `390x844` portrait, `693x390` in `844x390` landscape) with no clipped text, and scales on rotate, though portrait buttons shrink to ~22 CSS px.

- **5. First screen load time — PASS**
  - `610 ms` to interactive `GKTitle` (`< 3s`), `0` audio files fetched before first user input (audio deferred to `unlockAudio` in `packages/game-kit/src/defineGame.ts:113-120`), `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — PASS**
  - Fresh run best `234` written to both `gk:chrono-blade:v1:best` and `gk:chrono-blade:best`, survives reload (`__gk.best === 234`).
  - Corrupted `gk:chrono-blade:v1:best = "{corrupt"` + valid legacy `gk:chrono-blade:best = "678"` + corrupted `v1:meta = "{bad-json"` + valid legacy `meta`: reads `678` on load without wiping legacy keys; losing a subsequent run with score `10` keeps `best === 678` and leaves `gk:chrono-blade:best = "678"` intact.

---

## 2. `chrono-rush` (`http://localhost:5202/`)

- **1. First-run tutorial — PASS**
  - Desktop shows visual WASD + SPACE + `SLAY ▶ VILLAGE ▶ BOSS` panel (`games/chrono-rush/src/PlayScene.ts:701-729`); mobile (`(pointer: coarse)`) shows joystick + `DRAG TO MOVE` + `DASH` + `SLAY ▶` (`PlayScene.ts:681-699`), localized in zh-TW.
  - Clear within 3s, skippable by click/tap (`PlayScene.ts:732-733`), auto-dismisses after 6.5s, persisted via `gk:chrono-rush:v1:controlsSeen = "1"` + `gk:chrono-rush:controlsSeen = "1"`, and does not reappear on 2nd run.

- **2. Flow (start / pause / restart / back-to-lobby) — FAIL**
  - **Title → Start**: PASS.
  - **In-game HUD Pause button**: **FAIL**.
    - **Root cause**: `games/chrono-rush/src/rpgUi.ts:124, 208-209` — `addRpgButton` calls `container.setScrollFactor(opts.scrollFactor)` without calling `hit.setScrollFactor(opts.scrollFactor)` on the interactive child `Zone`. Because `PlayScene` follows the hero (`camera.scrollX/Y` non-zero on frame 1 vertically and horizontally once moving), the HUD Pause button (`games/chrono-rush/src/PlayScene.ts:872`) is unclickable by mouse or touch.
    - **Repro**: Open `http://localhost:5202/`, click `PLAY`, click/tap HUD Pause button `(434, 42)` (at spawn or after moving right 1s) → pause menu does not open. On touch devices (no `Esc` key), Pause, Restart, and Back to lobby are completely unreachable during play.
  - **Pause menu (when opened via keyboard `Esc`)**: PASS — uses `@gf/game-kit`'s `addButton` (`PlayScene.ts:2499`, interactive on the container itself), so clicking Resume, Restart, Camp, and `Back to lobby` (`https://games.kymistudio.tw/`) all work.
  - **Game Over**: PASS — `Space`, tap-to-retry, `RUSH AGAIN! [R]`, `Home`, and `Back to lobby` (`https://games.kymistudio.tw/`) all work.

- **3. Sound toggle persists across reload — FAIL**
  - **Title mute button** (`TitleScene.ts:92`): PASS — writes `gk:chrono-rush:v1:muted = "1"` + `gk:chrono-rush:muted = "1"`, persists across reload.
  - **In-game HUD mute button** (`games/chrono-rush/src/PlayScene.ts:887`): **FAIL** — uses `addRpgButton(..., { scrollFactor: 0 })`, so clicking `(490, 42)` in-game does nothing (`gk:chrono-rush:v1:muted` remains `null`). Same root cause (`games/chrono-rush/src/rpgUi.ts:208-209`).

- **4. Mobile touch + portrait/landscape — FAIL**
  - **Touch HUD buttons**: **FAIL** — HUD Pause (`PlayScene.ts:872`) and HUD Mute (`PlayScene.ts:887`) are unclickable via touch due to `rpgUi.ts:208-209`. (Mobile `DASH` at `PlayScene.ts:988` uses `addButton`, so mobile Dash is clickable; desktop `DASH` at `PlayScene.ts:995` uses `addRpgButton`.)
  - **Cut-off / overlapping UI on mobile**: **FAIL** — `games/chrono-rush/src/PlayScene.ts:1018` renders `touchControlsHint` (`"Drag left: Move (Up: Jump in Boss)  •  Right button: Dash"`) at `(24, height - 28)` where it collides with and is clipped by the bottom progress bar (`"... Right button: Das|"`).
  - **Minor HUD notes**: World label `"TIME CRYSTAL (+4s)"` overlaps `"MOVE OR DASH TO START!"` right below the `30.0` timer on spawn; desktop bottom-left hint at `PlayScene.ts:1018` (`'WASD: Move  •  SPACE: Dash  •  ESC: Pause'`) is hardcoded English even in `zh-TW`.
  - **Portrait/landscape scaling**: Fixed `1280x720` canvas (`main.ts:14-15`, `orientation: "landscape"`) fits cleanly via `Phaser.Scale.FIT` (`390x219` portrait, `693x390` landscape) and scales on rotate.

- **5. First screen load time — PASS**
  - `691 ms` to interactive `GKTitle` (`< 3s`), `0` audio files fetched before first user input, `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — PASS**
  - Fresh best `234` written to both `gk:chrono-rush:v1:best` and `gk:chrono-rush:best`, survives reload.
  - Legacy-only `gk:chrono-rush:best = "567"` reads `567` on boot.
  - Corrupted `v1:best = "{corrupt!!!"` + valid legacy `best = "678"` + corrupted `v1:meta = "{not-valid-json"` + valid legacy `meta`: loads `678` without wiping legacy data; losing run with score `10` preserves `678`.
  - All-corrupt keys (`NaN` / `Infinity` / `{bad`) boot cleanly with `best = 0` and zero errors.

---

## 3. `dodge-drop` (`http://localhost:5203/`)

- **1. First-run tutorial — PASS**
  - Desktop shows animated left/right keycaps + `Arrow keys or drag`; mobile (`(pointer: coarse)`) shows sweeping ghost-finger + `Drag to move` (`games/dodge-drop/src/PlayScene.ts:700-707`, `onboarding.ts:8`).
  - Clear within 3s, dismissed immediately on first input (or after 6s), persisted in `gk:dodge-drop:v1:onboarding` (`{"shown":1,...}`), and does not repeat on 2nd run after reload.

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Title → Play works; in-game Pause button (and `Esc`) opens Pause menu cleanly in portrait & landscape; Resume, End run, Restart, and `Back to lobby` (`https://games.kymistudio.tw/`) all work (`games/dodge-drop/src/PlayScene.ts:1477-1520`).
  - Game Over: `Space`, tap-to-retry, `Home`, and `Back to lobby` (`https://games.kymistudio.tw/`) all work cleanly.

- **3. Sound toggle persists across reload — PASS**
  - Both Title mute button (`TitleScene.ts:92`) and in-game mute button (`PlayScene.ts:616`) write `gk:dodge-drop:v1:muted = "1"` + `gk:dodge-drop:muted = "1"` and persist across reload (`mutedReload === "1"`).

- **4. Mobile touch + portrait/landscape — PASS**
  - Uses adaptive frames (`720x1280` portrait, `1440x810` landscape via `games/dodge-drop/src/frame.ts`).
  - Touch drag, touch Pause, touch Mute, Pause menu, and Game Over all work cleanly in both `390x844` portrait and `844x390` landscape (EN and zh-TW), with `0` clipped text bounds (`goBoundsOverlap.clipped = []`, `goPortCheck.clipped = []`) and full viewport fit (`portFits`, `landFits`, `rotGoFits`, `rotMidFits` all `true`). Mid-run/overlay rotation defers frame change cleanly without clipping.

- **5. First screen load time — PASS**
  - `727 ms` to interactive `GKTitle` (`< 3s`), `0` audio files fetched before first user input, `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — PASS**
  - Fresh `bestTime = 234` written to `gk:dodge-drop:v1:bestTime` and `gk:dodge-drop:bestTime`, survives reload.
  - Legacy-only `gk:dodge-drop:bestTime = "567"` reads `567`.
  - Corrupted `v1:bestTime = "{corrupt!!!"` + valid legacy `bestTime = "678"` + corrupted `v1:workshop = "{not-valid-json"` + valid legacy `workshop`: reads `678` without wiping legacy keys; losing run with `10` preserves `678`.
  - All-corrupt keys boot cleanly with `best = 0` and zero errors.

---

## 4. `neon-rush-stages` (`http://localhost:5204/`)

- **1. First-run tutorial — PASS**
  - Desktop shows animated left/right keycaps + `Arrow keys or drag`; mobile (`(pointer: coarse)`) shows sweeping ghost-finger + `Drag to move` (`games/neon-rush-stages/src/PlayScene.ts:785-792`, `onboarding.ts:8`).
  - Clear within 3s, dismissed immediately on input (or after 6s), persisted in `gk:neon-rush-stages:v1:onboarding`, and does not repeat on 2nd run.

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Title → Play works; in-game Pause button (and `Esc`) opens Pause menu cleanly in portrait & landscape; Resume, End run, Restart, and `Back to lobby` (`https://games.kymistudio.tw/`) all work (`games/neon-rush-stages/src/PlayScene.ts:1544-1587`).
  - Game Over: `Play again`, `Space`, `Home`, and `Back to lobby` (`https://games.kymistudio.tw/`) all work cleanly.

- **3. Sound toggle persists across reload — PASS**
  - Both Title mute button and in-game mute button (`PlayScene.ts:689`) write `gk:neon-rush-stages:v1:muted = "1"` + `gk:neon-rush-stages:muted = "1"` and persist across reload.

- **4. Mobile touch + portrait/landscape — PASS**
  - Adaptive frames (`720x1280` portrait, `1440x810` landscape), zero clipped text bounds in portrait & landscape (`clipped = []`), clean EN & zh-TW Pause and Game Over screens, touch drag and touch HUD buttons work, scales cleanly on rotate (`portFits`, `landFits`, `rotGoFits`, `rotMidFits` all `true`).

- **5. First screen load time — PASS**
  - `902 ms` to interactive `GKTitle` (`< 3s`), `0` audio files fetched before first user input, `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — PASS**
  - Fresh `bestProgress = 234` written to `gk:neon-rush-stages:v1:bestProgress` and `gk:neon-rush-stages:bestProgress`, survives reload.
  - Legacy-only `gk:neon-rush-stages:bestProgress = "567"` reads `567`.
  - Corrupted `v1:bestProgress = "{corrupt!!!"` + valid legacy `bestProgress = "678"` + corrupted `v1:stages = "{not-valid-json"` + valid legacy `stages`: reads `678` without wiping legacy keys; losing run with `10` preserves `678`.
  - All-corrupt keys boot cleanly with `best = 0` and zero errors.

---

## 5. `puffback` (`http://localhost:5205/`)

- **1. First-run tutorial — PASS**
  - Desktop shows `Move with WASD or the arrow keys. Press Space to launch a Wrecker.`; mobile (`(pointer: coarse)`) shows `Drag to move. Tap or press Launch to throw a Wrecker.` (`games/puffback/src/scenes/PlayScene.ts:266`, `strings.ts:10-11, 51-52`).
  - Clear within 3s, skippable by tap/click (`packages/game-kit/src/kit.ts:229-233`), auto-expires after 5s, persisted in `gk:puffback:v1:controlsSeen = "1"` + `gk:puffback:controlsSeen = "1"`, does not reappear on 2nd run.

- **2. Flow (start / pause / restart / back-to-lobby) — PASS**
  - Opens directly on live field (`skipTitle: true`), first tap/key immediately starts play (`mode === 'play'`).
  - In-game Pause button (`PlayScene.ts:390`) and `Esc` open Pause panel cleanly; Resume, Restart (unpauses cleanly and advances simulation: `paused: false, mode: 'play', t: 0.15`), Sound, Reduce motion, and `Back to lobby` (`https://games.kymistudio.tw/`) all work (`PlayScene.ts:506-539`).
  - Game Over card (`PlayScene.ts:1616-1674`): `Retry` / `Space` / tap-anywhere restarts cleanly, and `Back to lobby` (`https://games.kymistudio.tw/`) triggers navigation without accidentally triggering retry.

- **3. Sound toggle persists across reload — PASS**
  - Toggling `Sound` in the Pause panel (`PlayScene.ts:524-528`) or pressing `M` writes `gk:puffback:v1:muted = "1"` + `gk:puffback:muted = "1"`, persists across reload (`Sound: off` shown after reload), and `PlayScene.ts:705` propagates `this.kit.audio.muted` to `this.synth.setMuted(...)`.

- **4. Mobile touch + portrait/landscape — PASS** *(with 2 minor non-blocking polish notes)*
  - Touch drag, touch Pause, Pause panel, and Game Over card all usable with zero cut-off buttons in both `390x844` portrait (`720x1280` canvas) and `844x390` landscape (`1280x720` canvas) in EN and zh-TW; `onViewport()` (`PlayScene.ts:660-676`) re-fits canvas, HUD, pause panel, and game-over card immediately on rotate (`portFits`, `landFits`, `rotGoFits`, `rotMidFits` all `true`).
  - *Minor non-blocking polish notes on landscape → portrait rotation*:
    1. Background `tileSprite` layers created at initial canvas size (`games/puffback/src/scenes/PlayScene.ts:320`) are not resized in `onViewport()`, leaving a visible horizontal seam in the lower sky when rotating landscape → portrait.
    2. If the user rotates during the 5-second first-run hint banner (`packages/game-kit/src/kit.ts:221`), the temporary banner remains at the old `x = 640` and clips on the right edge until it auto-expires or is tapped.

- **5. First screen load time — PASS**
  - `1049 ms` to live attract field (`< 3s`), `0` audio stems fetched before first user input, `0` console/page/network errors.

- **6. localStorage best score survival & corruption safety — PASS**
  - Fresh `bestTime = 234` written to `gk:puffback:v1:bestTime` and `gk:puffback:bestTime`, survives reload.
  - Legacy-only `gk:puffback:bestTime = "567"` reads `567`; legacy `pb.reduceMotion` (`PlayScene.ts:51, 177`) is preserved as fallback.
  - Corrupted `v1:bestTime = "{corrupt!!!"` + valid legacy `bestTime = "678"` + corrupted `v1:reduceMotion = "{not-valid-json"` + valid legacy `reduceMotion = "1"`: reads `678` without wiping legacy keys; losing run with `10` preserves `678`.
  - All-corrupt keys boot cleanly with `best = 0` and zero errors.
