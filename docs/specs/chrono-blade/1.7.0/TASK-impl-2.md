# Implementation round 2: Chrono Blade 1.7.1, retune boss DDA (P2). Lead: Claude t1v, 2026-12-18
1.7.0 is committed (ba63cb7). Evidence: docs/specs/chrono-blade/1.7.0/check-1.7.0.md, section P2 and "For the lead".
- A no-parry bot wins 9/9 (target 20–80 %). The armor mercy ramp (0.18 -> 0.45 after 10 s without a reflect) made it EASIER.
- A parry bot that reflects 8–13 fireballs loses a median of about 13 % max HP (target: mean >= 25 %), still with 80–90 s on the clock.
Edit games/chrono-blade only (+ sim.test.ts). Do NOT commit or push. Do not use hc send. No agents. Nothing of this is shown in the UI.

Replace bossDifficulty(sinceReflect, timeLeft) (sim.ts ~118 and its call sites PlayScene.ts ~1788/1818/1969) with a pure helper
bossDifficulty({ sinceReflect, timeLeft, hpRatio }) -> { armorMult, cooldownMult, meleeDamageMult, fireballSpeedMult } built from
named constants, so the lead can retune numbers without touching logic:
1. No-reflect pressure (replaces the armor mercy): after NO_REFLECT_DELAY = 8 s without a reflect, ramp over 10 s to
   cooldown x0.75 and boss melee/slam/contact damage x1.35. armorMult stays 0.18. A reflect resets the ramp.
2. Time-surplus pressure (for reflecting players): keep cooldown scaling with timeLeft > 40, but floor it at 0.65 (was 0.75), and
   fireballs fly faster: fireballSpeedMult = 1 + min(0.35, max(0, timeLeft - 40) / 140). Fireball damage unchanged.
3. HP mercy (the "has a chance" floor, Hunicke style): while hero HP <= 35 % of max, cooldown x1.35 (slower) and melee damage x0.8.
   Mercy multiplies on top of the others. It must never restore HP.
Multiply the cooldown factors and clamp cooldownMult to [0.55, 1.4]. Keep this.ddaDebug = the helper output (+ hpRatio, sinceReflect)
for the verifier. Apply meleeDamageMult to every boss damage source except fireballs; apply fireballSpeedMult where fireballs get
their velocity.
Tests: table cases for the helper (fresh fight full HP high clock; 20 s no reflect; low HP; reflect just now with timeLeft 30).
game.json 1.7.1. Run vitest (chrono-blade + dictionaries), typecheck, build. Report docs/specs/chrono-blade/1.7.0/impl-2-report.md
with file:line and the constants, then stop.
