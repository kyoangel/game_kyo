# Baseline for the design principles (P1, P2) on 1.6.0. Verifier: Claude t6n, 2026-12-18
Build: worktree at **f1df5ae** (the committed and shipped 1.6.0 source), built with `vite build` → `index-9n-pb8Bx.js`. It was served by
`python3 -m http.server` on 127.0.0.1:5289. The hash differs from the live `index-DoCP_a2b.js` (different site/platform build) and from my
pre-commit `cb160` (`index-JPhRplB0.js`). I used f1df5ae because it is the real 1.6.0. The working tree was not built and not touched.
Bot: `docs/specs/chrono-blade/1.7.0/bot.mjs`, with `BOT_MODE=hunt|slow|noparry` and prep 1 (Parry Focus) for all runs. Seeds are the same as before-1.5.2.md.
All 33 runs were sequential, 1280×720, en. Raw JSON: `1.7.0/before-logs/<mode>-loop<N>.log`.

How the bot modes work. The wrappers sit on the scene instance; game code is untouched.
- **hunt** is the 1.6.0 random hunt bot.
- **slow** wraps `tryAutoCleave`: each auto-swing doubles the cooldown the game just set, so it attacks half as often. Dashes need ≥ 840 ms (hunt: 420).
- **noparry** never takes the fireball-parry blessing. It never presses dash in the boss fight with an unreflected fireball within 320 px.
  A wrapper also drops any boss-phase dash or parry-capable cleave while a fireball is within 340 px (max parry reach is 254 px with Parry Focus).
  It dropped 0–4 swings per run. **Reflects: 0 in all 9 runs.**

New metrics:
- **near density**: mean live enemies within 450 px, sampled every 100 ms of game time in the same overworld window as the gap.
- **reflects**: `run.stats.parries` gained during the boss fight.
- **HP lost %**: HP the hero actually lost in the boss fight (a wrapper on `damageHero`, after armor and the shield) ÷ max HP at boss entry.
  Healing is not subtracted, so the value can go above 100 %.
- **boss HP left %**: the boss's HP at the end, as a share of its max.
- **ddaDebug**: absent on 1.6.0 (`ddaDebug: null` in every run). It gets sampled automatically once 1.7.0 adds it.

## P1: flow (hunt and slow, loops 1/3/6/10, 3 runs each)
Acceptance: the longest near gap is **< 2.0 s**; near density is **≥ 3** for both bots; the slow/hunt ratio is **0.6–1.4**.

| loop | hunt: longest near gap (3 runs) | hunt density | slow: longest near gap | slow density | slow/hunt | gate s hunt / slow |
|---|---|---|---|---|---|---|
| 1 | 2.0 / 2.0 / 2.0 | 3.69–3.90 (3.79) | 1.9 / 1.9 / 2.1 | 3.88–4.39 (4.08) | 1.08 | 16.6–17.3 / 17.2–18.4 |
| 3 | 2.1 / 2.0 / 1.8 | 3.36–4.37 (3.91) | 1.8 / 2.2 / 2.2 | 3.93–4.62 (4.27) | 1.09 | 19.8–20.9 / 21.1–23.0 |
| 6 | 1.9 / 1.8 / 2.0 | 3.58–3.78 (3.69) | 2.0 / 2.0 / 2.0 | 3.75–4.20 (3.93) | 1.06 | 24.6–25.9 / 26.0 |
| 10 | 2.1 / 1.9 / 2.0 | 3.88–4.31 (4.08) | 2.0 / 2.2 / 1.7 | 4.47–5.00 (4.71) | 1.15 | 23.9–25.6 / 25.5–29.3 |

**P1 on 1.6.0: gap FAIL (narrowly); density PASS; ratio PASS.**
- The longest gap is 1.7–2.2 s, and 14 of 24 runs reach ≥ 2.0. Measured on a 100 ms grid, the gap sits right at the 2.0 line. It is the
  1.5 s wave telegraph plus the time to walk in. Mean longest gap: hunt 1.97, slow 2.00.
- Density is ≥ 3 everywhere (3.36–5.00).
- The slow bot does *not* thin the field. Its density is 6–15 % higher, because enemies pile up while it swings less often.
- The slow bot reaches the gate only about 0–4 s later. Dash kills and enemies closing in make up for the halved cleave rate.

## P2: boss DDA (noparry and hunt, loops 1/3/6, 3 runs each)
Acceptance:
- noparry: win rate **20–80 %**, and its fights last longer than hunt's.
- hunt: win rate **≥ 80 %**, and it loses **≥ 25 %** of max HP in the fight on average.

| loop | bot | wins | fight s (3 runs) | mean fight | HP lost % (3 runs) | mean lost % | reflects | boss HP left % |
|---|---|---|---|---|---|---|---|---|
| 1 | hunt | 3/3 | 12.7 / 17.2 / 11.0 | 13.6 | 0 / 0 / 0 | **0** | 11 / 8 / 11 | 0 / 0 / 0 |
| 1 | noparry | 2/3 | 33.9 / 31.8 / 24.5 | 30.1 | 137 / 93 / 66 | 99 | 0 / 0 / 0 | 0 / **5.2** (defeat) / 0 |
| 3 | hunt | 3/3 | 21.6 / 22.4 / 15.6 | 19.9 | 24 / 48 / 0 | **24.1** | 6 / 6 / 11 | 0 / 0 / 0 |
| 3 | noparry | 3/3 | 38.1 / 24.5 / 28.2 | 30.3 | 168 / 91 / 91 | 117 | 0 / 0 / 0 | 0 / 0 / 0 |
| 6 | hunt | 3/3 | 11.4 / 15.5 / 15.4 | 14.1 | 0 / 25 / 0 | **8.5** | 11 / 9 / 11 | 0 / 0 / 0 |
| 6 | noparry | 3/3 | 23.2 / 29.6 / 36.4 | 29.7 | 96 / 114 / 170 | 127 | 0 / 0 / 0 | 0 / 0 / 0 |

Hunt on loop 10, for reference: 3/3 wins, fights 20.7 / 15.0 / 19.6 s, lost 19 / 19 / 32 % (mean 23.2), reflects 11 / 11 / 11.

**P2 on 1.6.0:**

| Requirement | Value | Verdict |
|---|---|---|
| noparry win rate 20–80 % | **8/9 = 89 %** | **FAIL**: too safe even without parries |
| noparry fights longer than hunt | 30 s vs 14–20 s, about 2× | PASS |
| hunt win rate ≥ 80 % | **12/12 = 100 %** | PASS |
| hunt loses ≥ 25 % max HP on average | **0 / 24.1 / 8.5 %** on loops 1/3/6 (all 9 runs: 10.9 %) | **FAIL**: 7 of 12 hunt fights took no damage at all |

The only noparry loss came within 5.2 % of the boss, at loop 1 with timeLeft 60.

Notes and odd things:
- **The parry bot gets through the boss fight almost without damage.** It ends 1.6.0 fights in 11–22 s with 6–11 reflects. Constant dashing gives
  invulnerability and stagger. The clock always ends at 77–90 s (it entered at 87–90), so the time surplus is never in play.
- **noparry heals a lot during the fight.** It lost 91–170 % of max HP in gross terms but often ended high: loop 6 run 2 lost 114 % and ended at 255/276.
  For P2, gross HP lost and HP left are not the same thing.
- **The slow bot is not much slower.** On loop 10 its boss fights are harsher (20.4 / 47.6 / 25.2 s, one with 250 % gross HP lost and minimum HP 56),
  but it won 12/12.
- **Console.** 11 of 12 logs show `ERRORS []`. `slow-loop6.log` has 6 × `net::ERR_CONNECTION_RESET` on resource loads from the single-threaded
  Python server (the runs were sequential); all 3 of its runs finished normally. There were 0 pageerrors.
- **Not done:** extra prep 2/3 runs and a noparry run on loop 10 (not asked for).
