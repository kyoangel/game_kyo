# Harbor Handoff 0.5.0 — Independent Round 5 Verification

- **Commit verified:** `91aa6df` (`HEAD`, Harbor Handoff `0.5.0`)
- **Reference baseline:** `3b66c01` (`0.4.0`)
- **Spec:** `docs/specs/harbor-handoff/round5.md` and the Round 5 section of `docs/specs/harbor-handoff/report.md`
- **Method:** Independent Node/TypeScript verification scripts (with independently implemented blind, casual, and clock-reader bots), Playwright Chromium browser runs against `dist/local` (`:5180`) and HEAD-rendered lobby (`:5185`), visual inspection of captured screenshots, and line-by-line review of `git show HEAD`. Fake dates overrode `Date.now` only.

---

## Summary Table

| # | Area | Status | Severity | Key Numbers / Notes |
| --- | --- | --- | --- | --- |
| 1 | Daily determinism | **PASS** | — | 400/400 distinct tables from 2026-12-16, 0 fallbacks, 0 repeat/wharf mismatches, planner vs own blind bots min **+18.42%** / median **+31.51%** delivered |
| 2 | Daily payment & isolation | **PASS** | — | First run pays score, practice pays 0 & raises best/medal, quit/restart ignored, midnight start/finish split works, inside & beyond 14-day rewind pays 0, 2 reloads intact, regular/lobby best & upgrades untouched |
| 3 | Missions & streak rule | **PASS** | — | 400/400 dates have 3 distinct kinds, all 9 pool entries appear by day 9, accumulation across normal/daily/practice, 0 double-pays under adversarial replays/reloads/clock jumps, impossible ferries preserve streak |
| 4 | Mission difficulty (own bots) | **PASS** | Info | 200 dates, base loadout: Clock reader (400 ms) **median 2 / p90 2** (max 3, 0/200 unfinished); Casual soonest (700 ms) **median 4 / p90 ∞** (46/200 >20 shifts on hard `score 130` & `4-streak`) |
| 5 | Platinum reach & UI | **PASS** | — | Seeds `300000–300499` (500/wharf/level): Market `0.0% / 42.2% / 99.2% / 100.0%`; Express `0.0% / 43.8% / 99.8% / 100.0%`. Verified in HUD, results pill, records, history (`◆`), and lobby card |
| 6 | Saves & timetable parity | **PASS** | Low* | 0.4.0 & 0.3.x (locked/unlocked, best 0/89/140/170) + unversioned keys preserve all fields, promote 170 → Platinum, never lower medals; `generateTimetable` **1,200/1,200** identical to `3b66c01` (*corrupt array `missions` edge case noted in §10) |
| 7 | Browser gameplay & controls | **PASS** | — | New player 15 s opener, no panel, boards in 1.43 s; real-time 102.06 s Daily by 25 clicks (165 pts Platinum); Next shift === preview; Enter on board; tap, drag, touch, keys 1–3, pause, Restart, mute |
| 8 | Visual & layout audit | **PASS** | — | 36/36 dialog states (1280×720, 390×844, 844×390; normal & Verdana; board/results/new/maxed + legacy all-time best): **0** scroll/clipping/overlap, min text **12 px**, min button **44 px**, portrait chip gaps **6.50–18.42 CSS px** (≥ 6 px), Express Dock 2 3-icon gap **5.78 CSS px** |
| 9 | Lobby card & parity | **PASS** | Low* | HEAD `site/src/render.ts`: Harbor shows `Best · 172 · Platinum`, stale/legacy/corrupt fall back safely; all 8 other cards (5 native + 3 legacy) byte-identical to `3b66c01` (*on-disk `dist/site/` is stale from Dec 15 21:29 and needs rebuild before deploy) |
| 10 | Code review & console | **PASS** | Low | **0** console errors, **0** page errors across all runs; 2 low-severity edge cases found in `git show HEAD` (no P0/P1/P2 bugs) |

---

## Detailed Results

### 1. Daily Determinism — PASS
- Tested **400 consecutive UTC dates** starting `2026-12-16` (`2026-12-16` through `2028-01-19`).
- **Determinism & uniqueness:** `400/400` distinct `sailings` tables, `0` fallbacks, `0` mismatches on repeated `dailyShift(date)` calls.
- **Wharf alternation:** `0` mismatches (`2026-12-16` odd UTC day `20803` → `express`, `2026-12-17` even UTC day `20804` → `market`, strictly alternating).
- **Loadout independence:** `dailyShift(date)` always uses `STANDARD_CREW` (`1/1/1`), and `finishShift` preserved owned upgrade levels across all 400 varying owned-upgrade profiles.
- **Planner vs independent blind bots at standard crew:** Using independently implemented `blind-crowd` and `blind-near` bots (400 ms reaction, fixed 20 ms tick step), both the repo planner and our independent clock-reader bot achieved **+18.42% min** and **+31.51% median** more passengers delivered than the stronger blind bot (requirement: ≥ 15%).

### 2. Daily Payment & Isolation — PASS
- Verified in both unit simulation and live Chromium against `dist/local`:
  - **First run:** pays `shiftStamps = score` and records `{ score, medal }` in `history[dailyDate].daily`.
  - **Practice:** subsequent runs on the same date set `practice = true`, pay `0` shift stamps, and raise the date's best score/medal (e.g. `105 silver → 160 platinum`) while never lowering it on weaker replays (`90` keeps `160 platinum`).
  - **Non-completions:** Pause → Restart and reloading mid-shift do not increment `shifts`, do not mark the daily paid, and do not write daily history.
  - **UTC midnight crossover:** Starting `2026-12-16` at `23:59:30Z` and finishing at `2026-12-17T00:00:30Z` paid and recorded `2026-12-16` (`Daily complete · Dec 16`), left `2026-12-17` unpaid (`Daily Shift` button still active), did not satisfy `2026-12-17`'s `Complete the Daily Shift` mission, and credited `2026-12-17`'s deliver/fill/silver/score/streak mission counters.
  - **Next day & clock rewind:** `2026-12-17` paid normally on first run. Moving clock back inside the 14-day history treated already-paid dates as practice (`0` stamps, can raise best). Moving clock back beyond a full 14-day history (`2026-12-16` after `2026-12-17..30`, and `2026-11-01`) paid `0` shift stamps and `0` mission stamps across 3 repeated attempts and kept history capped at 14 dates.
  - **Reload persistence & isolation:** Survived two full reloads; daily and practice shifts never modified `records.market`, `records.express`, `allTimeBest`, `gk:harbor-handoff:v1:best`, `expressWharf`, or owned `levels`.

### 3. Missions — PASS
- Tested across **400 dates** from `2026-12-16`:
  - Deterministic draw on repeat (`400/400`), rewards always `[30, 50, 80]`, strictly 3 distinct mission kinds per date (`400/400`).
  - All 9 pool entries appeared within **9 dates**. Over 400 dates: `0:daily` (133), `0:deliver` (132), `0:fill` (135), `1:deliver` (116), `1:fill` (106), `1:silver` (178), `2:fill` (47), `2:score` (145), `2:streak` (208).
- **Accumulation & single payment:** Normal, daily, and practice shifts accumulated toward the finish date's missions (paying exactly `30 + 50 + 80 = 160` total stamps). Unfinished shifts were ignored. Next day reset progress cleanly.
- **Double-pay adversarial attempts:** Tested 5× replay of normal & practice with JSON round-trip reloads between each, partial progress + reload + finish + reload + replay, advancing 5 days and rewinding, advancing 15 days (evicting the original date) and rewinding, gap-day eviction + rewind, and cross-midnight daily completion. **0 double payments** achieved.
- **Streak rule with impossible ferries:** Authored timetable containing fillable full → impossible (TOO LATE) → impossible (TOO FEW, exceeds base shelter 8) → fillable full → fillable missed → fillable full verified `fullStreak` progressed `1 → 1 → 1 → 2 → 0 → 1` and `bestStreak` stayed `2`.

### 4. Difficulty with Independent Bots — PASS (Info)
- Simulated **200 consecutive dates** from `2026-12-16`, starting each day with the standard-crew Daily Shift followed by generated base-loadout Market Pier shifts (capped at 20 shifts/day):
  - **Independent clock reader (400 ms reaction, fillable-first then soonest):** **median 2**, **p90 2**, max 3, `0/200` unfinished (distribution: 1 shift = 52, 2 shifts = 130, 3 shifts = 18). Meets the Round 5 calibration gate (median 2–3, p90 ≤ 4).
  - **Independent casual player (700 ms reaction, soonest boardable ferry):** **median 4**, **p90 ∞**, `46/200` unfinished within 20 shifts (distribution: 1 = 14, 2 = 31, 3 = 49, 4 = 22, 5–20 = 38, >20 = 46). Breakdown by hard mission: `2:fill` (22 ferries) finished `26/26` (median 4 / p90 5); `2:streak` (4 in a row) had `14/100` unfinished (median 4 / p90 ∞); `2:score` (130 in one shift) had `32/74` unfinished (median 3 / p90 ∞). Expected for a slow non-clock-reader at base upgrades against the hard (+80) tier; no spec failure.

### 5. Platinum — PASS
- Measured over **500 seeds (`300000–300499`)** per wharf and uniform upgrade level (both repo planner and our independent clock-reader at 400 ms produced identical counts):

| Wharf | Target | Base (L0) | All-L1 | All-L2 | All-L3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 161 | `0/500 (0.0%)` | `211/500 (42.2%)` | `496/500 (99.2%)` | `500/500 (100.0%)` |
| Express Wharf | 157 | `0/500 (0.0%)` | `219/500 (43.8%)` | `499/500 (99.8%)` | `500/500 (100.0%)` |

- Gates met: base ≤ 1% (`0.0%` both wharves) and all-L1 in 30–50% (`42.2%` / `43.8%`). Boundary checks: Market `160 → gold`, `161 → platinum`; Express `156 → gold`, `157 → platinum`.
- Verified live in Chromium across all 5 surfaces: HUD goal ladder (`◆ PLATINUM MEDAL` + 4-pip bar), results pill (`◆ Platinum medal` with double border), wharf records (`◆ Platinum · Best ...`), 7-day history (`◆ 162`), and lobby card (`Best · 172 · Platinum`). Visually distinct from Silver by symbol (`◆`), double pill border, and color.

### 6. Saves & Timetable Parity — PASS
- **0.3.x saves (both Express locked & unlocked, unversioned keys `gk:harbor-handoff:harbor-progress` & `gk:harbor-handoff:best`):** Tested `best` = `0 / 89 / 140 / 170` in unit tests and live Chromium:
  - Express locked: Market inherits score and medals `none / bronze / gold / platinum` (preserving 0.3.x 85/105/140 medals so `89` stays Bronze and `140` stays Gold, while `170` promotes to Platinum); `fastSlide: true` migrates to `gangway: 2`; `best-medal` publishes `{ score, label }` matching the migrated medal.
  - Express unlocked: `allTimeBest` inherits `oldBest`, wharf records remain `0`, and `best-medal` publishes empty label (`""`) so lobby shows `Best · 170` with no unattributed medal.
- **0.4.0 saves:** `market: { score: 170, medal: 'gold' }` promoted to `'platinum'`; `express: { score: 140, medal: 'gold' }` and `market: { score: 89, medal: 'bronze' }` preserved without lowering; stamps, shifts, levels, and records preserved.
- **Corrupt/partial history:** Invalid dates (`2026-02-30`, `not-a-date`) and invalid daily scores (`-5`, `12.5`, `'bad'`) ignored cleanly; valid `score: 0` daily preserved; partial missions (`{ deliver: 75, fill: 'corrupt', score: -1 }`) recovered `{ deliver: 75, fill: 0, ... }`; >14 entries trimmed to the 14 most recent. (One low-severity edge case on array `missions` noted in §10.)
- **`generateTimetable` parity vs `3b66c01`:** Checked **200 seeds (`0–199`) × 2 wharves × 3 loadouts (`0/0/0`, `1/1/1`, `3/2/3`) = 1,200 tables**. **1,200/1,200 identical**, `0` mismatches.

### 7. Browser Gameplay & Controls — PASS
- **Brand-new player:** Booted directly into Market Pier with `0` open dialogs, `15,000 ms` opener, single `Tap a dock or drag` hint; clicked Dock 01 in real time and boarded first passenger in **1.43 s** (< 20 s), dismissing hint.
- **Real-time Daily Shift by mouse clicks:** From `Today at the harbor` board on `2026-12-16`, clicked `Daily Shift` and played a full shift purely in real wall-clock time (**102.06 s**, `0` calls to `advance()`), issuing **25 mouse clicks** on docks. Finished naturally into `Daily complete · Dec 16` with **95 delivered, 14 full ferries, 165 points (Platinum), `+165 stamps · +110 mission · 325 to spend`**, leaving regular records (`market: 115`, `express: 0`) untouched.
- **Preview fidelity:** `Next shift` started the exact previewed `seed` and `sailings`.
- **Board Enter key:** Pressing `Enter` launched `Daily Shift` when unpaid and `Regular shift` when paid (verified initial focus on each).
- **All controls verified:** Mouse tap, mouse drag (handle drag + snap), touch tap & touch pointer drag (`390×844` mobile context), keys `1–3`, `Escape` and button Pause/Resume (clock frozen while paused), Pause → Restart (same timetable, `shifts` unchanged), and Mute toggle persisting across reload.

### 8. Screenshots & Visual Layout Audit — PASS
- Captured and **visually inspected** screenshots across `1280×720`, `390×844`, and `844×390` in both the normal font and forced `Verdana, sans-serif`:
  - Board: unpaid (`board_unpaid`), paid + full 7-day strip with all medal tiers including Platinum (`board_paid_fullweek`).
  - Playfield: new-player opener (`1280×720`, `390×844`), daily play HUD (`DAILY · DEC 16` in tagline and bottom HUD), Platinum HUD (`◆ PLATINUM MEDAL`, `174 pts`), Express portrait spacing (`390×844`, seed 18 @ `34.42 s`).
  - Results: normal/new save, daily complete with newly completed missions, daily practice on maxed save, normal on maxed save, plus legacy `All-time best 170` save with Verdana.
  - Lobby: Harbor card showing `Best · 192 · Platinum`.
- **Measured metrics across all 39 dialog viewport/font checks:** `overflowX = 0`, `overflowY = 0`, `clipped = 0`, `minText = 12 px` (≥ 12 px), `minBtnH ≥ 44 px` (≥ 44 px).
- **Portrait canvas spacing (`390×844`, Express seed 18 @ `34.42 s`):**
  - Dock 2 (`14 waiting`, 3 route icons `▲ ● ■`): icon-to-text gap = **5.78 CSS px**, clearly separated visually.
  - Neighboring `Next` chips (`Next ▲ · 4 seats · 1s`, `Next ● · 10 seats · 13s`, `Next ■ · 6 seats · 25s`): gaps = **8.31 CSS px** and **6.50 CSS px** (both ≥ 6 CSS px).
  - Neighboring fill cues (`✓ CAN FILL 0/7`, `× TOO LATE 0/11`): gap = **18.42 CSS px** (≥ 6 CSS px).

### 9. Lobby — PASS (with build-freshness note)
- Rendered lobby HTML from HEAD `site/src/render.ts` vs commit `3b66c01`:
  - **Card parity:** All **8 other cards** (5 native: `dodge-drop`, `chrono-blade`, `chrono-rush`, `neon-rush-stages`, `puffback`; 3 legacy) are **byte-for-byte identical** to `3b66c01`. Only `harbor-handoff` changed, adding `data-best-label-key="gk:harbor-handoff:v1:best-medal"`.
  - **Live Chromium checks on HEAD lobby (`:5185`):**
    - Matching score + Platinum: `Best · 172 · Platinum` (`zh-TW`: `最高分 · 172 · Platinum`); Dodge Drop unaffected (`Best time · 1:35`).
    - Mismatched/stale `best-medal` (`best=180`, medal score `172`): shows `Best · 180` (no medal).
    - Legacy unattributed (`gk:harbor-handoff:best=170`, empty label): shows `Best · 170`.
    - Corrupt JSON in `best-medal`: falls back cleanly to `Best · 170` with zero console errors.
- **Note (Low / operational):** The pre-existing untracked `dist/site/` directory on disk is stale (timestamp `Dec 15 21:29`, `dist/site/index.html` lacks `data-best-label-key`, `dist/site/harbor-handoff/index.html` references `v=0.2.0`). Run the site build before deploying `dist/site/`.

### 10. Code Review (`git show HEAD`) & Console Errors — PASS (2 Low findings)
- **Console / runtime errors:** **0** `console.error` and **0** `pageerror` events across all Playwright suites.
- **Real bugs / edge cases found in `git show HEAD`:**
  1. **Low — Corrupt array or unknown-key object in `history[date].missions` creates a zeroed entry** ([progress.ts](file:///Users/kyolai/Projects/Personal/game-factory/games/harbor-handoff/src/progress.ts#L32-L34), [progress.ts](file:///Users/kyolai/Projects/Personal/game-factory/games/harbor-handoff/src/progress.ts#L75-L79)): `fields(value)` accepts arrays (`typeof [] === 'object'`), and `readHistory` checks `Object.keys(missions).length` without verifying that any key is a valid `MissionKind`. A corrupt save like `{ history: { "2026-12-16": { missions: ["bad"] } } }` produces a zeroed `missions` record and consumes one of the 14 history slots (14 corrupt entries could prematurely trigger `isExpired` on legitimate older dates).
  2. **Low — Board UI still shows `0/N · +R` mission rewards when the system clock is moved back past a full 14-day history** ([panels.ts](file:///Users/kyolai/Projects/Personal/game-factory/games/harbor-handoff/src/panels.ts#L145), [panels.ts](file:///Users/kyolai/Projects/Personal/game-factory/games/harbor-handoff/src/panels.ts#L153-L168)): `showBoard` correctly labels the Daily Shift as `Practice` via `isPaid` (which checks `isExpired`), and `finishShift` correctly pays `0` mission stamps on expired dates, so there is no payout exploit; however, `missionList` still displays `0/target · +reward` under `Daily missions · pay stamps once` without indicating that missions are inactive on an expired date.

---

## Verdict

**PASS** — Harbor Handoff `0.5.0` (`91aa6df`) meets all Round 5 functional, balance, migration, layout, lobby, and zero-error requirements. Only two low-severity edge cases (corrupt array `missions` parsing; expired-date mission copy on the board) and a stale untracked `dist/site/` directory were observed; none block release (rebuild `dist/site/` before deploying the site).
