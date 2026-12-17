# Chrono Blade 1.3.0 · Queued blessing drafts and ranks

Implemented on top of `f6b0937`. Levels 2, 4, 6, 8, and 10 each grant a pick, and the shrine grants one more per run. XP collected in the same frame can queue several picks. Each pick applies before the next hand is drawn, and the last choice restores the overworld or the boss fight.

Blessings can reach rank 3. The draft draws up to three distinct eligible blessings, centers smaller hands, and skips picks when every blessing is maxed. Both dictionaries show the offered rank and the resulting combat values. Touch cards use a tap prompt without number badges. Repeated number keydowns are ignored.

Rank effects follow the approved table. Chrono Freeze time gains use the live 45-second clock cap from 1.2.0. Its level-up gains remain 2, 3, and 4 seconds by rank. The save schema and key are unchanged.

## Edit locations

- `games/chrono-blade/src/sim.ts:81,83,301,374,404,411,418` — milestones, shared rank table, dash cooldown, XP burst results, rank cap, and eligible draws.
- `games/chrono-blade/src/PlayScene.ts:219,291,311,774,838,913,1096,1167,1308,1426,1546,1750,1793` — queue lifecycle, device-specific input, rank effects, XP collection and shrine, cards, phase restoration, and boss parries.
- `games/chrono-blade/src/strings.ts:32,113` — matching touch and rank keys plus six parameterized effect descriptions in English and Traditional Chinese.
- `games/chrono-blade/game.json:3` — version 1.3.0.
- `games/chrono-blade/src/sim.test.ts:144,154,168,189` — milestone bursts, eligibility and rank behavior, and clock cap tests.
- `e2e/chrono-blade.spec.ts:160,218,408,419,496` — updated forced draws, queued drafts and shrine, restart reset, touch layout, and boss-phase recovery.

## Verification

Red first. Four simulation checks failed against 1.2.0. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (15 tests) 4ms
 ✓ scripts/dictionaries.test.ts (10 tests) 50ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  01:05:38
   Duration  425ms (transform 71ms, setup 0ms, collect 57ms, tests 54ms, environment 0ms, prepare 69ms)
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
dist/local/assets/index-C2XBlsKX.js  1,624.05 kB │ gzip: 384.35 kB
✓ built in 2.31s
```

`git diff --check` passed. Playwright collected 16 Chrono Blade cases. A scene-method smoke check with stubbed rendering passed for multi-orb XP, duplicate pointer input, original-phase restoration, empty-deck handling, and all six rank-3 descriptions in both languages.

Browser e2e and hunt pacing remain for the verifier. No commit or push was made.

## Round 3b

- `sim.ts:111,438` restores 3× boss HP (960 on loop 1). All boss hits use 35% damage while armored or 2× damage during the existing three-second stagger window. The hit that fills the stagger meter still lands against armor.
- Base reflected hits grant 50 stagger. Chrono Parry+ retains its higher rank values of 68, 78, and 88. Dash-Cleave grants 10, so repeated dash hits can break armor. Normal cleaves still grant 5 and Thunder Dash lightning still grants 10.
- `PlayScene.ts:1617,1653,1683,1750,1852` adds a shield ring that follows the boss and disappears during stagger. The entry hint shows under the boss HP bar. Floating hit numbers show the damage actually dealt. The hint is defined for both locales in `strings.ts:17,99`.
- `sim.test.ts:103,203,219,234` covers HP, armor mitigation, the stagger multiplier, reflected-hit ranks, and breaking armor with Dash-Cleave. Version remains 1.3.0.

Red first. Four changed or new tests failed before the armor implementation. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (17 tests) 4ms
 ✓ scripts/dictionaries.test.ts (10 tests) 37ms

 Test Files  2 passed (2)
      Tests  27 passed (27)
   Start at  01:09:24
   Duration  366ms (transform 72ms, setup 0ms, collect 66ms, tests 41ms, environment 0ms, prepare 70ms)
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
dist/local/assets/index-BTmuYKD7.js  1,625.08 kB │ gzip: 384.61 kB
✓ built in 2.17s
```

`git diff --check` passed. A scene-method smoke check with stubbed rendering passed in both languages for the entry hint, shield visibility, stagger break and recovery, and effective hit numbers. Browser visuals and the 15–25 s boss target remain unverified. No commit or push was made.

## Round 3c

- `sim.ts:82,112,114,437–464` moves drafts to levels 2/3/5/7/9, reduces armored damage to 18%, and sets stagger to 3 per Dash-Cleave, 2 per Thunder Dash bolt, and 2 per normal cleave. A stagger window takes at most 30% of max HP across all sources (288 HP on loop 1). Hits after the cap deal zero until the window ends. The next break resets the budget.
- `PlayScene.ts:1840` skips damage feedback on zero-damage hits after the cap. `strings.ts:32,114` uses a generic number-key hint with the actual card badges. `e2e/chrono-blade.spec.ts:218,416,498` updates the milestones and checks a single-card hand on desktop and touch. The version stays 1.3.0.

**No-parry estimate.** At 5 stagger, 20 uninterrupted normal hits could break armor in 6.84 s with Sunblade or 4.18 s with Twin Daggers (19 intervals at 0.36 or 0.22 s). This meets the under-8-second condition for lowering normal cleaves to 2. At 2 stagger, 50 uninterrupted hits take 17.64 s with Sunblade or 10.78 s with Twin Daggers, before hit-stop or repositioning. A level-7 Sunblade with no attack upgrades, assuming continuous contact and average crits, deals about 21 armored HP/s with normal cleaves, or 35 during Fever, before hit-stop. Rescaling the verifier's 143 armored HP/s no-parry burst (`check-3.md`, tuning trace) by 18/35 gives about 74 HP/s for the same attack mix. Actual break times with dash, lightning, or echoes need another bot run.

Red first. Five changed or new simulation tests failed before applying the tuning. Final checks all exited 0.

```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts
RUN  v3.2.7 /Users/kyolai/Projects/Personal/game-factory

 ✓ games/chrono-blade/src/sim.test.ts (18 tests) 4ms
 ✓ scripts/dictionaries.test.ts (10 tests) 38ms

 Test Files  2 passed (2)
      Tests  28 passed (28)
   Start at  01:23:21
   Duration  435ms (transform 72ms, setup 0ms, collect 71ms, tests 42ms, environment 0ms, prepare 81ms)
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
dist/local/assets/index-CG8b8oOt.js  1,625.25 kB │ gzip: 384.68 kB
✓ built in 2.28s
```

`git diff --check` passed. Playwright collected 17 cases. Browser execution and fight pacing remain unverified for Round 3c. No commit or push was made.
