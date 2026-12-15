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

CI on Linux found 34 px of horizontal overflow in the results dialog at 390x844; macOS fonts hid it locally. Columns can now shrink, and on phones the two "Coming soon" cards keep only name and state. A browser test repeats the fit check with Verdana at the three required sizes. With Trebuchet or Arial metrics 360x740 and 740x360 also fit; with a Verdana-wide font they still scroll vertically (70 px and 11 px), with "Next shift" above the fold.
