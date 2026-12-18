# Round 3: update tests to the lead's retuned tier constants. Lead: Claude t1v, 2026-12-18
The lead changed only constants in games/chrono-blade/src/difficulty.ts (see check-1.8.0.md "What I would move"):
beginner armor 0.15, gate 66/+5/88; normal minionAtk 1.7, armor 0.12, gate 82/+6/108, levelUpHeal 0, padCostMult 2.5;
hard bossHp 1.5, gate 104/+7/134; demon bossHp 1.6, gate 126/+8/156.
Task: make vitest pass by updating the TESTS (difficulty.test.ts, sim.test.ts, results-state.test.ts, e2e expectations that pin these
numbers) to the new values. Do NOT change difficulty.ts or any other source constant. If a test checks a 1.7.1 invariant that is no
longer true for beginner (armor 0.18), make it read the value from TIERS instead of a literal. Do not commit/push, no hc send, no agents.
Run vitest (chrono-blade + dictionaries) and typecheck; append "Round 3" (test tails, files) to impl-report.md. Then stop.
