# Chrono Blade 1.6.0 implementation report

## Changed files

| File and line | Change |
| --- | --- |
| `games/chrono-blade/game.json:3` | Game manifest version 1.6.0. |
| `games/chrono-blade/src/sim.ts:104`, `:164`, `:263`, `:303`, `:330` | Wave deadline rule, run-only prep choice, phase-specific clock caps, boss entry calculation, and Swift Step movement. |
| `games/chrono-blade/src/PlayScene.ts:1054`, `:1227`, `:1391`, `:1508`, `:1649`, `:1973`, `:2170` | Parry reach, wave warnings and pursuit, gate draft, entry notice, shield damage handling, and numeric clock HUD. |
| `games/chrono-blade/src/strings.ts:26`, `:131` | English and Traditional Chinese entry notices and prep card copy. |
| `games/chrono-blade/src/sim.test.ts:66`, `:105` | Early deadline, boss entry, parry time cap, and boss-only speed coverage. |
| `games/chrono-blade/scripts/balance-table.ts:1` | Generates both balance tables from the game’s simulation functions. |
| `e2e/chrono-blade.spec.ts:115`, `:278`, `:447` | Boss-entry flows select card 1. Added checks for early wave timing and desktop click and mobile tap through the localized prep overlay. |

## Constants and behavior

- Boss entry sets the clock to 45 seconds plus the leftover overworld time, capped at 90 seconds. Reflected fireballs still grant 2 seconds and can refill up to 90 during the boss fight. The overworld cap is 45 seconds. The HUD displays seconds to one decimal place and has no clock ratio. The localized entry notice holds for 2.8 seconds and fades over 0.35 seconds.
- At 3 or fewer live enemies, the next wave is due after a 1.5-second arrow warning or at the existing deadline if it is sooner. The first scheduled wave is at 10 seconds, and subsequent waves have a maximum 9-second interval. Spawning stops at the gate quota.
- Outside the village, distant enemies move directly toward the hero at 195 px/s for slimes, 160 px/s for goblins, and 95 px/s for knights. Inside 380 px, their existing hop, flank, and lunge behavior applies. The village still keeps enemies out. Starting enemies retain the village aggro exception, and wave enemies still approach at 155 px/s while farther than 256 px from the hero in the village.
- The gate pauses gameplay in phase `bossPrep`. The shared draft layout accepts keys 1–3 or a click or tap. The selection lives on `RunState.bossPrep`, and the existing meta save format is intact.
- Parry Focus adds 20 px to fireball reach, increasing the cleave arc’s fireball padding from 38 to 58 px. Swift Step increases regular boss movement speed by 15%, with dash speed fixed. Time Shield starts charged, absorbs one hit, and recharges after 6 active boss seconds without taking damage. A cyan ring shows when it is charged.
- Bot live enemy count is available as `window.__gk.playScene.enemies.filter(enemy => enemy.alive).length`. The existing blessing card IDs remain available to the comparison bot. The comparison bot in this spec directory is outside the task’s edit scope. Its gate handler should watch for `bossPrep` and press `1`. The Playwright gate flows already perform that step.

## Balance tables

Run `node games/chrono-blade/scripts/balance-table.ts` to regenerate. Combat cells show HP / base attack. Camp rows show a fresh level-1 Sunblade run with the listed ranks in Vitality, Whetstone, Hourglass, and Swiftness, before in-run upgrades or buffs.

| Loop | Slime | Goblin | Knight | Boss | Gate quota |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 22 / 7 | 42 / 11 | 78 / 16 | 960 / 16 | 40 |
| 2 | 33 / 9 | 63 / 14 | 117 / 21 | 1497 / 21 | 45 |
| 3 | 44 / 11 | 84 / 18 | 156 / 26 | 2034 / 27 | 50 |
| 4 | 51 / 12 | 97 / 20 | 181 / 28 | 2631 / 29 | 55 |
| 5 | 58 / 14 | 111 / 22 | 206 / 31 | 3225 / 32 | 60 |
| 6 | 65 / 15 | 124 / 24 | 231 / 34 | 3822 / 35 | 60 |
| 7 | 72 / 16 | 138 / 26 | 256 / 37 | 4416 / 38 | 60 |
| 8 | 79 / 18 | 151 / 28 | 281 / 40 | 5010 / 41 | 60 |
| 9 | 86 / 19 | 165 / 29 | 306 / 43 | 5607 / 44 | 60 |
| 10 | 93 / 20 | 178 / 31 | 331 / 46 | 6201 / 47 | 60 |

| Camp rank | Max HP | Damage | Starting time (s) | Move speed (px/s) |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 100 | 14 | 30 | 280 |
| 1 | 120 | 16 | 33 | 302 |
| 2 | 140 | 18 | 36 | 325 |
| 3 | 160 | 20 | 39 | 347 |
| 4 | 180 | 22 | 42 | 370 |
| 5 | 200 | 25 | 45 | 392 |

## Verification

- Vitest passed for Chrono Blade, dictionary parity, strings, i18n, and locale tests.

```text
Test Files  9 passed (9)
     Tests  98 passed (98)
  Duration  698ms
```

- Typecheck passed with exit 0.

```text
> typecheck
> tsc -p tsconfig.json
```

- The local Chrono Blade production build passed with exit 0.

```text
✓ 61 modules transformed.
../../dist/local/chrono-blade/index.html                    0.64 kB │ gzip:   0.41 kB
../../dist/local/chrono-blade/assets/index-B9wNGIhw.js  1,632.87 kB │ gzip: 387.67 kB
✓ built in 3.64s
```

- Playwright discovered all 24 Chrono Blade tests. Browser execution and visual verification remain pending. The sandbox denied the web server bind on port 5180 and a separate loopback bind. A direct Chromium launch also failed with a macOS Mach port permission error.

```text
[WebServer] Error: listen EPERM: operation not permitted 0.0.0.0:5180
Error: Process from config.webServer was not able to start. Exit code: 1
Chromium bootstrap_check_in: Permission denied (1100)
Total: 24 tests in 1 file
```

- `git diff --check` passed. No commit or push was made.
