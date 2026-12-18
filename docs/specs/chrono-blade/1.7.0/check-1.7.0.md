# Check: Chrono Blade 1.7.0 against design-principles.md (working tree, uncommitted). Verifier: Claude t6n, 2026-12-18 14:40
Build: `npm run build --workspace @gf-game/chrono-blade` → `index-B8YgF03T.js`, frozen to scratchpad `cb170`, served on 127.0.0.1:5289.
Before = 1.6.0 at f1df5ae (`before-1.6.0.md`, `before-logs/`). After = this build (`after-logs/`).
Bot: `1.7.0/bot.mjs` with the same seeds, prep 1 and sequential runs. Extra checks: `1.7.0/check170.mjs <dda|saves|p3|p4>`.
I did not edit games/ or e2e/. I did not re-run e2e; the lead reports 46/46.

| Principle | Criterion | Verdict |
|---|---|---|
| P1 | longest near gap < 2.0 s in every run (hunt + slow, loops 1/3/6/10 ×3) | **PASS**: max 1.5 s over 24 runs (1.6.0: 1.7–2.2) |
| P1 | mean near density ≥ 3 for both bots | **PASS**: hunt 6.31–7.79, slow 7.20–7.85 |
| P1 | slow/hunt density ratio 0.6–1.4 | **PASS**: 1.01–1.14 |
| P2 | noparry win rate 20–80 % | **FAIL**: 9/9 = 100 % (1.6.0: 8/9) |
| P2 | noparry fights longer than hunt | **PASS**: 21.6 / 25.0 / 28.9 s vs 16.0 / 15.7 / 16.6 s |
| P2 | hunt win rate ≥ 80 % | **PASS**: 17/18 = 94 % |
| P2 | hunt mean boss HP loss ≥ 25 % of max HP | **PASS on the mean** (29.6 / 29.1 / 32.0 %, n = 6 per loop), but see the note below |
| P2 | ddaDebug: armorMult ramps only without reflects; cooldownMult < 1 only while timeLeft > 40 | **PASS** |
| P3 | skill line in en and zh matches the run | **PASS**: 4/4 real runs match exactly |
| P3 | balance table: slime/goblin hits ≤ loop-1 + 1 | **PASS** at level 2 (as modeled). At level 1 it fails on loops 3–10 (the script says so) |
| P3 | rank 5 kills ≥ 30 % faster than rank 0 | **FAIL, 2 of 30 pairs**: slime at loop 2 (2→2 hits, 0 %) and slime at loop 10 (4→3, 25 %) |
| P4 | forced losses en/zh × desktop/touch: progress line, gold line only below 10 %, no English in zh | **PASS** |
| P4 | real bot losses | 2 occurred (results text not captured by the bot; their summaries are below) |
| Saves / console | 1.0.2 and 1.6.0 saves load unchanged; errors = 0 | **PASS** |

## P1, before (1.6.0) → after (1.7.0)
| loop | hunt longest near gap, 3 runs | hunt density | slow longest near gap | slow density | slow/hunt | gate s (hunt / slow) |
|---|---|---|---|---|---|---|
| 1 | 2.0 2.0 2.0 → **0.6 0.6 0.6** | 3.79 → **7.79** | 1.9 1.9 2.1 → **0.7 1.4 1.3** | 4.08 → **7.85** | 1.08 → 1.01 | 17 / 18 → 8–10 / 10–12 |
| 3 | 2.1 2.0 1.8 → **1.2 0.6 0.6** | 3.91 → **6.87** | 1.8 2.2 2.2 → **0.5 1.4 1.0** | 4.27 → **7.21** | 1.09 → 1.05 | 20 / 21–23 → 12.5–13.5 / 14–17 |
| 6 | 1.9 1.8 2.0 → **0.9 1.5 1.1** | 3.69 → **6.68** | 2.0 2.0 2.0 → **1.1 1.3 0.7** | 3.93 → **7.29** | 1.06 → 1.09 | 25–26 / 26 → 13–14 / 16–19 |
| 10 | 2.1 1.9 2.0 → **1.1 1.2 0.8** | 4.08 → **6.31** | 2.0 2.2 1.7 → **1.3 1.0 0.6** | 4.71 → **7.20** | 1.15 → 1.14 | 24–26 / 25–29 → 14–17 / 14–16 |

The minion phase is now very short: the gate opens at 8–17 s, where 1.6.0 took 17–29 s. Density nearly doubled.
P1 results: 22 wins, 2 defeats (see P4, real losses).

## P2, before → after (loops 1/3/6)
| loop | bot | wins | mean fight s | HP lost % per run | mean lost % | reflects | boss HP left % |
|---|---|---|---|---|---|---|---|
| 1 | hunt | 3/3 → 6/6 | 13.6 → 16.0 | 0 0 0 → 0 70 22 19 58 9 | 0 → **29.6** | 8–11 → 0–13 | all 0 |
| 1 | noparry | 2/3 → **3/3** | 30.1 → 21.6 | 137 93 66 → 52 56 76 | 98.7 → 61.2 | 0 | 0 5.2 0 → 0 0 0 |
| 3 | hunt | 3/3 → 6/6 | 19.9 → 15.7 | 24 48 0 → 12 0 148 0 0 14 | 24.1 → **29.1** | 6–11 → 0–11 | all 0 |
| 3 | noparry | 3/3 → **3/3** | 30.3 → 25.0 | 168 91 91 → 109 93 132 | 116.7 → 111.2 | 0 | all 0 |
| 6 | hunt | 3/3 → 5/6 | 14.1 → 16.6 | 0 25 0 → 100 0 13 16 38 25 | 8.5 → **32.0** | 9–11 → 0–11 | → 17.9 (defeat) 0 … |
| 6 | noparry | 3/3 → **3/3** | 29.7 → 28.9 | 96 114 170 → 122 146 122 | 126.8 → 129.7 | 0 | all 0 |

After = 3 runs from the main batch + 3 extra hunt runs per loop (`hunt-extra-loop*.log`), because the hunt loss was noisy.

- **noparry is still a sure win (9/9).** Mercy works as designed: armorMult rises to 0.30–0.45 in every noparry run. That makes noparry
  fights *shorter* than in 1.6.0 on loop 1 (30.1 → 21.6 s). The 20–80 % band needs more threat for non-parriers, not less armor.
- **hunt pressure ≥ 25 % passes only on the mean, and that mean comes from 3 hunt runs that happened to reflect 0 fireballs**
  (lost 148 %, 57.6 % and 100 %, the last one a defeat). Hunt runs that did reflect (8–13 reflects) lost a median of about 13 %, and 6 of 15 lost under 10 %.
  The reflecting parry player is still mostly safe. Their clock still ends at 80–90 s in most runs.
- **ddaDebug.**
  - Bot runs: in hunt runs with reflects, armorMult stayed at 0.18 (min = max). It rose only in runs with 0 reflects: 0.39–0.43, and up to 0.45 in noparry runs.
    cooldownMult ranged from 0.750 to 1.0.
  - Trace in `check-dda.log`, idle and invulnerable: since-reflect 5.3 s → 0.18; 10.3 → 0.186; 15.3 → 0.276; 20.3 → 0.366; 25.4 → **0.45** (cap).
    One reflect resets it → 0.18.
  - Cooldown by timeLeft: 89.8 → 0.751, 64.8 → 0.876, 44.8 → 0.976, 39.8 → **1.0**, 29.8 → 1.0.

## P3
- **Real runs**, hunt loop 1, each a victory. `cb-results-skill` matched summary.parries / armorBreaks / floor(longestNoHit) and the run state:
  - en desktop: `Parries 13 · Armor breaks 2 · No-hit 13s` (state: 13 / 2 / 13.2)
  - en touch: `Parries 10 · Armor breaks 3 · No-hit 9s` (10 / 3 / 9.8)
  - zh desktop: `彈反 11 · 破甲 3 · 最長無傷 17 秒` (11 / 3 / 17.9)
  - zh touch: `彈反 9 · 破甲 3 · 最長無傷 18 秒` (9 / 3 / 18.7)
- **balance-table** (`node games/chrono-blade/scripts/balance-table.ts`):
  - The hit limit (3 slime / 4 goblin) holds on loops 1–10, modeled with a level-2 cleave. 1.6.0 broke it on loops 5–10.
    The script itself notes that at level 1, before the first level-up, 1.7.0 still breaks it on loops 3–10.
  - Rank 5 vs rank 0 is ≥ 30 % in 28 of 30 pairs. The 2 that miss:
    - **loop 2 slime**: 2 → 2 hits, 0 %
    - **loop 10 slime**: 4 → 3 hits, 25 %

## P4
**Forced cases** in en and zh-TW, at 1280×720 and 844×390 touch. Screenshots are `overnight/playtest/c170/p4-<case>-<lang>-<desktop|touch>.png`.

| case | title | progress line | gold line |
|---|---|---|---|
| boss defeat 40 % | HERO FALLEN / 勇者倒下 | Boss HP left: 40% / 魔王剩餘血量 40% | none |
| boss defeat 7 % | (same) | 7% | So close! One more push! / 差一點！再撐一下就贏了！ |
| boss time-up 7 % | TIME EXPIRED / 時間耗盡 | 7% | So close! A few seconds short! / 差一點！只差幾秒就贏了！ |
| overworld defeat (7 kills) | HERO FALLEN / 勇者倒下 | 33 kills to the Demon Gate / 距離魔王門還差 33 隻 | none |

- Boundary cases (desktop only): 9.6 % displays as 10 % with no gold line; 9.4 % displays as 9 % with the gold line. This matches "below 10 %" on the shown value.
- **zh screens have no Latin letters** in any case. The zh buttons are 營地強化 / 再戰一局, with `[R]` gone; en keeps `PLAY AGAIN [R]`.
- Layout: skill, progress, gold and next-unlock lines sit stacked under the stats without overlap, on desktop and on 844×390.
  The forced runs show Run Time 0:00 because they were forced at once.
- **Real losses** (bot, no screenshot):
  - slow loop 1 run 3: boss defeat at 3 % boss HP, t 67.5 (summary bossHpPct 3, so the gold line is expected).
  - hunt loop 6 run 1: boss defeat at 17.9 %.

## Saves and console
- **Saves.** All three load unchanged (byte-identical in storage): 1.0.2 (loop 2, 1/1/1/1/1), a 1.6.0 save (loop 2, 188 shards) and the 1.6.0 loop-6 seed.
  After a forced win, the stored meta gains no keys (`extraKeys: []`). Only shards and loop +1 changed.
- **Console.** `ERRORS []` in all 39 bot runs (14 logs) and all 4 check logs: 0 console errors and 0 pageerrors. All runs were sequential.

## For the lead
1. **P2 noparry win rate is the open item.** Mercy makes non-parriers *more* certain to win.
   - Options: keep mercy but raise non-parry threat, e.g. fireball damage or AI pace while there is no reflect.
   - Or: lower the mercy cap below 0.45.
   - Or: start the ramp later than 10 s.
2. **P2 parry pressure is satisfied only on paper.** Runs that reflect still lose about 13 % median HP.
   cooldownMult (min 0.75 at timeLeft 90) is the only lever on them, and it is not enough.
3. **P3: two rank-5 slime pairs miss 30 %.** These are integer hit breakpoints: loop 2 at 2 hits, loop 10 at 4→3.
