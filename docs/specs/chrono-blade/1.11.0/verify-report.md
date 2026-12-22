# Chrono Blade 1.11.0 Verification Report

## Bot matrix (virtual bot results, not player feel)

All runs: Normal tier, Loop 1, Sunblade, local build (`dist/local`, `window.__gk` hooks). Matrix wall time: **16m 48s** (cap: 20m; 28 runs total including 1-run canary).

| Profile | Timing | Upgrades | Runs | Win % | Med Time (s) | Med HP Left % | Med Boss HP Left % | Mean Kills | Mean Perfect Guard | Mean Iai | Page Errors (JS / net) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `hold` | — | none | 3 | 0.0% | 11.3 | 0.0% | — | 0.0 | 0.0 | 0.0 | 0 / 0 |
| `perfect` (canary) | expert | none | 1 | 100.0% | 37.2 | 74.0% | 0.0% | 104.0 | 9.0 | 0.0 | 0 / 0 |
| `perfect` | expert | none | 3 | 100.0% | 38.8 | 100.0% | 0.0% | 96.7 | 7.7 | 1.0 | 0 / 7* |
| `iai` | expert | none | 3 | 100.0% | 41.5 | 97.7% | 0.0% | 98.3 | 0.0 | 14.7 | 0 / 0 |
| `mash` | — | none | 3 | 33.3% | 55.8 | 0.0% | 17.0% | 94.7 | 0.0 | 0.0 | 0 / 0 |
| `kite` (tap-dash kite) | — | none | 3 | 100.0% | 117.1 | 21.1% | 0.0% | 99.0 | 0.0 | 0.0 | 0 / 0 |
| `perfect` | novice | none | 3 | 100.0% | 40.2 | 86.7% | 0.0% | 99.7 | 7.7 | 0.3 | 0 / 0 |
| `iai` | novice | none | 3 | 100.0% | 44.1 | 89.6% | 0.0% | 96.3 | 0.0 | 13.3 | 0 / 0 |
| `perfect` | expert | maxed | 3 | 100.0% | 32.5 | 89.7% | 0.0% | 96.7 | 5.7 | 1.7 | 0 / 0 |
| `iai` | expert | maxed | 3 | 100.0% | 37.4 | 75.2% | 0.0% | 99.3 | 0.0 | 14.0 | 0 / 0 |

\*Zero JS `pageerror`s across all 28 runs. The 7 console errors in `perfect` (expert, none) were transient `net::ERR_CONNECTION_RESET` / `ERR_SOCKET_NOT_CONNECTED` from single-threaded `python3 -m http.server` under concurrent contexts.

### Bot conclusions
- **Always-hold (`hold`) is non-optimal**: 0% win rate, 0 kills, 11.3s median survival (18 blocked hits). Holding guard suppresses auto-swings and only halves incoming damage.
- **Tap-dash kite (`kite`) does not outperform reading telegraphs**: Although `kite` achieved 100% win rate on Normal Loop 1, it is **~2.8–3.0× slower** (117.1s median vs 38.8s `perfect` / 41.5s `iai`), finishes at **21.1% median HP** (vs 100.0% / 97.7%), takes 15.0 mean hits (vs 2.0 / 0.3), triggers 0 perfect guards / 0 iai / 0 boss stuns, and yields lower shards/min.
- **Mashing (`mash`) is penalized**: 450 ms lockout prevented all perfect guards and iai (0 / 0), dropping win rate to 33.3% (17.0% median boss HP left on losses) and extending clear time to 55.8s.
- **Timing skill & upgrades both scale outcomes**: Expert beats novice on clear time and HP left (`perfect`: 38.8s / 100% HP vs 40.2s / 86.7% HP; `iai`: 41.5s / 97.7% HP vs 44.1s / 89.6% HP). Maxed upgrades cut clear time by ~10–16% (`perfect`: 38.8s → 32.5s; `iai`: 41.5s → 37.4s).

## Screenshots (`docs/specs/chrono-blade/1.11.0/shots/`)

| File | Verdict | Visual check |
| --- | --- | --- |
| [01-enemy-windup.png](shots/01-enemy-windup.png) | PASS | Slimes next to hero display circular yellow wind-up telegraph rings before striking. |
| [02-perfect-guard-knockback.png](shots/02-perfect-guard-knockback.png) | PASS | Cyan `PERFECT GUARD` label, expanding cyan ring, 100/100 HP, stunned slime knocked back. |
| [03-iai-slash.png](shots/03-iai-slash.png) | PASS | Bright gold ring (`iaiActive: true`), `IAI SLASH!` text, adjacent goblin struck. |
| [04-boss-stunned-ground.png](shots/04-boss-stunned-ground.png) | PASS (with UI overlap bug) | Boss leaped airborne (`sawLeap: true`), was perfect-guarded into `parryStunned`, grounded (`bossY = spriteY = 500.6`), and verified hittable in follow-up swing (`bossHp: 960 → 955`). However, `擊暈!` overlaps `counterHint` text. |
| [05-mobile-portrait.png](shots/05-mobile-portrait.png) | PASS (landscape-locked) | Portrait touch viewport (`390×844`) shows "Rotate your phone to play" orientation gate overlay (`isMobile: true`, `cb-guard-button` present underneath). |
| [06-mobile-landscape.png](shots/06-mobile-landscape.png) | PASS | Landscape touch viewport (`844×390`) shows single `GUARD / DASH` button bottom-right with dash-slash cooldown bar and touch hint text. |
| [07-tutorial-en.png](shots/07-tutorial-en.png) | PASS | English start prompt + single-button guard/dash/perfect-guard/iai tutorial copy + `DASH SLASH` bar. |
| [08-tutorial-zh-tw.png](shots/08-tutorial-zh-tw.png) | PASS | Traditional Chinese start prompt + single-button guard/dash/perfect-guard/iai tutorial copy + `衝刺斬` bar. |
| [09-results-en.png](shots/09-results-en.png) | PASS | English results screen shows `Perfect guards 2 · Iai 3 · Blocks 0 · Chrono breaks 0 · Guard timing 67%` and `Boss HP left: 100%`. |
| [10-results-zh-tw.png](shots/10-results-zh-tw.png) | PASS | zh-TW results screen shows `精準防禦 1 · 居合 0 · 格擋 0 · 時光破綻 0 · 精準率 50%` and `魔王剩餘血量 98%`. |
| [11-low-hp-warning.png](shots/11-low-hp-warning.png) | PASS | At `18 / 100` HP, red `dangerVignette` border pulses visibly around the screen edges (`dangerVisible: true`). |

## Bugs found

1. **Floating text overlap on first boss parry stun** (`games/chrono-blade/src/PlayScene.ts:2465` and `games/chrono-blade/src/PlayScene.ts:2527`): `counterHint` (`y = 250`) and `stunLabel` (`y = 245`) spawn at nearly identical screen-space Y coordinates, causing `擊暈!` / `STUNNED!` to collide directly with the counter hint text (seen in [04-boss-stunned-ground.png](shots/04-boss-stunned-ground.png)).
2. **Note on `kite` survivability on Normal Loop 1** (balance observation, not a crash): Repeatedly tap-dashing while kiting clears Normal Loop 1 3/3 times (albeit ~3× slower at 117.1s and 21.1% HP left) without ever engaging perfect guard or iai.

## Unverified list

- Real human hand feel, timing satisfaction, and perceived pacing (virtual bot metrics do not measure player feel).
- Real mobile hardware touch ergonomics, latency, and portrait-to-landscape rotation on iOS/Android devices (tested only via Chromium touch emulation).
- Audio playback / SFX timing (headless Chromium).
- Higher difficulty tiers (`hard`, `demon`), higher loops (`loop > 1`), and alternate weapons (`twin-daggers`, `crimson-greatsword`).
- Production/deployed URL (`curl` / live hosting check).
