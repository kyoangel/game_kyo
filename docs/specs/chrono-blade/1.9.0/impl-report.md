# Chrono Blade 1.9.0 implementation report

P0, P1, and P2 are implemented. Typecheck, the full Vitest suite, the local build, and 49 targeted browser checks passed. The standard smoke gate is blocked because the sandbox denied Playwright’s static server permission to listen on port 5180. P3 village safety remains deferred under the green-gate condition.

## Changes

- **P0 · Guard and danger.** Space and the touch GUARD button use the same press and release methods. Shift, mouse click, and DASH use dash. The regular and hold–release models share the classifier and the 450 ms mash lockout. Fireballs, slams, and minion contacts enter the same defense gate. Feedback distinguishes parry, block, early block, late input, and heavy damage. Knight windups are 0.65 s on Easy and Beginner and 0.45 s on the other tiers. Low HP pulses the vignette and changes the health text and bar. `games/chrono-blade/src/difficulty.ts:72`, `games/chrono-blade/src/sim.ts:664`, `games/chrono-blade/src/PlayScene.ts:2257`, `games/chrono-blade/src/PlayScene.ts:2324`, `games/chrono-blade/src/PlayScene.ts:2560`
- **P1 · Punish and Chrono Break.** Minion parries give knockback, a 1.2 s stun, and a ×3 bonus on the next hit. Slam parries give 40 boss stagger. Chains trigger a 2.5 s Chrono Break after 2 parries on Easy and Beginner or 3 on the other tiers, with a maximum 6 s between consecutive parries. Enemy simulation runs at ×0.35 and cleaves and gold drops are doubled. Each card draft still pauses gameplay. Parry Mastery retains the blessing ID, adds +30/+55/+80 ms, and retains the reflection stagger bonuses. Parry Focus gives +60 ms. Results include parries, blocks, Chrono Breaks, and perfect rate. `games/chrono-blade/src/sim.ts:653`, `games/chrono-blade/src/PlayScene.ts:2347`, `games/chrono-blade/src/results.ts:67`
- **P2 · Wave rhythm.** Build runs for 7 s, Peak for 4 s, and Harvest for 4 s. Build uses tier-scaled spacing and the existing wave composition. The separate peak pack adds both knights and 6–8 slimes even when ordinary waves have reached their live cap, with spawn coordinates clamped at world edges. Harvest attracts visible orbs. The cycle continues after the quota, and each completed peak after the gate opens grants 15% of the current gold balance, rounded to whole gold, and 2 seconds up to the existing 45-second cap. `games/chrono-blade/src/sim.ts:314`, `games/chrono-blade/src/PlayScene.ts:1388`, `games/chrono-blade/src/PlayScene.ts:1454`
- Both locales have the guard and feedback copy, updated controls, and a first-three-runs guard hint. The verifier bot exposes all six requested PARry profiles and records defensive counts and Chrono Breaks using the new scene hooks. Its syntax check passed. The bot matrix remains for the verifier.

## Files changed

- `games/chrono-blade/game.json`
- `games/chrono-blade/src/PlayScene.ts`, `art.ts`, `difficulty.ts`, `results.ts`, `sim.ts`, `strings.ts`, `ui.ts`
- `games/chrono-blade/src/difficulty.test.ts`, `parry.test.ts`, `results-state.test.ts`, `sim.test.ts`
- `e2e/chrono-blade.spec.ts`
- `docs/specs/chrono-blade/1.9.0/bot.mjs`, `parry-mc.json`, `impl-report.md`

## Gate output tail

```text
npm run typecheck
> tsc -p tsconfig.json
exit 0

npm test
Test Files  183 passed (183)
Tests       1660 passed (1660)

npm run test:smoke
[build] 6 game(s) built for local
[WebServer] Error: listen EPERM: operation not permitted 0.0.0.0:5180
Error: Process from config.webServer was not able to start. Exit code: 1
```

Using a temporary single-process Chromium fixture that served the built assets through Playwright routes, 46 Chrono Blade regression and results checks, 2 focused defense checks, and 1 touch hold–release check passed. The repository’s live and cross-game smoke gate remains unverified. `git diff --check` passed.

## Monte Carlo

Seed `20261218`, 2,000 parryable impacts per profile and window. Perfect, skilled, and casual use the specified Gaussian timing distributions. The mash profile uses 180 ms edges and the hold profile keeps its initial guard down throughout. Raw counts and rates are in [parry-mc.json](parry-mc.json).

| Profile | Normal · 160 ms | Demon · 90 ms |
|---|---:|---:|
| Perfect | 1,999 / 2,000 · 99.95% | 1,843 / 2,000 · 92.15% |
| Skilled | 1,624 / 2,000 · 81.20% | 1,093 / 2,000 · 54.65% |
| Casual | 1,064 / 2,000 · 53.20% | 605 / 2,000 · 30.25% |
| Mash | 0 / 2,000 · 0% | 0 / 2,000 · 0% |
| Hold | 0 / 2,000 · 0% | 0 / 2,000 · 0% |

All three required Monte Carlo thresholds passed.
