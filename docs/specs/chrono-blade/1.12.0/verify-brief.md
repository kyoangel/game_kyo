# Verify brief — Chrono Blade 1.12.0 (tap / hold)

Work in /Users/kyolai/Projects/Personal/game-factory. Read codex-brief.md and impl-report.md here; base harness
../1.11.2/bot.mjs. Do NOT edit game source, commit, deploy, call hc, or spawn sub-agents. Write only under
docs/specs/chrono-blade/1.12.0/. Stop servers you start.

## Bot matrix (<= 20 min wall total, canary first; save raw logs in matrix-logs/)
Normal, loop 1, 3 runs each: hold (never release), perfect expert, perfect novice (TAP flow: down, up < 200 ms,
timed before impact), iai expert, iai novice (HOLD flow: hold, release 0-140 ms before impact), mash (rapid taps),
kite (hold >= 200 ms then release while moving away). Bots respect both cooldowns.
Report per cell beside 1.11.2: win %, time, HP left %, boss HP left %, kills, perfect guards, timed iai, plain releases,
**boss stuns (by which path)**, deaths during cooldown, cooldown damage share, page errors.
Say plainly: tap-perfect vs hold-iai time/HP; is mash weaker without iai; does always-hold still die;
can BOTH perfect and iai stun the boss. If a path cannot, give the meter trace numbers.

## Screenshots (shots/)
timed iai with critical effect and 360 slash (verify an enemy BEHIND is damaged, by HP); plain hold release;
tap perfect guard with 1 s cooldown on HUD; 3 s cooldown on desktop and mobile; boss stunned by iai;
zh-TW and English tutorial. Open each and say if it does not show what its name says.

## Output
verify-report.md: tables and facts only, bugs (file:line), unverified list. No difficulty recommendation.
