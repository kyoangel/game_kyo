# Live smoke: Chrono Blade 1.6.0 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n. Lead: t1v, 2026-12-18
Expected bundle: index-DoCP_a2b.js (game repo commit f1df5ae, site commit cda7247). Read-only; no source edits, no commit/push, no hc send, no subagents.
1. Confirm the live game iframe loads index-DoCP_a2b.js (cache-busted).
2. en desktop 1280x720 fresh save: one full bot run (bot.mjs or check.mjs pointed at the live URL /chrono-blade/game/), gate prep overlay
   appears (press 1), boss notice "Boss time 45 + left N = T s", run ends on the custom results screen.
3. zh-TW touch (mobile landscape context) fresh save: one full run, prep overlay in zh tapped, notice in zh, results in zh.
4. Old 1.5.2 loop-6 save loads unchanged. Console errors / pageerrors = 0 (sequential).
Report docs/specs/chrono-blade/1.6.0/live-1.6.0.md (PASS/FAIL per item, run numbers, screenshots into playtest/c160live/), then stop.
