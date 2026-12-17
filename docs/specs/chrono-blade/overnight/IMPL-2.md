# Implementation round 2: waves (version 1.2.0). Do NOT commit or push.
Repo /Users/kyolai/Projects/Personal/game-factory, games/chrono-blade. Spec: CONSENSUS.md "Update 00:25". Build on the current working tree (1.1.0 + 1b).
1. Waves (sim.ts constants + a pure wave schedule helper; PlayScene spawns):
   - Keep the 17 placed monsters. Remove the fixed 8 s respawn of defeated monsters.
   - Wave schedule from the first input: first wave at WAVE_FIRST=10 s, then every WAVE_INTERVAL=9 s; sizes 4,4,5,5,6,6,7,7,... ;
     never more than MAX_LIVE_ENEMIES=22 alive (skip/trim spawns over the cap). From wave 3 on, about 1 in 4 is an elite (use the
     existing tougher monster type, e.g. knight; scale with loop like the placed ones).
   - Each wave enters at one map edge, rotating (N/E/S/W or the edges that exist), with a ~1.5 s telegraph at that edge
     (arrow/flash at the screen edge pointing to it; existing art/graphics primitives only). Monsters walk toward the hero.
   - Waves stop once the gate opens.
2. Quota/clock: every kill counts (remove the first-spawn distinction; keep stats.kills). GATE_QUOTA 30 on loop 1, +4 per loop
   (no first-spawn cap now; keep a sane cap, e.g. 60). CLOCK_MAX 45. KILL_TIME_BONUS 1 (all kills). Crystals +3, reflected hit +2.
   Boss entry: timeLeft = max(timeLeft + existing entry bonus, BOSS_ENTRY_FLOOR=20) then capped by CLOCK_MAX... the floor wins if the cap
   is lower (i.e. never below 20 s on entry).
3. Copy en + zh-TW if any text mentions "new monster"/first defeats (game.json instructions: 'each monster defeated adds 1 second').
4. game.json version 1.2.0. Old saves load (no MetaSave change).
5. Tests first: sim.test.ts for the wave schedule helper (times, sizes, cap), quota per loop, clock bonuses/cap/floor. Update
   e2e/chrono-blade.spec.ts fixtures that relied on firstSpawn.
Run vitest (games/chrono-blade + scripts/dictionaries.test.ts), typecheck, build. Report to impl-2-report.md (files:lines, constants, test output).
Performance: no per-frame allocations in the spawn path beyond what existing spawns do. Do not use hc send. Do not start subagents.
