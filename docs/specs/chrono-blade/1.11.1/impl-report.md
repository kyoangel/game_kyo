# Chrono Blade 1.11.1 implementation

## Changes

| Ruling | Implementation |
| --- | --- |
| Guard ring | The hero ring appears only during effective guard. The gold ring still cues iai. Fever uses a body tint and Time Shield uses a small diamond. [PlayScene.ts:759](../../../../games/chrono-blade/src/PlayScene.ts#L759), [PlayScene.ts:2483](../../../../games/chrono-blade/src/PlayScene.ts#L2483) |
| Guard and attacks | Holding effective guard suppresses auto-swings and delayed attacks. Projectile deflection remains a defensive reaction. [PlayScene.ts:1128](../../../../games/chrono-blade/src/PlayScene.ts#L1128), [PlayScene.ts:1179](../../../../games/chrono-blade/src/PlayScene.ts#L1179) |
| Frontal dash damage | Dash and iai use the movement direction for hit detection and the visible slash. Twin Echo inherits its source dash direction. Thunder Dash lightning uses the same half-angle at its existing shorter ranges. [PlayScene.ts:1179](../../../../games/chrono-blade/src/PlayScene.ts#L1179), [PlayScene.ts:1293](../../../../games/chrono-blade/src/PlayScene.ts#L1293), [PlayScene.ts:1318](../../../../games/chrono-blade/src/PlayScene.ts#L1318) |
| Shared cooldown | Both dash types start the same combat-clock cooldown. Guard, perfect guard, iai, and dash wait for it to end. Walking stays available. A held refused press becomes ordinary guard at expiry. The HUD and touch button show remaining seconds, and a refused press shows feedback. [PlayScene.ts:887](../../../../games/chrono-blade/src/PlayScene.ts#L887), [PlayScene.ts:1085](../../../../games/chrono-blade/src/PlayScene.ts#L1085), [PlayScene.ts:2423](../../../../games/chrono-blade/src/PlayScene.ts#L2423), [PlayScene.ts:2851](../../../../games/chrono-blade/src/PlayScene.ts#L2851) |
| Auto-swings | Every weapon's base interval doubled. [sim.ts:35](../../../../games/chrono-blade/src/sim.ts#L35) |
| Ranged minions | Every third goblin uses a marked throw wind-up. Minion projectiles use the same guard and iai resolution as other attacks and are included in impact prediction. [PlayScene.ts:729](../../../../games/chrono-blade/src/PlayScene.ts#L729), [PlayScene.ts:1692](../../../../games/chrono-blade/src/PlayScene.ts#L1692), [PlayScene.ts:1767](../../../../games/chrono-blade/src/PlayScene.ts#L1767) |
| Tutorial and version | Browser-language English and Traditional Chinese copy explains frontal slashes and the cooldown. The manifest publishes version 1.11.1. Local bots retain `guardDown()`, `guardUp()`, and `predictNextImpactMs()`. `parryDebug.dashCooldownMs` reports the remaining combat-clock time, and `guardHeld` reports effective guard. [strings.ts:25](../../../../games/chrono-blade/src/strings.ts#L25), [game.json:3](../../../../games/chrono-blade/game.json#L3), [PlayScene.ts:2431](../../../../games/chrono-blade/src/PlayScene.ts#L2431) |

## Constants

| Constant | Value |
| --- | --- |
| Base shared dash cooldown | 3,000 ms for all weapons, including iai. Existing Thunder Dash and Swiftness modifiers apply to the one timer. The maximum combined reduction is 3,000 × 0.70 × 0.60 = 1,260 ms. |
| Dash segment and iai lead | 180 ms dash segment, with invulnerability during iai. Iai lead window is 0–140 ms. |
| Dash and echo cone | 55° half-angle, 110° total, 200 px to the target center |
| Thunder Dash follow-ups | 55° half-angle, 95 px in the overworld and 120 px against the boss |
| Base auto-swing | Sunblade 540 → 1,080 ms. Twin Daggers 340 → 680 ms. Crimson Greatsword 800 → 1,600 ms. |
| Goblin throw | Every third goblin, 700 ms wind-up, 245 px start range, 2,400 ms recovery, and four shared slots for wind-ups and live shots |
| Projectile | One shot, 240 px/s outbound, 360 px/s after deflection, 24 px hit radius, and 1,500 ms lifetime per flight |

The shared cooldown and frontal cone are named constants, and the goblin projectile values are grouped under `GOBLIN_THROW`. Tier and DDA tuning values were left as-is. [sim.ts:117](../../../../games/chrono-blade/src/sim.ts#L117), [sim.ts:495](../../../../games/chrono-blade/src/sim.ts#L495)

## Projectile rules

- A thrower shows its committed lane before releasing one shot at its ordinary scaled attack damage. Walking off that line avoids it, and ordinary overlap still deals zero damage.
- Perfect guard sends the shot toward its living thrower. If the thrower is gone, the projectile reverses. It deals the original shot damage to the first enemy it crosses. Ordinary guard halves incoming damage before armor and rounding, then removes the projectile.
- Successful iai lets the projectile continue in flight and prevents that shot from damaging the hero again. Projectiles in flight and committed throws can qualify for the usual iai window. Existing hurt invulnerability still filters out covered impacts.

## Verification and gaps

- Regression tests reproduced the changed behavior before implementation. Guard swing suppression already passed against the baseline. The new suite covers the shared cooldown after both dash types, guarded and unguarded visuals, front and rear damage for dash follow-ups, and projectile defense outcomes. [guard-iai.test.ts:178](../../../../games/chrono-blade/src/guard-iai.test.ts#L178)
- `npx vitest run games/chrono-blade` passed all 134 tests. `npx tsc --noEmit`, `npm run build` in `games/chrono-blade`, and `git diff --check` passed.
- Actual desktop and phone feel, rendered touch HUD readability, and the effect of slower swings and ranged pressure on run outcomes remain unverified.

## Review fixes

- The 200 px slash cone now hits when it overlaps the boss's 68 px target radius at its outer arc or side edges. Dash, iai, Twin Echo, and Thunder Dash use the same overlap rule, with their existing cone ranges. [sim.ts:718](../../../../games/chrono-blade/src/sim.ts#L718), [PlayScene.ts:1284](../../../../games/chrono-blade/src/PlayScene.ts#L1284)
- Successful iai immediately marks the projectile that triggered it as passed. A committed goblin throw or the centre fireball of a charging boss volley carries that mark when it spawns. Other projectiles retain their normal hit rules. [PlayScene.ts:1113](../../../../games/chrono-blade/src/PlayScene.ts#L1113), [PlayScene.ts:2519](../../../../games/chrono-blade/src/PlayScene.ts#L2519)
- A cooldown-refused press leaves the last accepted press time intact. Holding through expiry still gives ordinary guard, and a fresh press can earn perfect guard or iai without a lockout penalty from the refusal. [PlayScene.ts:2459](../../../../games/chrono-blade/src/PlayScene.ts#L2459)
- All six new regression cases failed before the fixes. The full Chrono Blade suite passed all 140 tests, and the TypeScript check, game build, and diff check passed. [guard-iai.test.ts:252](../../../../games/chrono-blade/src/guard-iai.test.ts#L252)
