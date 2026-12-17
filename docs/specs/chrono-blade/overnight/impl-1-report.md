# Chrono Blade implementation round 1

Implemented version 1.1.0 on `master` using the Round 2 amendment.

- The gate opens at 12 first-spawn defeats on loop 1, plus two per loop up to 20 or the number of first-spawn monsters on the map, whichever is lower. The current map has 17, so the quotas are 12, 14, 16, then 17 from loop 4 onward.
- The clock starts on move or dash and keeps running in the village. First-spawn defeats and crystals give +3 seconds each. Reflected fireballs give +2 seconds on boss impact. Respawns give zero gate progress and zero time, while still counting toward existing kill stats and rewards.
- The 60-second cap also applies to the existing Chrono Freeze level-up and boss-entry bonuses. Floating time bonuses show their full value even when the clock is capped.
- The local save key and `MetaSave` schema are unchanged. English remains the fallback, and the platform can select Traditional Chinese.

## Files changed

- `games/chrono-blade/src/sim.ts:86,210,237,242,246,362` defines the tuning constants, map-limited quota, run-only kill counter, and capped time gains.
- `games/chrono-blade/src/PlayScene.ts:411,477,674,713,1040,1070,1150,1212,1435,1615,1885` updates the gate label, first-input countdown, respawn tracking, sealed-gate pushback, time feedback, and HUD.
- `games/chrono-blade/src/strings.ts:14,20,93,99` localizes the start guide and gate status in both dictionaries.
- `games/chrono-blade/game.json:3,12` bumps the manifest version and explains the new rules in both languages.
- `games/chrono-blade/src/sim.test.ts:29` covers loop scaling, both quota caps, first-spawn versus respawn rewards, time bonus values, and the clock cap.
- `e2e/chrono-blade.spec.ts:83` supplies the required first-spawn tally for the existing boss-arena fixture.

## Verification

Before implementation, the three amended simulation tests failed on the map cap, kill bonus, and missing crystal constant. The final commands all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (8 tests) 3ms
 ✓ scripts/dictionaries.test.ts (10 tests) 62ms

 Test Files  2 passed (2)
      Tests  18 passed (18)
   Start at  23:52:11
   Duration  468ms (transform 115ms, setup 0ms, collect 86ms, tests 66ms, environment 0ms, prepare 100ms)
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
dist/local/index.html                    0.64 kB │ gzip:   0.40 kB
dist/local/assets/index-oeCJCWwu.js  1,619.26 kB │ gzip: 382.54 kB
✓ built in 2.94s
```

`git diff --check` also passed. Chromium, browser e2e, and bots were left to the verifier. No commit, push, or deployment was performed.

## Copy follow-up (2026-12-18)

Updated the English and Traditional Chinese start prompts and manifest instructions. `npx vitest run scripts/dictionaries.test.ts` exited 0 with all 10 tests passing.

## Round 1b

- `sim.ts:89,92,382` lowers the first-spawn reward to 1.5 seconds and triples each loop's existing boss HP after rounding. Loops 1–3 now start at 960, 1,392, and 2,019 HP. The boss attack curve stays the same.
- `PlayScene.ts:670,1228` sizes the start panel from Phaser's rendered text dimensions and draws the sealed-gate notice above the hero, gate, and first-run controls banner. Native font measurements estimated 500 px of English text in a 536 px panel and 289 px of Traditional Chinese text in a 440 px panel at the 1,280 px game width. Browser rendering and bot pacing remain unverified for this pass.
- `game.json:13` updates both instruction dictionaries to 1.5 seconds per new monster defeated. The version stays at 1.1.0.

The two updated simulation tests failed against the old values before implementation. Final checks passed.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
Test Files  2 passed (2)
Tests       18 passed (18)

$ npm run typecheck
tsc -p tsconfig.json (exit 0)

$ npm run build --workspace @gf-game/chrono-blade
Vite built 59 modules in 2.29s (exit 0)
dist/local/assets/index-D0CKU6wF.js
```

`git diff --check` passed. No commit was made.
