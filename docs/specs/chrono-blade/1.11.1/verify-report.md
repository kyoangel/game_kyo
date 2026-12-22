# Chrono Blade 1.11.1 Verification Report

## Bot matrix (virtual bot results, not player feel)

All runs: Normal tier, Loop 1, Sunblade, no meta upgrades, local build (`dist/local`, `window.__gk` hooks). Bots respect `parryDebug.dashCooldownMs` (no guard/dash attempts during cooldown; walk away from nearby enemies/boss while cooldown > 0).
Matrix wall time: **16m 06s** (cap: 20m; 22 runs total including 1-run canary).
Raw per-run JSONL logs saved in [matrix-logs/](matrix-logs/).

### 1.11.1 vs 1.11.0 comparison

| Profile | Timing | Runs | Win % (1.11.1 / 1.11.0) | Med Time s (1.11.1 / 1.11.0) | Med HP Left % (1.11.1 / 1.11.0) | Med Boss HP Left % (1.11.1 / 1.11.0) | Mean Kills | Mean PG / Iai | Page Errors |
| --- | --- | ---: | --- | --- | --- | --- | ---: | --- | ---: |
| `hold` | — | 3 | **0.0%** / 0.0% | **12.0** / 11.3 | **0.0%** / 0.0% | — / — | 0.0 | 0.0 / 0.0 | 0 |
| `perfect` (canary) | expert | 1 | **100.0%** / 100.0% | **53.0** / 37.2 | **42.2%** / 74.0% | **0.0%** / 0.0% | 94.0 | 11.0 / 3.0 | 0 |
| `perfect` | expert | 3 | **100.0%** / 100.0% | **44.9** / 38.8 | **88.0%** / 100.0% | **0.0%** / 0.0% | 95.0 | 9.3 / 1.7 | 0 |
| `perfect` | novice | 3 | **100.0%** / 100.0% | **60.5** / 40.2 | **69.6%** / 86.7% | **0.0%** / 0.0% | 100.0 | 9.3 / 0.7 | 0 |
| `iai` | expert | 3 | **100.0%** / 100.0% | **77.6** / 41.5 | **53.9%** / 97.7% | **0.0%** / 0.0% | 98.0 | 0.0 / 16.7 | 0 |
| `iai` | novice | 3 | **100.0%** / 100.0% | **77.6** / 44.1 | **21.4%** / 89.6% | **0.0%** / 0.0% | 102.7 | 0.0 / 11.0 | 0 |
| `mash` | — | 3 | **0.0%** / 33.3% | **98.9** / 55.8 | **0.0%** / 0.0% | **31.8%** / 17.0% | 96.7 | 0.3 / 1.7 | 0 |
| `kite` (tap-dash kite) | — | 3 | **33.3%** / 100.0% | **86.9** / 117.1 | **0.0%** / 21.1% | **53.1%** / 0.0% | 95.0 | 0.3 / 2.7 | 0 |

### 1.11.1 cooldown damage & projectile metrics

| Profile | Timing | Deaths while CD > 0 | Mean CD Dmg / Total Dmg | CD Dmg Share % | Mean Proj Hits Taken | Mean Proj Deflected | Mean Proj Iai-Passed |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: |
| `hold` | — | 0 / 3 | 0.0 / 100.0 | 0.0% | 2.7 | 0.0 | 0.0 |
| `perfect` (canary) | expert | 0 / 1 | 57.0 / 102.0 | 55.9% | 4.0 | 3.0 | 0.0 |
| `perfect` | expert | 0 / 3 | 58.3 / 88.7 | 65.8% | 3.7 | 3.3 | 0.0 |
| `perfect` | novice | 0 / 3 | 54.7 / 113.0 | 48.4% | 4.7 | 4.3 | 0.3 |
| `iai` | expert | 0 / 3 | 137.7 / 162.3 | 84.8% | 5.0 | 0.0 | 7.0 |
| `iai` | novice | 0 / 3 | 133.0 / 186.0 | 71.5% | 5.3 | 0.0 | 2.0 |
| `mash` | — | **3 / 3** | 318.7 / 318.7 | **100.0%** | 11.7 | 0.0 | 0.0 |
| `kite` (tap-dash kite) | — | **2 / 3** | 260.3 / 262.0 | **99.4%** | 9.0 | 0.0 | 0.7 |

### Required factual answers (bot data only; no difficulty direction recommended)
- **Does always-hold still die?** Yes: 0% win rate (0/3 defeats), 0 kills, 12.0s median survival, 2.7 mean projectile hits taken.
- **Is Normal still easy?** For bots that read telegraphs (`perfect` and `iai`, both expert and novice), win rate remains 100% (12/12), though clears are slower and end with lower HP than 1.11.0 (`perfect` expert: 44.9s / 88.0% HP vs 38.8s / 100.0%; `iai` expert: 77.6s / 53.9% HP vs 41.5s / 97.7%; `iai` novice: 77.6s / 21.4% HP vs 44.1s / 89.6%). For non-telegraph profiles, win rates dropped sharply (`mash`: 33.3% → 0.0%; `kite`: 100.0% → 33.3%).
- **Does a novice die from the cooldown window?** Neither `perfect` novice (0/3 deaths, 69.6% median HP) nor `iai` novice (0/3 deaths, 21.4% median HP; lowest single run 17.6% HP) died in Normal Loop 1 when walking away during cooldown, though **48.4%** (`perfect` novice) and **71.5%** (`iai` novice) of their total damage taken occurred while `dashCooldownMs > 0`. In contrast, profiles that dash without telegraph timing (`mash` 3/3 deaths, `kite` 2/3 deaths) took 99.4–100% of their damage and all 5 of their deaths during the cooldown window.

## Screenshots (`docs/specs/chrono-blade/1.11.1/shots/`)

| File | Verdict | Visual check |
| --- | --- | --- |
| [01-idle-no-ring.png](shots/01-idle-no-ring.png) | PASS | Idle hero has no ring drawn (`guardRing.visible: false`); bottom-right shows `SPACE · READY`. |
| [02-guard-ring.png](shots/02-guard-ring.png) | PASS | Bright cyan guard ring surrounds hero while guarding (`guardHeld: true, ringVisible: true`). |
| [03-frontal-dash-cone.png](shots/03-frontal-dash-cone.png) | PARTIAL (HP verified; cone arc faded before capture) | Verified by HP for the frontal cone (**55° half-angle / 110° total, 200 px range**): front slime (+110 px right) took `38!` damage (`200 → 162`), rear slime (−95 px left) remained unharmed (`200 → 200`). However, the fast-fading slash arc graphic had already faded by the screenshot frame; the visible 110° frontal cone arc is clearly captured in [09-iai-pass-projectile.png](shots/09-iai-pass-projectile.png). |
| [04-cooldown-hud-desktop.png](shots/04-cooldown-hud-desktop.png) | PASS | Desktop HUD bottom-right shows `COOLDOWN 2.7s` with fill bar, and pressing guard during cooldown shows orange `DASH COOLING DOWN` refusal text. |
| [05-cooldown-mobile-btn.png](shots/05-cooldown-mobile-btn.png) | PASS | Landscape touch viewport (`844×390`, `isMobile: true`) shows the mobile touch button displaying `COOLDOWN 2.9s` with cooldown bar underneath. |
| [06-goblin-throw-windup.png](shots/06-goblin-throw-windup.png) | PASS | Ranged goblin at top road displays committed orange throw lane and target circle through the hero before releasing the shot. |
| [07-projectile-in-flight.png](shots/07-projectile-in-flight.png) | PASS | Glowing orange goblin projectile (`cb-fireball`) clearly visible in flight toward the hero. |
| [08-perfect-guard-deflect.png](shots/08-perfect-guard-deflect.png) | PASS | Cyan `PERFECT GUARD` label and deflected cyan projectile (`cb-fireball-parried`, `parried: true`) reversing back into the throwing goblin. |
| [09-iai-pass-projectile.png](shots/09-iai-pass-projectile.png) | PASS | `IAI SLASH!` label, visible 110° frontal slash cone (`53!` crit), `COOLDOWN 3.0s` started, and orange goblin projectile (`passedHero: true`) passing behind the hero with hero unharmed at `100 / 100` HP. |
| [10-tutorial-en.png](shots/10-tutorial-en.png) | PASS | English tutorial explains frontal slash, gold iai cue, and cooldown (`Release for a frontal slash, or release on gold for iai. / During cooldown, guard and dash are locked. Walk to dodge.`). |
| [11-tutorial-zh-tw.png](shots/11-tutorial-zh-tw.png) | PASS | zh-TW tutorial explains frontal slash, gold iai cue, and cooldown (`放開向前方衝刺斬擊，金圈亮起時放開可使出居合。 / 冷卻期間無法防禦或衝刺，請走位閃避。`). |

## Bugs found

- **None found in 1.11.1**: 0 JS `pageerror`s and 0 console errors across all 22 bot runs and all screenshot captures. (Note: the 1.11.0 `counterHint` / `stunLabel` Y-overlap was fixed — `stunLabel` now spawns at `y = 325` in `games/chrono-blade/src/PlayScene.ts:2672` vs `counterHint` at `y = 250` in `PlayScene.ts:2612`.)

## Unverified list

- Real human hand feel, timing satisfaction, and perceived pacing of the 3 s shared cooldown and 2× slower auto-swings (bot metrics do not measure player feel).
- Real mobile hardware touch ergonomics, latency, and portrait/landscape behavior on iOS/Android devices (tested only via Chromium touch emulation).
- Audio playback / SFX timing (headless Chromium).
- Other difficulty tiers (`easy`, `beginner`, `hard`, `demon`), higher loops (`loop > 1`), maxed meta upgrades, and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Production/deployed URL (`curl` / live hosting check).
