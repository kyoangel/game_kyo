# Verify (baseline): Chrono Blade 1.5.2 bot numbers BEFORE 1.6.0. Verifier: Claude t6n. Lead: t1v, 2026-12-18
Read-only on the source. Do NOT edit games/ or e2e/ (Codex is implementing 1.6.0 in the working tree right now: do NOT build from the
working tree). Use a detached worktree at commit d0699e6 (1.5.2) in your scratch space, build it there, serve it locally.
Do not commit, push, or use hc send. Do not start agents.

Reuse docs/specs/chrono-blade/overnight/playtest/verify3.mjs (SEED env writes the meta save). Bot: the "random" hunt bot as before.
Add per-run metrics (sample every 100 ms of game time):
- Longest stretch (s) in the overworld, after first input and before the gate quota is met, with ZERO live enemies within 450 px of the
  hero. Also the longest stretch with zero live enemies anywhere. Report max and mean per run.
- Result (win/defeat/timeout), active run time, time the boss was entered, boss fight seconds, timeLeft at boss entry, min HP and HP at
  end (and max HP), timeLeft at end, kills, level, blessing picks.
Seeds (meta save key gk:chrono-blade:v1:chronoBlade:meta; copy the shape from the check-7 seed):
- loop 1: fresh save.  loop 3: upgrades 2/2/2/2/1, highestLoop=selectedLoop=3.  loop 6: 5/5/4/4/2 + sunblade (check-7 seed).
- loop 10: 5/5/5/5/5 + sunblade, highestLoop=selectedLoop=10.
3 runs per loop, run sequentially (parallel runs break the Python server). Keep the script so the same run can be repeated on 1.6.0:
put it at docs/specs/chrono-blade/1.6.0/bot.mjs (with a BOT_URL env and a note on what to change if the gate shows a 1/2/3 prep
overlay: press 1).
Report docs/specs/chrono-blade/1.6.0/before-1.5.2.md: one table per loop, console errors, and anything odd. Then stop.
