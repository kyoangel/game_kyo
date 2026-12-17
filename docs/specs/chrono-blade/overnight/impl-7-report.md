# Chrono Blade 1.5.2 · Loop difficulty curve

Implemented on top of `0b9cab0` after the loop-6 difficulty spike in `final-1.5.0.md`. Loop 1 retains its exact attack and HP. Loops 2–3 gain modest pressure, and growth slows from loop 4 onward. Wave elites use the knight curve through the same spawn path as placed knights.

## Old and new combat stats

Each cell shows attack/HP in 1.5.1 → 1.5.2.

| Loop | Slime | Goblin | Knight or wave elite | Boss |
| ---: | --- | --- | --- | --- |
| 1 | 7/22 → 7/22 | 11/42 → 11/42 | 16/78 → 16/78 | 16/960 → 16/960 |
| 2 | 9/31 → 9/33 | 13/59 → 14/63 | 20/109 → 21/117 | 20/1392 → 21/1497 |
| 3 | 10/43 → 11/44 | 16/82 → 18/84 | 24/153 → 26/156 | 25/2019 → 27/2034 |
| 4 | 13/60 → 12/51 | 20/115 → 20/97 | 29/214 → 28/181 | 31/2928 → 29/2631 |
| 5 | 16/85 → 14/58 | 24/161 → 22/111 | 35/300 → 31/206 | 39/4245 → 32/3225 |
| 6 | 19/118 → 15/65 | 30/226 → 24/124 | 43/420 → 34/231 | 49/6153 → 35/3822 |
| 7 | 23/166 → 16/72 | 36/316 → 26/138 | 53/587 → 37/256 | 61/8922 → 38/4416 |
| 8 | 28/232 → 18/79 | 44/443 → 28/151 | 64/822 → 40/281 | 76/12936 → 41/5010 |

Each of the first two loop increases adds 0.30× base enemy attack and 0.50× base enemy HP, and 0.33× base boss attack and 0.56× base boss HP. Later increases add 0.18× base attack to both and 0.32× base enemy HP or 0.62× base boss HP. The existing boss HP multiplier of 3 applies after rounding. These are stat calculations and do not measure the fight outcome.

## Edit locations

- `games/chrono-blade/src/sim.ts:121,444,456` defines the base stats, linear growth, and boss integration.
- `games/chrono-blade/src/PlayScene.ts:535` applies the shared curve to placed enemies and wave spawns.
- `games/chrono-blade/src/sim.test.ts:112` tests all eight loops and the boss construction path.
- `games/chrono-blade/game.json:3` sets version 1.5.2.

## Verification

Red first. All eight table cases failed before the helper was implemented. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/results-state.test.ts (5 tests) 4ms
 ✓ games/chrono-blade/src/sim.test.ts (29 tests) 5ms
 ✓ scripts/dictionaries.test.ts (10 tests) 68ms

 Test Files  3 passed (3)
      Tests  44 passed (44)
   Start at  03:08:38
   Duration  523ms (transform 122ms, setup 0ms, collect 186ms, tests 77ms, environment 0ms, prepare 178ms)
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
✓ 61 modules transformed.
rendering chunks...
computing gzip size...
dist/local/index.html                    0.64 kB │ gzip:   0.40 kB
dist/local/assets/index-COaj79dn.js  1,629.68 kB │ gzip: 386.57 kB
✓ built in 3.31s
```

`git diff --check` passed. A browser replay of the loop-5 and loop-6 difficulty remains unverified. No commit or push was made.
