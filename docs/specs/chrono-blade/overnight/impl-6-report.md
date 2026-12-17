# Chrono Blade 1.5.1 · First-run controls and next unlock

Implemented on top of `d59c72a`. Chrono Blade sets the first-run controls banner position through the existing game-kit API, so the change stays in the game. The banner moves below the opening pad labels, above and to the left of the Dash control, and clears with the start guide on the first move or dash.

The localized results line uses the exact post-payout save snapshot. It compares the next rank of each available Camp upgrade with each unowned weapon, skips already affordable purchases, and picks the cheapest remaining item. If there is no eligible purchase or saving fails, the line is absent. The next-unlock and save-error lines use the same slot in mutually exclusive states.

## Edit locations

- `games/chrono-blade/src/PlayScene.ts:364,734` — position and dismissal of the per-game controls banner.
- `games/chrono-blade/src/results-state.ts:8,24` — pure unlock selection and return of the successfully saved balance.
- `games/chrono-blade/src/results.ts:86,94` and `games/chrono-blade/src/strings.ts:93,188` — one-line result layout and both locale templates.
- `games/chrono-blade/game.json:3` — version 1.5.1.
- `games/chrono-blade/src/results-state.test.ts:12,31,43` and `e2e/chrono-blade.spec.ts:613` — post-payout selection, ties and affordable exclusions, fully unlocked Camp, and the fresh-save win assertion.

## Verification

Red first. Three tests failed against 1.5.0 before the helper and post-save return value existed. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/results-state.test.ts (5 tests) 21ms
 ✓ games/chrono-blade/src/sim.test.ts (21 tests) 7ms
 ✓ scripts/dictionaries.test.ts (10 tests) 107ms

 Test Files  3 passed (3)
      Tests  36 passed (36)
   Start at  02:37:31
   Duration  597ms (transform 121ms, setup 0ms, collect 146ms, tests 136ms, environment 0ms, prepare 212ms)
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
dist/local/assets/index-Bd1Z_nNm.js  1,629.46 kB │ gzip: 386.48 kB
✓ built in 4.37s
```

`git diff --check` passed, and Playwright collected 22 cases. Native font measurements and the game coordinates put the controls banner clear of the opening pad labels and Dash button. All Camp names fit between the results rows and buttons in both languages at the 1280×720 game dimensions and at the 844×390 viewport scale. Browser rendering and browser e2e were not run in this sandbox. No commit or push was made.
