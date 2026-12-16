# Harbor Handoff 0.5.3 — Independent Verification Report (Round 8)

**Target:** Harbor Handoff `0.5.3` (`dist/local` on `http://127.0.0.1:5180/harbor-handoff/`, source in `games/harbor-handoff/src/`)  
**Baseline:** Harbor Handoff `0.5.2` (`dist/verify8/old/games/harbor-handoff/` and `submission/harbor-handoff/harbor-handoff-v0.5.2.zip`)  
**Spec:** `docs/specs/harbor-handoff/round8-implementation.md`  
**Verification artifacts:** `dist/verify8/agy/` (scripts, JSON logs, PNG frame bursts)

**Overall Verdict:** **CONDITIONAL PASS / 3 DEFECTS FOUND (0 critical/blocking simulation defects; 1 performance regression, 1 visual spec mismatch on Dock 01 overflow, 1 latent model edge-case defect in `arrivals.ts`).**  
Simulation parity with 0.5.2 is exact across every tested seed, loadout, Daily Shift, and mission. Core arrival invariants, shared-pool exclusion, boarding rules, lifecycle handling, asset integrity, and 0.5.2 save survival all pass with zero console errors. Three concrete defects are documented below.

---

## 1. Verdict Table

| # | Check | Verdict | Key Numbers & Findings |
|---|---|---|---|
| 1 | Parity vs 0.5.2 (scores, timetables, Daily Shift, missions, stamp income) | **PASS** | 181 timetables, 144 bot runs, 6 tick-by-tick custom-move runs, 30 UTC Daily Shifts + missions + practice repeats + upgrades + Express unlock: **0 differences**. |
| 2 | Docking equality, pre-docking monotonicity, walker continuity (≥50 random shifts/wharf) | **PASS with latent model defect (D2)** | 60 Market shifts (1,088 dockings, 300k ticks, 203,527 walker ticks) + 60 Express shifts (1,096 dockings, 300k ticks, 213,684 walker ticks): **0 anomalies** on real timetables. However, a targeted adversarial test breaks `arrivalsAt()` when shared-pool boarding frees shelter space mid-window (**Defect D2**). |
| 3 | Never show waiting people whom an in-port ferry could take against rules (incl. Express shared `▲`) | **PASS** | **0 violations** across all 120 random shifts (incl. 117,986 Express shared-pool in-port ticks); visually confirmed on Express Wharf (`desktop-express-dock0-overflow-04.png`, `portrait-express-dock0-04.png`). |
| 4 | Boarding only when docked + connected; early gangway gives no bonus or penalty | **PASS** | 6/6 early-gangway vs exact-arrival vs 0.5.2 runs matched to the exact boarding tick (0 bonus, 0 penalty, `boardingProgress === 0` before docking); also confirmed in real-time play on Dock 01 (`t=15..20s`). |
| 5 | Real-time visual & UI inspection (`1280×720`, `390×844`, `844×390`) | **PARTIAL / DEFECT (D1)** | Pace, Z-order, label clearance (`queueIconGaps = [8,8,8]`), standing-slot stability, and visible-slot walker landings all pass. **Defect D1:** Dock 01 overflow walkers (`crowd > 8`) walk to the left (`x - 56`) instead of beside the `+N` / `+N more` overflow label on the right (`x + 62` / `x + 76`). |
| 6 | Pause, blur, resize, rotate, restart, reduced motion mid-walk | **PASS** | All 6 passed mid-walk in real time (`verify-lifecycle-and-save.mjs`): exact freeze on pause & blur, clean `540×840` ↔ `960×540` rotation, clean restart reset, 0 walkers under reduced motion (both on boot and toggled live mid-walk) while crowd still grows 1-by-1. |
| 7 | 0.5.2 save survival + music, horn, and ship files unchanged | **PASS** | All 7 keys dumped from live 0.5.2 (`412` stamps, `gangway:2/boarding:1/shelter:3`, Express unlocked, Market `152 gold` / Express `147 gold`, `allTimeBest: 152`, daily/missions, `muted: "1"` / `♪×`) survived in 0.5.3. All 6 `src/audio/*` files and `src/ferryGeometry.ts` have identical SHA-256 hashes vs 0.5.2. |
| 8 | 4× CPU-throttled FPS vs 0.5.2 package + console errors | **FAIL / REGRESSION (D3)** | **0 console/page errors** across all runs. However, 0.5.3 is **8.8%–11.8% slower** than the 0.5.2 package under 4× CPU throttling (`31.71 → 28.29 FPS` desktop 6s; `32.98 → 29.09 FPS` portrait 6s; `30.37 → 27.04 FPS` desktop 15s), dipping below 30 FPS in headless Chromium (**Defect D3**). |

---

## 2. Evidence by Verification Area

### 2.1 Code Diff & Asset Integrity (Check 7b)
- `diff -rq -x node_modules -x dist dist/verify8/old/games/harbor-handoff games/harbor-handoff` confirmed only two existing source files changed (`src/shift.ts`, `src/harborView.ts`), plus three new files (`src/arrivals.ts`, `src/arrivals.test.ts`, `src/arrivalParity.test.ts`).
- `src/shift.ts` only extracted `joinQueue()` from `Shift.arrive()` and exposed `readonly sailings` and `readonly sharedPools`.
- SHA-256 verification confirmed byte-for-byte identity with 0.5.2 for:
  - `src/audio/score.ts` (`48765a28...`)
  - `src/audio/voices.ts` (`40433b81...`)
  - `src/audio/harborAudio.ts` (`3dce7df1...`)
  - `src/audio/*.test.ts` (all 3 identical)
  - `src/ferryGeometry.ts` (`81c9db0e...`)

### 2.2 Parity, Arrival Invariants, Shared Pool & Early Gangway (Checks 1–4)
Independent script: `dist/verify8/agy/verify-sim.ts` (imports 0.5.2 modules from `dist/verify8/old/` directly alongside 0.5.3 modules; does not reuse `dist/verify8/parity.ts`).

- **Check 1 (Parity):**
  - `TUNING`, `WHARVES`, and `firstTimetable()`: deep-equal.
  - **180 generated timetables** (2 wharves × 6 loadouts × 15 seeds): deep-equal (`sailings`, `waves`, `attempts`, `fallback`).
  - **144 bot simulations** (`planner`, `soonest`, `blind-crowd`, `blind-near` across 2 wharves × 6 loadouts × 3 seeds): deep-equal scores, deliveries, full ferries, streaks.
  - **6 tick-by-tick custom-move shifts** (including early gangway moves, mid-slide retargeting, `lift`/`dragTo`/`cancelDrag`): deep-equal `boarded`, `score`, `delivered`, `fullFerries`, `fullStreak`, `bestStreak`, `docks`, and `fillAt(0..2)` on every 20 ms tick.
  - **30 UTC Daily Shifts (`2026-07-01`..`2026-07-30`)**: deep-equal `dailyShift`, `missionsFor`, bot outcomes, `finishShift` (first run + practice repeat + regular shift), stamp income, upgrade purchases, and Express Wharf unlock.
- **Checks 2 & 3 (120 random shifts — 60 Market Pier + 60 Express Wharf, 20 ms tick step, 4 loadouts, 4 strategies including `planner`, `idle`, `random`, `express-pool-stress`):**
  - **Market Pier:** 60 shifts, **1,088 dockings**, 300,000 ticks, 203,527 walker-ticks, 452 full-shelter displacement events at docking → **0 anomalies**.
  - **Express Wharf:** 60 shifts, **1,096 dockings**, 300,000 ticks, 213,684 walker-ticks, 365 full-shelter displacement events, **117,986 shared-pool in-port ticks** → **0 anomalies** (`shownAvail === shift.availableCrowd()` on every tick; 0 forbidden walkers; 0 docking mismatches; 0 pre-docking drops; 0 mid-walk disappearances or mid-path appearances on generated timetables).
  - **Targeted adversarial test (`testTargetedSharedPoolMidWindow()`):** Reproduced a real mid-path appearance / teleportation defect in `arrivalsAt()` when a shared-pool ferry borrows from another dock during that dock's open non-triangle arrival window (**Defect D2**).
- **Check 4 (Early gangway):**
  - Across both wharves and 3 loadouts (`0/0/0`, `1/1/1`, `3/3/3`), pre-positioning the gangway at `t = 0` on a future sailing's dock produced `boarded = []`, `boardingProgress = 0`, `boardingSourceDock() = null` for all `t < sailing.at`, and **exact identical** boarding timestamps and scores vs arriving right at `sailing.at` and vs 0.5.2.
  - Also observed in real-time browser capture (`dock0-overflow-desktop-00..07.png`): gangway stayed latched on Dock 01 from `t = 15.0 s` through `t = 19.94 s` while `shownWaiting[0]` grew `2 → 14` with `sim[0] = 2` and `score = 12`; boarding began only after `t = 20.0 s`.

### 2.3 Real-Time Visual & Crowd-Slot Verification (Check 5)
Independent scripts: `dist/verify8/agy/verify-realtime.mjs`, `dist/verify8/agy/verify-dock0-and-landing.mjs`, `dist/verify8/agy/verify-view-math.ts`.  
Frames saved in `dist/verify8/agy/frames/` (all captured in real time without calling `advance()`).

- **Viewports inspected:**
  - `1280×720`: `desktop-market-fresh-00..07.png`, `desktop-express-dock0-overflow-00..07.png`, `desktop-express-dock2-overflow-00..07.png`, `landing-desktop-00..11.png`, `dock0-overflow-desktop-00..07.png`.
  - `390×844`: `portrait-market-fresh-00..03.png`, `portrait-express-dock0-00..07.png`, `dock0-overflow-portrait-00..07.png`.
  - `844×390`: `landscape-express-dock2-00..05.png`.
- **Visual judgments:**
  - **Pace & crowding:** 1.2 s walk duration with gentle step bob reads smoothly and naturally. Even during a tight 3.4 s window for 12 people (`dock0-overflow-desktop-01.png`, 4 concurrent walkers in the left lane), spacing remains readable and uncluttered.
  - **UI legibility / Z-order:** Walkers render on `walkLayer` beneath `props` and text objects. In all three viewports, nothing covers `"N waiting"`, route badges (`queueIconGaps` measured `[8, 8, 8]` across every frame), `+N` / `+N more`, `Next` chips, `SHARED ▲` sign, ferry fill cues, or clocks. First-run `"Tap a dock or drag"` hint sits below the rail over the water and clears all crowds and ferries. On `390×844`, Dock 01 left-lane walkers (`laneX = 18`) and Dock 03 right-lane walkers (`laneX = 522`) remain fully inside the `540`-wide canvas with ~7–10 px margin.
  - **Standing people stability:** `verify-view-math.ts` checked 86 shifts (static + 80 random) tick-by-tick against the exact `crowdSlots` logic: **0 unexpected slot jumps** while joining or docking, **0 walker endpoint changes mid-walk**, and **0 visible-slot landing mismatches**. Only expected replacements occurred (active-route arrivals claiming front-row slots 4–7 from >4 leftover other-route passengers, or full-shelter displacement at docking).
  - **Visible-slot walker landing:** Verified frame-by-frame in `landing-desktop-05.png` (`t = 1040 ms`, `p = 0.87`) → `landing-desktop-06.png` (`t = 1240 ms`, `1 waiting`): walker #0 lands at the exact pixel coordinates of slot 7 with identical skin tone and hat color.
  - **Overflow landing (Docks 02–03 vs Dock 01):** On Dock 03 (`desktop-express-dock0-overflow-04.png`, `portrait-express-dock0-04.png`), overflow walkers arrive right beside `+1 more` / `+2` before the count increments. On **Dock 01** (`dock0-overflow-desktop-04.png`, `dock0-overflow-desktop-05.png`, `dock0-overflow-portrait-04.png`), overflow walkers stop on the **left** side of the crowd (`x - 56`), 118–132 px away from `+2 more` / `+2` on the right (**Defect D1**).

### 2.4 Mid-Walk Lifecycle & 0.5.2 Save Survival (Checks 6 & 7a)
Independent script: `dist/verify8/agy/verify-lifecycle-and-save.mjs` (`dist/verify8/agy/lifecycle-save-report.json`).

- **Pause mid-walk (`Escape`):** Froze `elapsed = 280 ms` and Dock 1 walker `index = 0, progress = 0.2333` identically for 900 ms (`lifecycle-paused-midwalk.png`), resumed cleanly (`elapsed = 700 ms, progress = 0.5833`).
- **Blur mid-walk (`window` `blur`):** Auto-opened Pause dialog, froze `elapsed = 720 ms` and walker `progress = 0.6` for 800 ms, resumed cleanly.
- **Resize & rotate mid-walk:** Resized `1280×720 → 900×600 → 390×844` (switched cleanly to `540×840` portrait with active walker `index = 1, progress = 0.491`, `lifecycle-after-rotate-portrait.png`) `→ 844×390` (switched cleanly back to `960×540` landscape, `progress = 0.724`).
- **Restart mid-walk:** Reset `elapsed` (`1880 ms → 120 ms`), `shownWaiting` (`[8, 1, 0] → [8, 0, 0]`), and restarted walker #0 cleanly at `progress = 0.1`.
- **Reduced motion:**
  - Booted with `prefers-reduced-motion: reduce`: `maxWalkersSeen = 0` over 5 s while Dock 1 `shownWaiting` grew `[0, 1, 2, 3, 4]` (`lifecycle-reduced-motion.png`).
  - Toggled live mid-walk via `emulateMedia`: walkers dropped immediately `1 → 0`, `shownWaiting` continued growing (`0 → 1`), and toggling back to `no-preference` restored walkers cleanly (`0 → 1`).
- **0.5.2 Save survival:** Loaded `submission/harbor-handoff/harbor-handoff-v0.5.2.zip` on temporary local port 5191, seeded a full progress object, clicked `Mute sound` in 0.5.2's UI, dumped all 7 `localStorage` keys written by 0.5.2 (`gk:harbor-handoff:v1:harbor-progress`, `gk:harbor-handoff:v1:muted`, `gk:harbor-handoff:v1:best`, `gk:harbor-handoff:v1:best-medal`, plus legacy unversioned mirrors), and booted 0.5.3 with that exact dump. Verified on the Harbor Board (`save-survival-053-board.png`) and in-shift: `stamps = 412`, `shifts = 9`, `ownedLevels = { gangway: 2, boarding: 1, shelter: 3 }`, `wharf = 'express'`, `lanes = 2`, `records = { market: {152, gold}, express: {147, gold} }`, `allTimeBest = 152`, daily/mission history intact, and mute button persisted as `♪×` (`aria-label="Unmute sound"`).

### 2.5 4× CPU-Throttled Performance & Console Errors (Check 8)
Independent scripts: `dist/verify8/agy/verify-perf.mjs` (`perf-report.json`) and `dist/verify8/agy/verify-perf-20s.mjs` (`perf-20s-report.json`), run in headless Chromium with CDP `Emulation.setCPUThrottlingRate: 4`, interleaved against `harbor-handoff-v0.5.2.zip` served locally on port 5191 (stopped after test).

| Scenario | 0.5.2 Package | 0.5.3 (`dist/local`) | Delta | Console / Page Errors |
|---|---|---|---|---|
| Desktop `1280×720`, 4× CPU, 6 s (mean of 3 interleaved trials) | **31.71 FPS** (med 33.3 ms, p95 38.93 ms) | **28.29 FPS** (med 33.3 ms, p95 50.0 ms) | **-3.42 FPS (-10.8%)** | 0 / 0 |
| Portrait `390×844`, 4× CPU, 6 s (mean of 2 interleaved trials) | **32.98 FPS** (med 33.3 ms, p95 33.4 ms) | **29.09 FPS** (med 33.3 ms, p95 50.0 ms) | **-3.89 FPS (-11.8%)** | 0 / 0 |
| Desktop `1280×720`, 4× CPU, 15 s (1 trial) | **30.37 FPS** (med 33.3 ms, p95 50.0 ms, 12 frames >50 ms) | **27.04 FPS** (med 33.3 ms, p95 50.1 ms, 21 frames >50 ms) | **-3.33 FPS (-11.0%)** | 0 / 0 |
| Desktop `1280×720`, 4× CPU, 15 s (`reducedMotion: reduce`, 0 walkers) | *(30.37 FPS baseline)* | **27.71 FPS** (med 33.3 ms, p95 50.0 ms, 14 frames >50 ms) | **-2.66 FPS (-8.8%)** | 0 / 0 |
| Desktop `1280×720`, unthrottled (1× CPU), 4 s | **50.54 FPS** (med 16.7 ms, p95 33.4 ms) | **46.12 FPS** (med 16.7 ms, p95 33.4 ms) | **-4.42 FPS (-8.7%)** | 0 / 0 |

---

## 3. Defects Found

### Defect D1 (Minor — Visual / Spec Mismatch): Dock 01 overflow walkers end on the opposite side of the crowd from the `+N` / `+N more` overflow label
- **Location:** `games/harbor-handoff/src/harborView.ts` lines 320–338 (`overflowLabels[i]` at `x + (portrait ? 62 : 76)`; overflow walker `end` at `side === 1 ? laneX : x - 56`).
- **Expected (Spec):** *"when the crowd is over 8 visible, end beside the overflow label and let the count change."*
- **Actual:** For Dock 01 (`i = 0`, `side = -1`), overflow walkers walk down the left lane (`laneX = x - 114` landscape / `x - 84` portrait) and terminate at `x - 56` in open sand on the **left** of the crowd, while `+N more` / `+N` sits on the **right** (`x + 76` / `x + 62`) — 118–132 canvas units away across the 4×2 crowd block. The walker disappears on the left as the overflow count increments on the right. (Docks 02 and 03 use `side = +1` and end directly beside `+N`.)
- **How to reproduce:**
  1. Seed `localStorage` with `shelter: 3` (`capacity: 14`), `shifts: 0`, `introSeen: false` on Market Pier (`firstTimetable()`), open `http://127.0.0.1:5180/harbor-handoff/`.
  2. Press `1` to board Dock 01's opener (`7` seats), wait past `t = 15 s` when Dock 01's ferry departs and the 12-person crowd walks in for the `t = 20 s` sailing (`t = 17.5 s–19.6 s`).
  3. Or run `node dist/verify8/agy/verify-dock0-and-landing.mjs` and inspect `dist/verify8/agy/frames/dock0-overflow-desktop-04.png`, `dock0-overflow-desktop-05.png`, and `dock0-overflow-portrait-04.png`.

### Defect D2 (Low — Latent Model Edge Case): `arrivalsAt()` spawns walkers mid-path or teleports passengers when shared-pool boarding frees shelter space mid-window
- **Location:** `games/harbor-handoff/src/arrivals.ts` lines 42–58.
- **Root cause:** `slots` and `spacing` are intentionally sized independently of `waiting` (see comment on line 44: *"Size the schedule independently of shared-pool boarding, which can free places mid-window"*), while `eligible = Math.min(joined[route] - queue[route], capacity - waiting, slots)` changes dynamically when a shared-pool ferry at another dock boards leftover passengers of the pooled route from this dock mid-window. When `waiting` drops by 1 and `eligible` increments from `k` to `k + 1`, passenger `i = k` enters the loop with `age = elapsed - opens - k * spacing - offset` already positive — appearing mid-path (`0 < age < 1200`) or jumping straight to `reached++` (`age >= 1200`) without walking.
- **Impact / Scope:** Not triggered in current generated Express Wharf timetables (because `timetable.ts` spawns 4-seat `triangle` ferries with `crowd === seats === 4 <= capacity`, so `sourceDockFor()` always boards from the ferry's own dock) nor in the static `WHARVES.express.sailings` fallback (where Dock 0's `seats=9, crowd=8` triangle ferry at `6–18 s` does not overlap a non-triangle Dock 1 window). However, it directly violates the no-mid-path-spawn invariant of the pure `arrivalsAt()` module if any timetable or rule change causes cross-dock borrowing during an open arrival window.
- **How to reproduce:** Run `node dist/verify8/agy/verify-sim.ts` (section `TARGETED HYPOTHESIS 1 TEST`). With `capacity = 8`, Dock 0 `triangle` (`at=0, leave=4000, seats=6, crowd=6` unboarded), Dock 1 `triangle` (`at=5800, leave=11500, seats=4, crowd=0` boarded immediately), and Dock 0 `circle` (`at=12000, crowd=8`):
  - `t = 6560`: walker `circle:2` first appears mid-path at `progress = 0.638`
  - `t = 7320`: walker `circle:3` first appears mid-path at `progress = 0.457`
  - `t = 8080`: walker `circle:4` first appears mid-path at `progress = 0.350`
  - `t = 8840`: walker `circle:5` first appears mid-path at `progress = 0.244`

### Defect D3 (Medium — Performance Regression under 4× CPU Throttling): 9%–12% lower frame rate than 0.5.2 package
- **Location:** `games/harbor-handoff/src/harborView.ts` (added `walkLayer` Graphics object cleared/drawn every frame, moved the 3 dock label `fillRoundedRect` draws from `drawBackdrop()` into per-frame `render()`, and draws early standing `person()` graphics + `queueLabel.setText()` updates earlier in each gap).
- **Measured impact (headless Chromium, 4× CPU throttling):**
  - Desktop `1280×720` (6 s, 3 trials): `31.71 FPS` (0.5.2) → `28.29 FPS` (0.5.3), **-10.8%**, p95 frame time `38.93 ms → 50.0 ms`.
  - Portrait `390×844` (6 s, 2 trials): `32.98 FPS` (0.5.2) → `29.09 FPS` (0.5.3), **-11.8%**, p95 frame time `33.4 ms → 50.0 ms`.
  - Desktop `1280×720` (15 s): `30.37 FPS` (0.5.2) → `27.04 FPS` (0.5.3, **-11.0%**; `>50 ms` frames `12 → 21`). Even with `reducedMotion: reduce` (0 walkers drawn), 0.5.3 measured `27.71 FPS` (**-8.8%** vs 0.5.2), indicating most of the overhead comes from per-frame `Graphics` layer / earlier crowd geometry rather than walker animation alone.
- **How to reproduce:** Extract `submission/harbor-handoff/harbor-handoff-v0.5.2.zip` to `dist/verify8/agy/v052/` and run `node dist/verify8/agy/verify-perf.mjs` and `node dist/verify8/agy/verify-perf-20s.mjs`.

---

## 4. What Was Not Tested
- **Real mobile devices / non-Chromium browsers:** All browser checks ran in headless Chromium on macOS via Playwright (software WebGL / SwiftShader), not on physical iOS Safari, Android Chrome, or Firefox. GPU-accelerated frame-rate delta on real hardware may be smaller than the 9–12% measured under headless SwiftShader + 4× CPU throttling.
- **Audible audio playback:** Verified byte-identical hashes of all `src/audio/*` files and mute toggle persistence/UI (`♪×`), but did not listen to rendered WebAudio output.
- **Physical touchscreen drag gestures:** Verified pointer/keyboard interaction logic parity (`input.ts` unchanged from 0.5.2) and keyboard dock selection during browser tests, but did not perform manual finger drag tests on a touch device.
- **Portal/site distribution builds (`build:site`, `build:portals`) and existing author test suites (`vitest` / `e2e/harbor-handoff.spec.ts`):** Verified `dist/local` served on port 5180 against `submission/harbor-handoff/harbor-handoff-v0.5.2.zip` using independent scripts only.
