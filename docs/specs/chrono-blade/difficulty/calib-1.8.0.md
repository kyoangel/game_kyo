# Calibration: Chrono Blade 1.8.0 (working tree, uncommitted). Verifier: Claude t6n, 2026-12-18

**Build:** a frozen copy of the working tree, built with `npm run build --workspace @gf-game/chrono-blade -- --outDir <scratch>/cb180`.
- Bundle `index-DJMaiApC.js`, game.json 1.8.0. The working tree was 10 modified files plus 2 new ones (`difficulty.ts`, `difficulty.test.ts`).
- Served on 127.0.0.1:5294.

**Method:**
- Bot: `difficulty/bot.mjs`. Loop 1, fresh camp, DDA step 0, `PADSEEK=1`, cells run sequentially.
- Logs: `difficulty/calib180-logs/`. Every cell ended `ERRORS []`.

**tierDebug confirms each tier was applied.** In every run, tier, step 0, quota, minion/boss multipliers, wave multiplier, armor and kill bonus match `difficulty.ts`, and `savedTierAfterRun` equals TIER.

## 1. Hunt bot with pad seeking, 3 runs per tier (medians)
| Tier | Win | Gate s (band) | Kills/s | HP at boss entry | Fight s | Shards | Expected shards/min | Max P1 gap s | Pad buys (of 8) | Quota / mult (tierDebug) |
|---|---|---|---|---|---|---|---|---|---|---|
| Easy | 3/3 | **17.5** (18–28) | 1.83 | **100 %** (≥85) | 6.9 | 80 | 176.8 | 1.4 | 7, 7, 7 | 32; minion .6/.8, boss .6/.7, armor .30, kill +1.2 |
| Beginner | 3/3 | **17.4** (22–32) | 2.18 | **100 %** (≥75) | 11.2 | 120 | 219.9 | 1.0 | 7, 7, 6 | 38; 1/1, 1/1, armor .18, +1.0 |
| Normal | 3/3 | **19.4** (25–38) | 2.27 | **100 %** (50–80) | 11.9 | 148 | 261.7 | 1.2 | 7, 8, 8 | 44; 1.5/1.25, 1.25/1.1, .18, +.8 |
| Hard | 3/3 | **19.9** (28–42) | 2.51 | **100 %** (35–65) | 14.8 | 218 | 309.1 | 0.6 | 8, 8, 8 | 50; 1.9/1.5, 1.45/1.25, .10 + locks, +.7 |
| Demon | 3/3 | **21.2** (30–45) | 2.64 | **100 %** (25–55) | 43.4 (30–71) | 265 | **219.9** | 0.9 | 8, 8, 8 | 56; 2.4/1.8, 1.75/1.4, 0, +.6 |

Kills/s is quota divided by gate time; the PADSEEK detour time is included. Bold marks values outside the band.

## 2. No-parry bot with pad seeking, Hard and Demon, 2 runs each
| Tier | Result | Boss HP left | Lock line | Reflects | Fight s |
|---|---|---|---|---|---|
| Hard | timeout, timeout | **66.0 %** both (792 / 1200) | Never crossed: HP stopped at exactly `ceil(1200 × 0.66)` = 792, and the 33 % line was never reached | 0 | 91.3, 90.8 |
| Demon | defeat, defeat | **100 %** both (1344 / 1344; zero chip) | n/a | 0 | 25.3, 27.9 |

Both tiers pass "no parry, no win". Hard's lock holds under 90 s of chip damage.

## 3. Quota that would centre the median gate time in its band (kills/s held constant)
| Tier | Band mid | Current loop-1 quota | **Quota A** = kills/s × mid | Quota B (pad detour as fixed overhead) |
|---|---|---|---|---|
| Easy | 23 | 32 | **42** | 46 |
| Beginner | 27 | 38 | **59** | 66 |
| Normal | 31.5 | 44 | **71** | 82 |
| Hard | 35 | 50 | **88** | 101 |
| Demon | 37.5 | 56 | **99** | 113 |

How the B column is computed: B treats the median time spent standing on pads (4.2–5.5 s) as a fixed cost, and computes B = (quota / (gate − padNearSec)) × (mid − padNearSec). Walking to the pads is not subtracted, so B is an upper estimate.
- **Caps also need raising.** A and B for Normal, Hard and Demon are above today's caps (60, 70, 76), so the per-loop increments and caps must rise with the loop-1 values.
- **"Kills/s stays the same" is optimistic.** The spawn director grows waves with kill speed, and kills/s already rises with tier here (1.83 → 2.64) because the waves are bigger. Expect the real gate time at quota A to land slightly short of mid. Re-measure after the change.

## Findings beyond the task (for the lead)
1. **HP at boss entry is 100 % in every tier.** That misses the bands for Normal, Hard and Demon.
   - The overworld minimum HP was 83–100 of the starting 100 HP, even on Demon (2.4× minion attack). Minions still barely touch the hunt bot.
   - Max HP then grows to 271–360 (levels plus anvil), and the hero arrives full.
   - Whether the gain from leveling and the anvil also refills current HP was not checked.
   - The higher quotas in §3 add exposure, but probably not enough to reach 50–80 % on their own.
2. **The overworld clock is never the limit.** The clock at the gate was 38.5–44.7 s (cap 45), and the boss clock at entry was 83–89 s (cap 90) in every tier. The time-surplus pressure is always at maximum and the clock offers no tension.
3. **Pads are cheap.** Every pad-seeking run bought 6–8 of the 8 ranks by about 20 s and still ended with 88–355 gold. The "pads are needed" check (nopad ≤ hunt − 15) has not been run yet.
4. **Expected shards per minute breaks monotonicity at Demon:** 176.8 < 219.9 < 261.7 < 309.1, then **219.9**.
   - Demon fights are long (30–71 s) because only staggered damage counts, and the hunt bot reflected 26 % of fans in reach.
   - The Demon win rate here is 3/3, above the 30–70 band. The human-ish bot has not been run.
5. **The boss fights heal.** `bossHpLostPct` reached 146–348 % in long fights (Demon hunt, Hard noparry) while hpEnd stayed at 88–100 %, so the hero is healed during the boss fight. The Hard no-parry runs ended at 94–100 % HP after 90 s. Damage taken in the boss fight is not a threat at the bot's skill.
6. **Sample size.** Three runs per hunt cell and two per noparry cell is calibration only, not the ≥5-run acceptance matrix in CONSENSUS.
