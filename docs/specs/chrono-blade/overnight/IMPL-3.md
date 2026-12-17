# Implementation round 3: picks at levels 2/4/6/8/10 + blessing ranks (version 1.3.0). Do NOT commit or push.
Follow your own plan-2-3.md "Round 2" section (it is approved), with these decisions:
- Draft levels 2, 4, 6, 8, 10 (crossed milestones in one XP burst are queued; one draft at a time; original phase restored).
  Shrine stays: +1 queued pick once per run.
- Blessings stack to rank 3 with the rank table in plan-2-3.md. The picker offers up to 3 distinct eligible blessings (unowned or
  rank < 3); if fewer than 3 eligible, center the deck; if none, skip the draft.
- Touch: blessingSubTouch text and no [1][2][3] badges on touch (playtest item 8). Repeated number keydowns are ignored.
- Card shows the offered rank and the resulting effect (en + zh-TW, same keys in both dictionaries).
- Skip the "combine start prompt with controls guide" part for now (it was fixed in 1b).
- game.json version 1.3.0. No MetaSave change.
Tests first (sim.test.ts: burst crossing several levels, no pick beyond 10 except shrine, unique choices, max-rank exclusion, rank math,
clock clamp). Update e2e fixtures that force a draw. Run vitest (chrono-blade + dictionaries), typecheck, build.
Report impl-3-report.md. Do not use hc send. Do not start subagents.
