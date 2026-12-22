# Chrono Blade 1.11.2 Verification Report

## Bot matrix (virtual bot results, not player feel)

All runs: Normal tier, Loop 1, Sunblade, no meta upgrades, local build (`dist/local`, `window.__gk` hooks). Bots respect `parryDebug.dashCooldownMs` (walk away during cooldown).
Total wall time (matrix + diagnostic): **19m 52s** (cap: 20m; 24 runs total across 8 cells).
Raw per-run JSONL logs saved in [matrix-logs/](matrix-logs/).

### 1.11.2 vs 1.11.1 comparison

| Profile | Timing | Runs | Win % (1.11.2 / 1.11.1) | Med Time s (1.11.2 / 1.11.1) | Med HP Left % (1.11.2 / 1.11.1) | Med Boss HP Left % (1.11.2 / 1.11.1) | Mean Kills | Mean PG / Iai | Mean Releases Starting CD (PG Releases / PG) | Page Errors (JS / net) |
| --- | --- | ---: | --- | --- | --- | --- | ---: | --- | --- | --- |
| `hold` | — | 3 | **0.0%** / 0.0% | **12.1** / 12.0 | **0.0%** / 0.0% | — / — | 0.0 | 0.0 / 0.0 | 0.0 (0.0 / 0.0) | 0 / 4* |
| `perfect` | expert | 3 | **100.0%** / 100.0% | **53.0** / 44.9 | **75.9%** / 88.0% | **0.0%** / 0.0% | 94.3 | 11.0 / 2.0 | 11.7 (**11.0 / 11.0**) | 0 / 1* |
| `perfect` | novice | 3 | **100.0%** / 100.0% | **61.4** / 60.5 | **89.0%** / 69.6% | **0.0%** / 0.0% | 95.7 | 9.0 / 0.7 | 13.0 (**9.0 / 9.0**) | 0 / 0 |
| `iai` | expert | 3 | **100.0%** / 100.0% | **83.1** / 77.6 | **79.2%** / 53.9% | **0.0%** / 0.0% | 98.0 | 0.0 / 17.3 | 19.7 (0.0 / 0.0) | 0 / 0 |
| `iai` | novice | 3 | **66.7%** / 100.0% | **105.0** / 77.6 | **37.8%** / 21.4% | **0.0%** / 0.0% | 100.7 | 0.0 / 15.0 | 25.7 (0.0 / 0.0) | 0 / 0 |
| `mash` | — | 3 | **0.0%** / 0.0% | **85.1** / 98.9 | **0.0%** / 0.0% | **77.8%** / 31.8% | 96.3 | 0.7 / 0.7 | 34.3 (0.7 / 0.7) | 0 / 0 |
| `kite` (tap-dash kite) | — | 3 | **33.3%** / 33.3% | **95.8** / 86.9 | **0.0%** / 0.0% | **41.8%** / 53.1% | 99.3 | 0.7 / 0.7 | 40.0 (0.7 / 0.7) | 0 / 0 |

\*Zero JS `pageerror`s across all 24 runs. Transient `net::ERR_CONNECTION_RESET` console logs came from single-threaded `python3 -m http.server` under concurrent contexts.

### 1.11.2 cooldown damage & projectile metrics

| Profile | Timing | Deaths while CD > 0 | Mean CD Dmg / Total Dmg | CD Dmg Share % (1.11.2 / 1.11.1) | Mean Proj Hits Taken | Mean Proj Deflected | Mean Proj Iai-Passed |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| `hold` | — | 0 / 3 | 0.0 / 100.0 | **0.0%** / 0.0% | 2.0 | 0.0 | 0.0 |
| `perfect` | expert | 0 / 3 | 35.7 / 102.3 | **34.9%** / 65.8% | 3.7 | 3.0 | 1.0 |
| `perfect` | novice | 0 / 3 | 38.7 / 92.0 | **42.0%** / 48.4% | 4.7 | 3.3 | 0.0 |
| `iai` | expert | 0 / 3 | 103.3 / 115.7 | **89.3%** / 84.8% | 4.0 | 0.0 | 2.7 |
| `iai` | novice | **1 / 3** | 179.7 / 247.0 | **72.7%** / 71.5% | 8.0 | 0.0 | 5.3 |
| `mash` | — | **3 / 3** | 252.3 / 258.7 | **97.6%** / 100.0% | 6.7 | 0.0 | 0.0 |
| `kite` | — | **2 / 3** | 297.3 / 299.7 | **99.2%** / 99.4% | 7.7 | 0.0 | 1.3 |

### Confirmation from logs: `perfect` bot pays cooldown after perfect guards

Every perfect guard in every `perfect` run started a cooldown on release (`pgReleasesStartingCd === perfectGuard` in 9/9 runs):
- `perfect` expert ([perfect-expert.jsonl](matrix-logs/perfect-expert.jsonl)): Run 1 `10 / 10` (total CD starts: 11), Run 2 `11 / 11` (total: 11), Run 3 `12 / 12` (total: 13).
- `perfect` novice ([perfect-novice.jsonl](matrix-logs/perfect-novice.jsonl)): Run 1 `11 / 11` (total: 14), Run 2 `9 / 9` (total: 12), Run 3 `7 / 7` (total: 13).
- `perfect` diagnostic ([perfect-expert-nocounter.jsonl](matrix-logs/perfect-expert-nocounter.jsonl)): Run 1 `11 / 11` (total: 12), Run 2 `13 / 13` (total: 14), Run 3 `14 / 14` (total: 18).

## Diagnostic: `perfect` expert without triple counter (bot-only hook)

Hook: `playScene.counterWindowUntil = -Infinity` on `resolveIncomingHit` and every `postupdate` (no game source change; boss stuns, projectile reflects, Chrono Breaks, and cooldowns unchanged).

| Profile | Runs | Win % | Med Time (s) | Med HP Left % | Mean PG / Iai | Mean Boss Stuns | Mean CD Starts | CD Dmg Share % | Mean Counter Dmg | Mean Dash Dmg | Mean Iai Dmg | Mean Auto Dmg |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `perfect` expert | 3 | 100.0% | **53.0** | **75.9%** | 11.0 / 2.0 | 3.0 | 11.7 | 34.9% | **1,444.0** | 502.7 | 177.3 | 3,356.3 |
| `perfect` expert (`DISABLE_COUNTER=1`) | 3 | 100.0% | **67.5** | **74.7%** | 12.7 / 1.0 | 3.7 | 14.7 | 70.5% | **0.0** | 849.3 | 24.7 | 5,058.7 |
| `iai` expert | 3 | 100.0% | **83.1** | **79.2%** | 0.0 / 17.3 | 0.0 | 19.7 | 89.3% | **0.0** | 177.3 | **2,182.0** | 3,771.0 |

Facts from the diagnostic:
- Disabling only the triple counter increased `perfect` expert median clear time by **+14.5s** (`53.0s → 67.5s`), roughly half of the `30.1s` gap between `perfect` expert (`53.0s`) and `iai` expert (`83.1s`).
- Median HP left remained similar across all three (`75.9%` vs `74.7%` vs `79.2%`), though `perfect` (`DISABLE_COUNTER=1`) had one run finish at `26.8%` HP and doubled its cooldown damage share (`34.9% → 70.5%`).
- Remaining `15.6s` gap between `perfect` (`DISABLE_COUNTER=1`, `67.5s`) and `iai` expert (`83.1s`) coincides with `perfect` still earning `3.7` mean boss stuns, `4.3` mean reflected projectiles, and `1.3` mean Chrono Breaks per run vs `0.0` / `0.0` / `0.0` for `iai` expert.
- Damage by cleave source (`executeCleave` HP delta): `perfect` expert dealt `26.3%` from counter swings (`1,444`), `9.2%` dash (`503`), `3.2%` iai (`177`), `61.2%` auto (`3,356`); `iai` expert dealt `0%` counter, `2.9%` dash (`177`), `35.6%` iai (`2,182`), `61.5%` auto (`3,771`).

## Screenshots (`docs/specs/chrono-blade/1.11.2/shots/`)

| File | Verdict | Visual check |
| --- | --- | --- |
| [01-tutorial-en.png](shots/01-tutorial-en.png) | PASS | English tutorial displays the new cooldown sentence: `Perfect guard, guard, and iai share one cooldown that starts on release. Walk to dodge.` |
| [02-tutorial-zh-tw.png](shots/02-tutorial-zh-tw.png) | PASS | Traditional Chinese tutorial displays the new cooldown sentence: `精準防禦、防禦與居合共用一次冷卻，放開時開始計時。冷卻期間請走位閃避。` |
| [03-cooldown-after-perfect-guard.png](shots/03-cooldown-after-perfect-guard.png) | PASS | Shows cyan `PERFECT GUARD` (`pg: 1, iai: 0`) with guard released and bottom-right HUD immediately showing `COOLDOWN 3.0s` (`cdMs: 2917`) and empty cooldown bar. |

## Bugs found

- **None found in 1.11.2** (0 JS `pageerror`s across all 24 bot runs and all screenshot captures).

## Unverified list

- Real human hand feel, timing satisfaction, and perceived pacing (bot metrics do not measure player feel).
- Real mobile hardware touch ergonomics, latency, and touch cancellation on iOS/Android devices.
- Pause / blur / visibility-loss / blessing-draft hold-cancellation paths under live browser interaction (covered by unit tests, not exercised interactively here).
- Other difficulty tiers (`easy`, `beginner`, `hard`, `demon`), higher loops (`loop > 1`), maxed meta upgrades, and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Production/deployed URL (`curl` / live hosting check).
