# Verify brief — Chrono Blade 1.13.0 (playtest round 3)

Work in /Users/kyolai/Projects/Personal/game-factory. Read codex-brief.md and impl-report.md here; base harness
../1.12.0/bot.mjs (copy it here, do not edit the old one). Do NOT edit game source, commit, deploy, call hc, or
spawn sub-agents. Write only under docs/specs/chrono-blade/1.13.0/. Stop servers you start.

## Bot changes (all profiles except `hold`, which never releases but still walks like today)
Navigate to a living mini-boss and fight it, walk onto a dropped relic, keep the existing gate/pad routing.
There is no blessing draft any more. Kite must still kite.

## Bot matrix (<= 20 min wall total including the canary; run lanes in parallel; save raw logs in matrix-logs/)
Normal, loop 1, 3 runs each: hold, perfect expert, perfect novice, iai expert, iai novice, mash, kite.
Per cell beside 1.12.0: win %, time, HP left %, boss HP left %, kills, level reached, contact damage taken and its
share of all damage, mini-boss kills and skills obtained (x/3, which), boss stuns by path, hits landed on a
stunned boss that did 0 damage (must be 0), page errors.
State plainly the kite win % / time change and HP left per cell after contact damage. If a budget cut is needed,
list the unrun cells; never exceed 20 min.

## Screenshots (shots/)
stunned boss taking damage after more than 30% of its max HP was dealt in that stagger (show the damage number);
parry-stunned boss taking damage; contact hit while guarding (HP goes down); a mini-boss with HP bar; off-screen
arrow; relic with light pillar; skill ceremony card; HUD with three skills; thunder-iai lightning; zh-TW and English
tutorial. Open each and say PASS/PARTIAL/FAIL if it does not show what its name says.

## Output
verify-report.md: tables and facts only, bugs (file:line), unverified list. No difficulty recommendation.
