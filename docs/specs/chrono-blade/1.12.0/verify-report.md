# Chrono Blade 1.12.0 Verification Report

## Bot matrix (virtual bot results, not player feel)

All runs: Normal tier, Loop 1, Sunblade, no meta upgrades, local build (`dist/local`, `window.__gk` hooks). Bots respect both cooldowns (`1 s` tap, `3 s` hold) and walk away during cooldown.
Matrix wall time: **15m 08s** (cap: 20m; 22 runs total including 1-run canary).
Raw per-run JSONL logs saved in [matrix-logs/](matrix-logs/).

### 1.12.0 vs 1.11.2 comparison

| Profile | Timing | Runs | Win % (1.12.0 / 1.11.2) | Med Time s (1.12.0 / 1.11.2) | Med HP Left % (1.12.0 / 1.11.2) | Med Boss HP Left % (1.12.0 / 1.11.2) | Mean Kills | Mean PG / Timed Iai / Plain Rel | Boss Stuns (Perfect / Iai) | Deaths on CD | CD Dmg Share % (1.12.0 / 1.11.2) | Page Errors (JS / net) |
| --- | --- | ---: | --- | --- | --- | --- | ---: | --- | --- | ---: | --- | --- |
| `hold` | — | 3 | **0.0%** / 0.0% | **11.9** / 12.1 | **0.0%** / 0.0% | — / — | 0.0 | 0.0 / 0.0 / 0.0 | 0.0 / 0.0 | 0 / 3 | **0.0%** / 0.0% | 0 / 0 |
| `perfect` (canary, TAP) | expert | 1 | **100.0%** / — | **47.3** / — | **83.9%** / — | **0.0%** / — | 94.0 | 13.0 / 0.0 / 0.0 | **3.0 / 0.0** | 0 / 1 | **21.4%** / — | 0 / 0 |
| `perfect` (TAP) | expert | 3 | **100.0%** / 100.0% | **44.4** / 53.0 | **85.9%** / 75.9% | **0.0%** / 0.0% | 94.7 | 11.7 / 0.0 / 0.0 | **2.3 / 0.0** | 0 / 3 | **66.3%** / 34.9% | 0 / 11* |
| `perfect` (TAP) | novice | 3 | **100.0%** / 100.0% | **51.2** / 61.4 | **62.5%** / 89.0% | **0.0%** / 0.0% | 95.3 | 10.7 / 0.0 / 0.0 | **2.7 / 0.0** | 0 / 3 | **36.7%** / 42.0% | 0 / 0 |
| `iai` (HOLD) | expert | 3 | **100.0%** / 100.0% | **64.9** / 83.1 | **83.1%** / 79.2% | **0.0%** / 0.0% | 96.3 | 0.0 / 16.7 / 2.0 | **0.0 / 3.0** | 0 / 3 | **76.1%** / 89.3% | 0 / 11* |
| `iai` (HOLD) | novice | 3 | **100.0%** / 66.7% | **63.8** / 105.0 | **41.4%** / 37.8% | **0.0%** / 0.0% | 95.3 | 0.0 / 11.0 / 5.7 | **0.0 / 1.7** | 0 / 3 | **65.7%** / 72.7% | 0 / 11* |
| `mash` (rapid taps) | — | 3 | **0.0%** / 0.0% | **83.6** / 85.1 | **0.0%** / 0.0% | **93.2%** / 77.8% | 99.3 | 2.7 / 0.0 / 0.0 | 1.7 / 0.0 | **3 / 3** | **100.0%** / 97.6% | 0 / 11* |
| `kite` (hold ≥ 200ms) | — | 3 | **33.3%** / 33.3% | **66.8** / 95.8 | **0.0%** / 0.0% | **36.3%** / 41.8% | 101.7 | 3.0 / 0.7 / 23.0 | 2.0 / 0.0 | **2 / 3** | **92.5%** / 99.2% | 0 / 0 |

\*Zero JS `pageerror`s across all 22 runs. Transient `net::ERR_CONNECTION_RESET` console logs came from single-threaded `python3 -m http.server` under concurrent contexts.

### Plain factual answers (bot data only; no difficulty recommendation)

- **Tap-perfect vs hold-iai (time / HP)**:
  - Expert: `tap-perfect` cleared in **44.4s** with **85.9% HP** vs `hold-iai` **64.9s** with **83.1% HP** (`tap-perfect` is `20.5s` faster; HP left is within `2.8` percentage points). Both improved substantially over 1.11.2 (`perfect`: `53.0s → 44.4s`; `iai`: `83.1s → 64.9s`).
  - Novice: `tap-perfect` cleared in **51.2s** with **62.5% HP** vs `hold-iai` **63.8s** with **41.4% HP** (both `100%` win; `tap-perfect` is `12.6s` faster and `+21.1` percentage points higher HP).
- **Is `mash` weaker without iai?** Yes. With rapid taps producing `0` timed iai and `0` plain dash slashes (`77.0` mean tap releases), `mash` stayed at `0%` win rate (`0/3`) and left **93.2%** median boss HP (vs `77.8%` in 1.11.2), taking `100.0%` of damage and all `3/3` deaths during cooldown.
- **Does always-hold still die?** Yes: `0%` win rate (`0/3` defeats), `0` kills, `11.9s` median survival.
- **Can BOTH perfect guard and timed iai stun the boss?** Yes.
  - `tap-perfect` stunned the boss via `perfect` in 100% of runs (`2.3` mean expert, `2.7` mean novice).
  - `hold-iai` stunned the boss via `iai` in 100% of runs (`3.0` mean expert — `3, 3, 3` — and `1.7` mean novice — `1, 2, 2`, all with `0` perfect guards). Representative meter trace ([iai-expert.jsonl](matrix-logs/iai-expert.jsonl) run 1): `t=32.6s: 0 → 50`, `t=35.6s: 43.9 → 93.9`, `t=38.7s: 87.1 → 0 (stunned: true)`.

## Screenshots (`docs/specs/chrono-blade/1.12.0/shots/`)

| File | Verdict | Visual check |
| --- | --- | --- |
| [01-timed-iai-360-crit.png](shots/01-timed-iai-360-crit.png) | PASS | Shows `CRITICAL IAI!` label, expanding 360° gold ring & particles, `DASH 2.9s` bottom-right, and enemy **behind** hero (−95 px left) damaged by HP (`500 → 411`, notched HP bar + `76!` popup; front enemy `500 → 391`). |
| [02-plain-hold-release.png](shots/02-plain-hold-release.png) | PASS | Plain hold release (`iai: 0`, `cdType: 'hold'`, `cdMs: 2917`) deals `38!` non-iai 360° dash damage to surrounding slimes with no `CRITICAL IAI!` effect and shows `DASH 3.0s` unobstructed on desktop HUD. |
| [03-tap-perfect-guard-1s-cd.png](shots/03-tap-perfect-guard-1s-cd.png) | PASS | Shows cyan `PERFECT GUARD` (`pg: 1`) with `TAP 1.0s` (`cdType: 'tap'`, `cdMs: 917`) on the desktop HUD. |
| [04-3s-cooldown-desktop.png](shots/04-3s-cooldown-desktop.png) | PARTIAL (dimmed by level-up draft) | Bottom-right HUD shows `DASH 2.9s` (`cdType: 'hold'`, `cdMs: 2800`), but the 5 kills from the release opened `CHOOSE A CHRONO BLESSING` 200 ms later, dimming the background. Unobstructed desktop `DASH 3.0s` is cleanly visible in [02-plain-hold-release.png](shots/02-plain-hold-release.png). |
| [05-3s-cooldown-mobile.png](shots/05-3s-cooldown-mobile.png) | PASS | Landscape touch viewport (`844×390`, `isMobile: true`, `cdType: 'hold'`, `cdMs: 2900`) shows the mobile touch button displaying `DASH 3.0s`. |
| [06-boss-stunned-by-iai.png](shots/06-boss-stunned-by-iai.png) | PASS | Shows `CRITICAL IAI!` and `STUN!` on the grounded boss (`pgCount: 0`, `iaiCount: 3`, `aiState: 'parryStunned'`, `DASH 2.9s`; meter trace `0→50`, `36.1→86.1`, `57.0→0`). |
| [07-tutorial-en.png](shots/07-tutorial-en.png) | PASS | English tutorial explains tap (`Every tap costs 1s`), hold (`at least 200 ms`, `dash and slash around you`), timed iai (`Release on gold`), and 3 s hold cooldown. |
| [08-tutorial-zh-tw.png](shots/08-tutorial-zh-tw.png) | PASS | Traditional Chinese tutorial explains tap (`每次輕按都冷卻 1 秒`), hold (`按住至少 200 毫秒`, `衝刺並斬擊四周`), timed iai (`金圈亮起時放開`), and 3 s hold cooldown (`長按放開的基礎冷卻為 3 秒`). |

## Bugs found

- **None found in 1.12.0** (0 JS `pageerror`s across all 22 bot runs and all screenshot captures).

## Unverified list

- Real human hand feel, tap-vs-hold 200 ms boundary ergonomics, and perceived pacing (bot metrics do not measure player feel).
- Real mobile hardware touch latency, tap/hold distinction, and touch cancellation on iOS/Android devices (tested only via Chromium touch emulation).
- Pause / blur / visibility-loss / blessing-draft cancellation paths under live interactive play (covered by unit tests, not exercised interactively here).
- Other difficulty tiers (`easy`, `beginner`, `hard`, `demon`), higher loops (`loop > 1`), maxed meta upgrades, and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Production/deployed URL (`curl` / live hosting check).
