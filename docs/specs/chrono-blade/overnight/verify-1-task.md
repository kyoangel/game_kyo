# Verify round 1 (1.1.0, working tree, uncommitted) — you did not write this code

Repo /Users/kyolai/Projects/Personal/game-factory. Read-only on code: do not edit, commit or revert. Spec: CONSENSUS.md round 1 and IMPL-1.md
(+ amendment: only first-spawn kills count, +3 s each, reflected hit +2 s, crystals +3 s, 60 s cap, quota 12 on loop 1 +2/loop capped by
first-spawn count; clock starts on first move/dash and keeps running in the village). Implementation notes: impl-1-report.md.
Build the working tree (npm run build --workspace @gf-game/chrono-blade), serve locally, reuse your playtest/ scripts.

Check and report numbers:
1. `npx playwright test e2e/chrono-blade.spec.ts` (after `npm run build:local` if the spec needs it) — paste summary.
2. Gate-rush bot (hold W + dash): must NOT start the boss on loop 1; what happens at the gate (pushback + message)?
3. Hunt bot (chase nearest monster, then gate): time to open the gate, time to reach the boss, boss fight length, parries, total active time,
   level at boss, picks taken, result. 3 runs. Does it reach the boss before time runs out? Is the clock ever capped at 60?
4. Clock: does not run before the first input; runs in the village; respawned monsters give no +3 s and no gate progress.
5. HUD gate progress visible en + zh-TW (desktop 1280x720 and 844x390); screenshots.
6. Old save: put a 1.0.2-style meta save (take the real key/shape from sim.ts defaultMeta/sanitizeMeta and a value you produced on LIVE
   if you kept one) in localStorage, reload: camp and upgrades intact.
7. Console errors: none.
Verdict PASS/FAIL per item, plus a short "tuning" note: boss HP vs. hero level at arrival (the 1.0.2 boss died in 2-3 s; does that get
worse now?), and whether runs feel too long/short. Write to docs/specs/chrono-blade/overnight/verify-1.md (max ~50 lines).
Do not use hc send. Do not start subagents. Stop local servers when done.
