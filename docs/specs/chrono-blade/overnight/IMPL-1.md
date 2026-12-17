# Implementation round 1: sealed Demon Gate, clock runs in the village, time from kills and parries (version 1.1.0)

Repo /Users/kyolai/Projects/Personal/game-factory, branch master, game games/chrono-blade. You are the only writer. Do NOT commit or push.
Context: docs/specs/chrono-blade/overnight/BRIEF.md and FACTS in docs/specs/game-design/chrono-blade-eval/FACTS.md.

Change (keep it small; tune numbers as named constants in sim.ts so the lead can retune):
1. Gate seal: the Demon Gate cannot be entered until the player has defeated GATE_QUOTA monsters this run
   (loop 1: 12; +2 per loop, cap 20). All defeats count (respawns too). Before that, touching the gate shows a short
   "sealed" message and pushes the hero back (no boss start). Visible HUD progress from the start of the run, e.g. "Gate 3/12"
   (en) / 「魔王門 3/12」(zh-TW), and the gate itself shows it is sealed/open (tint or label; use existing art).
2. Clock: no longer pauses in the village (pads still work while the clock runs). The clock starts on the player's first
   move/dash input, not before. Time gains: +2 s per monster defeat (KILL_TIME_BONUS), +2 s per reflected fireball that hits
   the boss (PARRY_TIME_BONUS), crystals stay +3 s. Show a floating "+2s" at the source like crystals do.
3. Copy: update every string that says the village stops time, and the first-run hints, to the new rules
   (en + zh-TW, both dictionaries same keys; scripts/dictionaries.test.ts must pass). Also game.json description/instructions
   if they mention the clock pausing. English is the default language.
4. Version: games/chrono-blade/game.json "version" -> "1.1.0". Old saves (localStorage MetaSave) must still load: no
   MetaSave shape change this round.
5. Tests first where it is logic: add sim.test.ts cases for the quota helper (loop scaling, cap) and time bonus constants
   (red then green). Update e2e/chrono-blade.spec.ts only if its flow breaks (e.g. a test walks into the gate).

Run and paste results: `npx vitest run games/chrono-blade scripts/dictionaries.test.ts`, `npm run typecheck`,
`npm run build --workspace @gf-game/chrono-blade`. (You cannot run Chromium; the verifier runs e2e and bots.)
Report to docs/specs/chrono-blade/overnight/impl-1-report.md: files changed with file:line, constants chosen, test output.
Do not use hc send. Do not start subagents. Do not touch other games.
