# Acceptance: Chrono Blade 1.8.0 (working tree after tuning round 2, uncommitted). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Spec: CONSENSUS.md incl. the "Lead addendum" (ruling 11) and the "Verification bands". Read-only on source; no commit/push, no hc send,
no subagents. Freeze a fresh build of the working tree to your scratch and serve it.
First fix bot.mjs PADSEEK to compare gold against the scaled pad price (use the scene's own helper / tierDebug padCostMult).

Matrix (loop 1, fresh camp, DDA step 0, sequential, PADSEEK=1 except nopad):
- hunt: 5 runs per tier. humanish: 5 runs per tier. noparry: 5 runs on easy/beginner/normal, 3 on hard/demon. nopad: 4 runs on
  normal/hard/demon.
Per cell report: win %, gate time median, HP % at boss entry median, HP % at end, fight s, shards, expected shards/min, P1 max gap,
reflect rate (humanish), pad buys. Then a verdict table against every band (PASS/FAIL with the number):
hunt win, humanish win, noparry win, nopad <= hunt - 15 points, gate band, HP-at-boss band, shards/min non-decreasing, P1 gap < 2 s.
Extra checks:
- DDA: on beginner, script 2 counted losses (die after >= 15 s and >= 25 % quota) then confirm ddaSteps.beginner = -2 and tierDebug shows
  the -12 % atk / -10 % wave / +8 % cooldown; a 10 s death does not move it; a dominant win moves it +1.
- Old 1.0.2 and 1.7.1 saves load as beginner, step 0, nothing else changed; camp pills en/zh/touch screenshot; locked Hard/Demon on a
  fresh save. Console errors 0.
Report docs/specs/chrono-blade/difficulty/check-1.8.0.md. If a band fails, say by how much and which constant you would move. Then stop.
