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
