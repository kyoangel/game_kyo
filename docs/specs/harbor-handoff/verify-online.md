# Harbor Handoff — Live Production Verification

Date: 2026-12-15 (`2026-12-15T12:41Z`)  
Target: `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/`  
Tooling: Playwright Chromium headless on desktop (`1280×720`) and touch mobile (`390×844` portrait, `844×390` landscape), tested in both `en` and `zh-TW`. Read-only verification (no code edits or commits).

## Summary Verdict

**PASS (4/4 live checks PASS; 0 console errors; 0 page errors; 9/9 games boot cleanly; cold-load median ~814–819 ms wall-clock / ~477–498 ms iframe)**

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | Lobby 4 sections in order (`en` + `zh-TW`), Harbor Handoff card in `Casual Simulation`, opens & boots | **PASS** | Verified across `1280×720`, `390×844`, `844×390` in `en` (`Action`, `Casual Simulation`, `Puzzle`, `Strategy`) and `zh-TW` (`動作`, `休閒模擬`, `益智`, `策略`). Harbor Handoff is the sole card in `Casual Simulation` (`休閒模擬`) with cover (`960×540` SVG), localized copy, and tags (`Touch`/`Upgrades`, `支援觸控`/`可強化`). Clicking/tapping opens `/harbor-handoff/` and boots cleanly with `0` console/page errors. |
| 2 | Live play: mouse + touch drag, first boarding feedback, Pause/`Escape`, sound persistence, full 100 s shift, Back to lobby & Best record | **PASS** | Mouse (`1280×720`) and CDP touch (`390×844`, `844×390`) drag smoothly and trigger `TICKET STAMPED` + 3-note triangle bell (`523.25`, `659.25`, `783.99 Hz`). `Escape` opens/stays paused and resumes on 2nd press. Sound toggle (`♪` ↔ `♪×`) persists across reload. Played a real `100.4 s` live shift (`85 delivered`), clicked `Back to lobby` → landed on `https://games.kymistudio.tw/`, lobby card showed **`Best · 85`** (`en`) and **`最高分 · 85`** (`zh-TW`). |
| 3 | All 8 other game cards open their games (HTTP 200 + boots) | **PASS** | All 8 other cards returned HTTP `200`, rendered their game canvas or UI container cleanly, and produced `0` console/page errors. |
| 4 | First-screen time on cold load | **PASS** | All cold loads well under `3 s`: desktop `1280×720` median **`819 ms`** wall-clock (`498.3 ms` iframe mark); mobile `390×844` median **`814 ms`** wall-clock (`476.5 ms` iframe mark); mobile `844×390` **`729 ms`** wall-clock (`463.3 ms` iframe mark). |

---

## Detailed Evidence

### (1) Lobby Layout, Localization & Card Navigation
Verified on `https://games.kymistudio.tw/?lang=en` and `https://games.kymistudio.tw/?lang=zh-TW` across all three viewports (`HTTP 200` on all 6 loads):

- **Section order & card counts (identical across `1280×720`, `390×844`, `844×390`):**
  1. `Action` / `動作` — `5` cards (`Neon Rush`, `Chrono Blade`, `Chrono Rush`, `Neon Rush: Storm Bosses`, `PUFFBACK`)
  2. `Casual Simulation` / `休閒模擬` — **`1` card** (`Harbor Handoff`)
  3. `Puzzle` / `益智` — `2` cards (`Math Merge 10`, `Math Merge 10X`)
  4. `Strategy` / `策略` — `1` card (`Pixel Squad`)
- **Harbor Handoff card details:**
  - Cover: `./harbor-handoff/game/cover.svg` loaded (`imgComplete: true`, `960×540`).
  - Copy (`en`): *"Slide the one gangway between three docks and board crowds before their ferries leave."*
  - Copy (`zh-TW`): *"在三座碼頭間移動唯一的登船橋，趕在渡輪開走前讓乘客上船。"*
  - Tags: `Touch`, `Upgrades` (`en`) / `支援觸控`, `可強化` (`zh-TW`).
- **Click / tap navigation to Harbor Handoff:**
  - Desktop `1280×720` click → `https://games.kymistudio.tw/harbor-handoff/?lang=en` (iframe `.../harbor-handoff/game/?v=0.1.0`), booted in `1052 ms` wall (`630.8 ms` iframe mark).
  - Portrait `390×844` tap → booted in `798 ms` wall (`433.6 ms` iframe mark).
  - Landscape `844×390` tap → booted in `893 ms` wall (`471.5 ms` iframe mark).
- Screenshots: [live-01-lobby-en-desktop.png](shots/live-01-lobby-en-desktop.png), [live-02-lobby-zh-desktop.png](shots/live-02-lobby-zh-desktop.png), [live-03-lobby-en-portrait.png](shots/live-03-lobby-en-portrait.png), [live-04-lobby-zh-landscape.png](shots/live-04-lobby-zh-landscape.png).

### (2) Live Play, Controls, Full 100 s Shift & Lobby Best Record
- **Touch drag (`390×844` & `844×390`, `hasTouch: true`):**
  - Dispatched CDP `touchStart` → `touchMove` → `touchEnd` on the parked gangway to Dock 01.
  - Both orientations boarded passengers cleanly, rendered `TICKET STAMPED`, fired Web Audio `medal` (`523.25`, `659.25`, `783.99 Hz`) + subsequent boarding chime (`659.25 Hz`), and persisted `introSeen: true` to `gk:harbor-handoff:v1:harbor-progress`.
  - Screenshots: [live-05-mobile-portrait-boarded.png](shots/live-05-mobile-portrait-boarded.png), [live-06-mobile-landscape-boarded.png](shots/live-06-mobile-landscape-boarded.png).
- **Desktop live session (`1280×720`, entered via lobby click):**
  - **Sound toggle persistence:** `♪` → `♪×`, remained `♪×` after full page reload, toggled back to `♪`.
  - **Pause & `Escape`:** 1st `Escape` opened and kept pause dialog open (`openAfterEsc1: true`); 2nd `Escape` closed and resumed (`openAfterEsc2: false`). Pause button (`Ⅱ`) → `Restart shift` cleanly reset the shift.
  - **Mouse drag & first boarding:** Dragged parked gangway to Dock 01 → `TICKET STAMPED` banner visible ([live-07-desktop-first-boarding.png](shots/live-07-desktop-first-boarding.png)), Web Audio spy captured `523.25`, `659.25`, `783.99 Hz`, and `introSeen: true` persisted.
  - **Real 100 s live shift (`100,444 ms` elapsed):** Played Market Pier with real mouse drags across all 3 docks → results card appeared showing `85 delivered` / `+85 stamps earned · 85 to spend` ([live-08-desktop-shift-complete.png](shots/live-08-desktop-shift-complete.png)). `localStorage` persisted `gk:harbor-handoff:v1:best = "85"`, `gk:harbor-handoff:best = "85"`, and `stamps: 85, shifts: 1`.
  - **Back to lobby & Best record on lobby card:** Clicking `Back to lobby` inside the game iframe navigated top-level window cleanly to `https://games.kymistudio.tw/`. The Harbor Handoff lobby card immediately displayed **`Best · 85`** in `en` ([live-09-lobby-best-record-en.png](shots/live-09-lobby-best-record-en.png)) and **`最高分 · 85`** in `zh-TW` ([live-10-lobby-best-record-zh.png](shots/live-10-lobby-best-record-zh.png)).
- **Console / page errors:** `0` `console.error`, `0` `pageerror` across the entire live run. *(Two third-party Cloudflare RUM beacons to `cloudflareinsights.com/cdn-cgi/rum` logged `ERR_ABORTED` on page navigation/unload; zero game or site asset failures.)*

### (3) All 8 Other Game Cards (HTTP 200 + Boot Check)
Every non-Harbor card discovered on the live lobby was opened in a fresh `1280×720` context:

| Game | Live URL | HTTP | Boot Evidence | Console / Page Errors |
| --- | --- | ---: | --- | ---: |
| Neon Rush | `https://games.kymistudio.tw/neon-rush/?lang=en` | `200` | iframe canvas `900×506` (`.../game/?v=3.11.3`) | `0` / `0` |
| Chrono Blade | `https://games.kymistudio.tw/chrono-blade/?lang=en` | `200` | iframe canvas `1100×619` (`.../game/?v=1.0.0`) | `0` / `0` |
| Chrono Rush | `https://games.kymistudio.tw/chrono-rush/?lang=en` | `200` | iframe canvas `1100×619` (`.../game/?v=1.1.0`) | `0` / `0` |
| Neon Rush: Storm Bosses | `https://games.kymistudio.tw/neon-rush-stages/?lang=en` | `200` | iframe canvas `900×506` (`.../game/?v=0.1.0`) | `0` / `0` |
| PUFFBACK | `https://games.kymistudio.tw/puffback/?lang=en` | `200` | iframe canvas `900×506` (`.../game/?v=0.1.1`) | `0` / `0` |
| Math Merge 10 | `https://games.kymistudio.tw/merge10/` | `200` | DOM `#mode-menu` `1280×720` (`37` buttons, title & modes rendered) | `0` / `0` |
| Math Merge 10X | `https://games.kymistudio.tw/merge10x/` | `200` | canvas `480×480` | `0` / `0` |
| Pixel Squad | `https://games.kymistudio.tw/pixel-squad/` | `200` | canvas `405×720` | `0` / `0` |

### (4) Cold-Load First-Screen Time (`https://games.kymistudio.tw/harbor-handoff/`)
Each sample used a brand-new browser context (cold HTTP cache) navigating directly to `https://games.kymistudio.tw/harbor-handoff/` (`HTTP 200`):

| Viewport | Cold Runs | Outer DCL | Total Wall-Clock (Nav → `harbor-first-screen`) | Inner Iframe `harbor-first-screen` Mark |
| --- | ---: | --- | --- | --- |
| Desktop `1280×720` | 3 | `365–424 ms` | Median **`819 ms`** (`813`, `819`, `907 ms`) | Median **`498.3 ms`** (`475.2`, `498.3`, `615.7 ms`) |
| Touch Portrait `390×844` | 3 | `318–447 ms` | Median **`814 ms`** (`698`, `814`, `1015 ms`) | Median **`476.5 ms`** (`434.9`, `476.5`, `631.9 ms`) |
| Touch Landscape `844×390` | 1 | `345.5 ms` | **`729 ms`** | **`463.3 ms`** |
