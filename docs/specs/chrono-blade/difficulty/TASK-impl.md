# Implementation: Chrono Blade 1.8.0 difficulty system. Lead: Claude t1v, 2026-12-18
Spec: docs/specs/chrono-blade/difficulty/CONSENSUS.md (the binding spec; read it fully). Principles P1–P4 stay (design-principles.md).
Live = 1.7.1 (8f951df). Edit games/chrono-blade and e2e/chrono-blade.spec.ts / e2e/results.spec.ts only. Do NOT commit or push.
Do not use hc send. No agents.

Do it in this order, all rules as pure, tested helpers in sim.ts (or a new difficulty.ts) and the scenes only calling them:
1. Tier data: TierId = 'easy'|'beginner'|'normal'|'hard'|'demon'; one table with every row of the CONSENSUS tier table (named constants).
2. MetaSave: difficulty: TierId (default 'beginner'), ddaSteps: Record<TierId, number> (default 0, clamp [-2,2]), clearedTiers: TierId[]
   (default []). sanitizeMeta keeps/sanitizes them; an old save (no fields) loads as beginner / 0 / []. saveRunRewards writes them.
   Unlock helper: hard needs 'normal' in clearedTiers, demon needs 'hard'.
3. Run setup: RunState.tier + the step. Apply minion/boss atk/HP multipliers (after loop scaling), wave size and knight share,
   gate quota (loop1/per-loop/cap), start clock (+hourglass, cap 45) and kill bonus, the DDA step (±6 % atk, ±5 % wave size, ∓4 % boss
   cooldown per step).
4. Boss rules per tier: unstaggered damage mult (0.30/0.18/0.18/0.10/0); Hard lock lines at 66 % and 33 % (chip cannot cross a line
   until a stagger happened since the last line; floating "Armor sealed: reflect fireballs!" / 「護甲封印：反彈火球！」 when blocked, rate
   limited); Hard/Demon: melee/dash/lightning build 0 stagger, reflects build 50 (blessing values still apply). Fan guarantee in every tier:
   if no fireball fan has started for 3.5 s outside stagger, the next boss action is a fan. HP mercy per tier as the table.
   Keep the 1.7.1 boss DDA (no-reflect pressure, time-surplus pressure) on top.
5. DDA step update at run end (pure helper): counted loss (>= 15 s active AND (>= 25 % quota OR reached boss)) -> step -1; win with
   >= 50 % HP left -> +1; else unchanged; quits/restarts from pause do not count. Clamp. Winning a boss adds the tier to clearedTiers.
6. Shards: tier multiplier after greed and loop; credited kills capped at the quota; leftover time on a win pays 0.5 per second (was 1.0).
7. UI (en + zh-TW, no English in zh): CampScene tier pills above PLAY (>= 56 px tall, tap/click; keys Left/Right and 1–5; skulls 0–4;
   "x1.4 shards"/「x1.4 魔晶」; "Parry required"/「必須彈反」 on hard/demon; locked pill shows a lock + condition and cannot be chosen).
   The choice is saved when PLAY starts. HUD tier badge. One-time "Forge ready!"/「鍛造台可升級！」 on Normal+ when a pad is first
   affordable. Hard/Demon boss entry extra line 「只有反彈火球能擊破護甲！」 / "Only reflected fireballs break the armor!".
   Results: tier badge near the title. Check layouts at 1280x720 and 844x390.
8. Debug for the verifier: playScene.tierDebug = { tier, step, quota, minionAtkMult, ... }.
Tests: vitest for every helper (tier table lookups, sanitize old/new/garbage saves, unlock, DDA step cases incl. 14 s loss and quit,
lock lines, stagger by source per tier, fan guarantee timer, shards). Update/add e2e for the camp pills (keys, tap, locked) if you can.
game.json 1.8.0. Run vitest (chrono-blade + dictionaries/strings), typecheck, build. Report docs/specs/chrono-blade/difficulty/impl-report.md
(file:line, constants, anything deviating from CONSENSUS and why, test tails). Then stop.
