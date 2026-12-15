# Harbor Handoff — Independent Local Verification

Date: 2026-12-15  
Verified against: [prototype.md](prototype.md) and [report.md](report.md)  
Environment: Vite dev server (`npx vite --port 5231` inside `games/harbor-handoff`), Playwright Chromium headless on desktop `1280×720` and touch `390×844` / `844×390`. Source code untouched (read-only verification).

## Summary Verdict

**CONDITIONAL PASS (7/8 functional checks PASS, 1 control bug on `Escape`-to-pause; gameplay pacing needs tuning before playtest)**

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | First 3 s rule clarity & one-time hint | **PASS** | Cold load to `harbor-first-screen`: `621 ms` (`1280×720`), `324 ms` (`390×844`), `346 ms` (`844×390`). Single triangle ferry + 8 matching crowd + highlighted handle + `"Drag to board"` + target dock ring; hint disappears on first boarding and stays off after reload. |
| 2 | Single gangway drag (mouse + touch), matching boarding, countdowns, missed crowd waits | **PASS** *(caveat)* | Mouse (`1280×720`) and CDP touch (`390×844`, `844×390`) smoothly drag across all 3 docks; boarding runs only while connected (`connectedDock === null` mid-slide or lifted); countdowns turn red at `≤ 5s`; missed Dock 01 crowd (8 waiting) persists past 22 s departure and boards 32 s ferry. *Caveat:* neither authored timetable ever spawns a cross-route mismatch on the same dock. |
| 3 | First boarding feedback (stamp + bell) | **PASS** | Visual `TICKET STAMPED` banner renders on first boarding ([04-desktop-first-boarding-stamp.png](shots/04-desktop-first-boarding-stamp.png)); Web Audio spy recorded 3-note triangle `medal` chime (`523.25`, `659.25`, `783.99 Hz`) on first boarding and pentatonic `nearMiss` ticks on subsequent boardings. |
| 4 | Full 100 s shift, departure rush, results card | **PASS** | Ran full 100 s Market Pier shift (`98 delivered`); `DEPARTURE RUSH` banner switches to gold at `80 s` with all 3 docks active at `85 s`; results card shows `98 delivered`, `+98 stamps earned · 98 to spend`, next-shift preview, `Coming soon` entries, and one-tap `Next shift`. |
| 5 | Upgrade + Express Wharf persistence & corrupted save | **PASS** | Bought `Faster gangway` (−8 stamps, button → `Installed` disabled) and `Express Wharf` (−14 stamps, button → `Unlocked` disabled, preview updates to Express Wharf); persisted across reload (`stamps: 76`, `fastSlide: true`, `wharf: express`, `hint: false`). Corrupting `v1` JSON fell back cleanly to `v0` with **zero** progress lost; corrupt JSON fields kept valid booleans; corrupting both keys booted cleanly to defaults. |
| 6 | Pause / restart / back-to-lobby, sound toggle persistence, rotation no clipping | **PARTIAL (1 bug)** | Pause button (`Ⅱ`), Resume, Restart shift, Back to lobby (`https://games.kymistudio.tw/` from both Pause & Results), sound toggle persistence (`♪` ↔ `♪×` over reload), and `390×844` ↔ `844×390` rotation during play/pause/results with zero viewport clipping or scroll overflow all **PASS**. **BUG:** pressing `Escape` during play opens `<dialog>` and immediately closes it on the same keypress (`window-keydown:Escape` → `showModal` → native `dialog-cancel` → `close`). |
| 7 | Console errors | **PASS** | `0` console errors, `0` uncaught `pageerror`, `0` failed asset requests across all desktop, mobile, touch, corruption, and rotation runs. (Only 4 benign headless WebGL `ReadPixels` performance warnings.) |
| 8 | Readability vs Bus Jam clone & honest playability critique | **READABILITY PASS / TUNING NEEDED** | Cover & opening screen unmistakably sell **"one gangway + timed departures"** (not Bus Jam). However, there is **no real decision by 30 s** (10 s idle gaps), `320 ms/person` boarding lets a player fill `98–99/99` seats with no sacrifice, and sitting completely **AFK** still earns **34 stamps** and unlocks every upgrade in one shift. |

---

## Detailed Evidence

### Report Claims Cross-Check (`dist/site` & code)
- Existing production bundle in `games/harbor-handoff/dist/site/`:
  - `assets/index-BesmbSrW.js`: `1,548,407 B` (matches `report.md` exactly).
  - `assets/index-Cyhd2Hhc.css` (`2,000 B`) + `index.html` (`587 B`) + `cover.svg` (`4,399 B`) = `6,986 B` (matches `report.md` exactly; total raw `1,555,393 B` ≈ `1.56 MB`, well under the `3 MB` / `20 MB` targets).
  - `dist/site/index.html` uses relative paths (`./assets/...`).
- Slide-speed math (`src/shift.ts`): `TICK = 20 ms`, `BASE_SPEED = 1/560` → `28` ticks = `560 ms` adjacent dock travel; `FAST_SPEED = 1/310` → `16` ticks = `320 ms` (`42.9%` faster at tick rate). Matches `report.md`.
- Keyboard `1`–`3` controls verified: pressing `1`, `2`, `3` snaps the gangway to Docks 01–03.

### (1) First 3 Seconds & One-Time Hint
- Cold loads measured via `performance.getEntriesByName('harbor-first-screen')[0].startTime`:
  - `1280×720` desktop: `620.9 ms` ([01-desktop-first-screen.png](shots/01-desktop-first-screen.png))
  - `390×844` mobile portrait: `324.1 ms` ([02-mobile-portrait-first-screen.png](shots/02-mobile-portrait-first-screen.png))
  - `844×390` mobile landscape: `346.3 ms` ([03-mobile-landscape-first-screen.png](shots/03-mobile-landscape-first-screen.png))
- All three viewports boot directly onto Market Pier (`skipTitle: true`) with:
  - Dock 01 holding one mint triangle ferry (`DEPARTS IN 22s`, `0 / 6 aboard`) and `8 waiting` mint triangle passengers.
  - Yellow gangway parked at Dock 02 with a cream highlight outline around the `< | >` handle, yellow `"Drag to board"` badge pointing at the handle, and a gold target ring around Dock 01's rail post.
- After the first passenger boards, `hint` flips from `true` to `false` and stays `false` across a full page reload (`introSeen: true` persisted).

### (2) Single Gangway Drag (Mouse & Touch), Matching Boarding, Countdowns, Missed Crowd
- **Desktop mouse drag (`1280×720`)**: dragged handle from Dock 02 → Dock 01 → Dock 03 → Dock 02. During travel `connected` is `null`; upon snapping to Dock 01, passengers visibly cross the gangway one by one until `6 / 6 aboard` ([05-desktop-dock1-full-waiting.png](shots/05-desktop-dock1-full-waiting.png)), leaving `2 waiting`.
- **Touch drag (`390×844` & `844×390`, `hasTouch: true`)**: dispatched real CDP `touchStart` / `touchMove` / `touchEnd` sequences from Dock 02 → Dock 01 (`boarded: [4, 0, 0]`, `hint: false`), then to Dock 03 (`connected: 2`) and Dock 02 (`connected: 1`). Screenshots: [06-mobile-portrait-boarding.png](shots/06-mobile-portrait-boarding.png), [07-mobile-landscape-boarding.png](shots/07-mobile-landscape-boarding.png).
- **Lifting mid-boarding**: verified `pointerdown` on the handle sets `connected = null` immediately and halts boarding for the entire duration held.
- **Missed crowd waits**: parked gangway at Dock 03 while Dock 01's `0–22 s` triangle ferry sailed empty (`delivered: 0` at `23.6 s`, Dock 01 still showing `8 waiting` in [08-desktop-missed-crowd-waits.png](shots/08-desktop-missed-crowd-waits.png)). When the `32 s` triangle ferry arrived at Dock 01, dragging to Dock 01 immediately boarded `8 / 8` from the combined waiting crowd.
- **Symbol+colour mismatch caveat**: `Shift` unit logic (`src/shift.ts` + `shift.test.ts`) correctly filters queues by `ferry.sailing.route`, **but** neither authored timetable (`market` nor `express`) ever sends two different routes to the same dock (Market Pier is strictly Dock 0 = triangle, Dock 1 = circle, Dock 2 = square; Express Wharf is strictly Dock 0 = triangle, Dock 1 = triangle, Dock 2 = square). As a result, players never actually encounter a mismatched queue during gameplay.

### (3) First Boarding Feedback (Stamp + Bell)
- Visual: `TICKET STAMPED` angled yellow stamp floats above the gangway on the very first boarding ([04-desktop-first-boarding-stamp.png](shots/04-desktop-first-boarding-stamp.png)); subsequent boardings show `+1 BOARDED`.
- Audio: `AudioContext.prototype.createOscillator` spy confirmed 3 triangle-wave oscillators fired on first boarding at `523.25 Hz`, `659.25 Hz`, and `783.99 Hz` (spaced `90 ms` apart — game-kit's `medal` SFX), followed by 5 single-note pentatonic triangle chimes (`nearMiss` SFX) for passengers 2–6 (8 oscillators total).

### (4) Full 100 s Shift, Departure Rush & Results Card
- Played a full 100 s shift on Market Pier using mouse drags timed to arrivals:
  - `30.2 s`: `14 delivered`, Docks 01 & 02 empty, Dock 03 already full `6 / 6` ([09-desktop-30s-state.png](shots/09-desktop-30s-state.png)).
  - `43.2 s`: first real multi-ferry overlap (Docks 01/02/03 all docked, Dock 01 red `3s` full `8/8`, Dock 02 `3/8` `10s`, Dock 03 `0/7` `9s`, [10-desktop-43s-overlap.png](shots/10-desktop-43s-overlap.png)).
  - `85.7 s`: `DEPARTURE RUSH` gold HUD header active, all 3 docks occupied (`3s` red / `8s` / `5s` red, [11-desktop-departure-rush.png](shots/11-desktop-departure-rush.png)).
  - `100.0 s`: Results modal (`Shift complete`) displays `98 delivered`, `+98 stamps earned · 98 to spend`, `Next: Market Pier` (`"Three routes. Watch for overlapping departures."`), `Next shift`, `Back to lobby`, `Faster gangway · 8 stamps`, `Two-lane boarding · Coming soon`, `Bigger shelter · Coming soon`, and `Express Wharf · 14 stamps` ([12-desktop-results.png](shots/12-desktop-results.png)).

### (5) Upgrade Purchase, Express Wharf Unlock, Persistence & Corrupted Save
- Clicked `Faster gangway · 8 stamps` → stamps `98 → 90`, `fastSlide: true`, button disabled as `Faster gangway · Installed`.
- Clicked `Express Wharf · 14 stamps` → stamps `90 → 76`, button disabled as `Express Wharf · Unlocked`, next-shift preview dynamically updated to `Next: Express Wharf` / `"Twin triangle docks. The express holds only four."` ([13-desktop-results-purchased.png](shots/13-desktop-results-purchased.png)).
- Clicked `Next shift` → entered Express Wharf (`EXPRESS` label on Dock 02, `4`-seat mint triangle ferry, `76 stamps` in HUD, [14-desktop-express-wharf.png](shots/14-desktop-express-wharf.png)).
- **Reload persistence**: full page reload preserved `wharf: "express"`, `stamps: 76`, `fastSlide: true`, `hint: false`. Verified `localStorage` keys `gk:harbor-handoff:v1:harbor-progress` and `gk:harbor-handoff:harbor-progress`.
- **Corrupted save resilience**:
  - Corrupt `v1` key (`"{corrupted_json!!!"`) while `v0` remained valid → reload restored `stamps: 76`, `fastSlide: true`, `wharf: "express"`, `hint: false` from `v0` without wiping or overwriting storage.
  - Corrupt fields in both keys (`{"stamps":-99,"shifts":"NaN","fastSlide":true,"expressWharf":true,"introSeen":"bad"}`) → reload preserved `fastSlide: true` and `wharf: "express"` while safely sanitizing invalid fields (`stamps: 0`, `hint: true`).
  - Corrupt both `v1` and `v0` keys with invalid JSON (`"{broken"`) → clean boot to defaults (`market`, `stamps: 0`, `fastSlide: false`) with zero console errors.

### (6) Pause / Restart / Back-to-Lobby, Sound Toggle, Rotation & Clipping
- **Pause button (`Ⅱ`)**: opens `Shift paused` modal ([15-desktop-pause.png](shots/15-desktop-pause.png)); verified `elapsed` froze at `5240 ms` across a `500 ms` real-time wait, then resumed to `5320 ms` after clicking `Resume`.
- **`Escape` key bug (FAIL)**: pressing `Escape` during active play does **not** pause the game. Instrumentation captured the exact sequence: `window-keydown:Escape:open=false` → `showModal` → `close` → `dialog-cancel`. Because `PlayScene.onKey` (`src/PlayScene.ts:217`) calls `this.pause()` (and synchronously `dialog.showModal()`) without calling `event.preventDefault()`, Chromium's native `<dialog>` close-watcher immediately fires `cancel` on the same `Escape` press, which `panels.ts:56-59` handles by calling `this.actions.resume()`.
- **Restart shift**: resets `elapsed` to `0` (`80 ms` after frame tick) and `delivered` to `0`, closes modal.
- **Back to lobby**: clicking `Back to lobby` from both the Pause modal and the Results modal navigated cleanly to `https://games.kymistudio.tw/` (verified via Playwright route interception).
- **Sound toggle**: `♪` → `♪×` persisted across reload; toggling back `♪×` → `♪` also persisted across reload.
- **Rotation & no clipping (`390×844` ↔ `844×390`)**:
  - Tested rotation during active play ([16-mobile-rotated-landscape.png](shots/16-mobile-rotated-landscape.png)), while paused ([17-mobile-pause-landscape.png](shots/17-mobile-pause-landscape.png), [18-mobile-pause-portrait.png](shots/18-mobile-pause-portrait.png)), and on the results card ([19-mobile-portrait-results.png](shots/19-mobile-portrait-results.png), [20-mobile-landscape-results.png](shots/20-mobile-landscape-results.png)).
  - Canvas switches seamlessly between `540×840` (portrait) and `960×540` (landscape), tools buttons stay inside the canvas corner (`44×44 px` touch targets), and all dialogs have `canvasClipsViewport: false`, `toolsClipViewport: false`, `dialogClipsViewport: false`, `overflowY: false`, `overflowX: false`.
  - Minor visual overlap noticed on canvas (not viewport clipping): the bottom edge of the yellow gangway overlaps the top of the `"DEPARTS IN"` text on docked ferries (visible in [04](shots/04-desktop-first-boarding-stamp.png), [05](shots/05-desktop-dock1-full-waiting.png), [14](shots/14-desktop-express-wharf.png)), and the top of the yellow handle slightly overlaps the bottom row of 8-person queues.

### (7) Console Errors
- `0` `console.error`, `0` `pageerror`, `0` failed network requests across every test context.

---

## (8) Readability vs Bus Jam & Honest Playability Critique

### Does it read as "only one gangway + departure countdown" rather than a Bus Jam clone?
**Yes — strongly.**
- The cover ([00-cover.png](shots/00-cover.png)) and opening screen ([01-desktop-first-screen.png](shots/01-desktop-first-screen.png)) communicate the core premise in under two seconds: a single yellow gangway on a horizontal track, three dock posts, a mint triangle ferry with a bold `DEPARTS IN 22s` clock, and a matching crowd waiting on the pier.
- There is no grid of color-blocked buses, no turn-based queue picking, and no parking-lot untangling. Visually, the layered paper-cut harbor, coral roofs, teal water, and bold route badges hit the brief's aesthetic cleanly.

### Is there a real decision by 30 seconds? Is it fun?
**Honest answer: Not yet — the mechanic works, but the pacing and tuning drain away the tension.**
1. **No real decision by 30 s (too much dead air):** Boarding takes only `320 ms` per passenger, and sliding takes `560 ms`. On Market Pier:
   - `0–2.5 s`: drag to Dock 01, fill all 6 seats. **`2.5–11 s` (8.5 s) = nothing to do.**
   - `11–14.1 s`: drag to Dock 02, fill all 8 seats. **`14.1–19 s` (4.9 s) = nothing to do.**
   - `19–21.5 s`: drag to Dock 03, fill all 6 seats. **`21.5–32 s` (10.5 s) = nothing to do.** ([09-desktop-30s-state.png](shots/09-desktop-30s-state.png) shows `t = 30 s` with zero active boarding decisions!)
   - Players spend ~24 of the first 32 seconds watching already-full boats sit at the dock waiting for their clocks to tick down. The first actual multi-ferry overlap does not arrive until `42 s` ([10-desktop-43s-overlap.png](shots/10-desktop-43s-overlap.png)).
2. **No genuine triage / sacrifice anywhere in the 100 s shift:** Even during the `80–100 s` Departure Rush, total boarding time across all 4 rush ferries is `~10.6 s` inside a `20 s` window. Our automated run comfortably delivered **98 / 99 seats** without `Faster gangway`, never having to abandon one ferry to save another. The concept doc's core risk (*"the in-the-moment decision is where to spend boarding time and whether to interrupt a queue"*) never materializes because you always have time to serve everyone.
3. **Zero-input AFK exploit breaks progression:** Because the gangway starts snapped to Dock 02 on Market Pier (and Dock 01 on Express Wharf), doing **literally nothing** for 100 s delivers **34 passengers** and awards **34 stamps** ([19-mobile-portrait-results.png](shots/19-mobile-portrait-results.png)) — enough to immediately buy **both** `Faster gangway` (`8`) and `Express Wharf` (`14`) on shift 1 without dragging once.
4. **Express Wharf doesn't change the core decision:** Express Wharf labels Dock 02 `EXPRESS` with 4 seats and uses triangle badges on both Dock 01 and Dock 02, but the two docks maintain completely separate queues and separate crowds. Without a shared triangle crowd (or tighter conflicting clocks), it plays almost identically to Market Pier — and once unlocked, there is no way to replay Market Pier.
5. **What *does* feel good:** Dragging the gangway along the rail feels responsive on both mouse and touch, the paper-cut harbor looks charming and crisp, the boarding stream + rising pentatonic chimes feel pleasant, and the red `≤ 5s` countdowns + gold `DEPARTURE RUSH` banner create great visual urgency whenever multiple ferries *are* on screen. The foundation is genuinely fun-adjacent; it just needs tighter clocks/slower boarding so the player actually has to make hard choices.

---

## Top 5 Improvement Suggestions

1. **Slow boarding & tighten arrival overlaps so a real triage choice hits by 20–28 s:** Increase `BOARD_MS` from `320 ms` to ~`650–850 ms` (or increase boat capacities / shorten dock stays) and bring the first two-ferry conflict forward to ~`18–25 s`. Make it mathematically impossible to 100% fill every boat during mid-shift and Departure Rush without smart sequencing or `Faster gangway`, so interrupting a partial queue to catch a higher-value or earlier-departing ferry becomes a real decision.
2. **Eliminate the AFK 34-stamp farm & add a wharf selector:** Start the gangway unlatched (or parked on an off-dock rest bumper, or only connect after the player's first drag) so an AFK player earns `0` instead of `34` stamps, and add a simple Market Pier / Express Wharf toggle on the results card once Express Wharf is unlocked.
3. **Fix `Escape`-to-pause self-cancellation & clear the gangway/`DEPARTS IN` overlap:** In `games/harbor-handoff/src/PlayScene.ts:217`, call `event.preventDefault()` on `Escape` (or defer `showModal()` to a microtask/RAF) so Chromium's native `<dialog>` `cancel` event does not immediately resume on the same keypress. In `harborView.ts`, shorten the gangway plank by ~10 px (or move `fleetY` down ~8 px) so it stops overlapping `"DEPARTS IN"` on docked ferries.
4. **Make route-matching and Express Wharf's twin docks mechanically meaningful:** Send mixed routes to shared docks in mid/late shift so waiting passengers visibly stay put when a mismatched ferry docks (delivering on the spec's symbol+colour rule in live play, not just unit tests), and consider letting Express Wharf's Dock 01 + Express share a triangle waiting pool or compete directly on overlapping departure windows.
5. **Upgrade boarding feedback & "full boat" readability:** Add a crisp `"FULL"` pill/badge (or dimmed checkmark) on ferries that hit `seats/seats` so players instantly know to pull the gangway away instead of staring at a full boat, give the first-boarding bell a distinct metallic harbor-bell timbre (distinct from generic `medal`), and add a gentle directional arrow/pulse from the `"Drag to board"` handle toward Dock 01.


---

## Re-verification after tuning round 1

Date: 2026-12-15  
Verified commits: `d416679..5cb3161` against [prototype.md](prototype.md) and the **Tuning round 1** section of [report.md](report.md).  
Environment: Restarted Vite dev server (`npx vite --port 5231` inside `games/harbor-handoff`), Playwright Chromium headless on desktop `1280×720` and touch `390×844` / `844×390`. Source code untouched (read-only verification).

### Summary Verdict

**PASS (all 8 original items + all 9 tuning round 1 checks PASS; 0 console errors; genuinely fun triage pacing achieved; 2 minor visual/layout polish notes below)**

| Check | Verdict | Evidence & Screenshots |
| --- | --- | --- |
| Original (1): First 3 s clarity & one-time hint | **PASS** | Cold load to `harbor-first-screen`: `1139 ms` (`1280×720`), `481 ms` (`390×844`), `450 ms` (`844×390`). Gangway starts parked at `0.5` with retracted plank, pulsing directional arrow pointing to Dock 01, and `"Drag to board"`. Hint clears after first boarding and stays `false` across reload ([r1-01](shots/r1-01-desktop-first-screen.png), [r1-02](shots/r1-02-mobile-portrait-first-screen.png), [r1-03](shots/r1-03-mobile-landscape-first-screen.png)). |
| Original (2): Drag 3 docks (mouse + touch), matching boarding, countdowns, missed crowd | **PASS** | Mouse (`1280×720`) and CDP touch (`390×844`, `844×390`) drag smoothly from parked bumper to Docks 01/02/03 ([r1-07](shots/r1-07-mobile-portrait-touch-boarding.png), [r1-08](shots/r1-08-mobile-landscape-touch-boarding.png)). Shortened plank leaves `DEPARTS IN` 100% clear ([r1-05](shots/r1-05-desktop-first-boarding-stamp.png)). |
| Original (3): First boarding feedback (stamp + bell) | **PASS** | `TICKET STAMPED` banner shown on first boarding ([r1-05](shots/r1-05-desktop-first-boarding-stamp.png)); Web Audio spy confirmed 3-note triangle `medal` chime (`523.25`, `659.25`, `783.99 Hz`). |
| Original (4): Full 100 s shift, rush & results card | **PASS** | Played full 100 s shifts on both wharves (`82` Shift 1, `95` Shift 2 with fast slide, `77` Express Wharf); `DEPARTURE RUSH` gold header + complete results card verified ([r1-11](shots/r1-11-desktop-84s-departure-rush.png), [r1-12](shots/r1-12-desktop-results-shift1.png)). |
| Original (5): Persistence & corrupted save resilience | **PASS** | `stamps: 119`, `fastSlide: true`, `wharf: "express"`, `hint: false` persisted over reload. Corrupt `v1` JSON restored cleanly from `v0` (`stamps: 119`, `fastSlide: true`, `wharf: "express"`). Corrupt fields preserved valid booleans (`fastSlide: true`, `wharf: "express"`, `stamps: 0`). Double-corrupt booted cleanly to defaults. |
| Original (6): Pause / restart / back-to-lobby, sound toggle, rotation no clipping | **PASS** *(1 minor scroll note)* | Pause button, `Escape` pause/resume, Restart shift, Back to lobby (`https://games.kymistudio.tw/`), sound toggle persistence (`♪` ↔ `♪×`), and `390×844` ↔ `844×390` rotation all **PASS** with `canvasClipsViewport: false`, `toolsClipViewport: false`, `dialogClipsViewport: false`. *Minor note:* on `844×390` landscape Results **with** the wharf selector visible, the modal scrolls internally by `29 px` (`scrollH: 391` vs `clientH: 362`, [r1-20](shots/r1-20-mobile-landscape-results-selector.png)) because `@media (max-height: 380px)` misses `390 px`. |
| Original (7): Console errors | **PASS** | `0` `console.error`, `0` `pageerror`, `0` failed requests across all runs. |
| **R1: AFK 100 s earns 0** | **PASS** | Market Pier AFK: `parked: true`, `delivered: 0`, `stamps: 0`, both unlocks disabled ([r1-04](shots/r1-04-desktop-afk-results.png)). Express Wharf AFK: `delivered: 0`. |
| **R1: Real decision by ~25 s** | **PASS** | At `23.1 s` on Market Pier ([r1-09](shots/r1-09-desktop-23s-conflict.png)), Dock 03 (`5s` red, `5/9 aboard`) overlaps Dock 01 (`7s`, `0/9 aboard`, `11 waiting`, 2 docks away = `1.12 s` slide). Filling both requires `14.8 s` inside a `12 s` window — forcing a genuine partial-queue cutoff decision well before 30 s. |
| **R1: Departure Rush forces abandoning a ferry** | **PASS** | At `84.4 s` on Market Pier ([r1-11](shots/r1-11-desktop-84s-departure-rush.png)), all 3 docks are red (`4s`, `5s`, `4s`) with `9 + 10 + 9 = 28` seats (`21.3 s` boarding in a `9 s` window). Express Wharf Rush at `84.3 s` ([r1-17](shots/r1-17-desktop-express-rush.png)) similarly puts all 3 docks in red (`5s`, `3s`, `4s`), forcing at least one ferry to be abandoned. |
| **R1: Mixed routes visibly wait on shared docks** | **PASS** | At `36.3 s` on Market Pier ([r1-10](shots/r1-10-desktop-36s-mixed-routes.png)), Dock 01 displays dual `▲` + `●` badges (`12 waiting`) with mint triangles holding in the back row while coral circles board from the front row; Dock 02 simultaneously shows `●` + `■` (`12 waiting`) with coral circles waiting behind blue squares. |
| **R1: Express Wharf plays differently** | **PASS** | `SHARED ▲` lane links Dock 01 and `EXPRESS` ([r1-15](shots/r1-15-desktop-express-opening.png)); 4-seat Express boats (`3.04 s` full load, `6–7 s` stays) create a brisk "dip in, fill 4, jump out" cadence; at `54.3 s` ([r1-16](shots/r1-16-desktop-express-shared-drain.png)) Express serves triangles next door while a mismatched circle ferry docks at Dock 01. |
| **R1: Wharf selector on results** | **PASS** | Once Express Wharf is unlocked, `.wharf-selector[role="group"]` renders `Market Pier` / `Express Wharf` toggle buttons with `aria-pressed` state ([r1-14](shots/r1-14-desktop-wharf-selector.png), [r1-21](shots/r1-21-mobile-portrait-results-selector.png)). Selecting `Market Pier` updates the preview text and launches `wharf: "market"` on `Next shift`. |
| **R1: `FULL` badge** | **PASS** | At `7 / 7` on Dock 01 ([r1-06](shots/r1-06-desktop-full-badge.png)), a high-contrast dark-teal + gold-bordered `FULL` pill replaces `DEPARTS IN`, the clock dims to `#50685a`, and the counter reads `FULL · 7 / 7`. |
| **R1: `Escape` pauses and stays paused** | **PASS** | 1st `Escape` opens pause modal and keeps `open: true` ([r1-18](shots/r1-18-desktop-escape-pause.png)), freezing `elapsed` at `3340 ms` across a `450 ms` wait. 2nd `Escape` closes the modal (`open: false`) and resumes (`elapsed` advances to `3660 ms`). |
| **R1: One decent shift buys at most one unlock** | **PASS** | Shift 1 delivered `82` (`+82 stamps`) — enough for either `Faster gangway` (`55`) or `Express Wharf` (`80`), not both (`135` total). Buying `Faster gangway` left `27` stamps and immediately disabled `Express Wharf · 80 stamps` ([r1-12](shots/r1-12-desktop-results-shift1.png), [r1-13](shots/r1-13-desktop-after-one-unlock.png)). Shift 2 delivered `95` → `122` stamps → unlocked `Express Wharf` (`42` remaining). |

### Honest Fun & Pacing Critique (Round 1)

**The tuning round genuinely transformed the game.** What felt like a passive waiting exercise in the initial build now plays like a crisp, readable arcade triage game:

- **What works really well now:**
  - **Real urgency by ~20–25 s:** At `760 ms/person`, every drag decision costs real seats elsewhere. The `18–30 s` Dock 03 ↔ Dock 01 two-dock conflict immediately teaches *"should I stay for 3 more squares or sprint across to save the mint triangles?"* without a single extra tutorial tooltip.
  - **Upgrades actually matter:** Running the exact same routing plan on Market Pier improved from `82` delivered (base slide) to `95` delivered (`Faster gangway`), proving the `560 → 300 ms` slide cut translates directly into ~13 extra stamps/shift.
  - **Clarity under chaos:** Even during a 3-dock mixed-route Departure Rush ([r1-11](shots/r1-11-desktop-84s-departure-rush.png)), the color/shape badges, back-row/front-row crowd separation, `FULL` pill, and unobstructed `DEPARTS IN` clocks keep the board legible at a glance.
  - **Stronger identity:** It reads even more clearly as *"one shared gangway under competing departure clocks"* — completely distinct from Bus Jam.

- **Remaining polish opportunities (non-blocking for prototype, high-value before playtest):**
  1. **Tighten landscape modal breakpoint (`380 px` → `420 px`):** On `844×390` phones with the wharf selector unlocked ([r1-20](shots/r1-20-mobile-landscape-results-selector.png)), `Back to lobby` sits `29 px` below the modal fold (scrollable, not clipped, but easily made zero-scroll by triggering the compact padding/heading rule at `max-height: 420px`).
  2. **Make `SHARED ▲` cross-dock transfer visually visible on Express Wharf:** Mechanically Express drains Dock 01's triangles once Dock 02's local triangle queue hits 0, but crossing passengers still spawn directly at Dock 02's rail — pulsing the `SHARED ▲` pill or showing a brief transfer arrow/step from Dock 01 when `sourceDock !== connectedDock` would make Express Wharf's signature rule unmistakable in motion.
  3. **Add a visible score benchmark (Bronze / Silver / Gold or shift target) & mild crowd-pressure feedback:** Right now delivering `82` vs `95` only changes a raw count, and docks silently accumulate `25–30 waiting` passengers with no escalating visual pressure (e.g., restlessness wobble or a target medal bar on the results card) to give players a concrete mastery goal beyond unlocking the two items.
  4. **Portrait first-screen hint nudge:** On `390×844` ([r1-02](shots/r1-02-mobile-portrait-first-screen.png)), shifting `"Drag to board"` ~15–20 px right (or higher above the crowd) would stop its left corner from brushing the rightmost heads in Dock 01's waiting queue.
