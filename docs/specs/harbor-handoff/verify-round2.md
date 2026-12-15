# Harbor Handoff v0.2.0 — Independent Verification (Round 2)

Date: 2026-12-15  
Verified against: [round2.md](round2.md) (and cross-checked with `games/harbor-handoff/game.json`, `src/tuning.ts`, `src/shift.ts`, `src/progress.ts`, `src/input.ts`, `src/panels.ts`, `src/harborView.ts`, `src/style.css`)  
Environment: Read-only verification (`npx vite --port 5241` inside `games/harbor-handoff`), Playwright Chromium headless with real mouse (`1280×720`) and real CDP touch (`390×844` and `844×390`, `hasTouch: true`, `isMobile: true`). No source edits, commits, pushes, or root builds/tests were run.

---

## Summary Verdict

**PASS** (13/13 functional & compatibility checks PASS; 0 console/page/network errors; 6 ranked UX & polish suggestions from screenshot inspection)

| # | Requirement | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Tap on dock, ferry, and crowd (mouse & touch; 1280×720, 390×844, 844×390) | **PASS** | Mouse clicks and real CDP touch taps on ferry (`fleetY`), crowd (`shore - 55`), pier (`shore`), and dock header (`shore - 104`) all move the gangway. Dock tap columns measure `344 px` (`1280×720`), `121.3 px` (`390×844`), and `186.3 px` (`844×390`) CSS wide — all `≥ 44 CSS px`. Keys `1`–`3` still work. |
| 2 | Retarget mid-slide & slide timing/easing | **PASS** | Tapping another dock mid-slide (mouse & touch) immediately changes `targetDock` while staying disconnected (`connected === null`) and lands cleanly on the new dock. Ease-in/out confirmed (`visualPosition = 0.4605` vs linear `0.6786` at `300 ms`). Single-dock duration strictly equals `TUNING`: `560 ms` base (`sliding` at `540 ms`, landed at `560 ms`), `300 ms` fast (`sliding` at `280 ms`, landed at `300 ms`). |
| 3 | Drag still works & never also fires a tap | **PASS** | Mouse & touch drags across docks work cleanly. Grabbing the handle mid-slide cancels an active tap-slide (`sliding: false`, `connected: null`, `targetDock: null`) on both mouse and touch. Offset drag test (grab `+36 px` right of handle center; release with handle center at `0.42` [Dock 01] while pointer sits at `0.56` [Dock 02 column]) docks at Dock 01 — never triggers a tap on Dock 02. Swiping `> 20 px` (`TAP_SLOP`) on a dock column cancels the tap on both mouse and touch. |
| 4 | Taps on HUD / dialog do not move gangway | **PASS** | Taps/clicks on top header (`y < tapTop`), bottom HUD (`y > tapBottom`), sound button (`♪`), pause button (`Ⅱ`), Pause modal text, and Pause modal backdrop directly over Dock 01 leave the gangway parked/unmoved (mouse & touch). `Escape` pauses and resumes cleanly. |
| 5 | No boarding while moving & visibly clear | **PASS** | Sliding straight over Dock 02 (`pos = 1.0`) while Dock 02 had an active ferry and 11 waiting passengers kept `connected === null` and `boarded[1] === 0`. Mid-slide shots ([r2-04](shots/r2-04-desktop-mid-slide.png), [r2-07](shots/r2-07-portrait-mid-slide.png), [r2-08](shots/r2-08-landscape-mid-slide.png)) clearly show the raised/retracted gangway above the waterline, pulsing target dock ring/arrow/header highlight, and waiting crowd held on the pier until docking. *(Note: motion streaks are very low-contrast.)* |
| 6 | Arrival feedback (visual + audio) | **PASS** | [r2-05](shots/r2-05-desktop-arrival-snap.png) shows the expanding cream snap ring, steady gold dock-header border, lowered gangway with pier clasps, and bounce. Web Audio spy confirmed a crisp `440 Hz` latch oscillator (`click` SFX) on docking, distinct from first-boarding `medal` chime ([r2-06](shots/r2-06-desktop-boarding.png)). |
| 7 | First-run hint text | **PASS** | Displays `"Tap a dock or drag"` on all 3 viewports ([r2-01](shots/r2-01-desktop-first-screen.png), [r2-02](shots/r2-02-portrait-first-screen.png), [r2-03](shots/r2-03-landscape-first-screen.png)), clears on first boarding ([r2-06](shots/r2-06-desktop-boarding.png)), and stays hidden after reload. *(Polish notes: clips right edge of Dock 01 crowd; stays visible during pre-boarding slides causing two competing arrows in [r2-07](shots/r2-07-portrait-mid-slide.png)/[r2-08](shots/r2-08-landscape-mid-slide.png).)* |
| 8 | Upgrade cards & next-shift challenge numbers vs actual timetable | **PASS** | All 4 upgrade cards match `TUNING` & `WHARVES` (`Slide 0.56 s → 0.30 s`, `55 stamps`; `Shared ▲ queue · 4-seat express ferries`, `80 stamps`; `1 → 2 lanes (0.76 s/person)`; `Standard → Expanded shelter`) with all states verified (`Need N more`, `Affordable`, `Installed`, `Unlocked`, `Coming soon`). Challenge preview numbers match real timetables exactly: Market Pier (`60 / 80 / 100`, `17 ferries`, `Rush at 80 s`, `Mixed routes on 3 docks`) and Express Wharf (`55 / 75 / 95`, `20 ferries`, `Rush at 80 s`, `Shared ▲ queue (Docks 1–2)`, `4-seat express ferries (7 rapid)`, `Mixed routes on 2 docks`). |
| 9 | Medals (HUD progress, results pill, stamps invariance, tuning) | **PASS** | Live HUD goal label + progress bar + bronze/silver/gold pips verified ([r2-01](shots/r2-01-desktop-first-screen.png), [r2-09](shots/r2-09-desktop-hud-medal-progress.png), [r2-11](shots/r2-11-desktop-results-with-selector.png)). All 4 results pills verified: `No medal` (0), `Bronze medal` (72), `Silver medal` (92 base greedy), `Gold medal` (100 fast greedy). Stamps gained strictly equal delivered passengers across every tier (`+0`, `+72`, `+92`, `+100`). |
| 10 | Results card fit (no clipping / no scroll, with & without wharf selector) | **PASS** | `0 px` vertical and horizontal overflow (`scrollHeight === clientHeight`, `scrollWidth === clientWidth`), `clipsViewport: false`, `anyTextClipped: false`, and `Next shift` (`44 px` tall) reachable without scrolling on `1280×720`, `390×844`, and `844×390` — both without and with the wharf selector & Express Wharf's 3-bullet rule list (fixing the old `29 px` scroll on `844×390`). |
| 11 | `v0.1.0` save compatibility (`game.json` = `0.2.0`) | **PASS** | `game.json` version is `0.2.0`. Pre-seeded `v0.1.0` save (`stamps: 76`, `shifts: 2`, `fastSlide: true`, `expressWharf: true`, `introSeen: true`, `best: 98`) preserved stamps, unlocks, wharf selector, hint state, and `Best 98`. Legacy `v0`-only keys (`stamps: 42`, `fastSlide: true`, `best: 87`) also loaded cleanly. |
| 12 | AFK earns 0 | **PASS** | Full 100 s zero-input shifts yielded `0 delivered`, `+0 stamps`, `No medal`, `parked: true` on **both** Market Pier ([r2-18](shots/r2-18-desktop-results-afk.png)) and Express Wharf. |
| 13 | Console / page / network errors | **PASS** | `0` console errors, `0` uncaught `pageerror`, `0` failed requests across all runs. |

---

## Detailed Evidence

### 1. Tap-to-Move, Retargeting, Drag Isolation & HUD Isolation
- **Desktop (`1280×720`, mouse)**:
  - Clicked top header (`y = 50`), bottom HUD (`y = 510`), mute button (`♪` twice), pause button (`Ⅱ`), Pause modal heading, and Pause modal backdrop over Dock 01 → gangway remained `parked: true` at `position: 0.5`. `Escape` opened and closed the pause dialog cleanly.
  - Clicked Dock 01 ferry (`fleetY`) → started sliding immediately (`targetDock: 0`, `connected: null`); stayed disconnected mid-slide (`140 ms`, `boarded[0] = 0`); docked at `280 ms` (`0.5` docks × `560 ms`) and fired 1 `440 Hz` latch oscillator (`click` SFX).
  - Clicked Dock 03 crowd (`shore - 55`) while Dock 02 held a circle ferry + 11 waiting passengers → slid across Dock 02 (`pos = 1.214` at `560 ms`) with `connected === null` and `boarded[1] === 0`; landed at Dock 03 at `1120 ms` (`2 × 560 ms`). Verified ease-in/out curve: at `300 ms`, linear `position = 0.6786` while eased `visualPosition = 0.4605`.
  - Clicked Dock 01 pier (`shore`), then mid-slide (`pos = 1.214`) clicked Dock 02 header (`shore - 104`) → `targetDock` switched immediately from `0 → 1` with `connected === null`, and landed on Dock 02.
  - **Drag cancels tap-slide**: started tap-slide `0 → 2`, grabbed handle mid-slide (`pos = 0.25`) → `sliding` flipped to `false`, `targetDock` became `null`, `connected` stayed `null` during a `200 ms` hold, and dragging to Dock 01 docked at Dock 01.
  - **Drag never fires a tap**: grabbed `+36 px` right of handle center (inside `HANDLE_HIT_X = 44`), dragged handle center to `0.42` (Dock 01) while pointer sat at `0.56` (inside Dock 02's tap column) and released → targeted and settled on **Dock 01** (`connected: 0`), not Dock 02.
  - **Off-handle swipe cancels tap**: dragged `45 px` horizontally (`> TAP_SLOP = 20`) starting on Dock 03's crowd → gangway stayed docked at Dock 01.
  - **Exact slide durations**: base slide `0 → 1` still sliding at `540 ms` (`pos = 0.9643`), landed at `560 ms`; fast slide `0 → 1` still sliding at `280 ms` (`pos = 0.9333`), landed at `300 ms`.
- **Mobile Touch (`390×844` & `844×390`, real CDP `Input.dispatchTouchEvent`)**:
  - Dock column CSS widths: **`121.3 px`** (`390×844`, tap zone height `423.9 px`) and **`186.3 px`** (`844×390`, tap zone height `254.2 px`) — both far above `44 CSS px`.
  - Both viewports passed: HUD touch taps ignored, tap on Dock 01 ferry, tap on Dock 03 crowd (staying disconnected mid-slide), mid-slide retarget tap on Dock 02 pier, touch drag handle to Dock 03, touch drag cancelling an active tap-slide (`0 → 2` interrupted and dragged to Dock 02), and `40 px` touch swipe on Dock 01 crowd cancelled without tapping.

### 2. Upgrade Cards, Next-Shift Challenge Cross-Check & Medals
- **Timetable & Tuning Cross-Check**:
  - `Market Pier` (`src/shift.ts:60–88`, `src/tuning.ts:19`): `17` sailings (`147` total seats), rush at `80 s`, Bronze `60` / Silver `80` / Gold `100`, mixed routes on Docks 0, 1, 2 (`3` docks). Results card renders: `Goal 60 / 80 / 100`, `17 ferries`, `Rush at 80 s`, `Mixed routes on 3 docks` ([r2-10](shots/r2-10-desktop-results-first-shift.png)). **Exact match.**
  - `Express Wharf` (`src/shift.ts:89–120`, `src/tuning.ts:20`): `20` sailings (`142` total seats), `7` sailings with `seats === 4`, shared `▲` pool on Docks `[0, 1]` (`Docks 1–2`), rush at `80 s`, Bronze `55` / Silver `75` / Gold `95`, mixed routes on Docks 0 & 2 (`2` docks; Dock 1 is `▲`-only). Results card renders: `Goal 55 / 75 / 95`, `20 ferries`, `Rush at 80 s`, `Shared ▲ queue (Docks 1–2)`, `4-seat express ferries (7 rapid)`, `Mixed routes on 2 docks` ([r2-11](shots/r2-11-desktop-results-with-selector.png)). **Exact match.**
  - Live Express Wharf verification ([r2-16](shots/r2-16-desktop-express-wharf-play.png)): displays `SHARED ▲` bridge between Dock 01 and `EXPRESS` (Dock 02), with the 4-seat express ferry filling to `FULL · 4 / 4`.
- **Upgrade Card States Verified**:
  - `0 stamps` (AFK, [r2-18](shots/r2-18-desktop-results-afk.png)): `Faster gangway` (`Need 55 more`, disabled), `Express Wharf` (`Need 80 more`, disabled), `Two-lane boarding` (`Coming soon`), `Bigger shelter` (`Coming soon`).
  - `72 stamps` (Bronze shift, [r2-10](shots/r2-10-desktop-results-first-shift.png)): `Faster gangway` (`Affordable`, enabled), `Express Wharf` (`Need 8 more`, disabled).
  - After buying `Faster gangway` (`17 stamps` left): `Faster gangway` (`Installed`, disabled), `Express Wharf` (`Need 63 more`, disabled).
  - `117 stamps` (Gold shift with fast slide, [r2-17](shots/r2-17-desktop-results-gold-medal.png)): `Express Wharf` (`Affordable`, enabled).
  - After buying `Express Wharf` (`37 stamps` left, [r2-11](shots/r2-11-desktop-results-with-selector.png)): `Express Wharf` (`Unlocked`, disabled) and wharf selector (`Market Pier` / `Express Wharf`) appears immediately and switches the challenge preview live.
- **Medals & Stamps Invariance**:
  - AFK: `0 delivered`, `+0 stamps`, `No medal`.
  - Shift 1 (capped run): `72 delivered`, `+72 stamps`, `Bronze medal`.
  - Base-slide greedy (Market Pier): `92 delivered`, `+92 stamps`, `Silver medal` (`< 100` Gold).
  - Fast-slide greedy (Market Pier): `100 delivered`, `+100 stamps` (`17 → 117`), `Gold medal`.

### 3. Results Card Layout, Scroll & Smallest CSS Font Size (All 3 Viewports)

| Viewport | Variant | Dialog Size (px) | Y / X Overflow (px) | Clips Viewport / Text | `Next shift` Reachable (Height) | Smallest CSS Font Size |
| --- | --- | ---: | ---: | --- | --- | --- |
| `1280×720` | No selector | `720 × 387` | `0 / 0` | `false / false` | Yes (`44 px`) | `11.2 px` (`0.7rem`, `.upgrade-state`) |
| `1280×720` | With selector (Express) | `720 × 387` | `0 / 0` | `false / false` | Yes (`44 px`) | `11.2 px` (`0.7rem`, `.upgrade-state`) |
| `390×844` | No selector ([r2-12](shots/r2-12-portrait-results-no-selector.png)) | `352 × 572` | `0 / 0` | `false / false` | Yes (`44 px`) | **`11.2 px`** (`0.7rem`, `.upgrade-state`); next: `11.36 px` (`.is-coming-soon` body) |
| `390×844` | With selector ([r2-13](shots/r2-13-portrait-results-with-selector.png)) | `352 × 650` | `0 / 0` | `false / false` | Yes (`44 px`) | **`11.2 px`** (`0.7rem`, `.upgrade-state`); next: `11.36 px` (`.is-coming-soon` body) |
| `844×390` | No selector ([r2-14](shots/r2-14-landscape-results-no-selector.png)) | `720 × 299` | `0 / 0` | `false / false` | Yes (`44 px`) | **`10.88 px`** (`0.68rem`, `.is-coming-soon .upgrade-benefit` & `.upgrade-metric`); next: `11.2 px` (`.upgrade-state`), `11.52 px` (`.stat-chip`, `.upgrade-benefit`, `.upgrade-metric`, `.upgrade-cost`) |
| `844×390` | With selector ([r2-15](shots/r2-15-landscape-results-with-selector.png)) | `720 × 299` | `0 / 0` | `false / false` | Yes (`44 px`) | **`10.88 px`** (`0.68rem`, `.is-coming-soon .upgrade-benefit` & `.upgrade-metric`) |

---

## Visual Inspection Review (From Looking at the Screenshots)

### Is the results text legible on phones?
- **Primary content: Yes.** The header (`Shift complete`, medal pill, `0 delivered`), summary stats, `Next shift` / `Back to lobby` buttons, and the two purchasable upgrade cards (`Faster gangway`, `Express Wharf`) have crisp contrast, clean hierarchy, and fit with comfortable margins and **zero scroll** on both `390×844` ([r2-12](shots/r2-12-portrait-results-no-selector.png), [r2-13](shots/r2-13-portrait-results-with-selector.png)) and `844×390` ([r2-14](shots/r2-14-landscape-results-no-selector.png), [r2-15](shots/r2-15-landscape-results-with-selector.png)).
- **Secondary / compact text: Borderline small on phones.** The smallest computed CSS font size is **`10.88 px`** on `844×390` (`0.68rem` in the two `Coming soon` cards) and **`11.2 px`** on `390×844` (`0.7rem` on `.upgrade-state` pills, plus `11.36 px` in `Coming soon`). In [r2-12](shots/r2-12-portrait-results-no-selector.png) and [r2-13](shots/r2-13-portrait-results-with-selector.png), the narrow 2-column `Coming soon` cards force `Two-lane boarding` and `(0.76 s/person)` onto awkward multi-line wraps, and on [r2-15](shots/r2-15-landscape-results-with-selector.png) the muted `#4e655c` `10.88 px` text is noticeably tiny. Additionally, the `.wharf-option` toggle buttons shrink to `36 px` tall on `390×844` and `30 px` tall on `844×390` (under the `44 px` touch-target guideline).

### Does a first-time player understand the upgrades and the next challenge?
- **Upgrades: Mostly very clear.** `Faster gangway` (`Slide faster between docks.` / `Slide 0.56 s → 0.30 s` / `55 stamps` / `Affordable`) and `Express Wharf` (`Unlock rapid twin-triangle wharf.` / `Shared ▲ queue · 4-seat express ferries` / `80 stamps` / `Need 8 more`) are immediately scannable and tell the player both *what* changes and *by how much*. Minor friction: once `Installed` or `Unlocked`, the card still prints `55 stamps` / `80 stamps` in the bottom right; and in `Coming soon`, `1 → 2 lanes (0.76 s/person)` leaves slightly ambiguous whether `0.76 s/person` is per-lane or combined, while `Bigger shelter` (`Standard → Expanded shelter`) doesn't explain why room matters since crowds don't cap/overflow yet.
- **Next challenge: Mostly clear, with two subtle comprehension gaps.**
  1. **`Rush at 80 s` conflicts with the countdown HUD clock**: The in-game shift timer counts *down* from `1:40` to `0:00` ([r2-01](shots/r2-01-desktop-first-screen.png)), so Departure Rush triggers when the clock reads **`0:20` remaining** ([r2-09](shots/r2-09-desktop-hud-medal-progress.png)). A first-time player isn't told the shift is 100 s long and may expect Rush at `1:20` or wonder what `80 s` refers to.
  2. **`Goal 60 / 80 / 100` lacks Bronze/Silver/Gold labels inside the challenge card**: On Market Pier, the summary strip directly above happens to decode `Bronze 60 · Silver 80 · Gold 100`. When a player switches the wharf selector to Express Wharf right after a Market Pier shift ([r2-11](shots/r2-11-desktop-results-with-selector.png)), the summary strip still shows Market Pier's thresholds while the card below shows bare `Goal 55 / 75 / 95` with no medal markers or `passengers` unit.

---

## Ranked Improvement Suggestions

1. **Hide the first-run hint as soon as the player moves the gangway (and nudge it clear of Dock 01's crowd)** *(Visual bug / onboarding clarity)*  
   - In [r2-07](shots/r2-07-portrait-mid-slide.png) and [r2-08](shots/r2-08-landscape-mid-slide.png), sliding to Dock 03 before the first passenger finishes boarding renders **two conflicting gold arrows at once** (the onboarding hint arrow pointing left to Dock 01 and the active slide guide arrow pointing right to Dock 03). In [r2-01](shots/r2-01-desktop-first-screen.png)–[r2-03](shots/r2-03-landscape-first-screen.png), `"Tap a dock or drag"` also slightly overlaps the right edge of Dock 01's crowd, and in [r2-05](shots/r2-05-desktop-arrival-snap.png) it covers Dock 01's crowd while boarding is already in progress.  
   - **Fix**: Suppress the hint arrow (or the hint bubble itself) whenever `!shift.parked` (while still waiting for first boarding to persist `introSeen: true`), and position the initial hint slightly higher or centered above the parked handle so it sits in clear sand between Docks 01 and 02.

2. **Raise phone minimum CSS font size to `≥ 12 px` and bring `.wharf-option` touch targets closer to `44 px`** *(Mobile readability & ergonomics)*  
   - On `844×390`, the `Coming soon` cards drop to `10.88 px` (`0.68rem`) and `.wharf-option` buttons drop to `30 px` tall (`36 px` on `390×844`). On `390×844`, `.upgrade-state` is `11.2 px` and `Two-lane boarding` wraps awkwardly next to `Coming soon` ([r2-13](shots/r2-13-portrait-results-with-selector.png)).  
   - **Fix**: Set a `0.75rem` (`12 px`) floor across `.upgrade-state`, `.stat-chip`, `.upgrade-benefit`, `.upgrade-metric`, and `.is-coming-soon`. You have ~`90 px` of spare vertical headroom on `844×390` (`299 px` dialog inside `390 px` viewport) and ~`190 px` on `390×844` (`650 px` inside `844 px`) — plenty of room to bump small fonts to `12 px+` and `.wharf-option` height to `40–44 px` without reintroducing scroll.

3. **Align "Rush at 80 s" with the countdown clock and clarify the `Goal` chip for first-time players** *(Comprehension)*  
   - Replace `Rush at 80 s` with `Rush: last 20 s` (or `100 s shift · Rush last 20 s`, still computed from `runMs` and `rushMs`) so it matches the `1:40 → 0:00` HUD countdown (`0:20` remaining).  
   - Clarify `Goal 60 / 80 / 100` with compact tier markers or units (e.g. `Goals: B 60 · S 80 · G 100` or colored Bronze/Silver/Gold dots matching the in-shift HUD progress bar) so it remains self-explanatory when switching wharves.

4. **Boost contrast of mid-slide motion streaks** *(Game feel / readability)*  
   - In [r2-04](shots/r2-04-desktop-mid-slide.png), the `#ffe28a` motion streaks blend into the `#f1d7a8` sand backdrop and are nearly invisible. Switching streaks to a crisp cream/white (`#fff8e0`) with a subtle `#173f40` outline/tail or slightly darker warm amber over the sand will make the speed sensation pop immediately.

5. **Replace stamp cost with `Owned` (or hide it) on Installed/Unlocked upgrade cards** *(Shop clarity)*  
   - Once `Faster gangway` is `Installed` or `Express Wharf` is `Unlocked` ([r2-11](shots/r2-11-desktop-results-with-selector.png)), keeping `55 stamps` / `80 stamps` in the bottom-right corner adds redundant visual noise. Hiding the cost text when `state === 'installed'` makes owned vs purchasable states even cleaner at a glance.

6. **Tighten `Coming soon` metric copy** *(First-time player clarity)*  
   - `1 → 2 lanes (0.76 s/person)` could read `0.76 s/person → 2 at once` (or `1 → 2 parallel lanes`), making the speedup unmistakable without making players wonder whether `0.76 s/person` changes.

---

## Screenshot Index

- [r2-01-desktop-first-screen.png](shots/r2-01-desktop-first-screen.png) — `1280×720` cold start, `"Tap a dock or drag"` hint, parked gangway, Bronze goal HUD
- [r2-02-portrait-first-screen.png](shots/r2-02-portrait-first-screen.png) — `390×844` cold start, portrait layout & hint
- [r2-03-landscape-first-screen.png](shots/r2-03-landscape-first-screen.png) — `844×390` cold start, landscape layout & hint
- [r2-04-desktop-mid-slide.png](shots/r2-04-desktop-mid-slide.png) — `1280×720` mid-slide Dock 01 → Dock 03 (retracted gangway, target ring/arrow, Dock 02 crowd waiting, zero boarding while moving)
- [r2-05-desktop-arrival-snap.png](shots/r2-05-desktop-arrival-snap.png) — `1280×720` arrival snap ring, lowered gangway with pier clasps, steady dock highlight
- [r2-06-desktop-boarding.png](shots/r2-06-desktop-boarding.png) — `1280×720` first boarding (`TICKET STAMPED`, hint dismissed)
- [r2-07-portrait-mid-slide.png](shots/r2-07-portrait-mid-slide.png) — `390×844` touch-triggered mid-slide (also illustrates pre-boarding double-arrow hint overlap)
- [r2-08-landscape-mid-slide.png](shots/r2-08-landscape-mid-slide.png) — `844×390` touch-triggered mid-slide
- [r2-09-desktop-hud-medal-progress.png](shots/r2-09-desktop-hud-medal-progress.png) — `1280×720` Departure Rush (`0:18` left) with live `SILVER GOAL · 80` (`74 / 80`) HUD bar & Bronze pip lit
- [r2-10-desktop-results-first-shift.png](shots/r2-10-desktop-results-first-shift.png) — `1280×720` Bronze medal results (`72 delivered`, Faster gangway Affordable, Express Wharf Need 8 more)
- [r2-11-desktop-results-with-selector.png](shots/r2-11-desktop-results-with-selector.png) — `1280×720` Gold medal results with wharf selector active & Express Wharf challenge preview
- [r2-12-portrait-results-no-selector.png](shots/r2-12-portrait-results-no-selector.png) — `390×844` results without wharf selector (0 px scroll, no clipping)
- [r2-13-portrait-results-with-selector.png](shots/r2-13-portrait-results-with-selector.png) — `390×844` results with wharf selector & Express Wharf 3 rules (0 px scroll, no clipping)
- [r2-14-landscape-results-no-selector.png](shots/r2-14-landscape-results-no-selector.png) — `844×390` results without wharf selector (0 px scroll, no clipping)
- [r2-15-landscape-results-with-selector.png](shots/r2-15-landscape-results-with-selector.png) — `844×390` results with wharf selector & Express Wharf 3 rules (0 px scroll, no clipping)
- [r2-16-desktop-express-wharf-play.png](shots/r2-16-desktop-express-wharf-play.png) — `1280×720` Express Wharf live shift (`SHARED ▲`, `EXPRESS`, `FULL · 4 / 4`)
- [r2-17-desktop-results-gold-medal.png](shots/r2-17-desktop-results-gold-medal.png) — `1280×720` Gold medal results (`100 delivered`, Faster gangway Installed, Express Wharf Affordable)
- [r2-18-desktop-results-afk.png](shots/r2-18-desktop-results-afk.png) — `1280×720` AFK results (`0 delivered`, `No medal`, `Need 55 more` / `Need 80 more`)

---

## Re-check after polish

Date: 2026-12-15 (commit `6b015db5`)  
Environment: Restarted Vite dev server (`npx vite --port 5241` inside `games/harbor-handoff`), Playwright Chromium headless at `1280×720` (mouse), `390×844` (real CDP touch), and `844×390` (real CDP touch). Read-only verification.

### Summary Verdict

**PASS** (all 6 polish items verified across `1280×720`, `390×844`, and `844×390` with and without the wharf selector; 0 tap/drag regressions; 0 console/page/network errors)

| Check | Verdict | Evidence |
| --- | --- | --- |
| Labeled medal goals & countdown-aligned rush copy | **PASS** | Challenge preview chips now read `Bronze 60 · Silver 80 · Gold 100 passengers` / `17 ferries` / `Rush: last 20 s` (Market Pier, [r2b-03](shots/r2b-03-portrait-results-no-selector.png), [r2b-05](shots/r2b-05-landscape-results-no-selector.png)) and `Bronze 55 · Silver 75 · Gold 95 passengers` / `20 ferries` / `Rush: last 20 s` (Express Wharf, [r2b-02](shots/r2b-02-desktop-results-with-selector.png), [r2b-04](shots/r2b-04-portrait-results-with-selector.png), [r2b-06](shots/r2b-06-landscape-results-with-selector.png)); switching via the wharf selector updates all values cleanly. |
| Owned upgrades hide stamp price | **PASS** | `Faster gangway` (`Installed`) and `Express Wharf` (`Unlocked`) hide their price (`cost: ""`) in [r2b-02](shots/r2b-02-desktop-results-with-selector.png), [r2b-04](shots/r2b-04-portrait-results-with-selector.png), [r2b-06](shots/r2b-06-landscape-results-with-selector.png); unowned states (`Affordable` / `Need 15 more`) retain `55 stamps` / `80 stamps` ([r2b-03](shots/r2b-03-portrait-results-no-selector.png), [r2b-05](shots/r2b-05-landscape-results-no-selector.png)). |
| Rewritten upgrade benefit copy | **PASS** | `Faster gangway` reads `"Reach the next ferry sooner and leave fewer people behind."` (`Slide 0.56 s → 0.30 s`); `Express Wharf` reads `"A new, faster-paced wharf with its own medals."` (`Shared ▲ queue · 4-seat express ferries`). Much clearer for first-time players. |
| Minimum CSS font size `≥ 12 px` | **PASS** | Measured smallest computed CSS font size across every text node in `dialog.harbor-results`: **`12.0 px`** on all 3 viewports (`1280×720`, `390×844`, `844×390`, both with & without wharf selector; `allFontsGe12px: true`, up from `10.88 px` on `844×390` and `11.2 px` on `390×844`). |
| `44 px` wharf selector buttons | **PASS** | Both `.wharf-option` buttons (`Market Pier`, `Express Wharf`) measure **`44 px` tall** on all 3 viewports (`144×44` on `1280×720`, `157×44` on `390×844`, `146×44` on `844×390`). |
| Stronger motion streaks mid-slide | **PASS** | [r2b-01-desktop-mid-slide.png](shots/r2b-01-desktop-mid-slide.png) captured at peak mid-slide (`pos = 1.0`, `sliding: true`, `connected: null`) shows 3 crisp high-contrast cream/white speed streaks trailing clearly off the sliding gangway over both sand and wooden pier. |
| No clipping, scroll, or broken layout; `Next shift` visible | **PASS** | `0 px` Y/X overflow, `clipsViewport: false`, `anyTextClipped: false`, and `Next shift` (`44 px` tall) immediately visible without scrolling across all 6 viewport/selector combinations (`1280×720`: `720×404`; `390×844`: `352×627` / `352×713`; `844×390`: `720×309` / `720×309`). |
| Tap/drag regressions & console errors | **PASS** | Desktop mouse (`1280×720`) and real touch (`390×844`, `844×390`) tap on dock/ferry/crowd, mid-slide retargeting, drag cancelling tap-slide, swipe cancelling tap, and HUD click isolation all pass. `0` console errors, `0` page errors, `0` failed requests. |

### Minor Visual Note
- All primary cards, challenge chips, and `844×390` cards wrap cleanly with zero ugly breaks. Only a tiny cosmetic wrap remains on `390×844` ([r2b-03](shots/r2b-03-portrait-results-no-selector.png), [r2b-04](shots/r2b-04-portrait-results-with-selector.png)): inside the narrow `157 px` left `Coming soon` card, the title `Two-lane boarding` wraps onto 3 short lines (`Two-` / `lane` / `boarding`) next to the `12 px` `Coming soon` pill. Non-blocking; stacking the `Coming soon` badge or title on `max-width: 560px` would clean it up if desired.

### Re-check Screenshots (`r2b-*`)
- [r2b-01-desktop-mid-slide.png](shots/r2b-01-desktop-mid-slide.png) — `1280×720` mid-slide with clearly visible high-contrast motion streaks
- [r2b-02-desktop-results-with-selector.png](shots/r2b-02-desktop-results-with-selector.png) — `1280×720` results with wharf selector, hidden owned prices, `Bronze 55 · Silver 75 · Gold 95 passengers`, `Rush: last 20 s`
- [r2b-03-portrait-results-no-selector.png](shots/r2b-03-portrait-results-no-selector.png) — `390×844` results without selector (`≥ 12 px` font, 0 px scroll)
- [r2b-04-portrait-results-with-selector.png](shots/r2b-04-portrait-results-with-selector.png) — `390×844` results with `44 px` wharf selector & Express Wharf rules (`≥ 12 px` font, 0 px scroll)
- [r2b-05-landscape-results-no-selector.png](shots/r2b-05-landscape-results-no-selector.png) — `844×390` results without selector (`≥ 12 px` font, 0 px scroll)
- [r2b-06-landscape-results-with-selector.png](shots/r2b-06-landscape-results-with-selector.png) — `844×390` results with `44 px` wharf selector & Express Wharf rules (`≥ 12 px` font, 0 px scroll)

---

## Live verification 0.2.0

Date: 2026-12-15 (`2026-12-15T13:48Z–13:52Z`)  
Target: `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/` (iframe `https://games.kymistudio.tw/harbor-handoff/game/?v=0.2.0`)  
Tooling: Playwright Chromium headless on desktop (`1280×720`, real mouse) and mobile (`390×844`, real CDP touch). Read-only verification.

### Summary Verdict

**PASS** (6/6 live production checks PASS; 9/9 games boot with `0` console/page/asset errors; cold first-screen median `890 ms` desktop / `841 ms` mobile wall-clock)

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | Lobby `Casual Simulation` card opens Harbor Handoff by click (`1280×720`) & tap (`390×844`) | **PASS** | Harbor Handoff card appears under `Casual Simulation` (`休閒模擬`) on `https://games.kymistudio.tw/?lang=en` (`HTTP 200`). Desktop click and real CDP touch tap (`390×844`, `624 ms` nav→first-screen) both open `/harbor-handoff/?lang=en` and load iframe `.../harbor-handoff/game/?v=0.2.0`. |
| 2 | Inside site iframe: tap-to-move (dock/ferry/crowd), retarget mid-slide, drag (mouse & touch) | **PASS** | Verified on both `1280×720` (mouse) and `390×844` (real CDP touch): tapping Dock 01 ferry docked (`square 880 Hz` latch), boarded (`TICKET STAMPED` in [r2live-03](shots/r2live-03-mobile-live-play.png)), and persisted `introSeen: true`; tapping Dock 03 crowd and retargeting mid-slide to Dock 02 pier (and Dock 01 pier on Express) fired `square 880 Hz` arrival + immediate `triangle 587.33 Hz` boarding chime on the retargeted dock; dragging handle between docks docked cleanly (`square 880 Hz`). |
| 3 | Real 100 s shift by tapping, results card & `Back to lobby` Best on card | **PASS** | Played a real `100.28 s` (`100,276 ms`) Market Pier shift on live desktop strictly by tapping docks, ferries, and crowds across all 3 docks → delivered **`89`** (`Silver medal`, `+89 stamps · 89 to spend · Best 89`, `0 px` overflow, [r2live-02](shots/r2live-02-desktop-live-results.png)). Results displayed labelled goals (`Bronze 60 · Silver 80 · Gold 100 passengers`), `17 ferries`, `Rush: last 20 s`, `Mixed routes on 3 docks`, and all 4 upgrade cards (`Faster gangway` & `Express Wharf` `Affordable`, `Coming soon`). Clicking `Back to lobby` returned to `https://games.kymistudio.tw/` with **`Best · 89`** shown on the Harbor Handoff card ([r2live-01](shots/r2live-01-lobby-with-best.png)). |
| 4 | Seeded `0.1.0` save keeps stamps, unlocks, and best | **PASS** | Seeded `0.1.0` keys (`stamps: 76`, `shifts: 2`, `fastSlide: true`, `expressWharf: true`, `introSeen: true`, `best: 98`) on `https://games.kymistudio.tw/`: lobby immediately showed **`Best · 98`**; opening `0.2.0` preserved all storage fields and booted directly onto **Express Wharf** with `fastSlide` + `introSeen` active (tapping Dock 02 at `t = 0` latched with `square 880 Hz` and boarded all 4 Express seats with pentatonic `triangle` chimes `587.33`, `659.25`, `783.99`, `880 Hz` — skipping the first-run `medal` chime). |
| 5 | All 8 other games open & boot with `0` errors | **PASS** | All 8 other lobby cards returned HTTP `200`, booted cleanly, and produced `0` console/page errors: `Neon Rush` (`900×506`, `v=3.11.3`), `Chrono Blade` (`1100×619`, `v=1.0.0`), `Chrono Rush` (`1100×619`, `v=1.1.0`), `Neon Rush: Storm Bosses` (`900×506`, `v=0.1.0`), `PUFFBACK` (`900×506`, `v=0.1.1`), `Math Merge 10` (DOM UI, `37` buttons), `Math Merge 10X` (`480×480`), `Pixel Squad` (`405×720`). |
| 6 | Cold first-screen time (`https://games.kymistudio.tw/harbor-handoff/?lang=en`) | **PASS** | 3 cold contexts per viewport (all `HTTP 200`, `v=0.2.0`): desktop `1280×720` median **`890 ms`** wall (`885`, `890`, `1752 ms`) / **`587.9 ms`** iframe mark (`575.9`, `587.9`, `1215.2 ms`); mobile `390×844` median **`841 ms`** wall (`795`, `841`, `850 ms`) / **`536.1 ms`** iframe mark (`524.4`, `536.1`, `553.2 ms`). All well under `3 s`. |

### Live Screenshots (`r2live-*`)
- [r2live-01-lobby-with-best.png](shots/r2live-01-lobby-with-best.png) — Live lobby `Casual Simulation` card showing `Best · 89` after clicking `Back to lobby` from the 100 s shift
- [r2live-02-desktop-live-results.png](shots/r2live-02-desktop-live-results.png) — Live `1280×720` site iframe results after playing a real 100 s shift by tapping (`89 delivered`, `Silver medal`, labelled goals, `Rush: last 20 s`, upgrades)
- [r2live-03-mobile-live-play.png](shots/r2live-03-mobile-live-play.png) — Live `390×844` touch session inside the site iframe after tapping from the lobby (`TICKET STAMPED`, `1 / 7 aboard`)
