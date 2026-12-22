# Chrono Blade 1.13.0 Verification Report

## Bot matrix (virtual bot results, not player feel)

All runs: Normal tier, Loop 1, Sunblade, no meta upgrades, local build (`dist/local`, `window.__gk` hooks). All profiles except `hold` navigate to living mini-bosses, walk onto dropped relics, respect both cooldowns, and walk away during cooldown (`kite` continues to kite). No blessing draft.
Total wall time (canary + 7 cells in parallel lanes): **7m 36s** (cap: 20m; 22 runs total; all cells run, no budget cuts).
Raw per-run JSONL logs saved in [matrix-logs/](matrix-logs/).

### 1.13.0 vs 1.12.0 comparison

| Profile | Timing | Runs | Win % (1.13.0 / 1.12.0) | Med Time s (1.13.0 / 1.12.0) | Med HP Left % (1.13.0 / 1.12.0) | Med Boss HP Left % (1.13.0 / 1.12.0) | Mean Kills | Mean Level | Boss Stuns (Perfect / Iai) | 0-Dmg Stunned Boss Hits | Page Errors |
| --- | --- | ---: | --- | --- | --- | --- | ---: | ---: | --- | ---: | ---: |
| `hold` | — | 3 | **0.0%** / 0.0% | **9.5** / 11.9 | **0.0%** / 0.0% | — / — | 0.0 | 1.0 | 0.0 / 0.0 | 0 / 0 | 0 |
| `perfect` (canary) | expert | 1 | **100.0%** / 100.0% | **36.3** / 47.3 | **29.6%** / 83.9% | **0.0%** / 0.0% | 97.0 | 10.0 | 2.0 / 0.0 | **0 / 13** | 0 |
| `perfect` | expert | 3 | **66.7%** / 100.0% | **46.2** / 44.4 | **6.8%** / 85.9% | **0.0%** / 0.0% | 89.7 | 10.0 | 1.3 / 0.0 | **0 / 24** | 0 |
| `perfect` | novice | 3 | **66.7%** / 100.0% | **40.1** / 51.2 | **8.1%** / 62.5% | **0.0%** / 0.0% | 100.3 | 10.3 | 1.3 / 0.0 | **0 / 22** | 0 |
| `iai` | expert | 3 | **0.0%** / 100.0% | **54.6** / 64.9 | **0.0%** / 83.1% | **21.2%** / 0.0% | 92.7 | 10.3 | 0.0 / 0.7 | **0 / 14** | 0 |
| `iai` | novice | 3 | **0.0%** / 100.0% | **25.5** / 63.8 | **0.0%** / 41.4% | **95.8%** / 0.0% | 81.0 | 9.7 | 0.0 / 0.0 | 0 / 0 | 0 |
| `mash` | — | 3 | **0.0%** / 0.0% | **29.3** / 83.6 | **0.0%** / 0.0% | — / 93.2% | 58.0 | 8.0 | 0.0 / 0.0 | 0 / 0 | 0 |
| `kite` | — | 3 | **0.0%** / 33.3% | **22.7** / 66.8 | **0.0%** / 0.0% | **92.0%** / 36.3% | 67.7 | 8.3 | 0.0 / 0.0 | 0 / 0 | 0 |

### 1.13.0 contact damage, mini-bosses, and skills

| Profile | Timing | Mean Contact Dmg | Contact Dmg Share % | Mean Mini-Boss Kills | Mean Skills (x/3) | Skills Obtained Across Runs (`whirlwind` / `parry-mastery` / `thunder-iai`) | Deaths on CD | CD Dmg Share % |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| `hold` | — | 33.3 | 33.3% | 0.0 | 0.0 / 3 | 0 / 0 / 0 | 0 / 3 | 0.0% |
| `perfect` (canary) | expert | 77.0 | 63.6% | 3.0 | 3.0 / 3 | 1 / 1 / 1 | 0 / 1 | 15.7% |
| `perfect` | expert | 97.3 | 58.8% | 2.7 | 2.7 / 3 | 3 / 3 / 2 | 0 / 3 | 12.7% |
| `perfect` | novice | 98.3 | 52.5% | 3.0 | 3.0 / 3 | 3 / 3 / 3 | 1 / 3 | 24.2% |
| `iai` | expert | 55.3 | 41.6% | 2.3 | 2.3 / 3 | 3 / 3 / 1 | 1 / 3 | 57.4% |
| `iai` | novice | 65.3 | 60.9% | 2.0 | 2.0 / 3 | 3 / 2 / 1 | 1 / 3 | 34.2% |
| `mash` | — | 75.7 | 63.8% | 1.0 | 1.0 / 3 | 3 / 0 / 0 | 3 / 3 | 94.1% |
| `kite` | — | 35.3 | 35.3% | 1.7 | 1.7 / 3 | 3 / 1 / 1 | 3 / 3 | 97.7% |

### Plain factual statements (bot data only; no difficulty recommendation)

- **Stunned boss 0-damage hits**: **0** across all 22 runs (`0 / 73` hits landed on a stunned boss dealt 0 damage).
- **`kite` win % and time change**: Win rate dropped from **33.3%** (`1/3`) in 1.12.0 to **0.0%** (`0/3`) in 1.13.0; median run time dropped from **66.8s** to **22.7s** (2 of 3 runs died in the overworld at 45 and 57 kills; 1 reached the boss at 48/220 HP and died at 92.0% boss HP left; 3/3 died on cooldown).
- **HP left per cell after contact damage** (1.13.0 vs 1.12.0):
  - `hold`: `0.0%` vs `0.0%` (`33.3%` contact dmg share; median survival `11.9s → 9.5s`).
  - `perfect` expert: `6.8%` vs `85.9%` (`58.8%` contact dmg share; win rate `100.0% → 66.7%`).
  - `perfect` novice: `8.1%` vs `62.5%` (`52.5%` contact dmg share; win rate `100.0% → 66.7%`).
  - `iai` expert: `0.0%` vs `83.1%` (`41.6%` contact dmg share; win rate `100.0% → 0.0%`).
  - `iai` novice: `0.0%` vs `41.4%` (`60.9%` contact dmg share; win rate `100.0% → 0.0%`).
  - `mash`: `0.0%` vs `0.0%` (`63.8%` contact dmg share; never reached boss).
  - `kite`: `0.0%` vs `0.0%` (`35.3%` contact dmg share; 2/3 overworld defeats).

## Screenshots (`docs/specs/chrono-blade/1.13.0/shots/`)

| File | Verdict | Visual check |
| --- | --- | --- |
| [01-stagger-past-30pct-damage.png](shots/01-stagger-past-30pct-damage.png) | PASS | Boss staggered (`STUN!` + stars), 35.0% of max HP (`336 / 960`) already dealt in that stagger (`936 → 600`), then follow-up `100`-raw hit deals **`25!`** (golden damage number clearly visible above `STUN!`, HP `600 → 575`). |
| [02-parry-stunned-boss-damage.png](shots/02-parry-stunned-boss-damage.png) | PASS | Boss parry-stunned (`STUN!`), `80`-raw hit deals **`20!`** (plus auto-cleave `4`), both damage numbers clearly visible above `STUN!` (`960 → 936`). |
| [03-contact-hit-while-guarding.png](shots/03-contact-hit-while-guarding.png) | PASS | Hero holding guard (`guardHeld: true`, guard ring visible), HP dropped `100 → 96` (`contactDamage: 4`) with red `-4` popup above hero. |
| [04-mini-boss-hp-bar.png](shots/04-mini-boss-hp-bar.png) | PASS | `Slime King` mini-boss visible with gold crown, glowing outline, name label, and wide green HP bar. |
| [05-offscreen-arrow.png](shots/05-offscreen-arrow.png) | PASS | Green directional off-screen arrow badge on bottom-left screen edge pointing toward off-screen `Slime King`. |
| [06-relic-light-pillar.png](shots/06-relic-light-pillar.png) | PASS | Dropped `Whirlwind` relic on the ground with vertical glowing green light pillar next to hero. |
| [07-skill-ceremony-card.png](shots/07-skill-ceremony-card.png) | PASS | Centred `Whirlwind / Every second swing hits all around you with +38% range.` ceremony card cleanly below the HUD, with slot 1 lit up in the top-right skill tray. |
| [08-hud-three-skills.png](shots/08-hud-three-skills.png) | PASS | Top-right HUD skill tray displays all 3 skills owned (`Whirlwind`, `Parry Mastery`, `Thunder Iai`). |
| [09-thunder-iai-lightning.png](shots/09-thunder-iai-lightning.png) | PASS | Bright cyan vertical lightning bolts striking along the hold-release slash with `18` lightning damage numbers and `DASH 2.9s`. |
| [10-tutorial-en.png](shots/10-tutorial-en.png) | PASS | English tutorial includes contact damage, level-up speed, and mini-boss relic skills (`Touching monsters hurts even while guarding. Levelling up makes you faster. / Defeat mini-bosses and walk over their relics to learn skills.`). |
| [11-tutorial-zh-tw.png](shots/11-tutorial-zh-tw.png) | PASS | Traditional Chinese tutorial includes contact damage, level-up speed, and mini-boss relic skills (`碰到怪物就會受傷，防禦也擋不住。升級能提高移動速度。 / 擊敗小魔王並走過掉落的遺物，就能習得技能。`). |

## Bugs found

- **None found in 1.13.0** (0 JS `pageerror`s and 0 console errors across all 22 bot runs and all 11 screenshot captures; 0 zero-damage hits on stunned boss out of 73).
- **Minor visual note** (observed in [01-stagger-past-30pct-damage.png](shots/01-stagger-past-30pct-damage.png), triggered by setting `b.stagger = b.maxStagger` during stagger): the yellow boss stagger bar width overflowed past the right border of the boss HP frame (`games/chrono-blade/src/PlayScene.ts` stagger bar fill width calculation when `stagger === maxStagger` on a tier where `maxStagger` scaling or bar width is uncapped — not reproduced in natural bot runs).

## Unverified list

- Real human hand feel, movement speed ramp perception, and contact-damage fairness (bot metrics do not measure player feel).
- Real mobile hardware touch layout, HUD skill tray readability on small screens, and touch latency on iOS/Android devices.
- Other difficulty tiers (`easy`, `beginner`, `hard`, `demon`), higher loops (`loop > 1`), maxed meta upgrades, and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Hard-tier lock-line `armorSealed` hint during stagger.
- Production/deployed URL (`curl` / live hosting check).
