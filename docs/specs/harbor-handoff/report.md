# Harbor Handoff prototype report

2026-12-15 · [Prototype brief](prototype.md) · [Source concept](../game-design/new-concepts-2026-12-15.md)

## Implemented

| Brief | Prototype |
| --- | --- |
| Phaser 3 scaffold | Created `games/harbor-handoff` with `npm run new-game -- harbor-handoff`. Uses game-kit for boot, the gameplay session, versioned saves, synthesized sound and lobby navigation. |
| One gangway, three docks | Drag the yellow handle with one finger or the mouse. The gangway snaps to a dock on release, and the matching symbol-and-color queue streams aboard while it is connected and seats are available. Moving the gangway cancels a passenger’s unfinished crossing. Boats depart on their own clocks, and anyone left behind waits for a matching sailing. Keys 1–3 also move the gangway. |
| First screen | Opens directly on Market Pier with one triangle ferry and its matching crowd. The handle is highlighted, the target dock is marked, and “Drag to board” stays until the first passenger boards. The first passenger triggers a ticket stamp and a synthesized bell. The tutorial flag survives reloads. |
| Shift and results | A shift lasts 100 seconds. The departure rush begins at 80 seconds. The results card shows passengers delivered and stamps earned, previews the next shift, and starts it with one press of **Next shift**. |
| Progression | One stamp per delivered passenger. **Faster gangway** costs eight stamps and cuts adjacent-dock travel from about 560 ms to 320 ms at the simulation’s tick rate. **Two-lane boarding** and **Bigger shelter** are listed as Coming soon. **Express Wharf** costs 14 stamps and unlocks twin triangle docks with four seats on the express ferry. Both purchases and the balance persist. |
| Art and interface | Paper-cut harbor with teal water, coral roofs, bold route symbols, a yellow gangway and per-ferry departure clocks. The original SVG cover foregrounds the single gangway and a ferry’s countdown. The game UI is English, assets use relative paths, and all sounds are synthesized. |
| Standard controls | Pause, resume, restart, back to lobby and a persisted sound toggle. Portrait and landscape layouts resize during a run, including while paused. Progress uses game-kit’s versioned store. |

The game is registered for the site only. The existing site generator automatically adds Harbor Handoff to the lobby’s native-game section under Action when the site is next built. This was verified by rendering the lobby in memory. The lobby source and the other games were left untouched.

## Build size and first screen

Production site build from `PLATFORM=site npm run build -w @gf-game/harbor-handoff`. Values are bytes. Gzip total is the sum of each file compressed individually at Node’s default gzip level.

| Artifact | Raw | Gzip |
| --- | ---: | ---: |
| Production JavaScript | 1,548,407 | 361,500 |
| Production CSS, HTML and cover | 6,986 | 2,668 |
| **Total site dist** | **1,555,393** | **364,168** |
| Total local test dist, including test hooks | 1,557,815 | 365,062 |

First playable screen was measured from navigation start to the `harbor-first-screen` mark, which follows two animation-frame callbacks after the playfield and controls are initialized. Each sample used a new headless Chromium process with request interception serving the production build from disk. The measurements include Phaser boot and rendering on this machine. Actual network transfer and physical phone performance are unmeasured.

| Viewport | Cold loads | Median | Range |
| --- | ---: | ---: | ---: |
| 800 × 450 | 5 | 509 ms | 433–564 ms |
| 360 × 640, touch emulation | 5 | 490 ms | 452–538 ms |

## Verification

- Added five simulation tests for boarding, countdown/departure, mismatched and missed passengers, slide speed and the departure rush, and four progression tests for earning, spending, unlocking and corrupt saves. First run failed before the modules were implemented. All nine pass.
- `npm run typecheck && npm test && npm run test:smoke` ran. Typecheck passed and Vitest passed all 1,307 tests across 159 files. The smoke command built all six local games, then Playwright’s web server failed with `listen EPERM` on port 5180.
- The new Playwright spec is registered in `test:smoke`. All 85 smoke tests passed in a temporary fallback harness that served the same built assets through Playwright request interception, with a fresh single-process Chromium instance per test. The new Harbor scenarios cover mouse and touch boarding, shift completion via the clock hook, results, both purchases, persistence, pause and restart across rotation, and lobby navigation.

## Known issues and limits

- Each wharf has one authored 100-second timetable. Stamps come from delivered passengers when a shift completes. Timetable variety, the two Coming soon upgrades and portal integration are outside this prototype.
- Landscape and portrait use fixed logical aspect ratios, with letterboxing on other ratios. Touch, rotation and first-screen timing were checked in Chromium emulation. Physical devices, browser-specific audio feel and whether cold players understand the rule in three seconds still need a playtest.
- Work is on `master`. The sandbox blocked creating `.git/index.lock`, so the changes remain uncommitted. Nothing was pushed, staged for deployment or deployed.

## Tuning round 1

2026-12-15 · Addresses findings from [verify-local.md](verify-local.md) (§8 and Top 5 Improvement Suggestions). All simulation and economy constants now live in one `TUNING` config object (`games/harbor-handoff/src/tuning.ts`).

### New tuning numbers

| Parameter | Before | Round 1 | Notes |
| --- | ---: | ---: | --- |
| Shift duration (`runMs`) | 100,000 ms | 100,000 ms | Unchanged; Departure Rush starts at `80,000 ms`. |
| Boarding pace (`boardMs`) | 320 ms/person | 760 ms/person | 38 simulation ticks (`tickMs = 20 ms`); creates real triage tension. |
| Adjacent slide (`baseSlideMs` / `fastSlideMs`) | 560 ms / 310 ms | 560 ms / 300 ms | Faster gangway cuts dock travel by 46%. |
| Initial gangway (`parkedPosition`) | Dock 02 (snapped) | `0.5` (off-dock rest bumper) | Connects only after the player's first drag or 1–3 input (`0` AFK income). |
| First two-ferry conflict | ~42 s | 18–25 s | Market Pier: Docks 03 (`18–28 s`) & 01 (`20–30 s`); Express: Docks 02 (`18–25 s`), 03 (`19–28 s`) & 01 (`21–32 s`). |
| Unlock costs (`fastSlideCost` / `expressWharfCost`) | 8 / 14 stamps | 55 / 80 stamps | Total 135 stamps; one decent shift buys at most one unlock. |

### Mechanical & UI changes

- **Triage timetables & mixed routes**: Both Market Pier (17 sailings, 147 seats) and Express Wharf (20 sailings, 142 seats) schedule overlapping windows from ~18 s onward, mixed routes on shared docks mid/late shift so mismatched crowds visibly wait (with multi-route badges and front/back-row crowd ordering), and a 3-dock Departure Rush that forces abandoning at least one ferry.
- **Express Wharf differentiation & selector**: Express Wharf shares a single triangle waiting pool across Dock 01 and Dock 02 (`EXPRESS`, 4-seat rapid sailings) with a `SHARED ▲` pier lane connecting them, so Express can drain stranded triangles from Dock 01 (even while a mismatched ferry docks at Dock 01). Once unlocked, the results card displays a **Market Pier / Express Wharf** selector.
- **Controls & readability**: Fixed `Escape`-to-pause (`event.preventDefault()` before `showModal()` so Chromium's native `<dialog>` close-watcher does not immediately resume) with an E2E regression test; shortened the gangway plank to clear `DEPARTS IN` (and retracted it while parked/sliding); added a high-contrast `FULL` badge on full ferries; added a pulsing directional arrow from the handle to the target dock during the first-run hint.

### Simulated bot summary (100 s shift)

| Wharf | Bot | Delivered / Seats (Fill %) | Full ferries | Rush delivered / seats | Rush ferries abandoned (0 boarded) |
| --- | --- | ---: | ---: | ---: | ---: |
| Market Pier | Idle (AFK) | 0 / 147 (0%) | 0 / 17 | 0 / 45 | 5 |
| Market Pier | Greedy (base slide) | 98 / 147 (67%) | 9 / 17 | 19 / 45 | 1 |
| Market Pier | Greedy (fast slide) | 103 / 147 (70%) | 9 / 17 | 21 / 45 | 1 |
| Express Wharf | Idle (AFK) | 0 / 142 (0%) | 0 / 20 | 0 / 44 | 6 |
| Express Wharf | Greedy (base slide) | 92 / 142 (65%) | 9 / 20 | 21 / 44 | 3 |
| Express Wharf | Greedy (fast slide) | 99 / 142 (70%) | 11 / 20 | 22 / 44 | 3 |

### Verification

- `npm run typecheck`: passed.
- `npm test`: passed (159 test files, 1,313 tests, including 15 Harbor Handoff unit tests written TDD-first).
- `npm run test:smoke`: passed (all 6 local games built; 86/86 Playwright tests passed, including Harbor Handoff's two-shift economy/wharf-selector flow, Escape-to-pause regression, and mobile touch/rotation flow).

## Round 2

2026-12-15 · Implements [round2.md](round2.md) (owner playtest follow-up). Bumped `games/harbor-handoff/game.json` version to `0.2.0` while preserving `0.1.0` saves (`stamps`, `shifts`, `fastSlide`, `expressWharf`, `introSeen`, and `best` score).

### Changes

- **Tap to move & unified pointer input (`src/input.ts`, `src/PlayScene.ts`)**: Added `GangwayInput` and full dock-column hit-testing (covering each dock's header, waiting crowd, pier, and ferry; ≥ 44 CSS px wide on `360×640`, `390×844`, and `844×390`). Tapping/clicking sends the gangway to that dock on mouse and touch while keeping drag and keys `1`–`3`. Tapping during a slide retargets mid-slide; grabbing the handle cancels any active tap-slide; drags and swipes never trigger a tap on release; HUD buttons, headers, footers, and dialogs never trigger moves.
- **Slide feel, arrival feedback & visible "no boarding while moving" (`src/shift.ts`, `src/harborView.ts`, `src/PlayScene.ts`)**: Added quadratic ease-in/out `visualPosition` and `slideSpeed` while keeping total slide duration strictly equal to `TUNING.baseSlideMs` (`560 ms`) / `TUNING.fastSlideMs` (`300 ms`) so balance holds. Sliding draws trailing motion streaks, retracts/raises the gangway cleanly above the waterline with lifted shadow, marks the target dock with a pulsing rail ring, guide arrow, and header highlight, and visibly holds the crowd until docking. Arrival triggers a 220 ms snap/bounce animation, expanding snap ring, steady dock highlight, and short click latch SFX. Updated the first-run hint to `"Tap a dock or drag"` (nudged clear of Dock 01's crowd in portrait). AFK still earns `0`.
- **Readable upgrades, data-derived challenge preview & shift targets (`src/tuning.ts`, `src/progress.ts`, `src/shift.ts`, `src/panels.ts`, `src/style.css`)**:
  - Upgrade cards (`describeUpgradeCards`) display name, one-line plain benefit, concrete before → after numbers read from `TUNING` (`Slide 0.56 s → 0.30 s`, `1 → 2 lanes (0.76 s/person)`), Express Wharf changes (`Shared ▲ queue · 4-seat express ferries` derived from `WHARVES.express`), cost, and state (`Affordable` / `Need N more` / `Installed` / `Unlocked` / `Coming soon`).
  - Next-shift preview (`describeChallenge`) derives Bronze/Silver/Gold goals, ferry count, rush start time (`80 s`), and special rules (`Shared ▲ queue`, `4-seat express ferries`, `Mixed routes`) directly from the real timetable and `TUNING`.
  - Live target progress bar and Bronze/Silver/Gold pips appear in the in-shift HUD; earned medal and best score appear on the results card. Medals do not alter stamps earned (`1 stamp = 1 delivered passenger`).
  - Compact responsive results layout fits `1280×720`, `390×844`, and `844×390` with zero clipping and zero internal scroll (fixing the previous 29 px scroll on `844×390` even when the wharf selector is visible), with **Next shift** reachable without scrolling.

### Target / medal numbers with greedy-bot results

| Wharf | Bronze | Silver | Gold | Idle (AFK) | Greedy (base slide) | Greedy (fast slide) |
| --- | ---: | ---: | ---: | --- | --- | --- |
| Market Pier (17 ferries, 147 seats) | 60 | 80 | 100 | 0 (`none`) | 98 (`silver`) | 103 (`gold`) |
| Express Wharf (20 ferries, 142 seats) | 55 | 75 | 95 | 0 (`none`) | 92 (`silver`) | 99 (`gold`) |

Bronze sits at ≤ 61% of the base-slide greedy bot (reachable on shift 1); Gold sits just above the base-slide greedy bot on both wharves (hard without **Faster gangway**, cleanly achievable with it).

### Test counts

- `npm run typecheck`: passed.
- `npm test`: passed — **160 test files, 1,328 tests** (29 Harbor Handoff unit tests across `input.test.ts` [7], `progress.test.ts` [8], and `shift.test.ts` [14], all new Round 2 cases written TDD-first).
- `npm run test:smoke`: passed — all 6 local games built; **88/88 Playwright tests passed** (including 5 Harbor Handoff E2E tests covering mouse/touch tap-to-move, mid-slide retargeting, drag cancelling tap-slide, HUD click isolation, AFK 0, readable upgrade/challenge cards, zero-scroll fit on `1280×720` / `390×844` / `844×390`, `0.1.0` save preservation including `best`, Escape pause, and phone touch/rotation).

### Known issues

- Two upgrades (**Two-lane boarding** and **Bigger shelter**) remain previewed as `Coming soon` and are not yet purchasable.
- Medal tiers are computed per shift and shown in-HUD and on results without separate per-wharf medal trophy persistence (overall `best` score, `stamps`, `shifts`, and unlocks persist across `0.1.0` → `0.2.0`).
- Tap/drag feel and arrival SFX were verified in desktop and mobile-emulated Chromium; physical phone audio balance and thumb feel remain to be checked on hardware.

## Round 3

The 0.3.0 build awards one point per delivered passenger and five bonus points per full ferry. The score drives medals, best score and stamps earned. Both wharves have a 100-second shift, a five-second warning before the rush at 80 seconds, and at least one second between sailings on the same dock. Market Pier has 17 sailings and 141 seats. Express Wharf has 17 sailings and 130 seats, including six 4-seat ferries and the shared triangle queue.

### Balance and medal targets

Each bot cell lists **passengers / points**. The decoy count records distinct sailings targeted by soonest while another ferry could still fill.

| Wharf | Gangway | Reaction | Blind-crowd | Blind-near | Soonest | Planner | Decoys |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Market Pier | Standard | 200 ms | 70 / 100 | 70 / 100 | 82 / 107 | 83 / 128 | 4 |
| Market Pier | Standard | 400 ms | 70 / 100 | 70 / 100 | 81 / 106 | 84 / 129 | 4 |
| Market Pier | Standard | 600 ms | 69 / 104 | 69 / 104 | 79 / 104 | 81 / 121 | 4 |
| Market Pier | Faster | 200 ms | 74 / 104 | 74 / 104 | 90 / 130 | 87 / 147 | 4 |
| Market Pier | Faster | 400 ms | 72 / 102 | 72 / 102 | 87 / 127 | 87 / 147 | 4 |
| Market Pier | Faster | 600 ms | 72 / 107 | 72 / 107 | 87 / 127 | 88 / 148 | 4 |
| Express Wharf | Standard | 200 ms | 71 / 96 | 71 / 96 | 84 / 124 | 86 / 141 | 4 |
| Express Wharf | Standard | 400 ms | 71 / 101 | 71 / 101 | 82 / 117 | 85 / 135 | 4 |
| Express Wharf | Standard | 600 ms | 70 / 100 | 69 / 99 | 79 / 109 | 82 / 122 | 4 |
| Express Wharf | Faster | 200 ms | 73 / 98 | 73 / 98 | 88 / 128 | 87 / 147 | 4 |
| Express Wharf | Faster | 400 ms | 73 / 103 | 73 / 103 | 85 / 125 | 87 / 147 | 4 |
| Express Wharf | Faster | 600 ms | 73 / 108 | 72 / 102 | 84 / 119 | 86 / 141 | 4 |

| Wharf | Bronze | Silver | Gold |
| --- | ---: | ---: | ---: |
| Market Pier | 85 | 105 | 140 |
| Express Wharf | 85 | 115 | 145 |

At 400 ms, planner delivers 19.2–20.8% more passengers than the stronger blind bot and scores 15.4–21.7% more than soonest. Standard blind-crowd earns bronze, standard soonest and planner earn silver, and upgraded planner earns gold on both wharves. Planner leads all three other bots on score at 200 ms and 600 ms with either gangway.

### Files changed

- `games/harbor-handoff/src/shift.ts` and `tuning.ts` implement the timetables, score, streaks, next arrivals, and tick-accurate fill cues.
- `games/harbor-handoff/src/PlayScene.ts`, `harborView.ts`, `main.ts`, `panels.ts`, `style.css`, and `progress.ts` wire up the forecasts, feedback, score-based HUD and results, and stamp awards.
- `games/harbor-handoff/public/audio/full-bell.wav` and `short-whistle.wav` provide distinct departure sounds through the kit. `games/harbor-handoff/game.json` records version 0.3.0.
- `games/harbor-handoff/src/balance.test.ts`, `shiftBots.ts`, `shift.test.ts`, and `progress.test.ts` cover the simulation and economy. `e2e/harbor-handoff.spec.ts` covers the revised playthrough, feedback, viewport fit, and 0.2.0 saves. This report records the results.

### Verification

- The first Harbor unit run failed as expected. With scoring and fill logic in place, the previous timetables still failed eight balance and medal checks. The new timetables passed the balance gate before UI work began.
- `npm run typecheck` passed.
- `npm test -- games/harbor-handoff` passed all 45 tests across four files.
- `npm test` passed all 1,344 tests across 161 files.
- The Harbor production build passed and totaled 1,617,104 bytes in a temporary output directory.
- A serverless Chromium check of the rendered results dialog found zero overflow and a minimum text size of 12 CSS px at 1280×720, 390×844 and 844×390, with and without the wharf selector.
- The lead owns the `npm run test:smoke` run, including the updated Harbor Playwright spec. Live browser gameplay, save reloads and the audible mix remain to be verified in that environment.

### Lead adjustments after review

- The closing one-second beat uses wall-clock time. With Phaser's delta it stalled under load and two browser tests failed.
- The fill cue and seat count share one 17-unit chip under the ferry (about 12 CSS px on a phone, was about 9), the countdown is larger, and the departure result is stamped on the leaving ferry.

### 0.3.1: results layout with wide fallback fonts

CI on Linux found 34 px of horizontal overflow in the results dialog at 390x844; macOS fonts hid it locally. Columns can now shrink, and on phones the two "Coming soon" cards keep only name and state. A browser test repeats the fit check with Verdana at the three required sizes. With Trebuchet or Arial metrics 360x740 and 740x360 also fit; with a Verdana-wide font the smallest sizes can still scroll vertically, with "Next shift" above the fold.

## Round 4

Version 0.4.0 keeps the results preview, upgrade shop, and per-wharf records from the first draft. The lead’s feel gates prompted a rebuild of the wave generator. Large ferries often arrive first and leave late. Their smaller partners arrive shortly afterward and depart first, so the gangway can serve both when the player reads the clocks. Liner waves and ordinary pairs change order and dock between seeds. The 80-second rush has more traffic and late departures on multiple docks. [Round 4 brief](round4.md)

### Upgrade prices and effects

| Upgrade | Base | Level 1 | Level 2 | Level 3 | Costs |
| --- | --- | --- | --- | --- | --- |
| Faster gangway | 0.56 s per dock | 0.43 s | 0.30 s | 0.20 s | 90 / 210 / 360 |
| Two-lane boarding | 1 lane, 0.76 s/person | 2 lanes, 0.66 s/person | 2 lanes, 0.58 s/person | 2 lanes, 0.50 s/person | 140 / 300 / 480 |
| Bigger shelter | 8 per dock | 10 per dock | 12 per dock | 14 per dock | 110 / 240 / 400 |
| Express Wharf | Locked | Shared triangle queue across Docks 1–2 and 4-seat express ferries | — | — | 80 |

All prices and effects match the brief. The ladder totals **2,410 stamps**. Two-lane boarding processes one passenger per interval and animates alternating walkers across a wider gangway. Each new shelter level makes another liner size fillable. The arriving route takes priority under the capacity limit. The real waiting count and overflow label reflect the queue. The cue distinguishes **TOO FEW** from **TOO LATE**. A ferry that was impossible to fill on arrival leaves the streak as it was. A full departure adds +5 points.

### Wave feel

The 2,000-seed runs below use seeds 10,000–11,999. Each phase column gives the busiest dock’s share of clock-fillable ferries with at least five seats. The permanent tests also check the subset that fits the installed shelter. Each loadout produced **70 distinct wave-type sequences**, and every wave position after the opener varied. Every permanent sample offered at least four clock-sensitive pairs. Camper follows Planner until 70 seconds, then moves to the best of the three docks for the remainder of the shift. Ties count against Planner.

| Wharf | Uniform levels | Ferries per shift | Hopeless average | Planner full median | Planner beats Camper | 20–45 s | 45–70 s | 70–100 s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 0 | 17–19 | 6.56% | 55.56% | 99.85% | 35.64% | 34.97% | 33.90% |
| Market Pier | 1 | 17–19 | 7.36% | 70.59% | 100.00% | 33.51% | 33.57% | 33.49% |
| Market Pier | 2 | 17–19 | 8.23% | 78.95% | 100.00% | 34.35% | 34.11% | 33.52% |
| Market Pier | 3 | 18–20 | 8.58% | 89.47% | 100.00% | 34.31% | 33.97% | 33.54% |
| Express Wharf | 0 | 17–19 | 6.76% | 61.11% | 99.95% | 49.42% | 49.12% | 41.67% |
| Express Wharf | 1 | 17–19 | 7.51% | 72.22% | 100.00% | 48.65% | 48.42% | 42.05% |
| Express Wharf | 2 | 17–19 | 8.49% | 82.35% | 100.00% | 48.73% | 48.48% | 42.25% |
| Express Wharf | 3 | 18–20 | 8.85% | 89.47% | 100.00% | 49.27% | 48.23% | 42.82% |

Across the 16,000 shifts, the maximum was **two hopeless ferries per shift** and **11.11%** of any shift. The shortest stayed **3.30 seconds**. At most one arrived before 30 seconds. Using the lead’s original 300-seed script and its mean metric, base Planner filled **58%** of Market ferries and **61%** of Express ferries. The same script measured approximately **7%** hopeless ferries on both base wharves.

### Generator sampling and timing

The preview draws a seed once. Wharf selection and purchases regenerate against that seed, and **Next shift** starts the resulting table. Shelter has no effect on which attempt passes. Every generated draw must pass structure and the 400 ms bot checks at all four shelter capacities. Planner must deliver at least 15% more than the stronger blind bot and score higher than Soonest. Score bands have a radius of 19 points. Their centers start at 138 for Market and 136 for Express and add gangway offsets 0 / 3 / 6 / 9, boarding offsets 0 / 4 / 9 / 14, and shelter offsets 0 / 8 / 14 / 22.

The permanent test uses seeds 0–199 per wharf and uniform loadout. The independent 2,000-seed runs use seeds 10,000–11,999. Every row had 200/200 distinct valid permanent samples and 2,000/2,000 distinct valid one-off samples, with zero fallbacks. Timing includes generation, structure checks, and bot validation.

| Wharf | Uniform levels | 200 seeds mean / max attempts | 2,000 seeds mean / max attempts | Fallbacks | p50 / p95 / max (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 0 | 3.790 / 18 | 3.7430 / 28 | 0 | 1.54 / 3.04 / 8.74 |
| Market Pier | 1 | 1.435 / 4 | 1.4050 / 8 | 0 | 1.25 / 1.81 / 3.93 |
| Market Pier | 2 | 1.105 / 3 | 1.0990 / 4 | 0 | 1.06 / 1.19 / 3.40 |
| Market Pier | 3 | 1.015 / 2 | 1.0355 / 3 | 0 | 0.93 / 1.04 / 1.39 |
| Express Wharf | 0 | 3.080 / 28 | 2.8435 / 21 | 0 | 1.45 / 2.77 / 6.54 |
| Express Wharf | 1 | 1.435 / 6 | 1.3815 / 6 | 0 | 1.18 / 1.69 / 2.80 |
| Express Wharf | 2 | 1.075 / 3 | 1.1055 / 4 | 0 | 1.00 / 1.13 / 2.06 |
| Express Wharf | 3 | 1.070 / 3 | 1.0390 / 4 | 0 | 0.88 / 0.98 / 1.65 |

The smallest delivery advantage in the one-off sample was **15.00%** and the smallest point lead over Soonest was **1 point**. The generator caps attempts at 40 and then returns the matching authored Round 3 table. A separate 400-case benchmark set the last shelter band examined to an unreachable score. Every case exhausted its 40 attempts and returned the correct fallback. The p50 / p95 / max generation times were **29.92 / 34.37 / 41.53 ms**.

### Bot medians and medals

Median **passengers / points** over 2,000 seeds per row, with a 400 ms reaction time.

| Wharf | Uniform levels | Blind-crowd | Blind-near | Soonest | Planner |
| --- | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 0 | 65 / 95 | 65 / 94 | 87 / 124 | 87 / 137 |
| Market Pier | 1 | 73 / 110 | 72 / 107 | 96 / 147 | 97 / 159 |
| Market Pier | 2 | 78 / 119 | 77 / 117 | 104 / 167 | 103 / 176 |
| Market Pier | 3 | 85 / 137 | 85 / 136 | 113 / 189 | 111 / 196 |
| Express Wharf | 0 | 63 / 92 | 62 / 91 | 83 / 124 | 84 / 137 |
| Express Wharf | 1 | 70 / 106 | 69 / 103 | 92 / 145 | 92 / 156 |
| Express Wharf | 2 | 75 / 116 | 74 / 113 | 99 / 163 | 98 / 172 |
| Express Wharf | 3 | 82 / 134 | 82 / 132 | 108 / 184 | 105 / 190 |

Planner’s median points at levels 0 → 3 of each line, with the other two lines held at the indicated level, use seeds 0–99. All 12 sequences increase at every step.

| Wharf | Other lines | Faster gangway | Two-lane boarding | Bigger shelter |
| --- | ---: | ---: | ---: | ---: |
| Market Pier | 0 | 138 → 144 → 149 → 153 | 138 → 144 → 148 → 152 | 138 → 146 → 149 → 151 |
| Market Pier | 3 | 177 → 182 → 186 → 196 | 165 → 177 → 182 → 196 | 169 → 180 → 189 → 196 |
| Express Wharf | 0 | 138 → 140 → 146 → 149 | 138 → 142 → 147 → 148 | 138 → 146 → 147 → 150 |
| Express Wharf | 3 | 173 → 178 → 181 → 190 | 164 → 173 → 179 → 190 | 164 → 174 → 183 → 190 |

Medal reach rates are cumulative and calculated from the 2,000-seed samples.

| Wharf | Bronze / Silver / Gold points | Base blind-crowd bronze ≥85% | Base blind-crowd silver ≤15% | Base Planner silver ≥85% | Base Planner gold 5–25% | All-L1 Planner gold ≥60% |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 92 / 104 / 144 | 93.00% | 5.65% | 100.00% | 18.25% | 98.35% |
| Express Wharf | 89 / 101 / 142 | 95.00% | 3.75% | 100.00% | 23.85% | 98.55% |

### Save migration and verification

- `harbor-progress` preserves stamps, shifts, Express unlock, and the intro flag. Legacy `fastSlide: true` grants level 2. Market inherits the kit’s old best and its medal when Express was locked. With Express already open, the old number remains **All-time best** and both wharf records start empty. The kit’s `best` key stays intact. Fields recover independently, and saved medals survive target changes.
- The feel revision changes `src/timetable.ts` and `src/tuning.ts` for wave scheduling, validation, and medal calibration. `src/shiftBots.ts` adds Camper and exposes Planner’s movement trace for keyboard playthroughs. `src/feel.test.ts` adds the feel gates, `src/balance.test.ts` checks attempt limits, and `e2e/harbor-handoff.spec.ts` follows the new seeded waves. The UI, saves, and shop code carry forward from the first implementation.
- The new feel suite first went red with **38 failing cases** on the first generator. The revised generator reproduced the original four bot policies in **3,840** reference comparisons at 200, 400, and 600 ms. The lead’s 300-seed script also ran successfully.
- The earlier serverless results layout check passed **36** cases across all three viewport sizes, both fonts, all three upgrade profiles, and both Express states. It measured **12 CSS px** minimum text size and zero overflow. The Playwright suites are still for the lead to run.
- `npm run typecheck && npm test` passed after the feel revision. Vitest ran **1,406 tests across 162 files**, including **107 Harbor tests**. The measured simulation gates are all met.

### Lead changes after review (final 0.4.0 numbers)

- The first draft of the generator passed its tests but 52% of ferries were hopeless and the late large ferry was always at Dock 3. Section 7 of the brief was added and the waves rebuilt.
- `session.gameOver(score)` was restored: without it the lobby's best record stopped following new scores.
- A pre-0.4.0 Market best is judged by the 0.3.x medal targets (85 / 105 / 140), so nobody loses a medal. All-time best keeps following new scores.
- The generated opener stays 9 s instead of 6.9 s, and a player who has never boarded anyone gets the hand-made table with its 15 s opener. Express gold is 143.
- `TOO LATE` outranks `TOO FEW`, so a ferry that is leaving anyway never suggests buying a shelter.
- Resampled after these changes, seeds 50,000-51,999 per wharf and uniform level (16,000 shifts): all distinct, 0 fallbacks, mean attempts 1.04-3.23 (max 22), generation at most 7.0 ms, planner's passenger advantage median 26.8-33.3% and minimum 15.0%, planner ahead of soonest by 1 point or more in every shift. These numbers supersede the sampling tables above.

## Round 5 (0.5.0)

- Daily Shift uses the UTC date at selection, alternates Market and Express by UTC day number, and uses level 1 for all three upgrades. The dated best and the once-per-date payout share the 14-date save history with daily missions. The board shows today and the preceding six days.
- Settlement uses the daily's start date for its result and the finish date for mission progress. Both rewards are recorded in one progress update. Restarting replays the selected daily and its timetable. Completed daily and practice shifts leave regular and lobby bests alone.
- Older saves retain progress under the same save key. Existing record medals are promoted when their score qualifies under the current wharf targets and keep any higher medal already earned.
- Harbor opts into the lobby's optional `bestLabelKey`. The card reads the score and its companion medal from browser storage and displays the label only when the scores match. A legacy best with no attributable wharf record has no companion medal. Other cards keep their existing markup and storage keys.
- The site build's JavaScript and CSS totaled 1,592,476 bytes versus 1,584,090 bytes for 0.4.0. Gzip totaled 377,025 bytes versus 374,051 bytes, an increase of 0.8%.

### Calibration

Over 300 consecutive UTC dates starting Dec 16, 2026, both bots used 400 ms reactions. They played each standard-crew Daily Shift first, then generated Market shifts at the base loadout. Planner finished all three missions in a median of **2 shifts** and a 90th percentile of **3 shifts**. Soonest also measured **2 / 3 shifts**. The mission targets needed no adjustment.

Platinum reach used Planner at 400 ms and seeds 0–999 per wharf and uniform upgrade level.

| Wharf | Platinum target | Base | All level 1 | All level 2 | All level 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Market Pier | 161 | 0.0% | 42.4% | 99.3% | 100.0% |
| Express Wharf | 157 | 0.0% | 44.1% | 99.8% | 100.0% |

### Verification

- The new Vitest suite failed before the implementation because the daily module was missing. The completed suite covers 60 distinct daily tables with zero fallbacks, payout and mission rollover, history retention and migration, and both calibration gates. The earlier simulator and timetable checks also passed.
- `npm run typecheck` passed. The Harbor Vitest run passed **115 tests in 6 files**. `npm test` passed **1,414 tests in 163 files**. A DOM-only lobby smoke check verified the matching label, stale-label handling, and an unmodified time-scored card.
- Playwright coverage was updated for returning saves, new rewards and preview content, and extended for UTC rollover, restart, daily practice, dialog layouts and portrait spacing. Browser execution was unavailable, so the three viewport sizes in both fonts, touch sizing and interactions, canvas spacing, and first-shift readability remain unverified in a browser.

### Lead changes after review

- Clock moved back past a full 14-day history: the old date was trimmed at once and would have paid again and again. Such a date now counts as practice and pays no missions (red-green test added).
- Panels: `Newly completed` merged into one line, shorter wharf records, no repeated all-time best, a `Daily missions` heading, and tighter landscape results. No scroll at 1280x720, 390x844 and 844x390 in the normal font and Verdana, for four save profiles.
- Browser tests fake `Date.now` only; Playwright's clock also replaces `performance`, which hides the boot mark.
- Lead gate: typecheck, 1,415 unit tests and 97 browser tests passed locally.
- Hard missions retuned after verification (score 130 to 115, streak 4 to 3, 22 to 18 ferries). The verifier's casual bot (soonest ferry, 700 ms) got stuck on 46 of 200 dates. Over 300 dates it now needs a median of 3 shifts (p90 4); the clock reader needs 2 (p90 3). Both are formal tests and supersede the calibration above.

## Round 6 (0.5.1)

Music replaced with one constant song; spec in [round6-music.md](round6-music.md), verification in [verify-round6.md](verify-round6.md). Its only failure, a slow unit test, was fixed afterwards. Offline previews: `audio/harbor-song-preview.mp3`, `audio/harbor-shift-preview.mp3`.

Deployed 2026-12-16 as kymistudio/games `fcd9a11` (Harbor only). Live check: full shifts on desktop and emulated phone, same 76 BPM grid and note density before and after 80 s, no sound before the first gesture, a 0.5.0 save kept.

## Round 7 (0.5.2)

Ferries get a side hull with a raised bow and a stern wheelhouse, leave solid before fading, and a full ferry sounds one soft horn. Spec in [round7-ships.md](round7-ships.md), review behind it in [ship-art-eval.md](ship-art-eval.md), verification in [verify-round7.md](verify-round7.md), screenshots `shots/r7-*.png`.

Lead changes after the implementation: the result label stays opaque and is kept off the neighbouring ferry on phones; smoother bow line; the fading rim no longer shows through the route colour; the square cover's passengers stand behind the ferry. After verification, a test now covers the horn cooldown where the game calls it.

Known and accepted: a "+1 BOARDED" or "TICKET STAMPED" label can cover the funnel for a second; coral over teal still turns greyish for a moment in the second half of the fade.

Deployed 2026-12-16 as kymistudio/games `5cc95f5` (Harbor only). Live check: full real-time shifts on desktop (8 full ferries, 7 horns, at least 6.71 s apart) and an emulated phone (4 and 4, at least 4.74 s), exit frames on both, a seeded older save kept, no errors. `audio/harbor-shift-preview.mp3` now holds a busy 0.5.2 shift with the horn.

## Round 8 (0.5.3)

Passengers walk from the houses to the pier before their ferry docks. Presentation only; scores, timetables and Daily Shift match 0.5.2 exactly. Spec and lead changes in [round8-implementation.md](round8-implementation.md), simulation behind the choice in [round8-arrivals.md](round8-arrivals.md), verification in [verify-round8.md](verify-round8.md), screenshots `shots/r8-*.png`.

Deployed 2026-12-16 as kymistudio/games `8b81245` (Harbor only). Live check: full real-time shifts on desktop and an emulated phone, a seeded older save kept, no errors.

## Round 9 (0.5.4): boarding count

A player saw five people walk onto a 4-seat ferry. From boarding crew level 1 the gangway has two lanes, and the view kept drawing each passenger for one more interval after the simulation had already seated them. A full 4-seat ferry showed four people aboard and one still walking, for 500 to 660 ms. Every ferry size was affected; crew level 0 was not.

The walkers now come from `boarding.ts`: each reaches the ferry on the tick that seats them, and nobody sets off without a seat, a place in the queue and enough time. `crowd.ts` takes people on the gangway out of their own route's places on the pier. Presentation only: 1,280,000 ticks over 256 timetables match 0.5.3.

Independent verification failed twice and passed on the third run: [1](verify-round9-1.md), [2](verify-round9-2.md), [3](verify-round9-3.md). It found a crossing passenger hiding someone from another route, and a 20 ms flash on the pier. Both are fixed and tested. Screenshots: `shots/r9-*.png`.

Known limits, seen only in hand-built timetables and in none of 9,000 runs on generated ones: a new crowd that replaces a shared queue removes a passenger who is halfway across, because the rules drop them; and waiting people of another route can shift places while a shared queue empties.

Deployed 2026-12-16 as kymistudio/games `2593bde` (Harbor only). Live check in real time on desktop and an emulated phone with a seeded 0.5.3 save: four people board a 4-seat ferry and the gangway is empty at FULL, no page errors, save kept.

## Round 10 (0.5.5): English and Traditional Chinese

Every text in the game now comes from a dictionary of 112 entries: `src/strings.ts` (English) and `src/strings.zh-TW.ts`. The choice saved by the site (`gk:lang`) wins, then the browser language: `zh*` shows Traditional Chinese, anything else English. English wording is unchanged. "Harbor Handoff" stays English in both.

- Type checking fails when a Chinese entry is missing. `strings.test.ts` also checks values to fill in, leftover English, unused entries, hard-coded text in the source and the language choice. A browser test reads every label and panel in four language set-ups and checks overlaps.
- The lobby shows the stored medal in the language of the page. The back link on game pages now has its name in that language too.
- The timer ring shows digits only in Chinese: two digits and 秒 do not fit inside it.
- Unused English rule and preview texts were removed from `shift.ts`. 208 bot runs score the same as 0.5.4.
- The portal package stays English; the build leaves the Chinese file out.

Independent verification: [1](verify-round10-1.md), [2](verify-round10-2.md). Both reports say FAIL; the second only because of a doubled arrow in the back link's screen-reader name, fixed afterwards. Screenshots: `shots/r10-*.png`. Panels scroll on phones 360 px wide or less in both languages, as before.

Deployed 2026-12-16 as kymistudio/games `18fc484` (Harbor, the lobby, and the back link on the other game pages). Live check in real time: full shifts in Chinese on desktop and an emulated phone and in English on a phone, language switching from the lobby and by `?lang=`, a seeded save kept, no page errors.
