# Harbor Handoff 0.5.0 — Independent Live Production Verification (Round 5)

Date: 2026-12-15 UTC (`2026-12-15T20:11Z`–`20:25Z`, `2026-12-16` UTC+8)  
Target: `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/?lang=en`  
Iframe confirmed on every run: `./game/index.html?v=0.5.0` → `https://games.kymistudio.tw/harbor-handoff/game/?v=0.5.0` (`window.__harbor` absent in production)  
Spec: `docs/specs/harbor-handoff/round5.md`  
Tooling: Independent Playwright Chromium headless verification; no source edits, commits, or pushes. Scratch scripts, JSON reports, and screenshots saved in `/private/tmp/claude-501/s/522677991282/scratchpad/v5live/`.

## Summary Verdict

**PASS (6/6 checks PASS)**

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | Fresh player, desktop (`1280×720`): straight into 15 s opener with no panel; play in real time by clicks; missions and stamps add up | **PASS** | Clicked Harbor Handoff card from lobby → iframe `./game/index.html?v=0.5.0`, `initialDialogOpen: false`, landed directly on Market Pier 15 s opener (`▲`, `15s`, `✓ CAN FILL 0/7`, `8 waiting`, `Tap a dock or drag`, `0 stamps`). Played `101,093 ms` in real time via `12` mouse clicks → `40 passengers + 4 full ferries × 5 = 60 points`, `+60 stamps · +0 mission · 60 to spend`, missions recorded `0/1 · +30`, `4/16 · +50`, `60/115 · +80`, `shifts: 1`, `stamps: 60`. `0 / 0 / 0` errors. |
| 2 | Reload → Today board; real current UTC date (`2026-12-15`) Daily in real time (1st run pays, results name date, does not change wharf records or lobby Best; 2nd run practice pays `0` shift stamps; reload stays practice; 2nd fresh context gets identical daily timetable) | **PASS** | Reload opened `Today at the harbor` (`2026-12-15 · Market Pier`, `Standard crew: all upgrades at level 1`, `First run pays stamps`, `Daily Shift` focused, 7-day strip `Dec 15`..`Dec 9`). **Daily Run 1 (`100,243 ms`, `34` clicks):** `Daily complete · Dec 15`, `40 points`, `+40 stamps · +30 mission · 130 to spend` (`60 + 40 + 30 = 130`, `Complete the Daily Shift ✓ Done · +30`), `records.market` unchanged (`60`), lobby `Best · 60`. Separate real-time check with `Best · 18` scored `49` on Daily (`49 > 18`) and confirmed `records.market` stayed `18`, `v1:best` stayed `"18"`, and lobby card stayed `Best · 18`. **Daily Run 2 (`100,858 ms`, `30` clicks):** `Daily practice · Dec 15`, `50 points`, `+0 stamps · +0 mission · 130 to spend` (0 shift stamps, no double mission payout, daily best raised `40 → 50`). **Reload:** Today board showed `Practice`, `Best 50 · No medal`, `Dec 15: – 50`, `Regular shift` focused. **2nd fresh context (different L3/L3/L3 + Express save):** identical `2026-12-15` timetable at `t=1s` (`● 9s 0/7`, `7 waiting`, `Next ■ · 14/12/5 seats`) and `t=22s`. `0 / 0 / 0` errors on main session. |
| 3 | Fake next UTC date (`2026-12-16`) by overriding ONLY `Date.now` in `addInitScript` (all frames): new daily payable and missions reset | **PASS** | Injected `Date.now = () => origNow() + 86_400_000` (`2026-12-16T20:20:26.196Z`). Today board opened on `2026-12-16 · Express Wharf` (alternated wharf while Express remained locked), `First run pays stamps`, `Daily Shift` focused, `Dec 15: – 50` in slot 2, all 3 missions reset (`0/1`, `0/16`, `0/3 · Fill 3 ferries in a row`). Real-time play (`101,202 ms`, `32` clicks) paid **`Daily complete · Dec 16`, `46 points`, `+46 stamps · +30 mission · 206 to spend`** (`130 + 46 + 30 = 206`), Express Wharf still locked (`80 stamps`). |
| 4 | Seeded `0.4.0` and `0.3.1` saves (`gk:harbor-handoff:v1:harbor-progress` and `:best`): nothing lost, Platinum on Market (`0.4.0`), Gold + gangway L2 kept (`0.3.1`), lobby card shows best & medal | **PASS** | **0.4.0 save (`300` stamps, `8` shifts, `2/1/0`, Express, Market `170` gold / Express `120` silver, best `170`):** nothing lost; Market upgraded to `◆ Platinum · Best 170`; Express kept `Silver · Best 120`; levels `2/1/0` and Express preserved; lobby card rendered **`Best · 170 · Platinum`**. **0.3.1 save (`fastSlide: true`, Express locked, `76` stamps, `3` shifts, best `140`):** migrated cleanly to `levels.gangway: 2`, `expressWharf: false`, `records.market: {score: 140, medal: "gold"}` (`Gold · Best 140` preserved despite 0.5.0's `144` Gold target), lobby card rendered **`Best · 140 · Gold`**. |
| 5 | Phone `390×844` and `844×390` with touch (`hasTouch: true, isMobile: true`): board, daily play, results; no overlap, no scroll; screenshots inspected | **PASS** | Tested `390×844` Market daily, `844×390` Market daily, and `390×844` Express daily (next UTC day). All `12/12` dialog states (Board + Results × Default + Verdana) had `0` H/V scroll (`scrollW === clientW`, `scrollH === clientH`), `fitsViewport: true`, `minFontSize: 12 px`, `0` button overlaps, and all non-upgrade touch buttons `>= 44 px` (`44 px`–`48.7 px`). Touch taps moved the two-lane gangway and boarded cleanly (`65`, `54`, `47` pts + `+30` mission). Screenshots visually inspected (minor observation noted below on forced-Verdana `390×844` outer wrapper `←` button). `0 / 0 / 0` errors. |
| 6 | Lobby and 8 other games boot and cards look right; zero console/page/network errors; cold first screen median of 3 | **PASS** | Lobby (`/?lang=en`) returned HTTP `200`, all `9` game cards rendered cleanly (`check6-lobby.png` inspected), `0 / 0 / 0` errors. All `8` other games returned HTTP `200`, booted cleanly, and logged `0 / 0 / 0` console/page/network errors. Harbor Handoff `v=0.5.0` cold first screen median of 3 (CDP cache disabled): **`803.2 ms`** wall-clock / **`519.7 ms`** iframe mark (`936,313 B` total wire / `398,931 B` own-origin), `0 / 0 / 0` errors. |

---

## Detailed Evidence

### 1. Fresh Player Desktop (`1280×720`) — 15 s Opener, Real-Time Clicks & Stamp/Mission Math
- Navigated to `https://games.kymistudio.tw/?lang=en` and clicked the Harbor Handoff card → `https://games.kymistudio.tw/harbor-handoff/?lang=en`, iframe `./game/index.html?v=0.5.0` (`https://games.kymistudio.tw/harbor-handoff/game/?v=0.5.0`), `window.__harbor === false`.
- **Opener (`c1-01-opener.png`):** No dialog open (`initialDialogOpen: false`). Landed directly on Market Pier (`BRONZE GOAL · 92`, `0 / 92 pts`, `1:40`, `0 stamps`) with Dock 01 `▲` `15s` opener (`✓ CAN FILL 0/7`, `8 waiting`, tutorial prompt `Tap a dock or drag`, forecasts `Next ▲ · 12 seats · 20s`, `Next ● · 8 seats · 8s`, `Next ■ · 8 seats · 20s`).
- **Real-time play & results (`c1-03-results.png`):** Played `101,093 ms` via `12` real mouse clicks on dock columns.
  - Title: `Shift complete` (`No medal`).
  - Score & breakdown: `40 passengers + 4 full ferries × 5 = 60 points`.
  - Stamps: `+60 stamps · +0 mission · 60 to spend`.
  - Missions (`2026-12-15`): `Complete the Daily Shift` (`0/1 · +30`), `Fill 16 ferries` (`4/16 · +50`), `Score 115 in one shift` (`60/115 · +80`).
  - Simplified next-shift card verified visually: `Bronze 92 · Silver 104 · Gold 144 · Platinum 161`, `18 ferries`, `121 seats`, `Rush: last 20 s · 6 ferries` (no rules bullets, no `+5` chip).
  - Storage saved: `shifts: 1`, `stamps: 60`, `records.market: {score: 60, medal: "none"}`, `history["2026-12-15"].missions: {deliver: 40, fill: 4, daily: 0, silver: 0, score: 60, streak: 2}`, `v1:best: "60"`.
  - Errors: `0` console, `0` page, `0` network.

### 2. Reload → Today Board, Real-Time Daily (`2026-12-15`), Practice, Reload & Identical Timetable Across Fresh Contexts
- **Today board after reload (`c2-01-today-board.png`):** Opened `Today at the harbor` over the idle harbor (`0 / 92 pts`, `60 stamps`).
  - Daily card: `2026-12-15 · Market Pier`, `Standard crew: all upgrades at level 1`, `First run pays stamps`.
  - 7-day strip: `Dec 15`..`Dec 9` (all `–`).
  - Missions carried forward from Shift 1: `Complete the Daily Shift 0/1 · +30`, `Fill 16 ferries 4/16 · +50`, `Score 115 in one shift 60/115 · +80`.
  - Focused primary button: `Daily Shift` (`main-button daily-button`).
- **Identical daily timetable in a second fresh browser context (`c2-02a-daily-ctx1-t1s.png` vs `c2-02b-daily-ctx2-t1s.png`, `c2-03a-daily-ctx1-t22s.png` vs `c2-03b-daily-ctx2-t22s.png`):**
  - Context 1 had base loadout `0/0/0` (`60 stamps`, Express locked); Context 2 was a completely fresh browser context seeded with maxed loadout `3/3/3` (`999 stamps`, Express unlocked).
  - Starting `Daily Shift` in both produced the exact same `DAILY · DEC 15` Market Pier timetable:
    - At `t=1s`: Dock 01 opener `●` (`9s`, `✓ CAN FILL 0/7`, `7 waiting`), forecasts `Next ■ · 14 seats · 21s` (Dock 01), `Next ■ · 12 seats · 8s`/`9s` (Dock 02), `Next ■ · 5 seats · 9s` (Dock 03).
    - Mid-shift (`1:18` vs `1:22`): matching Dock 01 `■` 14-seat ferry, Dock 02 `■` 12-seat ferry, Dock 03 `●` 5-seat ferry, and next forecast `Next ● · 5 seats` (13s vs 17s, exact 4 s delta).
  - A third independent mobile context (`c5-390x844-market-03-daily-start.png`) also received the exact same `2026-12-15` opener and 3 forecasts.
- **Daily Run 1 — Paid (`c2-04-daily1-results.png`):**
  - Played `100,243 ms` via `34` mouse clicks. HUD displayed `DAILY · DEC 15` during play.
  - Results title: `Daily complete · Dec 15`.
  - Score & stamps: `40 points` (`40 passengers + 0 full ferries × 5 = 40 points`), `+40 stamps · +30 mission · 130 to spend` (`60 + 40 + 30 = 130`).
  - Mission completion: `Complete the Daily Shift` highlighted green as `✓ Done · +30` (`isNew: true`).
  - Wharf record unchanged: `Market Pier No medal · Best 60`; `v1:best` unchanged at `"60"`; daily saved under `history["2026-12-15"].daily: {score: 40, medal: "none"}`.
- **Dedicated higher-than-best daily check (`c2-higher-daily-lobby-card.png`):**
  - Seeded a player with `shifts: 1`, `records.market: {score: 18, medal: "none"}`, `v1:best: "18"`, `stamps: 18`.
  - Completed `2026-12-15` Daily in real time scoring **`49 points`** (`+49 stamps · +30 mission · 97 to spend`, strictly greater than `18`).
  - Confirmed `records.market` stayed `{score: 18, medal: "none"}` (`Market Pier No medal · Best 18`), `v1:best` stayed `"18"`, and the lobby card stayed **`Best · 18`**.
- **Daily Run 2 — Practice (`c2-06-daily2-results.png`):**
  - Clicked `Daily practice` and played `100,858 ms` via `30` clicks.
  - Results title: `Daily practice · Dec 15`.
  - Score & stamps: `50 points`, **`+0 stamps · +0 mission · 130 to spend`** (`0` shift stamps, no double payout for `Complete the Daily Shift` which showed `✓ 1/1 · +30`).
  - `shifts` incremented `2 → 3`; `history["2026-12-15"].daily.score` raised `40 → 50`; `records.market` and `v1:best` stayed `60`.
- **Reload persistence & lobby check (`c2-07-board-after-reload.png`):**
  - Reloaded `/harbor-handoff/?lang=en` → Today board showed `Practice`, `Best 50 · No medal`, 7-day strip `Dec 15: – 50`, `Complete the Daily Shift ✓ 1/1 · +30`, quieter `Daily practice` button, and primary focused **`Regular shift`** button.
  - Clicked `Back to lobby` → Harbor Handoff lobby card showed **`Best · 60`**.
  - Errors across the entire Check 1 + Check 2 desktop session: `0` console, `0` page, `0` network.

### 3. Fake Next UTC Date (`2026-12-16`) — `Date.now` Override Only
- Loaded the saved `localStorage` from Check 2 into a new context with ONLY `Date.now` overridden across all frames via `context.addInitScript`:
  ```js
  const origNow = Date.now.bind(Date);
  Date.now = () => origNow() + 86_400_000;
  ```
- Verified inside game iframe: `new Date(Date.now()).toISOString() === "2026-12-16T20:20:26.196Z"`.
- **Next-day Today board (`c3-01-nextday-board.png`):**
  - Daily card: `2026-12-16 · Express Wharf` (alternated to Express even though Express Wharf was still locked!), `Standard crew: all upgrades at level 1`, **`First run pays stamps`**.
  - Focused primary button: **`Daily Shift`**.
  - 7-day strip: `Dec 16: –`, `Dec 15: – 50`, `Dec 14: –`, ..., `Dec 10: –`.
  - All 3 missions reset and re-drawn for `2026-12-16`: `Complete the Daily Shift 0/1 · +30`, `Fill 16 ferries 0/16 · +50`, `Fill 3 ferries in a row 0/3 · +80`.
- **Real-time play on `2026-12-16` (`c3-03-nextday-results.png`):**
  - Played `101,202 ms` via `32` clicks → **`Daily complete · Dec 16`**, `46 points` (`41 passengers + 1 full ferry × 5 = 46 points`), **`+46 stamps · +30 mission · 206 to spend`** (`130 + 46 + 30 = 206`).
  - Missions updated to `Complete the Daily Shift ✓ Done · +30`, `Fill 16 ferries 1/16 · +50`, `Fill 3 ferries in a row 1/3 · +80`.
  - `expressWharf` remained `false` (`Express Wharf` upgrade still listed at `80 stamps`), confirming the Express daily is a taster and unlocks nothing.
  - `0` console errors, `0` page errors, `0` HTTP `>=400` responses (the only aborted requests were third-party fonts/GA4 during the immediate `domcontentloaded` origin-seeding hop before loading `/harbor-handoff/`).

### 4. Seeded Saves (`0.4.0` and `0.3.1`) & Lobby Card Medal Display
Seeded `gk:harbor-handoff:v1:harbor-progress` and `gk:harbor-handoff:v1:best` on `https://games.kymistudio.tw`, booted `/harbor-handoff/?lang=en` (`v=0.5.0`), checked lobby card, and played a real-time Regular shift to inspect Results:

- **0.4.0 Save (`stamps: 300, shifts: 8, levels: 2/1/0, expressWharf: true, records: market 170 gold & express 120 silver, best: 170`):**
  - On boot (`c4-save040-01-board.png`): opened `Today at the harbor`. Migrated storage kept all fields and promoted Market `170` from `gold` to `platinum` (`170 >= 161`):
    - `v1:harbor-progress`: `{"stamps":300,"shifts":8,"levels":{"gangway":2,"boarding":1,"shelter":0},"expressWharf":true,"introSeen":true,"records":{"market":{"score":170,"medal":"platinum"},"express":{"score":120,"medal":"silver"}},"history":{},"allTimeBest":0}`
    - `v1:best`: `"170"`, `v1:best-medal`: `{"score":170,"label":"Platinum"}`.
  - Lobby card (`c4-save040-lobby-card.png`): visually verified **`Best · 170 · Platinum`**.
  - Results after regular shift (`c4-save040-03-results.png`): visually verified **`Market Pier / ◆ Platinum · Best 170`**, **`Express Wharf / Silver · Best 120`**, `Faster gangway ●●○` (`Slide 0.30 s → 0.20 s`, `360 stamps`), `Two-lane boarding ●○○` (`2 lanes, 0.66 s → 0.58 s`, `300 stamps`), `Bigger shelter ○○○` (`Holds 8 → 10 ...`, `110 stamps`), `+70 stamps · +0 mission · 370 to spend`, `shifts: 9`.
- **0.3.1 Save (`fastSlide: true, expressWharf: false, stamps: 76, shifts: 3, best: 140`):**
  - On boot (`c4-save031-01-board.png`): opened `Today at the harbor`. Migrated storage preserved everything:
    - `v1:harbor-progress`: `{"stamps":76,"shifts":3,"levels":{"gangway":2,"boarding":0,"shelter":0},"expressWharf":false,"introSeen":true,"records":{"market":{"score":140,"medal":"gold"},"express":{"score":0,"medal":"none"}},"history":{},"allTimeBest":0}`
    - `v1:best`: `"140"`, `v1:best-medal`: `{"score":140,"label":"Gold"}`.
  - Lobby card (`c4-save031-lobby-card.png`): visually verified **`Best · 140 · Gold`**.
  - Results after regular shift (`c4-save031-03-results.png`): visually verified **`Market Pier / Gold · Best 140`** (Gold retained despite 0.5.0 Market Gold = `144`), **`Faster gangway ●●○`** (`Slide 0.30 s → 0.20 s`, `360 stamps`), Express Wharf still locked (`80 stamps`), `+78 stamps · +0 mission · 154 to spend`, `shifts: 4`.
- Errors: `0` console errors, `0` page errors, `0` HTTP `>=400` responses (only `ERR_ABORTED` on in-flight background `.wav`/analytics requests when navigating straight to lobby 500 ms after boot).

### 5. Phone Touch (`390×844` & `844×390`, `hasTouch: true, isMobile: true`)
Tested `390×844` Market daily (`2026-12-15`), `844×390` Market daily (`2026-12-15`), and `390×844` Express daily (`2026-12-16` via `Date.now` + 1 day), tapping `Daily Shift` and playing full real-time shifts with `page.touchscreen.tap`:

| Case | State & Font | Dialog `scrollW×scrollH` (`clientW×clientH`) | H/V Scroll | Fits Viewport | Min Font | Button Overlaps | Non-Upgrade Touch Button Heights |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| `390×844` Market (`25` taps, `65` pts) | Board Default | `348×371` (`348×371`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `390×844` Market | Board Verdana | `348×385` (`348×385`) | None | Yes | `12 px` | `0` | `48.7`, `48.7`, `48.7 px` |
| `390×844` Market | Results Default | `348×716` (`348×716`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `390×844` Market | Results Verdana | `348×797` (`348×797`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `844×390` Market (`26` taps, `54` pts) | Board Default | `586×316` (`586×316`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `844×390` Market | Board Verdana | `586×324` (`586×324`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `844×390` Market | Results Default | `776×289` (`776×289`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `844×390` Market | Results Verdana | `776×338` (`776×338`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `390×844` Express (`26` taps, `47` pts) | Board Default | `348×371` (`348×371`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `390×844` Express | Board Verdana | `348×385` (`348×385`) | None | Yes | `12 px` | `0` | `48.7`, `48.7`, `48.7 px` |
| `390×844` Express | Results Default | `348×716` (`348×716`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |
| `390×844` Express | Results Verdana | `348×797` (`348×797`) | None | Yes | `12 px` | `0` | `44`, `44`, `44 px` |

- Outer pages had zero horizontal or vertical overflow across all 12 states (`docScrollW === docClientW`, `docScrollH === docClientH`).
- **Visual inspection of screenshots** (`c5-390x844-market-01/02/03/05/06/07.png`, `c5-844x390-market-01/02/05/06/07.png`, `c5-390x844-express-03/05/06.png`):
  - Board, mid-play (`DAILY · DEC 15` and `DAILY · DEC 16`, two-lane gangway sliding via touch taps, `Next` forecast chips cleanly separated, `10 waiting` cleanly separated from route icons, `SHARED ▲` centered cleanly between `DOCK 01` and `EXPRESS`), and Default-font Results render with zero overlap and zero clipping.
  - Minor non-blocking note: on `390×844` with Verdana forced (`c5-390x844-market-07-results-verdana.png`), the tall `797 px` results dialog reaches up into the outer shell's top-left floating `←` back button (slightly grazing the top-left corner of `D` in `Daily complete · Dec 15`), while the game dialog itself has zero internal overlap and zero scroll; Default font (`716 px`) sits cleanly below the `←` button.
- Errors: `0` console, `0` page, `0` network across all three phone runs.

### 6. Lobby, 8 Other Games Boot Check & Cold First-Screen Median of 3
- **Lobby (`https://games.kymistudio.tw/?lang=en`, `check6-lobby.png` inspected):** HTTP `200`, all `9` cards rendered cleanly across Action (`5`), Casual Simulation (`Harbor Handoff`, `cover.svg` `960×540`), Puzzle (`2`), and Strategy (`1`); `0 / 0 / 0` errors.
- **8 other games (fresh `1280×720` contexts):**

| Game | URL | HTTP | Boot Evidence | Console / Page / Net Errors |
| --- | --- | ---: | --- | ---: |
| Neon Rush | `https://games.kymistudio.tw/neon-rush/?lang=en` | `200` | iframe `./game/index.html?v=3.11.3`, canvas `900×506` | `0 / 0 / 0` |
| Chrono Blade | `https://games.kymistudio.tw/chrono-blade/?lang=en` | `200` | iframe `./game/index.html?v=1.0.0`, canvas `1100×619` | `0 / 0 / 0` |
| Chrono Rush | `https://games.kymistudio.tw/chrono-rush/?lang=en` | `200` | iframe `./game/index.html?v=1.1.0`, canvas `1100×619` | `0 / 0 / 0` |
| Neon Rush: Storm Bosses | `https://games.kymistudio.tw/neon-rush-stages/?lang=en` | `200` | iframe `./game/index.html?v=0.1.0`, canvas `900×506` | `0 / 0 / 0` |
| PUFFBACK | `https://games.kymistudio.tw/puffback/?lang=en` | `200` | iframe `./game/index.html?v=0.1.1`, canvas `900×506` | `0 / 0 / 0` |
| Math Merge 10 | `https://games.kymistudio.tw/merge10/` | `200` | DOM mode menu rendered cleanly | `0 / 0 / 0` |
| Math Merge 10X | `https://games.kymistudio.tw/merge10x/` | `200` | direct canvas `480×480` + board selector DOM | `0 / 0 / 0` |
| Pixel Squad | `https://games.kymistudio.tw/pixel-squad/` | `200` | direct canvas `405×720` | `0 / 0 / 0` |

- **Harbor Handoff `v=0.5.0` cold first screen (3 fresh contexts, CDP cache disabled, `1280×720`):**

| Run | HTTP | Iframe URL | Wall-Clock (`goto` → `harbor-first-screen`) | Iframe Mark | Total Wire Transfer | Own-Origin Transfer | Errors (Console / Page / Net) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `200` | `.../game/?v=0.5.0` | `809.4 ms` | `530.4 ms` | `936,331 B` | `398,938 B` | `0 / 0 / 0` |
| 2 | `200` | `.../game/?v=0.5.0` | `732.7 ms` | `449.8 ms` | `936,313 B` | `398,926 B` | `0 / 0 / 0` |
| 3 | `200` | `.../game/?v=0.5.0` | `803.2 ms` | `519.7 ms` | `936,311 B` | `398,931 B` | `0 / 0 / 0` |
| **Median** | `200` | `v=0.5.0` | **`803.2 ms`** | **`519.7 ms`** | **`936,313 B`** | **`398,931 B`** | **`0 / 0 / 0`** |
