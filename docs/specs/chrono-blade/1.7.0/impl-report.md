# Chrono Blade 1.7.0 implementation report

## Changes

| Principle | Files and lines | Behavior |
| --- | --- | --- |
| P1 flow | `games/chrono-blade/src/sim.ts:105`, `games/chrono-blade/src/sim.ts:286`, `games/chrono-blade/src/PlayScene.ts:1243` | Uses an 8-second active-time kill window. Each 0.6 kills/s adds one enemy and raises the early-wave reserve by one, up to four. The base reserve is the greater of four or 55% of the last deployed wave size, rounded up. Early waves warn for 0.8s. The fallback is a wave at 10s and then 9s after each due wave, with a 1.5s warning. The arrow, rotating edges, and 22-live cap apply. |
| P2 boss tuning | `games/chrono-blade/src/sim.ts:120`, `games/chrono-blade/src/sim.ts:521`, `games/chrono-blade/src/PlayScene.ts:1787`, `games/chrono-blade/src/PlayScene.ts:1941` | Armored damage is 0.18 through 10 active seconds after entry or reflection, then ramps linearly to 0.45 over 15 seconds. Deflecting a fireball resets the ramp at the moment of reflection. The cooldown multiplier is `1 - min(0.25, max(0, timeLeft - 40) / 200)`. The boss AI timer uses it alongside enrage. The current values are exposed on `playScene.ddaDebug`. The 45 + remaining seconds clock, 90s cap, three prep cards, and fireball damage are carried forward from 1.6.0. |
| P3 skill and progression | `games/chrono-blade/src/sim.ts:336`, `games/chrono-blade/src/sim.ts:582`, `games/chrono-blade/src/PlayScene.ts:2143`, `games/chrono-blade/src/results-state.ts:8`, `games/chrono-blade/src/results.ts:43`, `games/chrono-blade/scripts/balance-table.ts:30` | The skill line displays parries, newly triggered staggers, and the longest active-time no-hit stretch in whole seconds. Actual HP damage closes a streak and the final summary includes the open streak. Stats live in the run and its in-memory summary. The existing meta save structure and reward write path still apply. |
| P4 near-miss | `games/chrono-blade/src/sim.ts:582`, `games/chrono-blade/src/results-state.ts:15`, `games/chrono-blade/src/results.ts:55`, `games/chrono-blade/src/strings.ts:104`, `games/chrono-blade/src/strings.ts:214` | Boss losses show rounded remaining HP. The gold defeat and time-up lines use the displayed percentage below 10%, so 9.6% displays 10% and skips the gold line. Overworld losses show remaining gate kills, including zero. The zh-TW buttons use Chinese labels and retain the R keyboard action. |
| Version and coverage | `games/chrono-blade/game.json:3`, `games/chrono-blade/src/sim.test.ts:82`, `games/chrono-blade/src/sim.test.ts:298`, `games/chrono-blade/src/results-state.test.ts:13`, `e2e/chrono-blade.spec.ts:282`, `e2e/chrono-blade.spec.ts:699` | Manifest 1.7.0. Vitest covers the director, DDA, run stats, threshold boundaries, and both skill translations. Playwright cases cover the shortened warning and attach screenshots for the four P4 outcomes in each language at each viewport. |

## P3 balance

Generated with `node games/chrono-blade/scripts/balance-table.ts`. The model assumes one Sunblade win at the gate quota per loop, level 7, full boss damage, and 80 seconds remaining. It spends `calculateRunShards` rewards on the cheapest camp upgrade until the next upgrade is unaffordable, breaks ties in upgrade order, and carries the remaining balance forward. Hits use a level 2 Sunblade regular cleave before forge upgrades, critical hits, dash, or Fever. The rank comparison uses whole cleave cycles at the same attack cadence.

Rank order is hourglass / whetstone / vitality / greed / swiftness. Hit and time triplets are slime / goblin / knight.

| Loop | Expected ranks | 1.6.0 hits | 1.7.0 hits | Rank 0 hits | Rank 5 hits | Time saved (%) |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | 0 / 0 / 0 / 0 / 0 | 2 / 3 / 5 | 2 / 3 / 5 | 2 / 3 / 5 | 1 / 2 / 3 | 50.0 / 33.3 / 40.0 |
| 2 | 1 / 1 / 1 / 1 / 0 | 2 / 3 / 6 | 2 / 3 / 6 | 2 / 4 / 7 | 2 / 2 / 4 | 0.0 / 50.0 / 42.9 |
| 3 | 2 / 2 / 2 / 1 / 1 | 2 / 4 / 7 | 2 / 4 / 7 | 3 / 5 / 9 | 2 / 3 / 5 | 33.3 / 40.0 / 44.4 |
| 4 | 3 / 3 / 2 / 2 / 2 | 2 / 4 / 7 | 2 / 4 / 7 | 3 / 5 / 10 | 2 / 3 / 6 | 33.3 / 40.0 / 40.0 |
| 5 | 4 / 3 / 3 / 3 / 3 | 3 / 5 / 8 | 2 / 4 / 7 | 3 / 6 / 10 | 2 / 4 / 6 | 33.3 / 33.3 / 40.0 |
| 6 | 4 / 4 / 4 / 4 / 4 | 3 / 5 / 8 | 2 / 4 / 7 | 3 / 6 / 11 | 2 / 4 / 6 | 33.3 / 33.3 / 45.5 |
| 7 | 5 / 5 / 5 / 5 / 4 | 3 / 5 / 8 | 2 / 4 / 7 | 4 / 7 / 12 | 2 / 4 / 7 | 50.0 / 42.9 / 41.7 |
| 8 | 5 / 5 / 5 / 5 / 5 | 3 / 5 / 9 | 2 / 4 / 7 | 4 / 7 / 12 | 2 / 4 / 7 | 50.0 / 42.9 / 41.7 |
| 9 | 5 / 5 / 5 / 5 / 5 | 3 / 6 / 10 | 2 / 4 / 8 | 4 / 7 / 13 | 2 / 4 / 8 | 50.0 / 42.9 / 38.5 |
| 10 | 5 / 5 / 5 / 5 / 5 | 3 / 6 / 11 | 3 / 4 / 8 | 4 / 8 / 14 | 3 / 4 / 8 | 25.0 / 50.0 / 42.9 |

- **Hit limit passes at level 2.** Loops 1–10 stay within the loop-1 limits of 3 slime and 4 goblin hits. The 1.6.0 curve exceeded those limits on loops 5–10. At level 1 before the first level-up, the corresponding limit is exceeded on loops 3–10.
- **Late enemy HP changed from 0.32 to 0.151 per step after loop 3.** At loop 10, HP goes from 93 / 178 / 331 to 67 / 128 / 238. At three-decimal precision, 0.152 already raises loop-10 goblin HP to 129, which needs five cleaves at 32 damage. Earlier steps, enemy attack, and the boss curve retain their 1.6.0 values.
- **Rank 5 time savings miss the 30% target for two pairs.** Loop-2 slime is 2 → 2 hits (0%) and loop-10 slime is 4 → 3 hits (25%). The other 28 pairs meet the threshold.

## Verification

| Acceptance | Status |
| --- | --- |
| P1 fast and half-speed hunt gap, density and density ratio on loops 1/3/6/10 | Unverified. The director unit cases pass. Chromium could not start for the bot runs. |
| P2 no-parry versus prep-1 hunt win rates, fight duration and pressure on loops 1/3/6 | Unverified. The multiplier, timer and damage unit cases pass. Chromium could not start for the bot runs. |
| P3 correct skill labels and values in en and zh-TW, compact desktop and phone layout | Strings and summary unit cases pass. In-browser layout and value assertions remain unverified. See balance verdicts above. |
| P4 en and zh-TW screenshots for four outcomes | Threshold, reason, and zero-kills unit cases pass. The 16 browser screenshot cases were discovered. Screenshot capture and visual checks remain unverified. |

Vitest passed for Chrono Blade plus dictionary parity, strings, i18n, and locale tests.

```text
 Test Files  9 passed (9)
      Tests  113 passed (113)
   Duration  675ms (transform 444ms, setup 0ms, collect 919ms, tests 137ms, environment 1ms, prepare 654ms)
```

`npm run typecheck` passed with exit 0.

```text
> typecheck
> tsc -p tsconfig.json
```

`npm run build --workspace @gf-game/chrono-blade` passed with exit 0.

```text
✓ 61 modules transformed.
rendering chunks...
computing gzip size...
dist/local/index.html                    0.64 kB │ gzip:   0.40 kB
dist/local/assets/index-C1ocoaML.js  1,636.02 kB │ gzip: 388.80 kB
✓ built in 3.60s
```

Playwright discovery passed. Browser execution was skipped after Chromium failed at the macOS Mach-port bootstrap permission check.

```text
Total: 46 tests in 2 files
browserType.launch: Target page, context or browser has been closed
bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer: Permission denied (1100)
```

`git diff --check` passed. Changes are uncommitted.
