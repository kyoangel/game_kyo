# Harbor Handoff 0.4.0 — Independent Verification Report (Round 4)

- **Commit verified:** `57fa7b7795cd7316e7c1f96e34d394a4137acdc8` (`HEAD`)
- **Specs:** [round4.md](file:///Users/kyolai/Projects/Personal/game-factory/docs/specs/harbor-handoff/round4.md) (sections 1–7) and Round 4 of [report.md](file:///Users/kyolai/Projects/Personal/game-factory/docs/specs/harbor-handoff/report.md)
- **Overall Verdict:** **PASS** (9/9 items pass; 1 low-severity partial-save edge case and 2 cosmetic visual notes, no blockers)

---

## Summary Table

| # | Area | Status | Max Severity | Key Result |
|---|---|---|---:|---|
| 1 | Generator, own bots, feel gates & termination | **PASS** | Info | 3,000/3,000 distinct & valid, 0 fallbacks, max gen 6.08 ms; forced-reject max 30.52 ms; 12/12 monotonic; 4,800/4,800 shelter-invariant |
| 2 | Fill cue (`CAN FILL`/`TOO LATE`/`TOO FEW`) & shelter | **PASS** | None | 0/2,400 cue mismatches (incl. Express shared pool); 0/160-shift capacity violations; priority trimming exact |
| 3 | Economy & 6-shift pacing | **PASS** | None | Total 2,410 stamps; pre-purchase effects match sim; 6-shift income 863 (planner) / 593 (blind); charged once |
| 4 | Medals, persistence & lobby card | **PASS** | None | All medal reach gates met on own 500-seed/wharf sample; reload-persistent, monotonic; lobby reads `gk:harbor-handoff:v1:best` |
| 5 | Save migration (0.1.0–0.3.x, v1/v0, corrupt/partial) | **PASS** | None | Full unit matrix + 8 browser legacy cases (`v1` & unversioned) + corrupt/partial saves pass; nothing lost or overstated |
| 6 | Full-ferry streak | **PASS** | None | Impossible ferries (time or crowd) neither break nor extend streak; fillable short breaks it; 0 errors over 100 generated shifts |
| 7 | Browser gameplay & controls | **PASS** | None | Gentle 15 s opener, first board in 1.69 s; full 101.4 s real-time click shift (108 pts); preview exact; tap/drag/touch/keys/pause/restart pass |
| 8 | Visual & layout screenshots (3 viewports, 2 fonts) | **PASS** | Cosmetic | 36/36 results layouts fit (0 scroll, 0 clip, >=12 px); cueSize 17; minor portrait chip seam kiss & 2-digit badge proximity |
| 9 | Code review (`git show HEAD`) & console cleanliness | **PASS** | Low | 0 console/page errors; 1 low-severity edge-case bug (`newTimetable` ignores `wharf` when `!introSeen`) |

---

## 1. Generator, Independent Bots & Section 7 Feel Gates — **PASS**

Evaluated on **independent seeds `200000–200499`** (500 seeds per wharf for `base`, `all-L1`, and `all-L3` = 3,000 generated timetables) using **independently implemented bots** (`blind-crowd`, `blind-near`, `soonest`, `planner`, `camper`) written directly from [round3.md](file:///Users/kyolai/Projects/Personal/game-factory/docs/specs/harbor-handoff/round3.md) and [round4.md](file:///Users/kyolai/Projects/Personal/game-factory/docs/specs/harbor-handoff/round4.md) (without importing `src/shiftBots.ts`).

### 500-Seed Sampling & Feel Gates (`200000–200499`)

| Wharf / Loadout | Distinct / Valid / Fallback | Attempts (mean / max) | Gen Time p50 / p95 / max (ms) | Ferries | Hopeless avg / max / early / minStay | Own-bot Planner / Blind deliv (min / med) | Own-bot Planner > Soonest (min / med) | Planner Full Share (med) | Beats Camper | Max Dock Share 20–45 / 45–70 / 70–100 s (clock \| shelter) |
|---|---|---|---|---|---:|---:|---:|---:|---:|---|
| Market / base | 500 / 500 / 0 | 2.74 / 20 | 1.55 / 3.03 / 6.08 | 17–19 | 6.71% / 2 (11.1%) / 1 / 3.30 s | 1.183x / 1.328x (500/500) | 500/500 (+1 / +13) | 0.579 (>=0.38) | 100.0% | 35.7 / 33.9 / 34.1% \| 36.2 / 34.6 / 34.2% |
| Market / all-L1 | 500 / 500 / 0 | 1.38 / 5 | 1.29 / 1.89 / 2.42 | 17–19 | 7.46% / 2 (11.1%) / 1 / 3.30 s | 1.188x / 1.319x (500/500) | 500/500 (+2 / +11) | 0.706 (>=0.48) | 100.0% | 37.7 / 34.5 / 34.1% \| 38.9 / 34.9 / 34.2% |
| Market / all-L3 | 500 / 500 / 0 | 1.04 / 2 | 0.96 / 1.06 / 1.37 | 18–20 | 8.68% / 2 (10.5%) / 1 / 3.30 s | 1.152x / 1.294x (500/500) | 500/500 (+1 / +7) | 0.895 (>=0.58) | 100.0% | 34.7 / 33.7 / 34.2% \| 34.7 / 33.7 / 34.2% |
| Express / base | 500 / 500 / 0 | 3.15 / 14 | 1.60 / 3.23 / 5.90 | 17–19 | 6.67% / 2 (11.1%) / 1 / 3.30 s | 1.176x / 1.331x (500/500) | 500/500 (+1 / +12) | 0.611 (>=0.38) | 100.0% | 40.4 / 52.0 / 41.0% \| 38.4 / 53.4 / 37.9% |
| Express / all-L1 | 500 / 500 / 0 | 1.39 / 6 | 1.26 / 1.81 / 2.39 | 17–19 | 7.37% / 2 (11.1%) / 1 / 3.30 s | 1.187x / 1.309x (500/500) | 500/500 (+1 / +10) | 0.722 (>=0.48) | 100.0% | 41.1 / 48.2 / 40.0% \| 40.7 / 47.9 / 37.4% |
| Express / all-L3 | 500 / 500 / 0 | 1.04 / 3 | 0.94 / 1.03 / 1.54 | 18–20 | 8.76% / 2 (10.5%) / 1 / 3.30 s | 1.141x* / 1.267x (499/500) | 500/500 (+2 / +7) | 0.895 (>=0.58) | 100.0% | 45.9 / 49.9 / 43.4% \| 45.9 / 49.9 / 43.4% |

*\*Info note:* On Express all-L3 seed `200418`, our independent bot measured `1.141x` (1-passenger tie-break variance in `blind-crowd` distance using `position` vs `visualPosition`); the built-in validator confirms `500/500 >= 1.15x` (min `107/93 = 1.1505x`).

- **Wave variety:** `70` distinct wave-type sequences in every cell; every post-opener slot (`1..7`) varied across `2` types (`pair`/`liner`).
- **Level monotonicity** (own `planner` bot, 200 independent seeds `220000–220199`): **12/12** line progressions strictly increased at every step:
  - Market (other=0): gangway `137 → 143 → 148.5 → 153`, boarding `137 → 144 → 150 → 154`, shelter `137 → 145 → 148 → 151`
  - Market (other=3): gangway `178 → 181 → 186 → 196`, boarding `165 → 177 → 184 → 196`, shelter `170 → 181 → 189 → 196`
  - Express (other=0): gangway `136 → 140 → 146 → 149`, boarding `136 → 142 → 145.5 → 147`, shelter `136 → 144 → 146 → 149`
  - Express (other=3): gangway `172 → 176 → 181 → 191`, boarding `163 → 173 → 180 → 191`, shelter `164 → 175 → 184 → 191`
- **Shelter invariance:** `4,800/4,800` comparisons identical (`0` diffs across 200 seeds `210000–210199` × 2 wharves × 4 `(gangway, boarding)` pairs × shelter `1..3` vs `0`).
- **Termination on total rejection:** Forced the last evaluated shelter (`shelter=1` in check order `[2, 3, 0, 1]`) to an unreachable band across 100 seeds/wharf (`240000–240099`). All 200/200 terminated cleanly at `attempts = 40` returning `fallback: true` and `WHARVES[wharf].sailings`:
  - Market: `p50 = 22.19 ms`, `p95 = 27.81 ms`, `max = 30.52 ms` (gate `< 100 ms`)
  - Express: `p50 = 20.22 ms`, `p95 = 25.79 ms`, `max = 28.03 ms` (gate `< 100 ms`)

---

## 2. Fill Cue & Shelter Capacity — **PASS**

- Tested `Shift.fillAt(dock)` across **2,400 seeded random states** spanning both Market Pier and Express Wharf (with shared `triangle` pool across Docks 0–1), 4 loadouts (`0/0/0`, `1/2/1`, `2/1/2`, `3/3/3`), and 5 gangway states (connected mid-boarding, parked, connected elsewhere, mid-slide away, mid-slide toward) around tick boundaries:
  - State mix: `canFill = 325`, `tooFew = 415`, `tooLate = 1,660`.
  - `canFill` vs actual immediate-move simulation: **0 / 2,400 mismatches**.
  - `canBoard` vs actual simulation: **0 / 2,400 mismatches**.
  - Priority check (`TOO LATE` outranks `TOO FEW`): **0** cases of `tooFew` with insufficient time; **0** cases of `tooLate` where infinite crowd would have filled.
- **Shelter capacity & priority:**
  - Across **160 full generated shifts** (2 wharves × 4 shelter levels × 20 seeds), checked at every 20 ms tick: **0 capacity violations** (`sum(queue) <= capacity`).
  - Arriving route priority: with `5 circle + 3 square` waiting at cap `8` and `6 triangle` arriving, queue became `{ triangle: 6, circle: 2, square: 0 }` (total `8`).
  - Crowd count vs display verified live in browser (`waiting: [7, 4, 14]` rendered 8 figures + `"+6 more"` on landscape, 7 standing + 1 crossing + `"+5"` on portrait for 13 waiting).

---

## 3. Economy — **PASS**

- **Prices & total:** Gangway `90 / 210 / 360` (660), Boarding `140 / 300 / 480` (920), Shelter `110 / 240 / 400` (750), Express Wharf `80` → **Total = 2,410 stamps** (matches spec and `1,800–2,600` range).
- **Pre-purchase descriptions match simulation:** Verified `describeUpgradeCards` at levels `0..3` against live `Shift` fields (`slideMs`, `boardMs`, `lanes`, `capacity`) — **0 mismatches**:
  - L0: `"Slide 0.56 s → 0.43 s"` (90), `"1 → 2 lanes, 0.76 s → 0.66 s"` (140), `"Holds 8 → 10 per dock · fills 10-seat ferries"` (110), `"Shared ▲ queue · 4-seat express ferries"` (80)
  - L1: `"Slide 0.43 s → 0.30 s"` (210), `"2 lanes, 0.66 s → 0.58 s"` (300), `"Holds 10 → 12 per dock · fills 12-seat ferries"` (240)
  - L2: `"Slide 0.30 s → 0.20 s"` (360), `"2 lanes, 0.58 s → 0.50 s"` (480), `"Holds 12 → 14 per dock · fills 14-seat ferries"` (400)
  - L3: `"Slide 0.20 s"`, `"2 lanes, 0.50 s/person"`, `"Holds 14 per dock · fills 14-seat ferries"` (Max, `cost: null`)
- **6-shift income vs total (2,410):**
  - Planner player: earned **863 stamps** (`35.8%` of total) across 6 shifts (`+112, +149, +136, +146, +169, +151`), ending with Express unlocked, Gangway L2, Boarding L1, Shelter L1, and `233` stamps unspent.
  - Casual (`blind-crowd`) player: earned **593 stamps** (`24.6%` of total), ending with Express unlocked, all-L1, and `173` stamps unspent.
- **Charged exactly once:** Full drain `2,410 → 0` stamps across all 10 purchases with over-max, repeat-Express, and under-balance (`cost - 1`) guards: **0 errors**; verified live in browser shop (`-110`, `-90`, `-80` deducted once each).

---

## 4. Medals, Persistence & Lobby Card — **PASS**

### Medal Reach Rates (500 independent seeds `200000–200499`, own bots at 400 ms)

| Wharf | Targets (B / S / G) | Base blind-crowd Bronze (>=85%) | Base blind-crowd Silver (<=15%) | Base Planner Silver (>=85%) | Base Planner Gold (5–25%) | All-L1 Planner Gold (>=60%) |
|---|---:|---:|---:|---:|---:|---:|
| Market Pier | 92 / 104 / 144 | 93.6% | 6.2% | 100.0% | 21.2% | 98.2% |
| Express Wharf | 89 / 101 / 143 | 96.2% | 2.6% | 100.0% | 20.0% | 98.0% |

- **Persistence & monotonicity:** Express shift scoring `133` (`silver`) persisted across full page reload (`records.express = { score: 133, medal: 'silver' }`, levels and stamps intact). Subsequent `0`-point AFK shift kept `score: 133, medal: 'silver'`. Unit test also confirmed a `91`-point Market shift (below 0.4.0 Bronze `92`) keeps a migrated `bronze` medal from `89` while updating score to `91`.
- **Lobby card:** Shift completion updates both `gk:harbor-handoff:v1:best` and `gk:harbor-handoff:best` (`108` in real-time shift, `133` in Express shift). Loaded `dist/site` lobby on port `5183` with `gk:harbor-handoff:v1:best = 133` and confirmed the Harbor Handoff card unhid and displayed `"Best · 133"`.

---

## 5. Save Migration — **PASS**

- **Unit matrix** (`fastSlide` ∈ `{false, true}` × `expressWharf` ∈ `{false, true}` × `oldBest` ∈ `{0, 89, 140, 142}` + round-trip idempotency + lower/higher subsequent shifts + corrupt non-object values + malformed fields): **0 failures**.
- **Browser `localStorage` verification** across **both `v1` keys** (`gk:harbor-handoff:v1:harbor-progress`, `gk:harbor-handoff:v1:best`) and **unversioned keys** (`gk:harbor-handoff:harbor-progress`, `gk:harbor-handoff:best`):
  - `fastSlide: true` migrated to `levels.gangway = 2` without charging stamps.
  - `expressWharf: false`: `oldBest = 0 → none`, `89 → Market bronze (89)`, `140 → Market gold (140)`, `142 → Market gold (142)` (judged against 0.3.x targets `85/105/140`, so medals are never lost and scores are never overstated).
  - `expressWharf: true` with `oldBest = 142`: per-wharf records stayed empty (`0 / none`), `allTimeBest = 142`, and results UI displayed `"All-time best 142"`.
  - Corrupt progress JSON (`"{not valid json!!!"`) + valid `v1:best = 140` recovered Market `{ score: 140, medal: 'gold' }` without crashing.
  - Partial save with mixed valid/invalid fields (`stamps: 155, shifts: "bad", gangway: 2, boarding: "bad", shelter: 99, express.score: -10, express.medal: "bad"`) preserved every valid field and reset only malformed fields individually.

---

## 6. Full-Ferry Streak — **PASS**

- Targeted sequence (`fillable full → time-impossible short → crowd-impossible short → fillable full → fillable 1-short`): `fullStreak` progressed `[1, 1, 1, 2, 0]` (**0 errors**).
- Verified across **100 full generated shifts** containing **419 impossible ferries**: **0 streak transition errors**.
- Shared-pool mid-stay rescue edge case (arrives crowd-impossible, later paired arrival fills it): awards `+5` full-ferry bonus (`fullFerries = 1`) without altering arrival-based `fullStreak` (`0`), matching the spec wording ("neither breaks nor extends").

---

## 7. Browser Gameplay & Controls — **PASS**

- **Gentle first shift:** Fresh profile opens on `Market Pier`, `seed = 0`, `attempts = 0`, `fallback = false`, `hint = true`, opener `leave = 15,000 ms` (`7` seats). First passenger boarded at **1,689 ms wall time** (`1,520 ms` shift elapsed, well inside 20 s) and dismissed the hint.
- **Full real-time shift by clicks (no `advance()`):** Played 100 s in real wall time (`101.4 s` including 1 s finish beat, `15` dock clicks):
  - Final state: `elapsed = 100,000 ms`, `78 passengers + 6 full ferries × 5 = 108 points` (`Silver medal`), `+108 stamps`, `gk:harbor-handoff:v1:best = 108`, **0 console/page errors**.
- **Preview = next shift:**
  - Direct `Next shift`: started exact `seed` (`3075440449`) and `sailings` (`18` ferries) shown on results.
  - After Shelter L1 purchase (`-110` stamps): same `seed` AND identical `sailings`.
  - After Gangway L1 purchase (`-90` stamps): same `seed` (`3202970986`), regenerated `sailings`, and `Next shift` launched that exact regenerated table.
  - After Express Wharf unlock (`-80` stamps) and Market ↔ Express toggling: same `seed` (`419631650`), wharf-specific preview updated, and `Next shift` started Express with the exact preview sailings.
- **Controls:** Mouse tap on dock column, mouse drag of handle (unconnected while lifted, snaps on release), mobile touch tap + real CDP `Input.dispatchTouchEvent` touch drag at `390×844`, keyboard `1`–`3`, Pause via `Escape` and HUD button (froze `elapsed` over 400 ms wall wait), Resume, and Restart (preserved exact `seed = 209999` and `sailings`, reset `elapsed`, `delivered`, `score`).

---

## 8. Visual & Layout Screenshots — **PASS** (Minor Cosmetic Notes)

- **Programmatic results fit check:** **36/36 PASS** across `1280×720`, `390×844`, and `844×390` × (`new`, `mid` with `allTimeBest`, `max`) × (Express locked/unlocked) × (`normal` font and `Verdana` forced):
  - `scrollHeight - clientHeight = 0`, `scrollWidth - clientWidth = 0`, `childClip = 0`, `fitsViewport = true`, `Next shift` visible in all 36/36 cases, `minFontSize = 12.0 px` in all 36/36 cases.
  - Tightest case (`844×390`, `mid`, Express open + `All-time best 142`, Verdana): dialog rendered at `780×361` inside `844×390` with `0` scroll.
- **In-game cue size:** `cueSize = 17` canvas units across all tested states (`>= 17` required).
- **Direct visual inspection of captured PNGs** (`1280×720`, `390×844`, `844×390`):
  - **Play (Market & Express, base & max):** Opener hint, all three cue chips (`✓ CAN FILL`, `× TOO FEW`, `× TOO LATE`) with distinct shapes/words/colors/rings, wider 2-lane gangway with center divider and alternating walkers, `SHARED ▲` pier lane, `DEPARTURE RUSH` banner, `FULL` badge, `Missed` stamp, 14-seat liner dots inside hull, and `+6 more` / `+5` overflow labels all render cleanly with no clipping or scroll.
  - **Results (`new`, `mid`, `max`, normal & Verdana):** Clean two-column desktop/landscape and single-column portrait layouts, clear level pips, pre-purchase effects, `Affordable`/`Need N more`/`Max` pills, wharf records, and visible `Next shift` button.
  - **Cosmetic notes (Severity: Cosmetic, non-blocking):**
    1. On portrait `390×844` play, adjacent dark-teal `Next ...` forecast chip backgrounds slightly touch at the dock-column seam when neighboring docks both show double-digit seat/second counts (text itself remains well separated and legible).
    2. When a dock's waiting count is 2 digits (`13 waiting`, `14 waiting`), the route badge border barely touches the leading `1` because `badgeOffset` assumes single-digit text width (still legible).

---

## 9. Code Review (`git show HEAD`) & Console Errors — **PASS** (1 Low-Severity Edge Case)

- **Console & page errors:** **0** across all real browser tests (real-time 100 s shift, core preview/shop/migration/lobby suite, CDP touch test, and 36-layout screenshot run).
- **Real bug finding (Severity: Low — partial/corrupt save edge case only):**
  - [PlayScene.ts:109–111](file:///Users/kyolai/Projects/Personal/game-factory/games/harbor-handoff/src/PlayScene.ts#L109-L111):
    ```ts
    private newTimetable(wharf: Wharf): Timetable {
      return this.progress.introSeen ? generateTimetable(wharf, this.newSeed(), this.progress.levels) : firstTimetable();
    }
    ```
    `firstTimetable()` always returns `WHARVES.market.sailings`. If a partial or corrupted save retains `expressWharf: true` while losing `introSeen`, `create()` calls `startShift('express')` which runs Market Pier's sailings under Express Wharf's shared-pool rules and targets (not reachable in normal play because buying Express requires 80 stamps, which requires boarding and setting `introSeen = true`). Fix: guard with `wharf === 'market' && !this.progress.introSeen`.
- No other real bugs found in `git show HEAD`.
