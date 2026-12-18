# Calibration run: Chrono Blade 1.8.0 (working tree, uncommitted). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Read-only on source. No commit/push, no hc send, no subagents. Freeze a build of the working tree (npm run build --workspace
@gf-game/chrono-blade) to your scratch and serve it. Use difficulty/bot.mjs, loop 1, fresh camp, sequential.
1. hunt PADSEEK=1, each tier, 3 runs: gate time, kills/s in the overworld (kills / gate time), HP % at boss entry, win, fight s,
   shards, expected shards/min, P1 gap, pad buys, tierDebug (confirm the tier and its quota/multipliers applied).
2. noparry PADSEEK=1 on hard and demon, 2 runs each: must lose; report boss HP % left and whether any chip crossed a Hard lock line.
Report docs/specs/chrono-blade/difficulty/calib-1.8.0.md with one table and, for each tier, the quota that would put the median gate
time in the middle of its band (Easy 18–28, Beginner 22–32, Normal 25–38, Hard 28–42, Demon 30–45), assuming kills/s stays the same.
Then stop.
