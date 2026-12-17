# Chrono Blade 1.2.0 · Waves

Implemented on top of `fdfdef2`. The original 17 placed monsters stay. Defeated monsters and their display objects are removed, and fixed respawns are gone.

- Waves start after 10 seconds of active overworld play and repeat every 9 seconds, with 4, 4, 5, 5, 6, 6, and so on. They rotate north, east, south, west, with a 1.5-second flashing edge arrow. The 22-live-enemy cap trims or skips a wave at spawn. From wave 3, every fourth slot starting with the second is a knight. Wave enemies travel toward the hero and use existing combat behavior at close range. The warning graphic is reused.
- All defeats give +1 second and advance the Demon Gate quota. The quota starts at 30, rises by 4 per loop, and caps at 60. Waves stop when the quota is met. Crystals give +3 seconds and reflected boss hits give +2. The clock caps at 45 seconds. Boss entry adds 8 seconds with a 20-second floor that takes priority over the cap.
- The sealed notice is gold with a dark stroke. It holds for 1 second before the existing 540 ms fade. The bilingual instructions reflect the new clock rules. The `MetaSave` schema and storage key are unchanged.

## Edit locations

- `games/chrono-blade/src/sim.ts:85,217,221,225,262,266` — tuning constants, pure schedule and cap helpers, quota, boss-entry calculation, and defeat rewards.
- `games/chrono-blade/src/PlayScene.ts:49,250,508,1054,1154,1189,1269,1326,1482,1939` — edge entrances and warning, spawning, defeated-enemy cleanup, pursuit, gate feedback, boss entry, and HUD.
- `games/chrono-blade/game.json:3,12` — version and localized instructions.
- `games/chrono-blade/src/sim.test.ts:37,46,54,59,68,83` — wave timing, growth, and cap, quota, clock bonuses, clock cap, and boss floor.
- `e2e/chrono-blade.spec.ts:89,206,236` — boss fixture uses total kills, and wave tests replace fixed-respawn expectations.

## Verification

Red first. The six changed or new simulation tests failed against 1.1.0. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (11 tests) 4ms
 ✓ scripts/dictionaries.test.ts (10 tests) 40ms

 Test Files  2 passed (2)
      Tests  21 passed (21)
   Start at  00:29:46
   Duration  434ms (transform 68ms, setup 0ms, collect 53ms, tests 44ms, environment 0ms, prepare 65ms)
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
✓ 59 modules transformed.
rendering chunks...
computing gzip size...
dist/local/index.html                    0.64 kB │ gzip:   0.41 kB
dist/local/assets/index-DrkIcS75.js  1,620.73 kB │ gzip: 383.11 kB
✓ built in 2.31s
```

`git diff --check` passed. Playwright listed 14 Chrono Blade cases. A scene-method smoke check with stubbed rendering passed for first input, the warning window, edge rotation, trimming, elite spawning, cancellation at quota, and the sealed notice's color, hold, and depth.

The browser suite could not run here. The sandbox denied the local server's socket bind and Chromium's Mach-port registration. Browser visuals, encounter pacing, and the full e2e run remain for the verifier. No commit or push was made.

## Round 2b

- `sim.ts:85,96,226,400` sets the loop-1 quota to 40, increments it by 5 per loop up to 60, starts waves at 5/5/6/6/7/7 enemies, and sets boss HP to 4.5× the rounded base for each loop. Loops 1–3 start at 1,440, 2,088, and 3,029 HP.
- `PlayScene.ts:49,259,1161,1201,1216` places the rotating wave 60 game pixels beyond the camera edge when the world bounds allow it. At the world boundary, the playable edge takes precedence. The formation shifts along that edge to clear the village and gate. The same entrance drives the roughly 40 px arrow, which tracks camera movement and stays below the HUD subtitle.
- `sim.test.ts:37,54,91` updates the schedule, quota, and boss expectations. `e2e/chrono-blade.spec.ts:207,239` updates wave counts and checks the east entrance against the camera instead of a fixed map coordinate. The manifest version remains 1.2.0.

Red first. The four changed tests failed against the round 2 values. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (11 tests) 4ms
 ✓ scripts/dictionaries.test.ts (10 tests) 42ms

 Test Files  2 passed (2)
      Tests  21 passed (21)
   Start at  00:41:06
   Duration  434ms (transform 75ms, setup 0ms, collect 70ms, tests 46ms, environment 0ms, prepare 84ms)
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
✓ 59 modules transformed.
rendering chunks...
computing gzip size...
dist/local/index.html                    0.64 kB │ gzip:   0.41 kB
dist/local/assets/index-CahPuZA_.js  1,621.42 kB │ gzip: 383.43 kB
✓ built in 2.30s
```

`git diff --check` passed. Playwright collected 14 cases. A stubbed scene check passed 10,500 camera and wave combinations for the spawn margin and bounds, village and gate clearance, and arrow alignment. Browser visuals and hunt pacing remain for the verifier. No commit was made.

### Parallel smoke follow-up

The two gate-wave tests in `e2e/chrono-blade.spec.ts:207` now allow at least 45 seconds for each game-state wait and at least 135 seconds for the full test. They still require 1.2 seconds on the Phaser clock while the wave timer is frozen, then check the telegraph, first wave, and kill reward after resuming. The telegraph is checked on animation frames so a brief marker can be observed between state polls.

Typecheck and `git diff --check` passed. Playwright collected both targeted cases. The parallel browser smoke suite remains unverified here.
