# Verify round 2 (1.2.0 waves, working tree, uncommitted) — you did not write this code. Read-only on code.
Spec: CONSENSUS.md "Update 00:25" and IMPL-2.md. Implementation notes: impl-2-report.md. Freeze the bundle copy like before.
1. `npm run build:local && npx playwright test e2e/chrono-blade.spec.ts` — paste summary (Codex could not run it).
2. Waves: first wave ~10 s after first input, then every ~9 s, sizes 4,4,5,5,...; rotating edge; telegraph arrow visible 1.5 s before;
   never >22 alive; knights from wave 3; waves stop when gate opens. Screenshot a telegraph and a wave arriving.
3. Hunt bot x3 (fight what comes, go to gate when open): time to gate open, boss start, boss fight length, parries, total active time,
   level at boss, picks, clock min/max during the run (does it ever run out? is it pinned at 45?), result. Also a "stand still in the
   village and only dash" bot: how long until death or time-out.
4. Gate rush still blocked; sealed pop readable (gold, held ~1 s).
5. Performance: fps during the largest wave at 1280x720 (rough, from requestAnimationFrame timing).
6. en + zh-TW HUD/strings, 844x390 readable; console errors none; old save loads.
Verdict PASS/FAIL per item + tuning note (is the run now ~1-2 min? too hard/easy?). Write docs/specs/chrono-blade/overnight/verify-2.md
(max ~45 lines). Do not use hc send. Do not start subagents. Stop servers when done.
