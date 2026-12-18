# Acceptance round 2: Chrono Blade 1.7.1 boss DDA retune (P2). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Working tree = 1.7.1 (Codex, impl-2-report.md: no-reflect pressure, faster fireballs with time surplus, HP mercy; the armor mercy is gone).
Read-only on source. No commit/push, no hc send, no subagents. Freeze a build of the working tree and serve it, as before.
1. P2 with 1.7.0/bot.mjs, sequential: noparry and hunt (prep 1), loops 1/3/6, 5 runs each per bot per loop. Same table as check-1.7.0
   (wins, fight s, HP lost %, reflects, boss HP left %), plus HP lost % split by runs with >= 5 reflects vs < 5. Criteria:
   noparry win 20–80 % (pooled over 15) and longer fights than hunt; hunt win >= 80 % and mean HP lost >= 25 % (also report the
   reflecting-runs mean). Log ddaDebug ranges (cooldownMult, meleeDamageMult, fireballSpeedMult; mercy seen when hpRatio <= 0.35).
2. Regression: hunt loops 1/10 x2 for the P1 gap (< 2.0 s) and win; 0 console errors.
3. If a criterion misses, say by how much and which constant (sim.ts ~120) you would move and in which direction. Do not edit.
Report docs/specs/chrono-blade/1.7.0/check-1.7.1.md, then stop.
