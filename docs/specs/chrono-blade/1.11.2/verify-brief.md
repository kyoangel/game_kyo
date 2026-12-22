# Verify brief — Chrono Blade 1.11.2

Work in /Users/kyolai/Projects/Personal/game-factory. Base harness: ../1.11.1/bot.mjs and verify-brief.md.
Read impl-report.md here. Do NOT edit game source, commit, deploy, call hc, or spawn sub-agents.
Write only under docs/specs/chrono-blade/1.11.2/. Stop servers you start.

## Matrix (<= 20 min wall total, including the diagnostic; save raw logs in matrix-logs/)
Normal, loop 1, 3 runs each: hold, perfect expert, perfect novice, iai expert, iai novice, mash, kite.
Same columns as 1.11.1, shown beside the 1.11.1 numbers. Also per run: number of releases that started a cooldown,
and confirm from logs that the perfect bot pays the cooldown after perfect guards.

## Diagnostic (3 runs, not a game change)
perfect expert with the triple counter disabled from the bot only (hook: keep `playScene.counterWindowUntil = -Infinity`
each postupdate; boss stun and everything else unchanged). Compare time and HP with perfect expert and iai expert.
Also report damage dealt by source for perfect vs iai if the hooks allow it (counter swings / dash / iai / auto).

## Screenshots (shots/)
zh-TW and English tutorial with the new cooldown sentence; cooldown HUD right after releasing from a perfect guard.
Open each and say if it does not show what its name says.

## Output
verify-report.md: tables and facts only, bugs (file:line), unverified list. No difficulty recommendation.
