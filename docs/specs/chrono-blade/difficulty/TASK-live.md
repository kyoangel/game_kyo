# Live smoke (short, ~10 min): Chrono Blade 1.8.0 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n. Lead: t1v
Expected bundle index-Cbuml3cP.js (game repo f4ca3d0, site 21bc8e4). Read-only; no source edits, no commit/push, no hc send, no subagents.
Reuse your live.mjs approach (c171live). Sequential, not parallel.
1. Live iframe loads index-Cbuml3cP.js, ?v=1.8.0.
2. en desktop fresh save: camp shows 5 pills, Beginner preselected, Hard/Demon locked; pick Normal (key 3); one full run; HUD + results
   tier badge; the save keeps difficulty normal.
3. zh-TW touch 844x390: tap Easy pill, one run; all zh (no Latin in pills/results).
4. Old 1.7.1 save loads as Beginner, nothing else changed. Console errors / pageerrors = 0.
Report docs/specs/chrono-blade/difficulty/live-1.8.0.md (PASS/FAIL, screenshots to playtest/c180live/), then stop.
