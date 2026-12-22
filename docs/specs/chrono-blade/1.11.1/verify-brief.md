# Verify brief — Chrono Blade 1.11.1

Work in /Users/kyolai/Projects/Personal/game-factory. Read codex-brief.md and impl-report.md (this folder),
and ../1.11.0/verify-brief.md + bot.mjs as the base harness. Do NOT edit game source, commit, deploy, call hc,
or spawn sub-agents. Write only under docs/specs/chrono-blade/1.11.1/. Stop servers you start.

## Bot matrix (<= 20 min wall time, canary first)
Profiles hold, perfect, iai, mash, tap-dash kite; same seed/tier as 1.11.0 (Normal, loop 1), >=3 runs each,
novice and expert timing for perfect/iai. Bots must respect the dash cooldown (`parryDebug.dashCooldownMs`) and
walk away during it. SAVE raw per-run lines in matrix-logs/.
Report per cell: win %, time, HP left %, boss HP left %, kills, perfect/iai counts, **deaths and damage taken while
dash cooldown > 0** (and share of total damage), projectile hits taken/deflected, page errors.
Say whether always-hold still dies, whether Normal is still easy, whether a novice dies from the cooldown window.
Put 1.11.0 numbers next to them (../1.11.0/verify-report.md). Do not recommend a difficulty direction.

## Screenshots (shots/)
No ring when idle; ring while guarding; frontal dash slash showing the cone, with an enemy behind unharmed
(verify by HP, state angle/range); cooldown on HUD and mobile button; goblin throw wind-up; projectile in flight;
perfect-guard deflect; iai passing through a projectile; zh-TW and English tutorial.
Open each shot and say if it does not show what its name says.

## Output
verify-report.md: tables, per-shot verdict, bugs (file:line), unverified list.
