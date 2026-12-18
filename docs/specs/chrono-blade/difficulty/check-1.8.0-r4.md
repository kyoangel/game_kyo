# Acceptance round 4 (final): Chrono Blade 1.8.0 after ruling 14. Verifier: Claude t6n, 2026-12-18

**Verdict: not accepted. 13 checks fail on Beginner, Normal, Hard and Demon; Easy passes everything.** Ruling 14 brought Demon human-ish into its band (80 → 20). Hard got worse: human-ish now wins 100 % and HP at boss entry is 87 %. Normal, Beginner no-parry and the hunt cells barely moved.

The `vampiric-edge` blessing is still the largest single factor in HP at boss entry, even at half a bar per run. This round the random picks gave it to an unusually high share of runs: 15 of 17 on Hard and 14 of 19 on Normal. That raises the medians.

## Build and method

**Build:**
- A fresh build of the working tree to scratch: bundle `index-C6lDhxkk.js`. The diff against `8f951df` is 10 files, +635/−195.
- Constants confirmed in `difficulty.ts` and in the bundle:
  - `vampiricMult` 1 / 1 / 0.09 / 0.075 / 0.065 (Easy to Demon).
  - Beginner `bossAtkMult` 1.2.
  - `START_GRACE_MINION_ATK_CAP = 1.0`.
  - Normal gate `first:92,perLoop:6,cap:118`.
- Served on 127.0.0.1:5298. I stopped the server afterwards.
- The grace is active: `effectiveMinionAtkMult` has a minimum of 1.0 on Normal, Hard and Demon.

**Matrix:**
- Loop 1, fresh camp, DDA step 0.
- PADSEEK=1 everywhere except no-pad. No-pad now runs with **`NOPAD_VISIT=1`**: it walks to the pads and stands in the village like PADSEEK, but cannot buy.
- Cells:
  - Hunt and human-ish ×5 on every tier.
  - No-parry ×5 on Easy, Beginner and Normal, ×3 on Hard and Demon.
  - No-pad ×4 on Normal, Hard and Demon.
- Loop 3: hunt ×2 per tier with the `balance-table.ts` camp ranks (hourglass 2, whetstone 1, vitality 1, greed 1, swiftness 1).
- 93 runs in all. Logs are in `check180r4-logs/`.

**Deviation: part of the matrix ran in parallel.**
- The user asked to finish within about 10 minutes and accepted some frame instability.
- **Run one at a time (56 runs):** hunt and human-ish on every tier, no-parry Easy and Beginner, and the first 2 no-parry Normal runs (`noparry-normal.a.log`).
- **Run 4 at a time (37 runs):** the other 3 no-parry Normal runs (`noparry-normal.b.log`), no-parry Hard and Demon, all no-pad cells and all loop-3 cells.
- Under load, the single-threaded `python http.server` reset connections. That produced 75 `ERR_CONNECTION_RESET` and 7 `ERR_SOCKET_NOT_CONNECTED` console errors in the parallel cells.
  - The server log shows these were audio files (`sfx-*.mp3`, `music-rush.mp3`).
  - The game bundle loaded in all 93 runs.
  - No gameplay effect is expected. The cells that ran one at a time ended `ERRORS []`.

## Per-cell results

Medians except where noted. "HP" is % of max HP.

Column notes:
- **Gate s** and **Fight s** are seconds.
- **Shards** is the mean; **Shards/min** is mean shards ÷ mean active minutes.
- **P1** is the max gap, raw / ex-village.
- **Refl** is the reflect rate on fireballs in reach.
- **Early** is the number of deaths under 10 active seconds.
- **V** is how many runs in the cell picked `vampiric-edge`.

| Cell | n | Win % | Results | Gate s | HP boss | HP end | Fight s | Shards | Shards/min | P1 raw / exV | Refl | Pad buys | Early | V |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hunt easy | 5 | 100 | WWWWW | 23.5 | 100 | 100 | 7.0 | 87.6 | 157.0 | 2.0 / 1.0 | 0.35 | 40 | 0 | 3 |
| hunt beginner | 5 | 100 | WWWWW | 24.2 | 100 | 100 | 11.5 | 146.4 | 230.3 | 1.6 / 1.0 | 0.67 | 40 | 0 | 3 |
| hunt normal | 5 | 100 | WWWWW | 25.5 | 88.3 | 89.3 | 12.5 | 202.4 | 287.1 | 1.5 / 1.0 | 0.76 | 36 | 0 | 4 |
| hunt hard | 5 | 100 | WWWWW | 30.2 | 87.4 | 72.2 | 16.9 | 311.0 | 372.8 | 2.3 / 1.3 | 0.64 | 40 | 0 | 4 |
| hunt demon | 5 | 80 | WWWLW | 29.3 | 72.1 | 60.3 | 18.5 | 541.4 | 634.0 | 1.4 / 1.1 | 0.75 | 40 | 0 | 3 |
| humanish easy | 5 | 100 | WWWWW | 18.9 | 100 | 95.2 | 8.2 | 86.4 | 172.2 | 1.4 / 0.9 | 0.40 | 40 | 0 | 2 |
| humanish beginner | 5 | 100 | WWWWW | 23.3 | 100 | 96.1 | 12.5 | 145.0 | 220.4 | 2.0 / 1.1 | 0.64 | 40 | 0 | 3 |
| humanish normal | 5 | 100 | WWWWW | 26.4 | 96.9 | 60.8 | 19.2 | 197.0 | 242.8 | 2.0 / 0.9 | 0.80 | 36 | 0 | 4 |
| humanish hard | 5 | 100 | WWWWW | 30.0 | 96.7 | 77.5 | 16.2 | 311.4 | 376.8 | 2.2 / 1.1 | 0.70 | 40 | 0 | 4 |
| humanish demon | 5 | 20 | WLLLL | 29.7 | 76.7 | 0 | 29.6 | 431.0 | 428.3 | 2.6 / 0.9 | 0.29 | 40 | 0 | 3 |
| noparry easy | 5 | 100 | WWWWW | 19.7 | 100 | 100 | 9.4 | 85.2 | 159.5 | 1.7 / 0.8 | 0 | 38 | 0 | 3 |
| noparry beginner | 5 | 100 | WWWWW | 23.3 | 100 | 100 | 18.1 | 141.4 | 194.8 | 1.1 / 1.2 | 0 | 40 | 0 | **5** |
| noparry normal | 5 | 100 | WWWWW | 26.9 | 96.9 | 28.4 | 27.7 | 188.8 | 188.2 | 1.4 / 1.0 | 0 | 37 | 0 | 4 |
| noparry hard | 3 | 0 | LLL | 31.1 | 96.2 | 0 | 42.7 | 210.0 | 161.9 | 2.3 / 1.3 | 0 | 24 | 0 | 3 |
| noparry demon | 3 | 0 | LLL | 31.5 | 80.9 | 0 | 22.9 | 383.0 | 399.7 | 1.5 / 0.9 | 0 | 24 | 0 | 2 |
| nopad normal (visit) | 4 | 50 | WLWL | 25.2 | 40.2 | 12.1 | 10.7 | 164.5 | 244.5 | 1.5 / 1.5 | 0.50 | 0 | 0 | 2 |
| nopad hard (visit) | 4 | 0 | LLLL | 30.5 | 27.0 | 0 | 5.3 | 194.5 | 311.6 | 1.6 / 1.6 | 0.14 | 0 | 0 | 4 |
| nopad demon (visit) | 4 | 25 | LWLL | 33.1 | 2.9 | 0 | 14.9 | 291.0 | 626.4 | 1.3 / 1.3 | 1.00 | 0 | 0 | 1 |

How the lost runs ended:
- **Hard, no-parry:** the boss stayed at 66 % in all 3 runs. The lock line held.
- **Demon, no-parry:** the boss stayed at 100 % in all 3 runs.
- **Demon, human-ish:** 4 losses with the boss at 70, 40, 100 and 70 %. All were boss-fight deaths, with HP at entry of 53–93 %.
- **Demon, hunt:** 1 loss with the boss at 40 %.
- **No-pad, Normal and Hard:** these died in the boss fight with 5–42 % HP at entry. One Hard run died in the overworld at 25.1 s.
- **No-pad, Demon:** 3 of 4 died in the overworld at 19.5–21.5 s with 53–57 kills.

## Final verdict table

| Check | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win | PASS 100 (100) | PASS 100 (≥ 95) | **FAIL 100** (80–95, +5) | **FAIL 100** (60–90, +10) | **FAIL 80** (30–70, +10) |
| humanish win | PASS 100 (≥ 95) | PASS 100 (≥ 85) | **FAIL 100** (60–90, +10) | **FAIL 100** (35–70, +30) | PASS 20 (10–45) |
| noparry win | PASS 100 (≥ 85) | **FAIL 100** (50–90, +10) | **FAIL 100** (20–60, +40) | PASS 0 | PASS 0 |
| nopad ≤ hunt − 15 (with visits) | – | – | PASS 50 vs 100 | PASS 0 vs 100 | PASS 25 vs 80 |
| gate band (s) | PASS 23.5 (18–28) | PASS 24.2 (22–32) | PASS 25.5 (25–38) | PASS 30.2 (28–42) | **FAIL 29.3** (30–45, −0.7) |
| HP at boss entry | PASS 100 (≥ 85) | PASS 100 (≥ 75) | **FAIL 88.3** (50–80, +8.3) | **FAIL 87.4** (35–65, +22.4) | **FAIL 72.1** (25–55, +17.1) |
| shards/min non-decreasing | PASS: 157.0 → 230.3 → 287.1 → 372.8 → 634.0 | | | | |
| P1 gap < 2 s (ex-village) | PASS 1.0 | PASS 1.2 | PASS 1.5 | PASS 1.6 | PASS 1.3 |

Gate time and HP at boss entry are read from the hunt cell. P1 is the maximum over every cell of the tier.

**Remaining fails, with size:**

| # | Fail | Size | r3 |
|---|---|---|---|
| 1 | Normal no-parry win | +40 (100 vs ≤ 60) | +40 |
| 2 | Hard human-ish win | **+30** (100 vs ≤ 70) | +10 |
| 3 | Hard HP at boss entry | **+22.4** (87.4 vs ≤ 65) | pass (64.4) |
| 4 | Demon HP at boss entry | +17.1 (72.1 vs ≤ 55) | +45 |
| 5 | Beginner no-parry win | +10 (100 vs ≤ 90) | +10 |
| 6 | Normal human-ish win | +10 (100 vs ≤ 90) | +10 |
| 7 | Hard hunt win | +10 (100 vs ≤ 90) | +10 |
| 8 | Demon hunt win | +10 (80 vs ≤ 70) | +10 |
| 9 | Normal HP at boss entry | +8.3 (88.3 vs ≤ 80) | +17 |
| 10 | Normal hunt win | +5 (100 vs ≤ 95) | +5 |
| 11 | Demon gate | −0.7 s (29.3 vs ≥ 30) | pass (31.1) |

n = 5 per cell, so a single run moves a win rate by 20 points. A +10 fail means one run too many: 5/5 against a 90 ceiling, or 4/5 against 70. Two of these cells were 100 % in both r3 and r4, so 10/10 overall:
- Hard hunt.
- Normal hunt, human-ish and no-parry.

The 95 % lower bound for 10/10 is 69 %.

## Vampiric-edge split (loop 1, all bots)

A run counts as "with" when it picked `vampiric-edge` at any rank. The bots pick blessings at random. HP at boss is the median over the runs that reached the boss.

| Tier | With: runs | With: wins | With: HP at boss | Without: runs | Without: wins | Without: HP at boss |
|---|---|---|---|---|---|---|
| Easy | 8 | 8 | 100 | 7 | 7 | 100 |
| Beginner | 11 | 11 | 100 | 4 | 4 | 100 |
| Normal | 14 | 14 | **96.9** | 5 | 3 | **58.9** |
| Hard | 15 | 8 | **93.2** | 2 | 2 | **78.8** |
| Demon | 9 | 3 | **81.7** | 8 | 3 | **50.2** |

On Demon, wins with and without the blessing are now equal (3/9 against 3/8). In r3 the blessing decided the run.

Where the blessing's effect stands after ruling 14:
- **Kill heal now comes to about half a bar per run, as designed.** At around 350 max HP it is about 2 HP per kill on Normal and Hard and 1 HP on Demon.
- **`vampiricHealAmount` rounds to the nearest whole HP** (`difficulty.ts:128`).
  - At 350 max HP that is +27 % on Hard (1.58 → 2 HP per kill) and +6 % on Normal (1.89 → 2).
  - Below about 190 HP on Hard, and 130 HP on Demon, a rank-1 kill heals 0.
- **Half a bar is still enough to refill.** The hunt and human-ish bots lose less than half a bar in the overworld. With the blessing, every tier still enters the boss at 82–97 %.
- **The crit heal (4–6 %) is the same at every tier.** It fires on every boss hit that crits (`PlayScene.ts:1117`) and on every parry (`PlayScene.ts:2010`). Every dash is a crit (`isCrit = isDash || …`, `PlayScene.ts:1049`).
  - So it applies during the boss fight, not before it.
  - It is the likely reason that no-parry Beginner (5/5 with the blessing) ends the fight at 100 % HP.
- **Without the blessing, Normal (58.9) and Demon (50.2) are inside their bands.** Hard is above at 78.8, from n = 2. In r3, Hard without the blessing was 55.3 from n = 9.

## Early deaths (< 10 active seconds)

- Every loop-1 cell had **0**: 84 runs, the no-pad cells included.
- In r3 there were 7 in 12 no-pad runs. That bot never entered the village, so the two rounds differ in both the grace cap and the bot.
- Loop 3: none before 10 s. Both Demon runs died at 11.9 and 12.1 s with 13–17 kills, just after the grace ends.

## No-pad with visits (pad power isolated)

| Tier | Hunt win | No-pad win | Gap | Hunt HP at boss | No-pad HP at boss |
|---|---|---|---|---|---|
| Normal | 100 | 50 | 50 | 88.3 | 40.2 |
| Hard | 100 | 0 | 100 | 87.4 | 27.0 |
| Demon | 80 | 25 | 55 | 72.1 | 2.9 |

Both bots now spend time in the village, so the gap measures what pads buy. It passes the ≥ 15 requirement with a wide margin on every tier. Pads alone move HP at boss entry by 45–70 points.

## Loop 3: do the tiers still order? (hunt, 2 runs each)

| Tier | Quota | Win | Gate s | HP at boss | HP end | Shards (mean) | Shards/min | Early |
|---|---|---|---|---|---|---|---|---|
| Easy | 50 | 2/2 | 23.1 | 100 | 93.0 | 200.0 | 317.5 | 0 |
| Beginner | 76 | 2/2 | 29.1 | 100 | 100 | 337.5 | 443.6 | 0 |
| Normal | 104 | 2/2 | 31.5 | 88.8 | 67.6 | 459.5 | 548.7 | 0 |
| Hard | 126 | 2/2 | 34.0 | 88.5 | 60.8 | 704.0 | 723.9 | 0 |
| Demon | 142 | 0/2 | – | – | 0 | 149.0 | 745.0* | 0 (deaths at 11.9 and 12.1 s) |

\* Both Demon runs died before the boss, so this is not a real rate.

The tiers still order:
- Wins do not rise from Easy to Demon (2, 2, 2, 2, 0).
- Gate time rises from Easy to Hard: 23.1 → 29.1 → 31.5 → 34.0 s.
- HP at boss and HP at the end of the run fall from Easy to Hard.
- Shards per minute rise from Easy to Demon.

Loop-3 Demon is still a wall: 0/4 in r3 and r4, every run dead in the overworld. The loop curve stacks on the full Demon multiplier as soon as the grace ends. With n = 2 per tier, this is a direction, not a measurement.

## Other observations
- **Demon human-ish dropped from 80 to 20, and its reflect rate from 0.49 to 0.29.** Part of that drop is the blessing cut and part is reflect variance. 20 is inside the band (10–45).
- **Beginner no-parry: all 5 runs picked `vampiric-edge`,** which has the full multiplier on Beginner. In r3 it also won 3/3 without the blessing, so Beginner `bossAtkMult` 1.2 alone was not enough to show a change.
- **Levers, if the lead wants another round.** These are sizing notes only; the task asks for sizes.
  - Hard: human-ish +30 and HP at boss +22 both rest on the high-blessing sample (15/17). A re-run with a fixed blessing mix, for example `vampiric-edge` excluded from the pool for half the runs, would separate the two causes.
  - Normal no-parry +40 has not moved in three rounds. The no-parry fight takes 28 s and ends at 28 % HP. Only a boss-damage or boss-HP change on Normal will move it.
  - Demon gate −0.7 s comes from a single run: hunt 29.3, but human-ish 29.7 and no-parry 31.5. Quota 126 → 130 would clear it.
