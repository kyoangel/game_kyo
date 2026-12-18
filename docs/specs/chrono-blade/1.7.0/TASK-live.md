# Live smoke: Chrono Blade 1.7.1 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n. Lead: t1v, 2026-12-18
Expected bundle index-anFTkSGV.js (game repo 45998cf, site 25de4eb). Read-only; no source edits, no commit/push, no hc send, no subagents.
Reuse your live.mjs approach from 1.6.0 (overnight/playtest/c160live/).
1. Live iframe loads index-anFTkSGV.js (cache-busted), ?v=1.7.1.
2. en desktop 1280x720 fresh save: one full run; prep overlay; boss notice; results show the skill line (values match the run).
3. zh-TW touch 844x390 fresh save: one full run, all zh incl. skill line; then one forced boss loss under 10 % to see the zh near-miss
   line live, and one overworld loss line.
4. Old 1.6.0 save loads unchanged. Console errors / pageerrors = 0 (sequential).
Report docs/specs/chrono-blade/1.7.0/live-1.7.1.md (PASS/FAIL, numbers, screenshots in playtest/c171live/), then stop.
