# Chrono Blade 1.4.0 · Custom results

Implemented on top of `160ca4a`. Victory, defeat, and timeout use localized outcome titles and show active run time, kills, shards earned, and best score. The optional next-unlock line was omitted. The Camp start label is neutral.

The replay button and Camp appear after both the 1,000 ms delay and a successful save. A non-repeating R press uses the same replay action as the button. Space, Enter, and background taps leave results open. The navigation latch and shutdown cleanup prevent duplicate transitions. A failed reward save retries the same snapshot once, preserving the shard total after a partial write. A second failure shows a localized error with navigation still locked. The `MetaSave` schema and key are unchanged.

## Edit locations

- `games/chrono-blade/src/main.ts:25` enables custom results. `games/chrono-blade/game.json:3` sets version 1.4.0.
- `games/chrono-blade/src/PlayScene.ts:185,272,756,1996` and `games/chrono-blade/src/sim.ts:145` record active countdown time and capture victory at the lethal hit. Only the overlay launch waits for the 650 ms celebration.
- `games/chrono-blade/src/results.ts:8,23,37,54,68,81,97` renders the titles and rows, gates both actions, and cleans up the keyboard handler and timer.
- `games/chrono-blade/src/results-state.ts:3,8` formats run time and saves one reward snapshot. `games/chrono-blade/src/results-state.test.ts:6` covers time formatting, partial-write retry, and loss persistence.
- `games/chrono-blade/src/CampScene.ts:84` and `games/chrono-blade/src/strings.ts:10,82,96,168` update the Camp label and add bilingual result strings.
- `e2e/chrono-blade.spec.ts:102,465,541` waits on results state and covers localized outcomes, the armed input guard, single saves, and single restarts.

## Verification

Red first. Vitest failed to load the missing results helper before implementation. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/results-state.test.ts (3 tests) 3ms
 ✓ games/chrono-blade/src/sim.test.ts (18 tests) 5ms
 ✓ scripts/dictionaries.test.ts (10 tests) 45ms

 Test Files  3 passed (3)
      Tests  31 passed (31)
   Start at  01:43:41
   Duration  424ms (transform 96ms, setup 0ms, collect 112ms, tests 53ms, environment 0ms, prepare 135ms)
```

```text
$ npm run typecheck
> typecheck
> tsc -p tsconfig.json
```

```text
$ npm run build --workspace @gf-game/chrono-blade
> @gf-game/chrono-blade@0.1.0 build
> vite build

vite v6.4.6 building for production...
transforming...
✓ 60 modules transformed.
rendering chunks...
computing gzip size...
dist/local/index.html                    0.64 kB │ gzip:   0.41 kB
dist/local/assets/index-Bb1bPGIa.js  1,626.25 kB │ gzip: 385.15 kB
✓ built in 2.26s
```

`git diff --check` passed. Playwright collected 20 cases. A stubbed scene check passed for save-first and delay-first arming, duplicate input, the partial-write retry, the localized error path, and shutdown.

Browser execution and the parallel smoke run remain unverified here. No commit or push was made.
