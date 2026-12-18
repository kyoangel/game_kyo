# Acceptance round 2: Chrono Blade 1.8.0 after the lead's retune (round 3). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Changed constants only (difficulty.ts): beginner armor 0.15, gate 66/+5/88; normal minionAtk 1.7, armor 0.12, gate 82/+6/108,
levelUpHeal 0, padCostMult 2.5; hard bossHp 1.5, gate 104/+7/134; demon bossHp 1.6, gate 126/+8/156. Read-only on source.
No commit/push, no hc send, no subagents. Freeze a fresh build of the working tree and serve it.
1. Fix the P1 metric in bot.mjs: time while the hero is inside the village radius does not count toward the empty gap (report both).
2. Re-run the cells that failed or that the change can affect: beginner (hunt, humanish, noparry), normal (all 4 bots), hard (hunt,
   humanish, nopad), demon (hunt, humanish, nopad); 5 runs each (nopad 4), loop 1, fresh camp, step 0, PADSEEK=1 except nopad.
   Easy and the hard/demon noparry cells keep their check-1.8.0 numbers (unchanged constants) unless you see a reason.
3. Same verdict table as check-1.8.0 for all bands, with Easy carried over, and shards/min across all five tiers.
Report docs/specs/chrono-blade/difficulty/check-1.8.0-r2.md; for any remaining fail give the size and the constant to move. Then stop.
