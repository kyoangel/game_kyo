# Acceptance check: Chrono Blade 1.8.0 after tuning round 2 (working tree, uncommitted). Verifier: Claude t6n, 2026-12-18

**Verdict: not accepted.**

Passing:
- "No parry = no win" on Hard and Demon (Hard's lock line holds at 66.0 %).
- The DDA, the old saves and the camp UI.
- Shards per minute rises with the tier.
- 0 console errors.

Failing:
- **Normal is still too easy:** hunt, human-ish, no-parry and no-pad all won 100 %, with HP at boss entry at 100 %.
- **Hard is too easy for the human-ish bot** (100 % vs 35–70).
- **Gate times are short** on Beginner through Demon.
- **HP at boss entry is a few points high** on Hard and Demon.
- **P1 gaps of 2.0–2.3 s**, seen only in runs that visit the village pads.

## Build and method
**Build:**
- A fresh freeze of the working tree, built with `npm run build --workspace @gf-game/chrono-blade -- --outDir <scratch>/cb180b`.
- Bundle `index-0Vm1J65c.js`, game.json 1.8.0.
- Diff vs `8f951df`: 10 files, +600/−166, plus the new `difficulty.ts` and `difficulty.test.ts`.
- Served on 127.0.0.1:5295; I stopped the server afterwards.

**Bot fix first:** `bot.mjs` PADSEEK now reads the price from the game's own pad label (`refreshPadLabels` → `padUpgradeCost`, scaled by padCostMult).
- Fallback 1: base cost × `tierDebug.padCostMult`.
- Fallback 2: the ruling-11 table.

**Matrix:**
- Loop 1, fresh camp, DDA step 0, cells run sequentially, PADSEEK=1 except for nopad.
- Logs in `check180-logs/`. All 20 cells ended with `ERRORS []`.
- tierDebug shows the right tier, quota and multipliers in every run.

**Extra-check script:** `check-extra.mjs`, with its log in `check180-logs/extra.log` and screenshots in `check180-shots/`.

## Per-cell results (medians; "hp" is % of max HP)
| Cell | n | Win % | Results | Gate s | HP at boss | HP end | Fight s | Shards | Shards/min | P1 max gap s | Reflect rate | Pad buys |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hunt easy | 5 | 100 | wwwww | 21.8 | 100 | 100 | 5.2 | 87 | 173.2 | 2.3 | 0.70 | 8 each |
| hunt beginner | 5 | 100 | wwwww | 21.3 | 100 | 93.3 | 9.9 | 142 | 250.4 | 2.1 | 0.54 | 8 each |
| hunt normal | 5 | 100 | wwwww | 24.0 | 100 | 95.8 | 8.7 | 178 | 305.2 | 1.7 | 1.00 | 8 each |
| hunt hard | 5 | 80 | wdwww | 25.6 | 70.4 | 56.7 | 12.3 | 272 | 338.5 | 2.0 | 0.56 | 8 each |
| hunt demon | 5 | 60 | wwwdd | 25.8 | 58.9 | 28.3 | 18.7 | 499 | 537.1 | 0.8 | 0.50 | 8 each |
| humanish easy | 5 | 100 | wwwww | 20.7 | 100 | 97.6 | 5.4 | 88 | 175.3 | 2.0 | 0.56 | 8 each |
| humanish beginner | 5 | 100 | wwwww | 21.1 | 100 | 96.7 | 11.5 | 139 | 242.4 | 1.7 | 0.32 | 8 each |
| humanish normal | 5 | 100 | wwwww | 24.4 | 100 | 100 | 11.1 | 176 | 278.5 | 1.7 | 0.63 | 8 each |
| humanish hard | 5 | 100 | wwwww | 26.9 | 96.9 | 99.5 | 19.4 | 270 | 294.4 | 2.3 | 0.30 | 8 each |
| humanish demon | 5 | 60 | wwddw | 27.5 | 100 | 62.8 | 19.5 | 418 | 404.6 | 1.5 | 0.22 | 8, 8, 0, 4, 8 |
| noparry easy | 5 | 100 | wwwww | 19.8 | 100 | 97.3 | 7.1 | 86 | 171.1 | 1.6 | 0 | 8 each |
| noparry beginner | 5 | 100 | wwwww | 20.7 | 100 | 74.4 | 14.8 | 133 | 216.7 | 2.2 | 0 | 8 each |
| noparry normal | 5 | 100 | wwwww | 25.0 | 100 | 99.7 | 12.4 | 172 | 257.4 | 1.9 | 0 | 8 each |
| noparry hard | 3 | 0 | t d t | 25.3 | 96.9 | 95.6 | 90.7 | 169 | 106.3 | 1.9 | 0 | 8 each |
| noparry demon | 3 | 0 | ddd | 26.6 | 61.0 | 0 | 16.8 | 308 | 400.6 | 0.8 | 0 | 8, 0, 8 |
| nopad normal | 4 | 100 | wwww | 17.0 | 100 | 98.1 | 14.2 | 178 | 329.4 | 0.9 | 1.00 | 0 |
| nopad hard | 4 | 25 | dwdd | 18.3 | 100 | 0 | 12.1 | 71.5 | 487.4 | 1.1 | 1.00 | 0 |
| nopad demon | 4 | 25 | dddw | 18.9 | 100 | 0 | 33.2 | 103 | 621.8 | 0.7 | 0.29 | 0 |

How to read some of the columns:
- **Reflect rate:** reflected fans divided by fans in reach.
- **Results:** w = win, d = defeat, t = time-up.
- **No-parry, boss HP left:** Hard 66 / 66 / 66 %, so the lock line was never crossed in 3 × 90 s. Demon 100 / – / 100 % (the middle run died in the overworld).
- **No-pad gate time is 6–7 s shorter than hunt's.** That difference is the PADSEEK detour to the village, so the hunt gate times include it.

## Verdict against the bands
| Check | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win | PASS 100 (100) | PASS 100 (≥ 95) | **FAIL 100** (80–95, +5) | PASS 80 (60–90) | PASS 60 (30–70) |
| humanish win | PASS 100 (≥ 95) | PASS 100 (≥ 85) | **FAIL 100** (60–90, +10) | **FAIL 100** (35–70, +30) | **FAIL 60** (10–45, +15) |
| noparry win | PASS 100 (≥ 85) | **FAIL 100** (50–90, +10) | **FAIL 100** (20–60, +40) | PASS 0 | PASS 0 |
| nopad ≤ hunt − 15 | – | – | **FAIL** 100 vs 100 (need ≤ 85) | PASS 25 vs 80 | PASS 25 vs 60 |
| gate band (s) | PASS 21.8 (18–28) | **FAIL 21.3** (22–32, −0.7) | **FAIL 24.0** (25–38, −1.0) | **FAIL 25.6** (28–42, −2.4) | **FAIL 25.8** (30–45, −4.2) |
| HP at boss entry | PASS 100 (≥ 85) | PASS 100 (≥ 75) | **FAIL 100** (50–80, +20) | **FAIL 70.4** (35–65, +5.4) | **FAIL 58.9** (25–55, +3.9) |
| shards/min non-decreasing | PASS: 173.2 → 250.4 → 305.2 → 338.5 → 537.1 | | | | |
| P1 gap < 2 s | **FAIL 2.3** | **FAIL 2.1** | PASS 1.7 | **FAIL 2.0** | PASS 0.8 |

**About the P1 failures:**
- All 9 runs with a gap ≥ 2.0 s were PADSEEK runs that spent 5–6 s on the village pads. The village is a safe zone, and the pads sit about 130 px from its centre (radius 230).
- The 12 no-pad runs, which never detour, had a maximum gap of 0.7–1.1 s.
- This is probably a bot and metric artifact (time in the village counts as "empty"), not a spawn-director regression. The bot does not yet exclude time spent in the village, so this is not proven.

**Statistical limit:** n = 5 (3–4 for no-parry and no-pad), with no paired seeds. A 5/5 result has a 95 % interval of roughly 48–100 %. A single-cell miss of +5 (hunt on Normal) is weak evidence on its own. The large misses (Normal no-parry and no-pad, human-ish on Hard) are not explained by noise.

## Extra checks (all PASS)
- **DDA on Beginner:**
  - Two counted losses (deaths at 16.0 s and 16.1 s) moved the step 0 → −1 → −2. Both deaths happened after reaching the boss: Beginner's gate opened before 16 s, so the "≥ 25 % quota" branch was met by boss entry.
  - At −2, tierDebug shows minion and boss attack ×0.88 (−12 %), wave ×0.90 (−10 %) and boss cooldown ×1.08 (+8 %). At −1 it shows 0.94 / 0.95 / 1.04.
  - A death at 10.0 s (40 of 58 kills) left the step at −2.
  - A dominant win (100 % HP) moved it to −1.
- **Old saves:** 1.0.2- and 1.7.1-shaped saves (the same 6 keys) load in Camp as Beginner, steps all 0 and `clearedTiers []`, with every legacy field unchanged. Only `difficulty`, `ddaSteps` and `clearedTiers` are added, and storage is not rewritten before Play.
- **Camp UI:**
  - On a fresh save, Hard and Demon are locked and Beginner is preselected (en, 1280×720).
  - zh-TW on touch at 844×390: tapping Easy selects it, and tapping the locked Hard does not. No Latin letters appear in the zh labels.
  - Screenshots: `check180-shots/camp-en-1280.png` and `camp-zh-touch-844.png`.
  - Readability note, not a fail: at 844×390 the skull row is about 7 px tall and hard to see. On the locked Hard and Demon pills, the parry tag and the lock line are crowded in 4 short lines.
- **Console errors:** 0 in all 20 matrix cells and in the extra checks.

## What I would move (smallest change that targets each failure)
1. **Normal is too easy, and the pads are not needed** (no-pad won 4/4, no-parry 5/5, HP at boss 100 %). All 8 pad ranks were bought on every tier, and Normal still finished with spare gold.
   - Normal `padCostMult` 1.5 → 2.5 (Hard's value is 2.0 and already shows pads are needed: no-pad 25 % vs 80 %).
   - Normal `armorMult` 0.18 → 0.12, so chip damage without parries slows down (target no-parry 20–60).
   - Normal `levelUpHealPct` 10 → 0, or minion atk 1.5 → 1.8, to bring HP at boss entry into 50–80.
   - Re-check Beginner no-parry after the Normal change. For Beginner itself: `armorMult` 0.18 → 0.15 for 50–90.
2. **Hard is too easy for the human-ish bot** (100 % vs 35–70), while hunt is 80 %. That fits a bot that wins on pads and chip damage between the lock lines, not on parries.
   - Hard `bossHpMult` 1.25 → 1.5, or `armorMult` 0.10 → 0.06. Either one cuts chip damage between the locks.
   - Demon human-ish (60 % vs 10–45) improves the same way: `bossHpMult` 1.4 → 1.6.
3. **Gate times are short.** Quota needed to just reach each band's floor, with kills/s held: Beginner 60, Normal 73, Hard 94, Demon 114. For the band's midpoint: 74, 92, 118, 142.
   - The no-pad bot opens the gate 6–7 s earlier, so a player who skips the pads will run even shorter. Consider measuring gate time without the pad detour.
   - Larger quotas will also pull Hard and Demon HP at boss entry down into their bands.
4. **P1:** no constant change yet. Change the bot so time spent inside the village radius does not count as "empty", re-run, and touch the spawn director only if gaps of 2 s or more remain.
