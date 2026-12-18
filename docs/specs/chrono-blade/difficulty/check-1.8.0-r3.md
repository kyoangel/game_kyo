# Acceptance round 3: Chrono Blade 1.8.0 after round 4 (rulings 12, 13). Verifier: Claude t6n, 2026-12-18

**Verdict: not accepted. Ruling 12 narrowed the vampiric-edge effect, but it is still the biggest single driver. Ruling 13 (start grace) did not stop the no-pad bot from dying early.**

Passing:
- Every Easy check.
- Hard gate time and Hard HP at boss entry.
- Every no-parry cell on Hard and Demon (0 %).
- The no-pad check, shards per minute and P1 (ex-village).
- Normal gate time, now exactly at the floor (25.0 s).
- Demon gate time.
- On loop 3 the tiers still order correctly.

Still failing:

| Tier | Check | Result | Over the band by |
|---|---|---|---|
| Normal | hunt win % | 100 | +5 |
| Normal | human-ish win % | 100 | +10 |
| Normal | no-parry win % | 100 | +40 |
| Normal | HP at boss entry | 96.9 % | +17 |
| Beginner | no-parry win % | 100 | +10 |
| Hard | hunt win % | 100 | +10 |
| Hard | human-ish win % | 80 | +10 |
| Demon | hunt win % | 80 | +10 |
| Demon | human-ish win % | 80 | +35 |
| Demon | HP at boss entry | 100 % | +45 |

Compared with check-1.8.0-r2, the fail list is almost the same. The gate fails are fixed. The new entry, Demon hunt +10, is one run over the band at n = 5.

## Build and method

**Build:**
- Froze a fresh copy of the working tree to scratch: bundle `index-CmqICe3T.js`, game.json 1.8.0. The diff against `8f951df` is 10 files, +624/−184.
- Constants confirmed in `difficulty.ts`:
  - `vampiricMult` 1 / 1 / 0.4 / 0.25 / 0.25 (Easy to Demon).
  - `START_GRACE_SECONDS = 10`, `START_GRACE_MINION_ATK_CAP = 1.5`.
  - Beginner armor 0.12. Normal armor 0.08 and gate 90/+6/116. Hard gate 112/+7/142.
- Confirmed in the bundle: gates `first:90,perLoop:6,cap:116` and `first:112,perLoop:7,cap:142`.
- Served on 127.0.0.1:5297. I stopped the server afterwards.

**The grace is active:** `tierDebug.effectiveMinionAtkMult` shows a minimum of 1.5 on Normal, Hard and Demon, and their full values (1.7, 1.9 and 2.4) after 10 s.

**Matrix:**
- Run sequentially. Loop 1, fresh camp, DDA step 0, PADSEEK=1 except for no-pad.
- Cells: hunt and human-ish ×5 on every tier. No-parry ×5 on Easy, Beginner and Normal, and ×3 on Hard and Demon. No-pad ×4 on Normal, Hard and Demon.
- Loop 3: 2 hunt runs per tier with the expected camp ranks from `balance-table.ts` (hourglass 2, whetstone 1, vitality 1, greed 1, swiftness 1), `highestLoop`/`selectedLoop` 3, and PADSEEK=1.
- 93 runs in all. Every cell ended `ERRORS []`. Nothing was carried over from earlier rounds.
- Logs are in `check180r3-logs/`.

## Per-cell results

Medians, except where noted. "HP" is % of max HP.

Column notes:
- **Gate s** and **Fight s** are seconds.
- **Shards** is the mean.
- **Shards/min** is mean shards ÷ mean active minutes.
- **P1** is the max gap, raw / ex-village.
- **Refl** is the reflect rate on fireballs in reach.
- **Early** is the number of deaths under 10 active seconds, with their times.

| Cell | n | Win % | Results | Gate s | HP boss | HP end | Fight s | Shards | Shards/min | P1 raw / exV | Refl | Pad buys | Early (< 10 s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hunt easy | 5 | 100 | WWWWW | 21.2 | 100 | 95.1 | 6.7 | 88.0 | 175.4 | 1.7 / 0.8 | 0.71 | 38 | 0 |
| hunt beginner | 5 | 100 | WWWWW | 23.5 | 100 | 100 | 12.2 | 146.8 | 227.7 | 1.3 / 1.1 | 1.00 | 40 | 0 |
| hunt normal | 5 | 100 | WWWWW | 25.0 | 96.9 | 100 | 12.4 | 198.4 | 287.7 | 1.7 / 0.8 | 0.82 | 35 | 0 |
| hunt hard | 5 | 100 | WWWWW | 30.1 | 64.4 | 55.8 | 13.9 | 312.6 | 387.7 | 2.0 / 1.0 | 0.78 | 40 | 0 |
| hunt demon | 5 | 80 | WWWWL | 31.1 | 100 | 66.7 | 16.9 | 541.0 | 564.9 | 2.3 / 1.0 | 0.46 | 40 | 0 |
| humanish easy | 5 | 100 | WWWWW | 22.1 | 100 | 97.6 | 5.5 | 87.8 | 168.1 | 2.3 / 1.1 | 0.62 | 40 | 0 |
| humanish beginner | 5 | 100 | WWWWW | 23.8 | 100 | 100 | 12.8 | 146.2 | 217.8 | 1.4 / 1.4 | 0.90 | 40 | 0 |
| humanish normal | 5 | 100 | WWWWW | 23.1 | 100 | 99.7 | 15.3 | 195.4 | 265.0 | 1.9 / 1.1 | 0.65 | 35 | 0 |
| humanish hard | 5 | 80 | WLWWW | 30.5 | 55.3 | 30.8 | 17.7 | 292.8 | 333.9 | 2.2 / 1.1 | 0.74 | 40 | 0 |
| humanish demon | 5 | 80 | WWWLW | 30.3 | 100 | 80.9 | 25.5 | 535.8 | 539.8 | 1.7 / 1.1 | 0.49 | 40 | 0 |
| noparry easy | 5 | 100 | WWWWW | 20.7 | 100 | 92.8 | 6.6 | 86.6 | 171.5 | 2.0 / 0.9 | 0 | 40 | 0 |
| noparry beginner | 5 | 100 | WWWWW | 23.7 | 100 | 75.3 | 19.3 | 141.0 | 189.1 | 2.0 / 1.1 | 0 | 40 | 0 |
| noparry normal | 5 | 100 | WWWWW | 24.8 | 100 | 46.2 | 28.1 | 185.2 | 191.3 | 1.4 / 1.0 | 0 | 35 | 0 |
| noparry hard | 3 | 0 | LLL | 30.1 | 100 | 0 | 48.3 | 210.0 | 157.7 | 2.2 / 1.6 | 0 | 24 | 0 |
| noparry demon | 3 | 0 | LLL | 30.1 | 100 | 0 | 34.9 | 383.0 | 349.9 | 1.4 / 0.7 | 0 | 24 | 0 |
| nopad normal | 4 | 0 | LLLL | – | – | 0 | – | 64.2 | 392.4 | 1.0 / 1.0 | – | 0 | **3** (9.5, 5.7, 6.0) |
| nopad hard | 4 | 25 | WLLL | 22.9 | 88.8 | 0 | 14.5 | 105.0 | 453.2 | 1.0 / 1.0 | 1.00 | 0 | **3** (4.2, 6.8, 4.4) |
| nopad demon | 4 | 25 | WLLL | 24.4 | 86.0 | 0 | 16.9 | 307.8 | 702.8 | 1.3 / 1.3 | 0.36 | 0 | **1** (5.9) |

How the runs that were lost ended:
- **Hard, no-parry:** the boss stayed at 66 % in all 3 runs. The lock line held.
- **Demon, no-parry:** the boss stayed at 100 % in all 3 runs.
- **Normal, no-pad:** the 4th loss came at 18.1 s with 86/90 kills, also in the overworld.
- **Demon, no-pad:** one run died in the overworld at 13.0 s, and one died to the boss.
- **Hunt Demon (1 run), human-ish Hard (1 run), human-ish Demon (1 run):** all three died in the boss fight. The boss had 40 %, 33 % and 70 % HP left.

## Verdict against the bands

| Check | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win | PASS 100 (100) | PASS 100 (≥ 95) | **FAIL 100** (80–95, +5) | **FAIL 100** (60–90, +10) | **FAIL 80** (30–70, +10) |
| humanish win | PASS 100 (≥ 95) | PASS 100 (≥ 85) | **FAIL 100** (60–90, +10) | **FAIL 80** (35–70, +10) | **FAIL 80** (10–45, +35) |
| noparry win | PASS 100 (≥ 85) | **FAIL 100** (50–90, +10) | **FAIL 100** (20–60, +40) | PASS 0 | PASS 0 |
| nopad ≤ hunt − 15 | – | – | PASS† 0 vs 100 | PASS† 25 vs 100 | PASS† 25 vs 80 |
| gate band (s) | PASS 21.2 (18–28) | PASS 23.5 (22–32) | PASS 25.0 (25–38, at the floor) | PASS 30.1 (28–42) | PASS 31.1 (30–45) |
| HP at boss entry | PASS 100 (≥ 85) | PASS 100 (≥ 75) | **FAIL 96.9** (50–80, +17) | PASS 64.4 (35–65) | **FAIL 100** (25–55, +45) |
| shards/min non-decreasing | PASS: 175.4 → 227.7 → 287.7 → 387.7 → 564.9 | | | | |
| P1 gap < 2 s (ex-village) | PASS 1.1 | PASS 1.4 | PASS 1.1 | PASS 1.6 | PASS 1.3 |

Gate time and HP at boss entry are read from the hunt cell. P1 is the maximum over every cell of the tier.

Notes on the verdicts:
- **Normal gate:** human-ish opens the gate at 23.1 s, below the floor. The pass rests on hunt alone.
- **† No-pad passes for the wrong reason.** 7 of its 12 runs died before 10 s, at a time when no bot has bought a pad yet. See the start-grace section.

## Vampiric-edge, split again (loop 1, all bots)

A run is counted "with" when it picked `vampiric-edge` at any rank. Blessings are picked at random. HP at boss entry is taken over the runs that reached the boss.

| Tier | With: runs | With: wins | With: HP at boss | Without: runs | Without: wins | Without: HP at boss |
|---|---|---|---|---|---|---|
| Easy | 4 | 4 | 100 | 11 | 11 | 100 |
| Beginner | 8 | 8 | 100 | 7 | 7 | 100 |
| Normal | 11 | 11 | **100** | 8 (4 no-pad) | 4 (4/4 excluding no-pad) | **57.5** |
| Hard | 8 | 5 | **100** | 9 | 5 | **55.3** |
| Demon | 13 | 7 | **100** | 4 | 2 | **48** |

By bot:

| Tier | Bot | With: HP at boss, wins | Without: HP at boss, wins |
|---|---|---|---|
| Normal | hunt | 100, 3/3 | 61.2, 2/2 |
| Normal | human-ish | 100, 4/4 | 56, 1/1 |
| Normal | no-parry | 100, 4/4 | 51.3, 1/1 |
| Hard | hunt | 100, 2/2 | 59.1, 3/3 |
| Hard | human-ish | 100, 2/2 | 46.5, 2/3 |
| Demon | hunt | 100, 2/3 | 56.7, 2/2 |
| Demon | human-ish | 100, 4/5 | no sample (all 5 runs picked it) |

**Why 0.4 and 0.25 were not enough: the heal scales with the kill quota.**
- The total kill heal per run is about quota × `killHeal` × `vampiricMult`. At rank 1 (6 % per kill) it comes to:
  - Easy: 42 × 6 % = 2.5 max HP.
  - Beginner: 66 × 6 % = 4.0.
  - Normal: 90 × 2.4 % = 2.2.
  - Hard: 112 × 1.5 % = 1.7.
  - Demon: 126 × 1.5 % = 1.9.
- Ruling 13 and earlier rounds raised the quotas, which offset most of the cut.
- Every tier still heals more than 1.5 full HP bars before the boss, so any run with the blessing enters the boss at 100 %. Crit heals add to this, and rank 2–3 (8–10 %) adds more.
- Without the blessing, the Normal, Hard and Demon HP medians (57.5, 55.3, 48) sit inside or near their bands (50–80, 35–65, 25–55). Fixing vampiric-edge alone moves Normal and Demon HP at boss into their bands.

## Start grace (ruling 13): early deaths per cell

- **Early deaths by cell:**
  - Under 10 active seconds, in loop 1: no-pad Normal 3/4, no-pad Hard 3/4, no-pad Demon 1/4.
  - Every other loop-1 cell (70 runs) had 0.
  - On loop 3, Demon hunt had 1 of 2 at 3.6 s, with 1 kill.
- **Compared with r2:** early no-pad deaths were Hard 2/4 and Demon 4/4. They are now Hard 3/4, Demon 1/4 and, new, Normal 3/4. So the grace did not measurably cut them. On Normal it is only 1.7 → 1.5, a 12 % cut.
- **Contact math:**
  - Each minion that touches the hero hits once per 0.75 s (`PlayScene.ts:1515`).
  - Under the grace, a goblin hits for 11 × 1.5 = 17 and a slime for 7 × 1.5 = 11. On Beginner (×1.0) these are 11 and 7.
  - A level-1 hero with about 100 HP dies after about 6 goblin touches, roughly 1.5 s inside a group of 4.
- **Bot confound, to be fixed in the next measurement:**
  - The PADSEEK cells spend 12–18 s a run in the village, which monsters cannot enter (`PlayScene.ts:1507`). The no-pad cells spend 0.4 s.
  - The no-pad bot also steers with a 12 px dead zone instead of 6 px (`bot.mjs:264`).
  - So the no-pad vs hunt gap measures "no pads" plus "no refuge". That accounts for 0 early deaths in 70 PADSEEK runs against 7 in 12 no-pad runs.
  - `bot.mjs` already has `NOPAD_VISIT=1`: it walks to the pads like PADSEEK but cannot buy. Use it for the no-pad cells next time, so that the comparison isolates pad power.
- **Even so, the failure is real for a player.** A player who does not retreat early dies in the first 10 s on Normal and above. Those deaths are under the DDA's 15-active-second minimum, so they never move the DDA step.

## Loop 3: do the tiers still order? (hunt, 2 runs each)

| Tier | Quota | Win | Gate s | HP at boss | HP end | Shards (mean) | Shards/min | Early deaths |
|---|---|---|---|---|---|---|---|---|
| Easy | 50 | 2/2 | 23.5 | 100 | 98.5 | 201.5 | 354.0 | 0 |
| Beginner | 76 | 2/2 | 29.2 | 100 | 97.3 | 343.0 | 465.6 | 0 |
| Normal | 102 | 2/2 | 30.0 | 86.0 | 75.2 | 447.0 | 499.9 | 0 |
| Hard | 126 | 1/2 | 31.9 | 97.2 | 44.1 | 525.5 | 814.7 | 0 (the loss came at 27.9 s in the overworld) |
| Demon | 142 | 0/2 | – | – | 0 | 124.5 | 963.9 | 1 (3.6 s; the other at 11.9 s) |

- **Yes, the tiers still order.**
  - Wins fall from Easy to Demon (2, 2, 2, 1, 0).
  - Gate time rises from Easy to Hard.
  - HP at the end of the run falls from Easy to Hard.
  - Shards per minute rise from Easy to Demon.
- The Demon shards-per-minute figure comes from two runs that died before the boss (7.8 s median), so it is not a real rate.
- **Loop-3 Demon looks harsher than loop-1 Demon.** Both runs died in the overworld, one with 1 kill. The grace caps only the tier multiplier, not the loop curve (`sim.ts:572–579`).
- With n = 2 this is a direction, not a measurement.

## What to move (size → constant)

1. **`vampiricMult` again, sized against the quota.** This targets Normal HP at boss (+17), Demon HP at boss (+45), Demon human-ish (+35) and most of Normal hunt and human-ish (+5, +10).
   - To cap the rank-1 heal at about half a bar per run, set `vampiricMult = 0.5 / (quota × 0.06)`:
     - Normal 0.4 → **0.09**
     - Hard 0.25 → **0.075**
     - Demon 0.25 → **0.065**
   - Easy and Beginner can stay at 1, since their checks pass.
   - A simpler alternative that holds whatever later quota changes are made: divide the kill heal by quota / 42 in code (Easy's quota), so the total heal per run is the same on every tier.
2. **No-parry on Normal is +40.** It wins even without the blessing (1/1, end HP 0.3 %), and fights already run 28 s against hunt's 12 s.
   - After fix 1, re-measure first. That one run without the blessing ended at 0.3 % HP, so the blessing is most of the margin.
   - If it still fails, raise Normal `bossAtkMult` from 1.25 to 1.45 (Hard's value). That adds damage over the long no-parry fight, and hunt and human-ish see it less because their fights are short.
   - Lowering `armorMult` again (0.08 → 0.06) is the other lever. It also lengthens hunt fights, but those have room (12 s).
3. **No-parry on Beginner is +10.** It won 10/10 across r2 and r3, and 3/3 even without the blessing, ending at 68–75 % HP.
   - Beginner `bossAtkMult` 1.0 → 1.2. The blessing is not involved here (multiplier 1).
   - Hunt and human-ish keep a lot of margin: they end at 100 % HP.
4. **Hard is +10 on hunt (100) and on human-ish (80).** Hard hunt won 3/3 even without the blessing, ending at 40–56 % HP. The boss fight costs hunt only about 10–20 HP points.
   - After fix 1, if hunt still wins 5/5, raise Hard `bossAtkMult` from 1.45 to 1.7, or Hard `bossHpMult` from 1.5 to 1.75. The longer fight gives more exposure; hunt fights take 14 s.
   - Pooled over r2 and r3, hunt is 10/10 on Hard. The 95 % lower bound is 69 %, so "at or above 90 %" is likely but not proven.
5. **Demon hunt is +10** (4/5 against at most 70). That is one run over at n = 5, and the 4 wins include 2 with the blessing. Fix 1 alone should cover it, so I would not move anything else for Demon.
6. **Start grace: lower `START_GRACE_MINION_ATK_CAP` from 1.5 to 1.0** (Beginner parity), and count a death inside the grace window as a DDA loss.
   - The current 1.5 cut no-pad early deaths by nothing measurable (7/12 runs in r3), and on Normal it is only 12 %.
   - The size of the failure: 7 of 12 no-pad runs, and 1 of 2 loop-3 Demon hunt runs, died before 10 s.
   - The DDA's 15 s minimum means these players never get eased.
   - Re-measure with `NOPAD_VISIT=1` to separate the village refuge from pad power.

## Other observations
- **Sample size.** n = 5 per cell. A 5/5 result has a 95 % interval of about 48–100 %, and 4/5 has about 28–99 %. The vampiric-edge split is the strongest signal again: 32 of 32 runs that picked it on Normal, Hard and Demon and reached the boss entered at 100 % HP.
- **Reflect rates.** Human-ish was 0.49–0.90 and hunt was 0.46–1.00. The 0.6 × hunt ignore rate shows mostly in Normal (0.65 against 0.82) and Hard (0.74 against 0.78). Demon is the same for both (0.49 against 0.46) because the Demon fan is forced.
- **P1 raw** (village time counted) reaches 2.0–2.3 s only in PADSEEK cells, which spend 12–18 s in the village. Ex-village, every cell is at 1.6 s or less.
- **Normal gate** passes at exactly 25.0 s. The quota could go from 90 to 92 for margin, since human-ish is at 23.1 s.
