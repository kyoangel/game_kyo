# Chrono Blade 1.8.0 implementation report

Implemented against 1.7.1 (`8f951df`). The game manifest is 1.8.0 (`games/chrono-blade/game.json:3`).

## Rules and constants

The tier table lives in `games/chrono-blade/src/difficulty.ts:28`. Quotas are loop 1 / increment / cap, and each attack or HP multiplier applies after the 1.7.1 loop scaling.

| Tier | Minion atk / HP | Boss atk / HP | Armored damage | Gate | Start / kill seconds | Wave / knight share | HP mercy | Shards | Unlock |
|---|---:|---:|---:|---:|---:|---:|---|---:|---|
| Easy | .60 / .80 | .60 / .70 | .30 | 32 / +3 / 44 | 40 / +1.2 | .80 / .50 | Full at ≤50% | .60 | Open |
| Beginner | 1 / 1 | 1 / 1 | .18 | 38 / +4 / 54 | 35 / +1.0 | 1 / 1 | Full at ≤35% | .85 | Open |
| Normal | 1.50 / 1.25 | 1.25 / 1.10 | .18 | 44 / +4 / 60 | 30 / +.8 | 1.10 / 1.25 | Full at ≤35% | 1 | Open |
| Hard | 1.90 / 1.50 | 1.45 / 1.25 | .10, locks at 66% and 33% | 50 / +5 / 70 | 28 / +.7 | 1.20 / 1.25 | Melee ×.90 at ≤35% | 1.40 | Normal win |
| Demon Lord | 2.40 / 1.80 | 1.75 / 1.40 | 0 | 56 / +5 / 76 | 25 / +.6 | 1.30 / 1.50 | None | 1.80 | Hard win |

- **Save and run setup.** Old saves load as Beginner with five zero steps and empty clears. Sanitization filters and deduplicates clear IDs, clamps finite numeric steps to integers in [−2, 2], and falls back to Beginner for invalid or locked selections. Runs capture tier and step at start. Wave sizes round to whole enemies before the live cap, and fractional knights carry across spawned waves. Hourglass adds 3 seconds per rank up to 45. Boss time starts at 45 plus the remaining overworld seconds, capped at 90. `sim.ts:153`, `sim.ts:257`, `sim.ts:301`, `sim.ts:329`, `sim.ts:353`, `sim.ts:397`, `sim.ts:554`
- **DDA.** Each step adds 6% attack and 5% wave size and subtracts 4% boss cooldown. A defeat or time-up counts at 15 active seconds with at least 25% quota progress or boss entry. A win counts upward at 50% hero HP or more. Pause exits and restarts bypass run rewards. Saving updates only the run tier’s step, records a first clear, and reuses the same reward snapshot on a write retry. The scripted reload streak observed 0 → −1 → −2 → −2. `difficulty.ts:62`, `difficulty.ts:101`, `difficulty.ts:119`, `results-state.ts:44`, `e2e/chrono-blade.spec.ts:190`
- **Boss.** Hard’s two lock lines use whole-HP ceilings and each crossing consumes a stagger. Hard and Demon gain zero stagger from melee, dash and lightning. All tiers keep 50 base stagger per reflected hit and 68/78/88 with the blessing. A break gives 3 seconds at double damage with a 30%-of-max-HP damage budget. Full mercy uses ×1.35 cooldown and ×.80 melee damage. The 1.7.1 no-reflect and time-surplus adjustments layer onto tier mercy and the run’s cooldown step. The fan timer pauses in stagger and enforces an actual launch after at most 3.5 active unstaggered seconds, with a 0.45-second base charge and up to 0.75 seconds of advance warning for a forced fan. Hard armor feedback is limited to once per 1.5 active seconds. `sim.ts:118`, `sim.ts:577`, `sim.ts:603`, `sim.ts:610`, `difficulty.ts:130`, `PlayScene.ts:1838`, `PlayScene.ts:2022`
- **Shards.** The kill component pays 0.75 per credited kill up to the quota. A win adds 15 and 0.5 per unused second. The tier multiplier follows greed and loop multipliers before rounding, with the existing 8-shard minimum. DDA contributes zero to the multiplier. `sim.ts:658`
- **UI and debug.** Camp shows five localized pills with 0–4 skulls, shard multipliers, and lock conditions. Left/Right, 1–5, click and tap use the same unlock rule. PLAY saves the selection before entering the run. The 104-design-pixel hit areas rendered at about 56.3 px on 844×390. The HUD and results show the selected tier, Normal and above show the first pad-affordability hint once per run, and Hard and Demon show the boss-entry notice. The English notice uses the wording in TASK-impl. `CampScene.ts:94`, `CampScene.ts:348`, `PlayScene.ts:216`, `PlayScene.ts:707`, `PlayScene.ts:1249`, `PlayScene.ts:1800`, `results.ts:38`, `strings.ts:10`, `strings.ts:133`

Source references without a directory are relative to `games/chrono-blade/src/`, except for the repository-root `e2e/` references.

## Balance findings and open acceptance checks

The specified quota constants are in place. The five initial loop-1 hunt pilots at step 0 used incidental pad purchases and predated the final fan deadline adjustment. All five gate times were below their bands, and the Hard sample broke monotonic shards per minute. None of these runs bought a pad. Each row is one run.

| Tier | Result | Gate s (target) | Hero HP at boss | Longest P1 gap s | Shards/min |
|---|---|---:|---:|---:|---:|
| Easy | Win | 9.3 (18–28) | 100% | 1.5 | 223.3 |
| Beginner | Win | 8.8 (22–32) | 100% | 0.9 | 273.1 |
| Normal | Win | 9.1 (25–38) | 100% | 0.7 | 289.0 |
| Hard | Defeat | 10.5 (28–42) | 100% | 0.6 | 222.7 |
| Demon Lord | Win | 13.1 (30–45) | 100% | 0.6 | 544.1 |

On the final build, one pad-seeking hunt run each on Normal, Hard and Demon won and bought eight pad ranks. Gate times were 21.5 / 22.2 / 23.2 s, and boss entry HP was 100% in all three. The full five-run-per-cell matrix, pad ablation, human-ish calibration, and cross-loop P1 and P2 performance bands remain unverified. The eight pilot logs each ended with `ERRORS []`.

I used the exact DDA percentages from the task. The prose about DDA staying below half of every tier gap conflicts with those values. A +2 wave-size step puts Beginner at ×1.10, equal to unadjusted Normal.

The Beginner balance table passed the P3 slime/goblin loop-1 + 1 hit limit. The 30% rank-5 cleave-time target missed for slime at loop 2 (0.0% saved) and loop 10 (25.0%). P3 skill metrics and all four P4 loss presentations passed in both locales at 1280×720 and 844×390.

## Test tails

```text
npm test -- games/chrono-blade scripts/dictionaries.test.ts
Test Files  4 passed (4)
Tests       95 passed (95)

npm run typecheck
> tsc -p tsconfig.json
exit 0

npm run build:local
[build] 6 game(s) built for local

Playwright regression selection
42 passed (5.9m)
Playwright final-build Hard fan deadline
1 passed (3.1s)

git diff --check
exit 0
```

The sandbox denied TCP listen and Chromium’s default multi-process bootstrap. The Playwright runs used a temporary single-process Chromium fixture with requests fulfilled from the local build. The Camp checks covered keys, clicking, tapping, locked pills, persistence, layout bounds, and the HUD badge. The results checks covered title, badge and detail spacing and captured the four loss cases in both locales at both viewport sizes.

## Round 2

Applied Ruling 11 to Chrono Blade 1.8.0. The new table supersedes the recovery, pad pricing, quota, and shard values above where specified (`games/chrono-blade/src/difficulty.ts:32`).

| Tier | Level-up heal | Fountain heal / cooldown | Pad cost × | Gate loop 1 / increment / cap | Shards × |
|---|---:|---:|---:|---:|---:|
| Easy | 25% | 100% / 6 s | 0.8 | 42 / +4 / 58 | 0.6 |
| Beginner | 25% | 100% / 6 s | 1.0 | 58 / +5 / 78 | 0.85 |
| Normal | 10% | 50% / 15 s | 1.5 | 70 / +6 / 94 | 1.0 |
| Hard | 0% | 30% / 20 s | 2.0 | 86 / +7 / 114 | 1.4 |
| Demon Lord | 0% | 20% / 25 s | 2.5 | 98 / +8 / 130 | 2.4 |

- Level-up healing uses the new maximum HP. The fountain caps recovery at missing HP and displays the amount actually restored on Normal, Hard, and Demon. Easy and Beginner show the full-heal message. Both dictionaries include the amount restored and a general healing-pad label. `games/chrono-blade/src/sim.ts:471`, `games/chrono-blade/src/sim.ts:530`, `games/chrono-blade/src/PlayScene.ts:1381`, `games/chrono-blade/src/strings.ts:35`, `games/chrono-blade/src/strings.ts:159`
- The forge and anvil round the scaled base price to whole gold. Purchases, pad availability, displayed prices, and the Forge ready hint all read that price from the same helper. Anvil purchases still heal by their HP gain. `games/chrono-blade/src/sim.ts:480`, `games/chrono-blade/src/PlayScene.ts:1372`, `games/chrono-blade/src/PlayScene.ts:1528`
- Unit tests cover all five rows, level-up HP, fountain caps and cooldowns, cost rounding, purchase thresholds and deductions, and quota progression through the cap. The browser test restored 50 HP on a Normal fountain, observed its 15-second cooldown and localized heal text, and verified that the first forge purchase starts at 27 gold. `games/chrono-blade/src/difficulty.test.ts:14`, `games/chrono-blade/src/difficulty.test.ts:176`, `e2e/chrono-blade.spec.ts:244`

Post-tuning balance calibration remains pending. The calibration bot’s `PADSEEK` still compares gold against base pad costs, so a run can approach a pad before it can afford its scaled price. `docs/specs/chrono-blade/difficulty/bot.mjs:213`

### Round 2 test tails

```text
npm test -- games/chrono-blade scripts/dictionaries.test.ts
Test Files  4 passed (4)
Tests       100 passed (100)

npm run typecheck
> tsc -p tsconfig.json
exit 0

npm run build:local
[build] 6 game(s) built for local

Playwright e2e/chrono-blade.spec.ts, single-process Chromium
45 passed (2.0m)

git diff --check
exit 0
```

## Round 3

Updated test expectations for the lead’s retuned constants. The SHA-256 of `games/chrono-blade/src/difficulty.ts` matched before and after this round.

- `games/chrono-blade/src/difficulty.test.ts` checks the revised tier rows, gate progression and caps, Hard’s lock lines at the higher boss HP, the Hard loop-2 shard cap, and Normal’s zero level-up heal and rounded pad prices.
- `games/chrono-blade/src/sim.test.ts` reads Beginner armor from `TIERS` for behavior tests and updates the Beginner quota, loss progress, and capped shard reward.
- `games/chrono-blade/src/results-state.test.ts` uses the revised loop-2 quotas and a qualifying loss at the new kill threshold.
- `e2e/chrono-blade.spec.ts` expects Normal’s 82-kill quota, ×1.7 minion attack, and revised forge and anvil prices. The browser test expectations were updated for the next browser run.

### Round 3 test tails

```text
npm test -- games/chrono-blade scripts/dictionaries.test.ts
Test Files  4 passed (4)
Tests       100 passed (100)

npm run typecheck
> tsc -p tsconfig.json
exit 0

git diff --check
exit 0
```

## Round 4

Implemented Rulings 12 and 13 on 1.8.0.

- Vampiric Edge scales kill, critical-hit, and parry healing by ×1 / ×1 / ×0.4 / ×0.25 / ×0.25 from Easy through Demon Lord. Healing rounds to whole HP, with a floor of zero and a cap at missing HP. Blessing cards show the base percentages. `games/chrono-blade/src/difficulty.ts:33`, `games/chrono-blade/src/difficulty.ts:127`, `games/chrono-blade/src/PlayScene.ts:1117`, `games/chrono-blade/src/PlayScene.ts:1178`, `games/chrono-blade/src/PlayScene.ts:1193`, `games/chrono-blade/src/PlayScene.ts:2010`
- Minion hits use the lesser of the tier multiplier and ×1.5 during the first 10 active seconds. DDA applies after the cap. The attack is evaluated when a minion lands a hit, so enemies already on the field use their full tier multiplier at 10 seconds. `tierDebug.effectiveMinionAtkMult` reports the current value including DDA, and `tierDebug.minionAtkMult` reports the value after grace. `games/chrono-blade/src/difficulty.ts:122`, `games/chrono-blade/src/sim.ts:564`, `games/chrono-blade/src/PlayScene.ts:216`, `games/chrono-blade/src/PlayScene.ts:1517`
- Beginner armored damage is ×0.12. Normal armored damage is ×0.08 and its gate is 90 / +6 / 116. Hard’s gate is 112 / +7 / 142. `games/chrono-blade/src/difficulty.ts:41`
- Tests cover all five healing multipliers and grace boundaries, DDA stacking, and the revised quotas and armor. The browser expectations include the new Normal quota and effective opening multiplier. This round ran the requested Vitest suites, typecheck, and local build. `games/chrono-blade/src/difficulty.test.ts:203`, `games/chrono-blade/src/results-state.test.ts:45`, `e2e/chrono-blade.spec.ts:186`

### Round 4 test tails

```text
npm test -- games/chrono-blade scripts/dictionaries.test.ts
Test Files  4 passed (4)
Tests       111 passed (111)

npm run typecheck
> tsc -p tsconfig.json
exit 0

npm run build:local
[build] 6 game(s) built for local

git diff --check
exit 0
```

## Round 5

Aligned the tests with Beginner boss attack ×1.2, Normal quota 92 / +6 / 118, Vampiric Edge multipliers ×0.09 / ×0.075 / ×0.065 on Normal / Hard / Demon, and a ×1.0 opening grace cap before DDA. The SHA-256 of `difficulty.ts` matched before and after the round.

- `games/chrono-blade/src/difficulty.test.ts` covers the retuned tier rows, Normal’s loss threshold, Vampiric Edge rounding, and the grace cap with positive and negative DDA.
- `games/chrono-blade/src/sim.test.ts` verifies Beginner’s revised boss attack from loop 1 through 8.
- `games/chrono-blade/src/results-state.test.ts` uses Normal’s revised loop-2 quota of 98.
- `e2e/chrono-blade.spec.ts` expects the 92-kill Normal gate and the ×1.0 effective attack at run start. Browser execution remains pending.

### Round 5 test tails

```text
npm test -- games/chrono-blade scripts/dictionaries.test.ts
Test Files  4 passed (4)
Tests       111 passed (111)

npm run typecheck
> tsc -p tsconfig.json
exit 0

git diff --check
exit 0
```
