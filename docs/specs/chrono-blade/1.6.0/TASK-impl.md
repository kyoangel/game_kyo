# Implementation: Chrono Blade 1.6.0 (boss time, wave gaps, pre-boss prep). Lead: Claude t1v, 2026-12-18
Repo /Users/kyolai/Projects/Personal/game-factory, branch master, live = 1.5.2. Edit games/chrono-blade (and e2e/chrono-blade.spec.ts,
e2e/results.spec.ts if a boss-entry flow needs it) ONLY. Do NOT commit or push. Do not use hc send. Do not start agents.
User playtest: the boss fight is fun; the minion phase has long empty waits. The user decided these 3 changes (2026-12-18 12:12):

## 1. Boss time (replaces BOSS_ENTRY_FLOOR/BONUS, sim.ts:118 and bossEntryTime)
- On boss entry: timeLeft = min(90, 45 + remaining overworld seconds). Constants BOSS_TIME_BASE = 45, BOSS_CLOCK_MAX = 90 in sim.ts.
- addRunTime must cap at BOSS_CLOCK_MAX during phase 'boss' (today it caps at CLOCK_MAX 45, which would cut the boss clock on the first
  parry +2 s). Overworld stays capped at CLOCK_MAX 45. Check the HUD clock bar/ratio still reads right with a 90 s max.
- Entry UI, both languages, clearly readable for ~3 s: "Boss time 45 + left {left} = {total}s" / 「魔王時間 45 + 剩餘 {left} = {total} 秒」
  (when capped, total shows 90). Use kit.t keys with placeholders, like resultsNextUnlock.
- Pure helper (e.g. bossClockOnEntry(left) -> {base,left,total}) with vitest cases: 0 -> 45, 20 -> 65, 45 -> 90, 60 -> 90.

## 2. Wave gaps
- Early wave: when live overworld enemies drop to a threshold (start with <= 3, constant WAVE_EARLY_THRESHOLD), pull the next wave
  forward so it spawns after the normal 1.5 s telegraph (keep the arrow). The 9 s interval stays as the maximum gap. Put the
  "when is the next wave due" rule in a pure sim.ts helper with tests. Stop spawning once the gate quota is reached, as today.
- Enemies always move toward the hero: today they only chase within 380 px (PlayScene.ts:1359). Make every live overworld enemy close
  in from any distance (far ones walk straight at their normal speed; keep slime hop / goblin flank / knight lunge behaviour up close).
  Keep the existing village exception unless it breaks this; say what you chose.
- Expose for the bot, if not already reachable: the count of live overworld enemies (window.__gk.playScene.enemies is fine if alive is set).

## 3. Pre-boss prep, 1 of 3, at the gate
- When the hero reaches the open gate (kills >= quota), BEFORE the arena starts: show a 3-card choice overlay reusing the blessing draft
  look (PlayScene.ts:1447-1580): same panel style, keys 1/2/3, tap/click on cards, touch subtitle like blessingSubTouch. Clock paused
  while choosing (as the blessing draft is). Choice lasts for this boss fight only; store it on RunState (e.g. run.bossPrep), never in the
  meta save (old saves must load unchanged).
- Options (tune numbers, report them):
  a. Parry focus: parry reach bigger (inArc radius for fireballs, PlayScene.ts:1023, 38 px -> ~58 px).
  b. Swift step: hero move speed +15% in the boss fight.
  c. Time shield: absorbs the next hit; recharges after ~6 s without taking damage (show a small ring on the hero while charged).
- en + zh strings for title, subtitle, names, descriptions. No English in the zh UI.
- e2e/bots that teleport to the gate now meet the overlay: update the existing e2e flows (press 1) so they still reach phase 'boss'.

## Version and checks
- games/chrono-blade/game.json version 1.6.0.
- Run: vitest for chrono-blade + the dictionary/strings tests, typecheck, build. Run the chrono-blade e2e only if you can (you may not
  be able to start Chromium; then say so, the verifier runs it).
- Also write a pure, tested function or a small script output that tabulates loops 1..10: enemy hp/atk per kind, boss hp/atk, gate
  quota, and player numbers from camp upgrades (max HP, damage, time, speed at ranks 0..5). Put the table in the report.
- Report: docs/specs/chrono-blade/1.6.0/impl-report.md: changed files with file:line, constants chosen, test output tails, anything
  you could not do. Then stop.
