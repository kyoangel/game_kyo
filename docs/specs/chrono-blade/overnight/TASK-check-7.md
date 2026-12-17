# Verify round 7 (1.5.2 loop difficulty curve, working tree, uncommitted). You did not write it. Read-only on code. Notes: impl-7-report.md.
Deadline: be done by 03:35. Build + freeze the working tree as before.
1. e2e chrono-blade + smoke with --workers=4 (summary).
2. Loop 1 unchanged: hunt bot x2 on a fresh save: active time, boss fight, min HP (compare with final-1.5.0.md: ~62-82 s, boss 12-24 s, min HP >= 71).
3. The cliff: seed a meta save like the soak at loop 6 (camp upgrades 5/5/4/4/2, highestLoop/selectedLoop 6, your soak's weapon) and run the
   hunt bot 3 times at loop 6, plus 2 runs at loop 4 and loop 5: result, time of death or win, min HP, boss fight.
   Pass: loop 6 no longer kills in ~10 s; loops 4-6 are winnable but not trivial (some HP loss).
4. Console errors none; old save loads.
Append nothing elsewhere; write docs/specs/chrono-blade/overnight/check-7.md (max ~25 lines), PASS/FAIL per item. Do not use hc send.
