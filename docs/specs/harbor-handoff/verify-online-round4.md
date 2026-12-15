# Harbor Handoff 0.4.0 — Independent Live Production Verification (Round 4)

Date: 2026-12-16  
Target: `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/?lang=en`  
Iframe confirmed on every run: `./game/index.html?v=0.4.0` → `https://games.kymistudio.tw/harbor-handoff/game/?v=0.4.0` (`__harbor` test hook absent in production)  
Tooling: Independent Playwright Chromium headless verification; no source edits, commits, or pushes. Scratch scripts, JSON reports, and screenshots saved in `/private/tmp/claude-501/s/522677991282/scratchpad/v4live/`.

## Summary Verdict

**PASS (5/5 checks PASS)**

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | Fresh player, desktop `1280×720`: gentle 15 s opener, real-time click shift, math & stamps = points, buy 1 upgrade (charged once, effect shown before purchase), next shift equals preview | **PASS** | Opened on Market Pier with 15 s opener (`✓ CAN FILL 0/7`, `8 waiting`, tutorial arrow). Played `101,181 ms` in real time via 14 mouse clicks → `81 passengers + 6 full ferries × 5 = 111 points` (Silver medal), `+111 stamps · 111 to spend`. All 4 cards showed effect lines before purchase; clicking **Faster gangway** (`Slide 0.56 s → 0.43 s`, `90 stamps`) charged once (`111 → 21` stamps), advanced to `Level 1 of 3` (`Slide 0.43 s → 0.30 s`, `210 stamps`), kept seed `Timetable #D6053940` (`17 ferries`, `114 seats`, `Rush: last 20 s · 4 ferries`). Clicking `Next shift` opened directly on `#D6053940` (`9s` 6-seat ▲ opener + exact forecasted sailings verified at `t=0s`, `t=24s`, `t=82s`). |
| 2 | Second full real-time shift: different timetable from first; records & stamps persist after reload; lobby card shows best | **PASS** | Played Shift 2 (`#D6053940`) for `100,532 ms` via 22 mouse clicks (distinct from Shift 1's hand-made 15 s table) → `77 passengers + 6 full ferries × 5 = 107 points` (Silver), `+107 stamps · 128 to spend` (`21 + 107 = 128`), next preview `Timetable #47E3DCCA`. Full page reload preserved `stamps: 128`, `shifts: 2`, `levels: {gangway: 1, boarding: 0, shelter: 0}`, `records.market: {score: 111, medal: "silver"}`, `best: 111`. Returning to lobby showed **`Best · 111`** on Harbor Handoff card. |
| 3 | Seeded `0.3.1` saves in `localStorage` (`gk:harbor-handoff:v1:harbor-progress` and `:best`): Express unlocked (`fastSlide: true`, `stamps: 76`, `shifts: 3`, `best: 142`) and Express locked (`best: 140`) | **PASS** | **Save A:** Migrated to `levels.gangway: 2`, `stamps: 76`, `shifts: 3`, `expressWharf: true`, `introSeen: true`, `allTimeBest: 142`, empty per-wharf records; booted directly into Express Wharf (`SHARED ▲`, `76 stamps`); survived reload; results displayed `All-time best 142` and `Faster gangway` Level 2 of 3 (`Slide 0.30 s → 0.20 s`, `360 stamps`). **Save B:** Migrated to `levels.gangway: 2`, `records.market: {score: 140, medal: "gold"}`, `allTimeBest: 0`, nothing lost; results displayed **`Gold medal · Best 140`** on Market Pier even under 0.4.0's retuned 144 Gold target. |
| 4 | Phone `390×844` and `844×390` with touch: tap moves & boards, play looks right, results without scroll (screenshots inspected, Express Wharf included) | **PASS** | Tested Market Pier and Express Wharf at both `390×844` and `844×390` with `hasTouch: true, isMobile: true`. Touch taps moved the gangway (single-lane on Market, wider two-lane on Express) and boarded passengers (`67`, `67`, `63`, `69` pts). All 8 results dialog checks (Default + Verdana font × 4 viewport/wharf combos) fit with `0` horizontal/vertical scroll (`scrollW === clientW`, `scrollH === clientH`), `Next shift` visible, `minFontSize: 12 px`. Visually verified `SHARED ▲`, two-lane gangway, and wharf switcher screenshots. |
| 5 | Lobby and 8 other games boot; zero console/page/network errors; cold first-screen median of 3 | **PASS** | Lobby (`/?lang=en`) returned HTTP `200`, all 9 cards present, Harbor Handoff `cover.svg` loaded (`960×540`). All 8 other games returned HTTP `200`, booted their iframe/direct canvas or menu DOM cleanly, and logged `0` console, `0` page, and `0` network errors. Harbor Handoff `v=0.4.0` cold first-screen median of 3 (cache disabled): **`702.8 ms`** wall-clock / **`462.6 ms`** iframe mark (`933,009 B` total wire / `395,615 B` own-origin), `0 / 0 / 0` errors. |

---

## Detailed Evidence

### 1. Fresh Player Desktop (`1280×720`) — Shift 1, Upgrade Purchase & Preview Match
- Opened `https://games.kymistudio.tw/?lang=en` and clicked the Harbor Handoff card → navigated to `https://games.kymistudio.tw/harbor-handoff/?lang=en` with iframe `./game/index.html?v=0.4.0` (`https://games.kymistudio.tw/harbor-handoff/game/?v=0.4.0`).
- **Gentle first shift (`shift1-t00s-opening.png`):** Market Pier (`0 / 92 pts`, `1:40`, `0 stamps`), Dock 01 opener `▲`, `15s` countdown ring, `✓ CAN FILL 0/7`, `8 waiting`, tutorial prompt `Tap a dock or drag` pointing to Dock 01, forecasts `Next ▲ · 12 seats · 20s`, `Next ● · 8 seats · 8s`, `Next ■ · 8 seats · 20s`.
- **Real-time play:** Played `101,181 ms` wall-clock using 14 `page.mouse.click` dock clicks.
- **Results before purchase (`shift1-results-before-buy.png`):**
  - Breakdown: `81 passengers + 6 full ferries × 5 = 111 points` (`81 + 30 = 111` exact), badge `Silver medal`.
  - Stamps: `+111 stamps · 111 to spend` (`stamps === points === 111`).
  - Record card: `Market Pier — Silver medal · Best 111`.
  - Next-shift preview: `Next: Market Pier`, `Timetable #D6053940`, chips `Bronze 92 · Silver 104 · Gold 144 points`, `17 ferries`, `114 seats`, `Rush: last 20 s · 4 ferries`, `+5 points per full ferry`. Cross-checked against deterministic `generateTimetable('market', 0xD6053940, base)` → exact match (`17 ferries`, `114 seats`, `4 rush`).
  - Upgrade cards readable before purchase:
    - `Faster gangway` (`Level 0 of 3`) — `Slide 0.56 s → 0.43 s` — `90 stamps` (`Affordable`, enabled)
    - `Two-lane boarding` (`Level 0 of 3`) — `1 → 2 lanes, 0.76 s → 0.66 s` — `140 stamps` (`Need 29 more`, disabled)
    - `Bigger shelter` (`Level 0 of 3`) — `Holds 8 → 10 per dock · fills 10-seat ferries` — `110 stamps` (`Affordable`, enabled)
    - `Express Wharf` — `Shared ▲ queue · 4-seat express ferries` — `80 stamps` (`Affordable`, enabled)
  - Layout: `786×410` (`scrollW === clientW`, `scrollH === clientH`), `Next shift` visible, `minFontSize: 12 px`.
- **Purchase verification (`shift1-results-after-buy.png`):**
  - Clicked **Faster gangway** once.
  - Stamps deducted exactly once: `+111 stamps · 21 to spend` (`111 - 90 = 21`), `localStorage` `stamps: 21`, `levels.gangway: 1`.
  - Card updated to `Level 1 of 3` (`●○○`), `Slide 0.43 s → 0.30 s`, `210 stamps`, `Need 189 more` (disabled).
  - Preview retained seed `Timetable #D6053940` and matched `generateTimetable('market', 0xD6053940, {gangway: 1, boarding: 0, shelter: 0})` (`17 ferries`, `114 seats`, `4 rush`, opener Dock 01 `▲` 6 seats leaving at `9200 ms`).
- **Next shift equals preview (`shift2-t00s-opening.png`, `shift2-t24s.png`, `shift2-t82s.png`):**
  - Clicked `Next shift` → opened on Dock 01 `▲` `9s` `✓ CAN FILL 0/6` (`6 waiting`) with exact forecasts `Next ■ · 6 seats · 21s` (Dock 01), `Next ▲ · 4 seats · 9s` (Dock 02), `Next ● · 7 seats · 9s` (Dock 03), HUD `21 stamps`, tutorial prompt hidden.
  - At `t=24s` (`1:16` remaining): Dock 01 `■` `0/6` (`7s`) and Dock 02 `■` `2/4` (`2s`, `+1 BOARDED`) matched `#D6053940`'s scheduled sailings (`at: 21200..30800` and `21680..26380`).
  - At `t=82s` (`0:18` remaining, `DEPARTURE RUSH`): Dock 03 `●` `2/14` (`9s`) matched `#D6053940`'s 14-seat liner (`at: 74360..90860`).

### 2. Second Full Real-Time Shift, Reload Persistence & Lobby Best
- Played Shift 2 (`#D6053940`, clearly different from Shift 1's 15 s hand-made opener and schedule) for `100,532 ms` wall-clock via 22 mouse clicks.
- **Shift 2 results (`shift2-results.png`):** `77 passengers + 6 full ferries × 5 = 107 points` (Silver medal), `+107 stamps · 128 to spend` (`21 + 107 = 128`), record kept at `Market Pier — Silver medal · Best 111`, next preview generated fresh seed `Timetable #47E3DCCA` (`18 ferries`, `124 seats`, `Rush: last 20 s · 5 ferries`).
- **Reload persistence (`shift2-after-reload.png`):** Reloading `/harbor-handoff/?lang=en` (`v=0.4.0`) showed `128 stamps` in HUD and retained identical storage:
  - `gk:harbor-handoff:v1:harbor-progress`: `{"stamps":128,"shifts":2,"levels":{"gangway":1,"boarding":0,"shelter":0},"expressWharf":false,"introSeen":true,"records":{"market":{"score":111,"medal":"silver"},"express":{"score":0,"medal":"none"}},"allTimeBest":0}`
  - `gk:harbor-handoff:v1:best` and `gk:harbor-handoff:best`: `"111"`.
- **Lobby return (`shift2-lobby-best.png`):** Via Pause → `Back to lobby`, the Harbor Handoff card on `https://games.kymistudio.tw/` displayed **`Best · 111`**.
- Errors across the entire two-shift desktop flow + reload + lobby return: `0` console, `0` page, `0` failed requests, `0` HTTP `>=400`.

### 3. Seeded `0.3.1` Save Migrations (`localStorage`)
Seeded `gk:harbor-handoff:v1:harbor-progress` and `gk:harbor-handoff:v1:best` on `https://games.kymistudio.tw` before loading `/harbor-handoff/?lang=en` (`v=0.4.0`), verified immediately after boot, after reload, and after completing a real-time shift:

- **Case A (Express unlocked — `fastSlide: true, expressWharf: true, stamps: 76, shifts: 3, introSeen: true`, `best: 142`):**
  - Migrated `v1:harbor-progress` (boot & reload identical): `{"stamps":76,"shifts":3,"levels":{"gangway":2,"boarding":0,"shelter":0},"expressWharf":true,"introSeen":true,"records":{"market":{"score":0,"medal":"none"},"express":{"score":0,"medal":"none"}},"allTimeBest":142}`, `v1:best = "142"`.
  - Boot screenshot (`saveA-express-031-01-boot.png`): loaded directly into `EXPRESS WHARF` with `SHARED ▲`, `76 stamps`, `0 / 89 pts`, 4-seat express opener `✓ CAN FILL 0/4`.
  - Results screenshot (`saveA-express-031-03-results.png`, after scoring `62` pts): showed **`All-time best 142`**, `+62 stamps · 138 to spend`, wharf switcher (`Market Pier: No medal · Best 0` / `Express Wharf: No medal · Best 62`), **`Faster gangway ●●○`** (`Level 2 of 3`, `Slide 0.30 s → 0.20 s`, `360 stamps`), and `shifts: 4` saved.
- **Case B (Express locked — `fastSlide: true, expressWharf: false, stamps: 45, shifts: 2, introSeen: true`, `best: 140`):**
  - Migrated `v1:harbor-progress` (boot & reload identical): `{"stamps":45,"shifts":2,"levels":{"gangway":2,"boarding":0,"shelter":0},"expressWharf":false,"introSeen":true,"records":{"market":{"score":140,"medal":"gold"},"express":{"score":0,"medal":"none"}},"allTimeBest":0}`, `v1:best = "140"`.
  - Boot screenshot (`saveB-market-locked-031-01-boot.png`): loaded into `MARKET PIER`, `45 stamps`, `0 / 92 pts`.
  - Results screenshot (`saveB-market-locked-031-03-results.png`, after scoring `60` pts): showed **`Market Pier / Gold medal · Best 140`** preserved (even though 0.4.0 Market Gold is `144`), **`Faster gangway ●●○`** (`Level 2 of 3`, `Slide 0.30 s → 0.20 s`, `360 stamps`), `+60 stamps · 105 to spend`, and Express Wharf card `Affordable (80 stamps)`.
- Errors: `0` console errors, `0` page errors, `0` HTTP `>=400` responses (only expected third-party font/GA4 `ERR_ABORTED` on the quick `domcontentloaded` origin-seeding page before navigating to `/harbor-handoff/`).

### 4. Phone Touch (`390×844` & `844×390`) — Market Pier & Express Wharf
Tested with `hasTouch: true, isMobile: true` on `v=0.4.0`; all gameplay and results screenshots inspected:

| Case | Touch Tap Verification | Font | Dialog `scrollW×scrollH` (`clientW×clientH`) | H/V Scroll | Fits Viewport / `Next shift` | Min Text |
| --- | --- | --- | --- | ---: | --- | ---: |
| `390×844` Market (fresh) | Tap `(74, 529)` slid to Dock 01 & boarded (`4/7` in `midplay`, total `67 pts`) | Default | `348×629` (`348×629`) | None | Yes / Yes | `12 px` |
| `390×844` Market (fresh) | — | Verdana | `348×722` (`348×722`) | None | Yes / Yes | `12 px` |
| `844×390` Market (fresh) | Tap `(235, 286)` slid to Dock 01 & boarded (total `67 pts`) | Default | `776×294` (`776×294`) | None | Yes / Yes | `12 px` |
| `844×390` Market (fresh) | — | Verdana | `776×321` (`776×321`) | None | Yes / Yes | `12 px` |
| `390×844` Express (L1 all) | Taps `(74, 529)` & `(195, 529)` moved two-lane gangway to Dock 01 & `EXPRESS`, boarded (`63 pts`) | Default | `348×593` (`348×593`) | None | Yes / Yes | `12 px` |
| `390×844` Express (L1 all) | — | Verdana | `348×684` (`348×684`) | None | Yes / Yes | `12 px` |
| `844×390` Express (L1 all) | Taps `(235, 286)` & `(422, 286)` moved two-lane gangway to Dock 01 & `EXPRESS`, boarded (`69 pts`) | Default | `776×315` (`776×315`) | None | Yes / Yes | `12 px` |
| `844×390` Express (L1 all) | — | Verdana | `776×340` (`776×340`) | None | Yes / Yes | `12 px` |

- Outer pages had zero overflow (`390×844` and `844×390`).
- Visually confirmed in screenshots (`phone-390x844-express-02/03/05/06.png`, `phone-844x390-express-02/03/05/06.png`, `phone-390x844-market-01/02/04/05/06.png`, `phone-844x390-market-02/05/06.png`): clean layout, `SHARED ▲` badge centered between `DOCK 01` and `EXPRESS`, wider two-lane gangway with center divider and walkers, wharf switcher + 3 ladder cards cleanly legible with no clipping or scroll.
- `0` console errors, `0` page errors, `0` HTTP `>=400` responses (0 failed requests on both fresh Market runs).

### 5. Lobby, 8 Other Games Boot Check & Cold First-Screen Median of 3
- **Lobby (`https://games.kymistudio.tw/?lang=en`):** HTTP `200`, 9 game cards rendered, Harbor Handoff `cover.svg` loaded (`960×540`), `0 / 0 / 0` errors.
- **8 other games (fresh `1280×720` contexts):**

| Game | URL | HTTP | Boot Evidence | Console / Page / Net Errors |
| --- | --- | ---: | --- | ---: |
| Neon Rush | `https://games.kymistudio.tw/neon-rush/?lang=en` | `200` | iframe `./game/index.html?v=3.11.3`, canvas `900×506` | `0 / 0 / 0` |
| Chrono Blade | `https://games.kymistudio.tw/chrono-blade/?lang=en` | `200` | iframe `./game/index.html?v=1.0.0`, canvas `1100×619` | `0 / 0 / 0` |
| Chrono Rush | `https://games.kymistudio.tw/chrono-rush/?lang=en` | `200` | iframe `./game/index.html?v=1.1.0`, canvas `1100×619` | `0 / 0 / 0` |
| Neon Rush: Storm Bosses | `https://games.kymistudio.tw/neon-rush-stages/?lang=en` | `200` | iframe `./game/index.html?v=0.1.0`, canvas `900×506` | `0 / 0 / 0` |
| PUFFBACK | `https://games.kymistudio.tw/puffback/?lang=en` | `200` | iframe `./game/index.html?v=0.1.1`, canvas `900×506` | `0 / 0 / 0` |
| Math Merge 10 | `https://games.kymistudio.tw/merge10/` | `200` | DOM mode menu rendered cleanly | `0 / 0 / 0` |
| Math Merge 10X | `https://games.kymistudio.tw/merge10x/` | `200` | direct canvas `480×480` | `0 / 0 / 0` |
| Pixel Squad | `https://games.kymistudio.tw/pixel-squad/` | `200` | direct canvas `405×720` | `0 / 0 / 0` |

- **Harbor Handoff `v=0.4.0` cold first-screen (3 fresh contexts, CDP cache disabled, `1280×720`):**

| Run | HTTP | Iframe URL | Wall-Clock (`goto` → `harbor-first-screen`) | Iframe Mark | Total Wire Transfer | Own-Origin Transfer | Errors (Console / Page / Net) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `200` | `.../game/?v=0.4.0` | `796.0 ms` | `517.7 ms` | `933,018 B` | `395,631 B` | `0 / 0 / 0` |
| 2 | `200` | `.../game/?v=0.4.0` | `702.8 ms` | `462.6 ms` | `933,009 B` | `395,615 B` | `0 / 0 / 0` |
| 3 | `200` | `.../game/?v=0.4.0` | `648.0 ms` | `379.9 ms` | `932,995 B` | `395,610 B` | `0 / 0 / 0` |
| **Median** | `200` | `v=0.4.0` | **`702.8 ms`** | **`462.6 ms`** | **`933,009 B`** | **`395,615 B`** | **`0 / 0 / 0`** |
