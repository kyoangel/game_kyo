# Chrono Blade 1.13.0 Verification Report (Round 2)

## Bot matrix (virtual bot results, not player feel)

Round 2 constants in `games/chrono-blade/src/sim.ts`: hero base speed `235`, `+7/level` cap `+56`, slime `170`, goblin `145`, contact multiplier `0.35`, contact i-frame `1000 ms`. Rebuilt `dist/local` (`index-B9YGaSSF.js`).
All runs: Normal tier, Loop 1, Sunblade, no meta upgrades, local build (`window.__gk` hooks), same [bot.mjs](bot.mjs) and rules as Round 1.
Round 2 wall time (all 7 cells in parallel lanes): **7m 16s** (cap: 20m; 21 runs total; 0 errors).
Raw Round 2 logs: [matrix-logs/](matrix-logs/). Round 1 logs: [matrix-logs-round1/](matrix-logs-round1/). Round 1 report: [verify-report-round1.md](verify-report-round1.md).

### Round 2 vs Round 1 vs 1.12.0 comparison

| Profile | Timing | Runs | Win % (R2 / R1 / 1.12.0) | Med Time s (R2 / R1 / 1.12.0) | Med HP Left % (R2 / R1 / 1.12.0) | Med Boss HP Left % (R2 / R1 / 1.12.0) | Mean Kills (R2) | Mean Level (R2) | Boss Stuns P/I (R2) | 0-Dmg Stunned Boss Hits (R2) | Page Errors (R2) |
| --- | --- | ---: | --- | --- | --- | --- | ---: | ---: | --- | ---: | ---: |
| `hold` | — | 3 | **0.0%** / 0.0% / 0.0% | **11.1** / 9.5 / 11.9 | **0.0%** / 0.0% / 0.0% | — / — / — | 0.0 | 1.0 | 0.0 / 0.0 | 0 / 0 | 0 |
| `perfect` | expert | 3 | **100.0%** / 66.7% / 100.0% | **44.8** / 46.2 / 44.4 | **45.7%** / 6.8% / 85.9% | **0.0%** / 0.0% / 0.0% | 100.0 | 10.3 | 2.0 / 0.0 | **0 / 36** | 0 |
| `perfect` | novice | 3 | **33.3%** / 66.7% / 100.0% | **29.5** / 40.1 / 51.2 | **0.0%** / 8.1% / 62.5% | **0.0%** / 0.0% / 0.0% | 74.0 | 9.3 | 0.7 / 0.0 | **0 / 10** | 0 |
| `iai` | expert | 3 | **33.3%** / 0.0% / 100.0% | **24.0** / 54.6 / 64.9 | **0.0%** / 0.0% / 83.1% | **0.0%** / 21.2% / 0.0% | 79.3 | 9.3 | 0.0 / 0.7 | **0 / 10** | 0 |
| `iai` | novice | 3 | **0.0%** / 0.0% / 100.0% | **18.0** / 25.5 / 63.8 | **0.0%** / 0.0% / 41.4% | — / 95.8% / 0.0% | 41.7 | 6.3 | 0.0 / 0.0 | 0 / 0 | 0 |
| `mash` | — | 3 | **0.0%** / 0.0% / 0.0% | **45.8** / 29.3 / 83.6 | **0.0%** / 0.0% / 0.0% | **27.8%** / — / 93.2% | 79.7 | 9.0 | 1.0 / 0.0 | **0 / 11** | 0 |
| `kite` | — | 3 | **0.0%** / 0.0% / 33.3% | **30.0** / 22.7 / 66.8 | **0.0%** / 0.0% / 0.0% | **95.2%** / 92.0% / 36.3% | 80.3 | 9.7 | 0.0 / 0.0 | 0 / 0 | 0 |

### Round 2 contact damage, mini-bosses, and skills (with Round 1 comparison)

| Profile | Timing | Mean Contact Dmg (R2 / R1) | Contact Dmg Share % (R2 / R1) | Med / Mean Mini-Boss Kills (R2; R1 med) | Med / Mean Skills (R2; R1 med) | R2 Skills Across Runs (`whirlwind` / `parry-mastery` / `thunder-iai`) | Deaths on CD (R2 / R1) | CD Dmg Share % (R2 / R1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `hold` | — | **17.3** / 33.3 | **17.3%** / 33.3% | **0** / 0.0 (R1: 0) | **0** / 0.0 (R1: 0) | 0 / 0 / 0 | 0 / 0 | **0.0%** / 0.0% |
| `perfect` | expert | **50.7** / 97.3 | **43.9%** / 58.8% | **3** / 3.0 (R1: 3) | **3** / 3.0 (R1: 3) | 3 / 3 / 3 | 0 / 0 | **19.9%** / 12.7% |
| `perfect` | novice | **53.7** / 98.3 | **48.3%** / 52.5% | **2** / 2.3 (R1: 3) | **2** / 2.3 (R1: 3) | 3 / 3 / 1 | 0 / 1 | **29.4%** / 24.2% |
| `iai` | expert | **20.3** / 55.3 | **20.5%** / 41.6% | **1** / 1.7 (R1: 2) | **1** / 1.7 (R1: 2) | 3 / 1 / 1 | 1 / 1 | **71.5%** / 57.4% |
| `iai` | novice | **33.0** / 65.3 | **30.7%** / 60.9% | **1** / 0.7 (R1: 2) | **1** / 0.7 (R1: 2) | 2 / 0 / 0 | 1 / 1 | **50.6%** / 34.2% |
| `mash` | — | **36.0** / 75.7 | **25.7%** / 63.8% | **2** / 1.7 (R1: 1) | **1** / 1.3 (R1: 1) | 3 / 1 / 0 | 3 / 3 | **89.5%** / 94.1% |
| `kite` | — | **21.0** / 35.3 | **21.0%** / 35.3% | **2** / 1.7 (R1: 1) | **1** / 1.3 (R1: 1) | 3 / 1 / 0 | 3 / 3 | **98.7%** / 97.7% |

### Plain factual statements (Round 2 vs Round 1 vs 1.12.0; no difficulty recommendation)

- **Stunned boss 0-damage hits**: **0** across all 21 Round 2 runs (`0 / 67` hits landed on a stunned boss dealt 0 damage).
- **Contact damage reduction (R2 vs R1)**: Mean contact damage and its share of total damage dropped across every cell (`perfect` expert `97.3 / 58.8% → 50.7 / 43.9%`; `iai` expert `55.3 / 41.6% → 20.3 / 20.5%`; `iai` novice `65.3 / 60.9% → 33.0 / 30.7%`; `mash` `75.7 / 63.8% → 36.0 / 25.7%`; `kite` `35.3 / 35.3% → 21.0 / 21.0%`).
- **`kite` win % and time**: `0.0%` win (`0/3`) in both R2 and R1 (vs `33.3%` in 1.12.0); median time `30.0s` in R2 vs `22.7s` in R1 vs `66.8s` in 1.12.0; 2/3 died in overworld, 1/3 died at boss (`95.2%` boss HP left), 3/3 died on cooldown (`98.7%` CD dmg share).
- **HP left per cell (R2 / R1 / 1.12.0)**:
  - `hold`: `0.0%` / `0.0%` / `0.0%`
  - `perfect` expert: **`45.7%`** / `6.8%` / `85.9%` (`100.0%` win in R2, up from `66.7%` in R1)
  - `perfect` novice: **`0.0%`** / `8.1%` / `62.5%` (`33.3%` win in R2: 1 win at `39.8%` HP, 2 overworld defeats)
  - `iai` expert: **`0.0%`** / `0.0%` / `83.1%` (`33.3%` win in R2: 1 win at `20.4%` HP, 2 overworld defeats; up from `0.0%` in R1)
  - `iai` novice: **`0.0%`** / `0.0%` / `41.4%` (`0.0%` win, 3 overworld defeats)
  - `mash`: `0.0%` / `0.0%` / `0.0%` (1/3 reached boss, `27.8%` boss HP left)
  - `kite`: `0.0%` / `0.0%` / `0.0%`

## Screenshots

No new screenshots taken in Round 2 (per brief). All 11 Round 1 screenshots in [shots/](shots/) passed visual inspection (documented in [verify-report-round1.md](verify-report-round1.md)).

## Bugs found

- **None found in 1.13.0 Round 2** (0 JS `pageerror`s and 0 console errors across all 21 bot runs; `0 / 67` zero-damage hits on stunned boss).

## Unverified list

- Real human hand feel, movement speed ramp perception, and contact-damage fairness (bot metrics do not measure player feel).
- Real mobile hardware touch layout, HUD skill tray readability on small screens, and touch latency on iOS/Android devices.
- Other difficulty tiers (`easy`, `beginner`, `hard`, `demon`), higher loops (`loop > 1`), maxed meta upgrades, and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Hard-tier lock-line `armorSealed` hint during stagger.
- Production/deployed URL (`curl` / live hosting check).
