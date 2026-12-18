# Acceptance: Chrono Blade 1.7.0 against docs/specs/chrono-blade/design-principles.md. Verifier: Claude t6n. Lead: t1v, 2026-12-18
Working tree = 1.7.0 (Codex, plus a lead fix: the early-wave threshold is capped below the wave just sent, sim.ts nextWaveDueAt).
Read-only on source: do NOT edit games/ or e2e/. No commit/push, no hc send, no subagents. Freeze a build of the working tree
(npm run build --workspace @gf-game/chrono-blade, copy to your scratch) and serve it. The lead already ran e2e: 46/46 pass.

Use docs/specs/chrono-blade/1.7.0/bot.mjs with the same seeds and run counts as before-1.6.0.md, sequential. Give PASS/FAIL per criterion
with the numbers, and a before (1.6.0) / after (1.7.0) table:
- P1: hunt + slow, loops 1/3/6/10 x3: longest near gap < 2.0 s in every run; mean near density >= 3 for both; slow/fast ratio 0.6–1.4.
- P2: noparry + hunt (prep 1), loops 1/3/6 x3 (more runs if a rate is borderline): noparry win rate 20–80 % and longer fights than hunt;
  hunt win rate >= 80 % and mean boss-fight HP loss >= 25 % of max HP. Log ddaDebug min/max (armorMult should ramp only without reflects;
  cooldownMult < 1 only while timeLeft > 40).
- P3: results show the skill line in en and zh with values that match the run (parries, armor breaks, longest no-hit); check the
  balance-table output (node games/chrono-blade/scripts/balance-table.ts) against the P3 criteria and say which pairs miss.
- P4: real (not forced) bot losses if any occur, plus forced cases: boss defeat at 40 % and 7 %, time-up at 7 %, overworld defeat, en + zh,
  desktop + 844x390 touch: progress line, gold near-miss only below 10 %, no English in zh. Screenshots to playtest/c170/ (gitignored).
- Old 1.0.2 and 1.6.0 saves load unchanged; console/pageerrors = 0 (sequential runs).
Report docs/specs/chrono-blade/1.7.0/check-1.7.0.md, then stop.
