# Chrono Blade 1.11.0 implementation

## Changes

| Spec | Result |
| --- | --- |
| 1–2. Single input and held guard | Space and one touch button share the same press and release controls. Holding halves incoming damage before armor and rounding, permits movement at 60% speed, and suppresses auto-swings. [PlayScene.ts:477](../../../../games/chrono-blade/src/PlayScene.ts#L477), [PlayScene.ts:870](../../../../games/chrono-blade/src/PlayScene.ts#L870), [sim.ts:725](../../../../games/chrono-blade/src/sim.ts#L725) |
| 3. Perfect guard | A fresh in-window press negates one hit while held. It knocks back minions and opens a counter. Fireballs reflect and boss strikes feed stun and armor break. [PlayScene.ts:2407](../../../../games/chrono-blade/src/PlayScene.ts#L2407) |
| 4–5. Dash and iai | Release dashes. A timed release upgrades the dash to one iai slash with segment-only invulnerability. An ordinary dash can take full damage. The ordinary slash retains its recharge, while dash movement is available during recharge. [PlayScene.ts:1068](../../../../games/chrono-blade/src/PlayScene.ts#L1068), [sim.ts:702](../../../../games/chrono-blade/src/sim.ts#L702) |
| 6. Enemy attacks | Slime, goblin, and knight have committed, marked wind-ups and one damaging contact per active strike. Idle, chase, wind-up, and stunned overlap deal zero damage. The boss advertises slams and charged volleys. [PlayScene.ts:1644](../../../../games/chrono-blade/src/PlayScene.ts#L1644), [PlayScene.ts:2046](../../../../games/chrono-blade/src/PlayScene.ts#L2046) |
| 7. Attack balance | All three weapons swing less often. Timed guard opens the existing higher-damage counter, and iai deals 40% more than a regular dash slash. [sim.ts:35](../../../../games/chrono-blade/src/sim.ts#L35), [sim.ts:498](../../../../games/chrono-blade/src/sim.ts#L498), [PlayScene.ts:1160](../../../../games/chrono-blade/src/PlayScene.ts#L1160) |
| 8. Airborne boss stun | Parry stun and armor break immediately ground the boss and interrupt an airborne slam. Perfect guard can trigger immediate stun and iai builds the shared meter. [sim.ts:280](../../../../games/chrono-blade/src/sim.ts#L280), [PlayScene.ts:2192](../../../../games/chrono-blade/src/PlayScene.ts#L2192), [PlayScene.ts:2490](../../../../games/chrono-blade/src/PlayScene.ts#L2490) |
| 9. Tutorial and results | The English and Traditional Chinese dictionaries teach the single button, gold iai cue, and missed timing. Results show perfect guards and iai counts and retain boss HP on a loss. The manifest publishes 1.11.0 and carries both sets of controls copy. [strings.ts:25](../../../../games/chrono-blade/src/strings.ts#L25), [results.ts:62](../../../../games/chrono-blade/src/results.ts#L62), [game.json:3](../../../../games/chrono-blade/game.json#L3) |

## Constants and tuning

| Rule | 1.10.0 | 1.11.0 |
| --- | --- | --- |
| Held guard damage | ×0.35 | ×0.50 before armor and integer rounding |
| Perfect guard press lead | Perfect subwindow 87 / 73 / 53 / 40 / 30 ms | 260 / 220 / 160 / 120 / 90 ms, Easy through Demon Lord. Mastery adds 30 / 55 / 80 ms by rank and Parry Focus adds 60 ms. |
| Timing lockout | 450 ms per press | 450 ms between presses for timing bonuses |
| Iai release lead | — | 0–140 ms before predicted impact |
| Dash protection | 250 ms on ordinary dash | 180 ms on iai, 0 ms on ordinary dash |
| Slash damage | Dash ×1.85 of ATK with a guaranteed ×1.45 crit | Same for dash. Iai adds ×1.40 to that hit. Base Sunblade rounds to 38 for dash and 53 for iai before other effects. |
| Sunblade swing | 360 ms | 540 ms |
| Twin Daggers swing | 220 ms | 340 ms |
| Crimson Greatsword swing | 540 ms | 800 ms |
| Minion wind-ups | Slime 500 ms, goblin had none, knight 650 ms on Easy/Beginner or 450 ms above | Slime 500 ms, goblin 420 ms, knight 650 ms on Easy/Beginner or 450 ms above |
| Boss parry stun | 6,000 ms cooldown, 1,000 ms perfect or 500 ms on a repeat within 15,000 ms, 800 ms on meter fill | Same durations. Either timed defense adds 35 to the 100-point meter, which decays by 8/s. Meter stuns also respect the cooldown. |

Tune `PARRY_WINDOWS_MS`, `PARRY_LOCKOUT_MS`, `GUARD_MOVE_MULT`, and `GUARD_DAMAGE_MULT` for defense. Tune `IAI_WINDOW_MS`, `DASH_SECONDS`, `IAI_DAMAGE_MULT`, `WEAPONS`, and `MINION_ATTACKS` for the release reward, cadence, and tells. The existing perfect-guard counter opens for 2,500 ms with three swings at ×2.2 each. A parried minion also takes ×3 on its next hit. [difficulty.ts:72](../../../../games/chrono-blade/src/difficulty.ts#L72), [sim.ts:115](../../../../games/chrono-blade/src/sim.ts#L115), [PlayScene.ts:1110](../../../../games/chrono-blade/src/PlayScene.ts#L1110)

## Flow acceptance

| Criterion | Implementation evidence and remaining verification |
| --- | --- |
| Learning loop | Wind-up paths, impact timing, gold iai cue, early-release and late-press feedback are implemented. Player attribution awaits playtesting. |
| Challenge and skill | Kills still add time and advance the gate quota. Faster clears meeting denser effective pressure awaits the bot matrix. |
| Downtime and recovery | The build, peak, and harvest cadence still provides recovery and repositioning phases. Time spent idle versus making choices awaits the matrix and playtesting. |
| Pressure rhythm | The 7 / 4 / 4 s wave cycle and live-enemy cap are retained. Perceived pacing awaits playtesting. |
| DDA | The existing low to high DDA steps scale attack ×0.88–1.12, wave size ×0.90–1.10, and boss cooldown ×1.08–0.92. Core input windows are independent of DDA. Novice and expert outcome data await the matrix. |
| Competence | Results display separate perfect-guard and iai counts alongside the existing counter and stun metrics. |
| Near miss and fairness | Boss HP percentage remains on boss losses. Ordinary overlap damage was removed. Real loss attribution awaits playtesting. |
| Discrete reward | Iai upgrades one slash to ×1.40 dash damage and grants 180 ms of protection. Delayed echo and lightning payouts are suppressed. |
| Learnable choices | Parry Mastery and Parry Focus widen perfect-guard timing. Thunder Dash and Swiftness improve ordinary dash-slash availability. |
| Room for mastery | Win rate, time, and remaining HP for no upgrades, optimal upgrades, and pure technique remain unmeasured. |
| Virtual and real flow | Unit and headless scene checks cover timing and state transitions. Bot outcomes and human hand feel remain unverified. |
| Readable danger | Enemy attack paths and the existing low-HP warning are in place. Screenshot evidence and mobile readability remain pending. |

## Verification and gaps

- The new tests failed against the 1.10.0 implementation before the gameplay edits. `npx vitest run games/chrono-blade` passed 117 tests across five files, including headless scene checks for ordinary dash damage, iai expiry, and airborne boss stun. The legacy seeded parry test still asserts its rates and now leaves the 1.9.0 evidence file untouched. [guard-iai.test.ts:44](../../../../games/chrono-blade/src/guard-iai.test.ts#L44), [parry.test.ts:127](../../../../games/chrono-blade/src/parry.test.ts#L127)
- `npm run build` in `games/chrono-blade`, `npx tsc --noEmit --pretty false`, and `git diff --check` passed.
- The local build exposes `window.__gk.playScene.guardDown()` and `guardUp()` for always-hold, perfect-guard, iai, and mash scripts. `predictNextImpactMs()` returns the lead in combat-clock milliseconds or `null`. `parryDebug` exposes the two windows, held state, iai invulnerability, and outcome counters. [PlayScene.ts:2303](../../../../games/chrono-blade/src/PlayScene.ts#L2303)
- The implementation scope excludes the bot matrix, screenshots, and deployment. Bot time and lead wait were both zero. Desktop feel, mobile hardware, and the rendered bilingual layout remain unverified.
- For balance verification, compare ordinary-slash recharge first if mashing earns too much offense, and compare iai lead time with low-frame-rate misses before adjusting either timing window. The prior contact-damage model and separate dash input were replaced because they obscured which attack the player had to read and bypassed the hold/release decision.

## Review fixes

- A quick re-press regains iai eligibility after 450 ms of continuous hold. A fresh press interrupts an ordinary dash and starts guard. Held input survives a blessing draft as ordinary guard with both timing bonuses disarmed.
- Ordinary dash movement has a separate 600 ms cooldown. Timed iai bypasses it and considers only impacts forecast to arrive after existing invulnerability expires.
- Chilled minions scale their attack start range by the same multiplier as their movement speed, letting them approach before committing to a shorter strike.
- All six regressions reproduced before the fixes. The Chrono Blade suite passed all 123 tests, and the game build and TypeScript check passed.
