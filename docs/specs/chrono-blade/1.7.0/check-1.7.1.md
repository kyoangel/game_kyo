# Check round 2: Chrono Blade 1.7.1 boss DDA retune (P2). Verifier: Claude t6n, 2026-12-18 15:25
Build: `npm run build --workspace @gf-game/chrono-blade` built the working tree (game.json 1.7.1) → `index-CtKrLi6r.js`.
It was frozen to scratchpad `cb171` and served on 127.0.0.1:5289. I ran `1.7.0/bot.mjs` with prep 1, sequentially; logs are in `1.7.0/after171-logs/`.
I did not edit games/ or e2e/.
The 5 runs per bot per loop were all run. noparry was then extended by 3 runs per loop, because 11/15 sat one win below the 80 % edge (`noparry-extra-loop*.log`).

| Criterion | 1.7.0 (check-1.7.0) | 1.7.1 | Verdict |
|---|---|---|---|
| noparry win rate 20–80 %, pooled | 9/9 = 100 % | **11/15 = 73 %**; with the 9 extra runs, **15/24 = 63 %** | **PASS** |
| noparry fights longer than hunt | 25.2 vs 16.1 s | **25.3 s** (24.9 s over 24 runs) vs **15.0 s** | **PASS** |
| hunt win rate ≥ 80 % | 17/18 | **15/15 = 100 %** | **PASS** |
| hunt mean boss HP lost ≥ 25 % | 30.2 % | **30.7 %** | **PASS** |
| hunt, runs with ≥ 5 reflects: mean HP lost | about 13 % median | **25.0 % mean** (median 27.9 %, n = 13) | **at the line** (see 3.) |
| Regression: P1 gap < 2.0 s; win; hunt loops 1 and 10 ×2 | – | gaps 1.2 / 0.9 / 1.2 / 0.4 s, 4/4 wins | **PASS** |
| Console / pageerrors | 0 | 0 in 9 of 10 logs; 1 × ERR_CONNECTION_RESET in `noparry-extra-loop1.log` (Python server; the run finished) | **PASS** (harness only) |

## 1. P2 table (1.7.1, 5 runs per bot per loop)
| loop | bot | wins | fight s per run | mean fight | HP lost % per run | mean lost % | reflects | boss HP left % |
|---|---|---|---|---|---|---|---|---|
| 1 | noparry | 4/5 | 23.0 25.2 23.9 34.3 26.0 | 26.5 | 95 133 100 216 145 | 137.8 | 0 ×5 | 0 0 **9.3** 0 0 |
| 1 | hunt | 5/5 | 10.6 22.7 9.9 16.9 19.5 | 15.9 | 0 86 0 28 52 | 33.1 | 11 2 11 6 7 | all 0 |
| 3 | noparry | 4/5 | 25.7 22.1 23.0 26.7 21.9 | 23.9 | 150 80 100 181 113 | 124.8 | 0 ×5 | 0 0 17.4 0 0 |
| 3 | hunt | 5/5 | 15.9 16.5 13.6 16.2 18.9 | 16.2 | 38 36 14 34 50 | 34.8 | 11 7 11 9 3 | all 0 |
| 6 | noparry | 3/5 | 31.6 23.7 22.3 26.5 23.7 | 25.6 | 195 151 100 187 100 | 146.6 | 0 ×5 | 0 0 36.2 0 35.9 |
| 6 | hunt | 5/5 | 13.6 13.4 12.0 13.1 11.6 | 12.7 | 43 15 38 25 0 | 24.3 | 10 11 8 9 11 | all 0 |

The extra noparry runs gave: loop 1 L L L (boss at 3.4 / 4.7 / 9.1 %), loop 3 W W L (31.5 %), loop 6 L W W (35.9 %).
Per loop, noparry wins 4/8, 6/8 and 5/8. Loop 1 losses are all near-misses (3–9 % boss HP left). Loop 6 losses sit at about 36 %.

Hunt HP lost, split by reflects:
- **≥ 5 reflects:** n = 13, mean **25.0 %**, median 27.9 %, all wins. Per loop: 20.0 / 30.8 / 24.3 %.
- **< 5 reflects:** n = 2 (2 and 3 reflects), lost 85.5 % and 50.4 %, both wins.

**ddaDebug ranges.** The bot samples every 100 ms over the whole run, so the min/max values also include the overworld defaults (1.0).
- **armorMult:** 0.18 in every run; the armor mercy is gone.
- **cooldownMult:**
  - noparry: 0.63–0.64 at full no-reflect pressure plus the time surplus.
  - hunt: 0.747–0.75 (time surplus only; at 90 s the time-only value is 0.75).
  - Runs in mercy reached a max of 1.048 (hunt loop 6 run 1).
- **meleeDamageMult:**
  - noparry: up to 1.35 (full no-reflect).
  - hunt: 1.0 in 11/15 runs; up to 1.35 only in the runs that went 10–19 s without a reflect.
  - Mercy minimum: **0.8** (hunt loop 6 run 1); 0.958–0.978 in noparry runs (0.8 × no-reflect).
- **fireballSpeedMult:** 1.33–1.35 in every run (the boss is entered at 86–90 s).
- **Mercy seen.** Whenever hpRatio ≤ 0.35:
  - hunt loop 6 run 1: hpRatio 0.319 → cooldown max 1.048, melee min 0.8.
  - noparry runs with hpRatio 0.05–0.11 → melee min 0.958 / 0.978, cooldown floor raised to 0.69–0.72 instead of 0.63.
- **sinceReflect** max: hunt 4–11 s (19 s in the 2-reflect run); noparry 18–31 s.

## 2. Regression (hunt)
| run | result | longest near gap | density | gate s | fight s | HP lost % | reflects |
|---|---|---|---|---|---|---|---|
| loop 1 #1 | win | 1.2 | 7.20 | 10.3 | 13.4 | 11.0 | 13 |
| loop 1 #2 | win | 0.9 | 7.84 | 7.8 | 12.5 | 20.3 | 10 |
| loop 10 #1 | win | 1.2 | 5.97 | 15.9 | 14.5 | 36.3 | 10 |
| loop 10 #2 | win | 0.4 | 6.87 | 13.1 | 15.1 | 50.7 | 9 |

## 3. Margins and the constants I would move (no edits made)
No criterion misses. Two of them have thin margins.
- **The reflecting parry player sits on the 25 % line** (mean 25.0 %; loop 1 20.0 %, loop 6 24.3 %).
  - At 86–90 s on entry, the only levers active on them are `TIME_SURPLUS_COOLDOWN_SCALE` and `TIME_SURPLUS_FIREBALL_SPEED_CAP`.
    The fireball speed cap is already maxed every fight.
  - At 90 s the cooldown is 0.75; `TIME_SURPLUS_COOLDOWN_FLOOR` 0.65 is only reached at 110 s, which the 90 s cap never allows.
  - To add margin, I would **lower `TIME_SURPLUS_COOLDOWN_SCALE` from 200 to about 150**, which gives 0.67 at 90 s.
    The other option is to raise `TIME_SURPLUS_FIREBALL_SPEED_CAP` from 0.35 toward 0.45.
  - Both affect only players with time in hand, which is P2's "pressure when there is time".
- **The noparry rate looks fine pooled (63 %), but it is uneven by loop.** Loop 1 losses are 3–9 % near-misses; loop 6 losses are at 36 %.
  - If loop 6 should stay at 20–80 % with a margin, leave it. It is 5/8.
  - If the lead wants the noparry outcome closer to 50 %, `NO_REFLECT_MELEE_DAMAGE_MULT` 1.35 is the cleaner knob.
    Moving it down (for example to 1.25) raises the win rate; moving it up lowers it.

Notes:
- Every noparry fight has 0 reflects (the bot guarantees it).
- "HP lost %" is gross damage taken in the fight ÷ max HP at entry. Healing is not subtracted, so noparry values above 100 % are normal.
