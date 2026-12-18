# Chrono Blade 1.7.1 boss difficulty retune

`games/chrono-blade/game.json:3` sets the version to `1.7.1`. The retune adds no UI elements.

## Tuning constants

All constants are in `games/chrono-blade/src/sim.ts:120`. The pure `bossDifficulty({ sinceReflect, timeLeft, hpRatio })` helper starts at `games/chrono-blade/src/sim.ts:532`.

| Constant | Value |
| --- | ---: |
| `BOSS_ARMOR_DAMAGE_MULT` | `0.18` |
| `NO_REFLECT_DELAY` | `8 s` |
| `NO_REFLECT_RAMP` | `10 s` |
| `NO_REFLECT_COOLDOWN_MULT` | `0.75` |
| `NO_REFLECT_MELEE_DAMAGE_MULT` | `1.35` |
| `TIME_SURPLUS_THRESHOLD` | `40 s` |
| `TIME_SURPLUS_COOLDOWN_SCALE` | `200 s` |
| `TIME_SURPLUS_COOLDOWN_FLOOR` | `0.65` |
| `TIME_SURPLUS_FIREBALL_SPEED_SCALE` | `140 s` |
| `TIME_SURPLUS_FIREBALL_SPEED_CAP` | `0.35` |
| `HP_MERCY_THRESHOLD` | `0.35` |
| `HP_MERCY_COOLDOWN_MULT` | `1.35` |
| `HP_MERCY_MELEE_DAMAGE_MULT` | `0.8` |
| `BOSS_COOLDOWN_MIN` | `0.55` |
| `BOSS_COOLDOWN_MAX` | `1.4` |

Time-surplus cooldown retains the previous slope of `1 / 200` per second above 40. The current 90 s arena cap (`games/chrono-blade/src/sim.ts:140`) yields a time-only cooldown multiplier of `0.75`. The helper reaches the new time-only floor of `0.65` at 110 s. At 90 s, full no-reflect pressure takes the combined multiplier to `0.5625` at full HP, and boss fireballs travel at `1.35×` speed.

## Integration

- `games/chrono-blade/src/PlayScene.ts:1678` starts the no-reflect timer on arena entry. `games/chrono-blade/src/PlayScene.ts:1947` resets it on a parry.
- `games/chrono-blade/src/PlayScene.ts:1788` exposes the four helper outputs plus `hpRatio` and `sinceReflect` through `ddaDebug`. The AI timer consumes `cooldownMult` at `games/chrono-blade/src/PlayScene.ts:1821`, and armored hits consume `armorMult` at `games/chrono-blade/src/PlayScene.ts:1973`.
- `games/chrono-blade/src/PlayScene.ts:1870` scales the ground slam, the boss’s sole non-fireball source of hero damage. HP mercy changes cooldown and melee damage factors only.
- `games/chrono-blade/src/PlayScene.ts:1927` scales the boss volley’s launch speed. Incoming fireballs still deal base boss attack damage (`games/chrono-blade/src/PlayScene.ts:1938`). Reflected projectiles keep their existing return velocity and damage calculation (`games/chrono-blade/src/PlayScene.ts:1950`).

## Verification

- `npm test -- games/chrono-blade scripts/dictionaries.test.ts` passed all 76 tests in 3 files. The new table starts at `games/chrono-blade/src/sim.test.ts:304` and covers the four requested scenarios, the no-reflect ramp, the HP threshold, and the combined cooldown floor.
- `npm run typecheck` passed.
- `npm run build --workspace @gf-game/chrono-blade` passed.
- Bot win rate and parry-player HP loss remain unmeasured for 1.7.1.
