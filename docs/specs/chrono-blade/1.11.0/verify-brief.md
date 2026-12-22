# Verify brief — Chrono Blade 1.11.0 (bot matrix + screenshots)

Work in /Users/kyolai/Projects/Personal/game-factory. Read task.md, impl-report.md (same folder) first.
Do NOT edit game source, commit, deploy, call hc, or spawn sub-agents. Write only under
docs/specs/chrono-blade/1.11.0/. Use a local build/server (`window.__gk` hooks); stop servers you start.

## Bot matrix (total wall time <= 20 min, hard cap)
Adapt docs/specs/chrono-blade/1.10.0/bot.mjs into 1.11.0/bot.mjs for the single button
(`playScene.guardDown()/guardUp()`, `predictNextImpactMs()`, `parryDebug`; no Shift dash any more).
Profiles: hold (guard pressed once, never released), perfect (timed press, stays held),
iai (release 0-140 ms before impact), mash. Same seed/tier across profiles (Normal, loop 1), >=3 runs each if time allows,
run a 1-run canary first. Add, if budget remains: novice vs expert timing (both ends) on iai/perfect, and
no-upgrades vs maxed upgrades. Report: win %, time, HP left %, boss HP left %, kills, perfect-guard count, iai count, page errors.
State whether always-hold is non-optimal. Report virtual results as bot results, not as player feel.

## Screenshots (1.11.0/shots/, PNG)
Enemy wind-up telegraph; perfect-guard knockback; iai invulnerable slash; boss stunned on the ground and hittable;
mobile portrait/landscape single-button layout (touch emulation); zh-TW and English tutorial and results; low-HP warning.
Open each shot and check it really shows what its name says; say so if not. Check the boss stun by actually hitting it.

## Output
docs/specs/chrono-blade/1.11.0/verify-report.md: table of bot numbers, per-shot verdict, bugs found (file:line),
unverified list. Conclusions only.
