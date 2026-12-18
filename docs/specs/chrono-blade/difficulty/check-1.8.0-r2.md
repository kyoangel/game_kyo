# Acceptance round 2: Chrono Blade 1.8.0 after the lead's retune (round 3). Verifier: Claude t6n, 2026-12-18

**Verdict: still not accepted, but much closer, and one cause dominates.**

Passing:
- The no-pad check on Normal, Hard and Demon.
- Shards per minute (non-decreasing).
- Every P1 cell, with the corrected metric.
- Gate times on Easy, Beginner and Demon.
- HP at boss entry on Hard.

Still failing:
- Normal: too easy on hunt, human-ish and no-parry, and HP at boss entry is 100 %.
- Beginner: no-parry wins 100 %.
- Hard: hunt and human-ish win too often.
- Demon: human-ish wins too often, and HP at boss entry is 97 %.
- Normal and Hard gate times are 0.2 s and 0.7 s under the band floor.

**Most of the remaining failures trace to one heal source the tier table does not scale: the `vampiric-edge` blessing.** It heals 6/8/10 % of max HP per kill, and 4/5/6 % per crit. With 82–138 kills a run, it outweighs every heal that ruling 11 cut (details below).

## Build and method
**Build:**
- A fresh freeze of the working tree: bundle `index-DMhuEyiA.js`, game.json 1.8.0.
- Diff vs `8f951df`: 10 files, +613/−176, plus `difficulty.ts` and `difficulty.test.ts`.
- Constants checked in `difficulty.ts` and in the bundle: Beginner armor 0.15 and gate 66/+5/88; Normal minion atk 1.7, armor 0.12, gate 82/+6/108, level-up heal 0, pad cost ×2.5; Hard boss HP 1.5 and gate 104/+7/134; Demon boss HP 1.6 and gate 126/+8/156.
- Served on 127.0.0.1:5296; I stopped the server afterwards.

**P1 fix in `bot.mjs`:**
- New metric `emptyNearExVillage`: samples taken while `run.inVillage` is true are skipped. They neither extend nor end the current empty stretch, so empty time just before and after a village visit still adds up. This is the conservative choice.
- The old `emptyNear` and the time in the village (`villageSec`) are reported alongside it.

**Matrix:**
- Loop 1, fresh camp, step 0, PADSEEK=1 except for no-pad, cells run sequentially. Logs in `check180r2-logs/`.
- I also re-ran **Easy hunt**: its constants did not change, but its P1 number did under the new metric.
- Easy human-ish, Easy no-parry, and Hard/Demon no-parry are carried over from check-1.8.0.

**Logs and console errors:**
- Every cell in the final logs ended `ERRORS []`.
- My first launch of the loop failed: zsh does not word-split `set -- $c`, so 11 cells exited immediately with "unknown BOT_MODE".
- The no-pad cells ran right after those failed launches. nopad-normal logged 20 `ERR_SOCKET_NOT_CONNECTED`/`ERR_CONNECTION_RESET` resource errors from the Python server, so I re-ran it. The first attempt is kept as `nopad-normal.first-attempt.log` (3/4 wins).
- nopad-hard and nopad-demon from that batch were clean and are used.

## Per-cell results (medians; "hp" is % of max HP)
| Cell | n | Win % | Results | Gate s | HP at boss | HP end | Fight s | Shards | Shards/min | P1 max raw / ex-village | Reflect rate | Pad buys |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hunt easy (re-run) | 5 | 100 | wwwww | 19.6 | 100 | 97.3 | 6.8 | 87 | 177.8 | 1.7 / 0.8 | 0.67 | 8 each |
| hunt beginner | 5 | 100 | wwwww | 24.4 | 100 | 100 | 10.6 | 147 | 244.1 | 1.7 / 1.2 | 0.91 | 8 each |
| hunt normal | 5 | 100 | wwwww | 24.8 | 100 | 100 | 13.6 | 191 | 271.6 | 1.9 / 0.9 | 0.67 | 7 each |
| hunt hard | 5 | 100 | wwwww | 27.3 | 49.5 | 49.5 | 10.0 | 298 | 424.7 | 2.0 / 1.2 | 1.00 | 8 each |
| hunt demon | 5 | 60 | ddwww | 30.4 | 97.1 | 100 | 16.5 | 552 | 571.3 | 2.1 / 0.9 | 0.44 | 8 each |
| humanish beginner | 5 | 100 | wwwww | 24.1 | 100 | 100 | 13.5 | 145 | 223.8 | 1.3 / 1.0 | 0.42 | 8 each |
| humanish normal | 5 | 100 | wwwww | 23.8 | 52.2 | 30.4 | 15.6 | 188 | 272.2 | 2.0 / 0.8 | 0.47 | 7 each |
| humanish hard | 5 | 80 | wtwww | 28.4 | 100 | 78.9 | 18.6 | 296 | 249.5 | 2.2 / 1.3 | 0.18 | 8 each |
| humanish demon | 5 | 80 | wwdww | 30.1 | 100 | 100 | 21.1 | 569 | 499.9 | 1.9 / 0.6 | 0.33 | 8 each |
| noparry beginner | 5 | 100 | wwwww | 24.3 | 100 | 82.8 | 14.0 | 143 | 223.7 | 2.6 / 1.5 | 0 | 8 each |
| noparry normal | 5 | 100 | wwwww | 24.0 | 100 | 87.9 | 21.0 | 182 | 225.2 | 1.5 / 0.7 | 0 | 7 each |
| nopad normal | 4 | 50 | dwwd | 18.8 | 100 | 50.0 | 14.9 | 136 | 335.2 | 1.3 / 1.3 | 0.67 | 0 |
| nopad hard | 4 | 50 | wwdd | 21.8 | 100 | 50.0 | 18.2 | 170 | 428.5 | 1.3 / 1.3 | 0.46 | 0 |
| nopad demon | 4 | 0 | dddd | – | – | 0 | – | 49.5 | 706.9 | 0 / 0 | – | 0 |

Carried over from check-1.8.0:

| Cell | Win % | Note |
|---|---|---|
| humanish easy | 100 | |
| noparry easy | 100 | |
| noparry hard | 0 | Lock line held at 66 % in all runs |
| noparry demon | 0 | Boss HP 100 % |

## Verdict against the bands
| Check | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win | PASS 100 (100) | PASS 100 (≥ 95) | **FAIL 100** (80–95, +5) | **FAIL 100** (60–90, +10) | PASS 60 (30–70) |
| humanish win | PASS 100* (≥ 95) | PASS 100 (≥ 85) | **FAIL 100** (60–90, +10) | **FAIL 80** (35–70, +10) | **FAIL 80** (10–45, +35) |
| noparry win | PASS 100* (≥ 85) | **FAIL 100** (50–90, +10) | **FAIL 100** (20–60, +40) | PASS 0* | PASS 0* |
| nopad ≤ hunt − 15 | – | – | PASS 50 vs 100 | PASS 50 vs 100 | PASS 0 vs 60 |
| gate band (s) | PASS 19.6 (18–28) | PASS 24.4 (22–32) | **FAIL 24.8** (25–38, −0.2) | **FAIL 27.3** (28–42, −0.7) | PASS 30.4 (30–45) |
| HP at boss entry | PASS 100 (≥ 85) | PASS 100 (≥ 75) | **FAIL 100** (50–80, +20) | PASS 49.5 (35–65) | **FAIL 97.1** (25–55, +42) |
| shards/min non-decreasing | PASS: 177.8 → 244.1 → 271.6 → 424.7 → 571.3 | | | | |
| P1 gap < 2 s (ex-village) | PASS 0.8 | PASS 1.5 | PASS 1.3 | PASS 1.3 | PASS 0.9 |

\* carried over from check-1.8.0 (unchanged constants).

P1 also includes the no-pad cells, which spend no time in the village. The raw metric (village time counted) still reaches 2.0–2.6 s, but only in pad-seeking runs: they spend a median of 14–18 s inside the village radius.

## Main finding: `vampiric-edge` dominates HP on Normal and above
- **Where it comes from:** `PlayScene.ts:1179` (heal on kill), `PlayScene.ts:1118` and `PlayScene.ts:2009` (heal on crit), with values from `sim.ts:93`. It is not scaled by tier.
- **Effect on HP at boss entry:** split by whether the run picked the blessing (the bot picks blessings at random; Normal, Hard and Demon runs of the hunt, human-ish and no-parry bots that reached the boss):
  - With vampiric-edge: 21 runs, median **100 %**, 95 % of them at 99 % or more.
  - Without it: 14 runs, median **47.9 %**, none at 100 %.

| Tier | With vampiric-edge | Without |
|---|---|---|
| Normal | hunt 5/5 wins at 100 % HP | human-ish 3/3 wins at a median of 49.7 %; no-parry 2/2 wins at 82.5 % |
| Hard | hunt and human-ish 3/4 wins at 100 % | 6/6 wins at about 45 % |
| Demon | hunt and human-ish 7/7 wins at 100 % | **0/3 wins** at 13.6–29.4 % |

So on Demon the blessing decides the run. A human who learns to pick it every time will do better than these random-pick bots, so this failure will be worse in real play.

## What I would move (size → constant)
1. **First, scale `vampiric-edge` by tier** with a new column, `vampiricMult`, applied to `killHeal` and `critHeal`: Easy 1, Beginner 1, Normal 0.4, Hard 0.25, Demon 0.25. This is the same reasoning as ruling 11 used for level-up heals.
   - This targets Normal HP at boss entry (+20), Demon HP at boss entry (+42) and Demon human-ish wins (+35).
   - Without the blessing, the bands are already met: Normal about 50, Hard about 45. Demon at 14–29 is a little under 25–55, so a full zero would overshoot there.
   - Re-measure before touching the other constants below. Vampiric-edge also heals during boss fights, which is how no-parry survives long fights.
2. **No-parry on Normal is +40** (100 vs 20–60). It still won the 2 runs without vampiric-edge.
   - Normal `armorMult` 0.12 → 0.08, or `bossHpMult` 1.1 → 1.35. No-parry fights already take 21 s against 13.6 s for hunt, so chip damage still finishes the fight comfortably.
3. **No-parry on Beginner is +10** (100 vs 50–90): Beginner `armorMult` 0.15 → 0.12.
4. **Hard is +10** on both hunt (100) and human-ish (80). After fix 1, re-measure. If it still fails, raise Hard `bossHpMult` from 1.5 to 1.7.
5. **Gate times:**
   - Normal 24.8 vs floor 25: quota 82 → 84 just reaches the floor; 104 would hit the middle of the band.
   - Hard 27.3 vs floor 28: quota 104 → 107 just reaches the floor; 133 would hit the middle.
   - Kills per second keeps rising with quota (Demon's gate grew from 25.8 to 30.4 s for +29 % kills), so expect a little less than proportional.

## Other observations (not bands)
- **Early deaths before the DDA can help.** On Demon, the no-pad bot died at 4.0–4.7 s in all 4 runs (6–13 kills). On Hard, 2 of 4 no-pad runs died at 3.5 and 4.7 s. These are level-1 heroes with 100 HP and no pads yet, and gold is 0 at that point, so even a pad-buying player is exposed.
  - Deaths before 15 s do not move the DDA step. A struggling Demon or Hard player who keeps dying in the first 5 s never gets the easing.
  - Suggestion: a gentler first wave on Hard and Demon (for example `waveSizeMult` applies from wave 2), or count a death before 15 s as a loss when it happens in the first wave.
- **Reflect rates differ between bots.** Human-ish reflect rates were 0.18–0.47, against hunt's 0.44–1.00 in the same tiers, which matches the 0.6 × hunt design within the noise.
- **Sample size.** n = 5 per cell (4 for no-pad) is unchanged. A 5/5 result has a 95 % interval of about 48–100 %, so single +5 misses are weak evidence. The vampiric-edge split is the strongest signal in this round.
