# Baseline: Chrono Blade 1.5.2 bot numbers before 1.6.0. Verifier: Claude t6n, 2026-12-18
Build: a detached worktree at d0699e6, outside the repo (scratchpad `cb152`), built with `vite build`. The bundle is `index-COaj79dn.js`,
the same hash check-7 froze. It was served by `python3 -m http.server` on 127.0.0.1:5289. The working tree was not built and not touched.
Script: `docs/specs/chrono-blade/1.6.0/bot.mjs`. It uses the verify3 "random" hunt bot, an in-page sampler (every 100 ms of game time) and a
seed per loop. Usage: `BOT_URL=http://127.0.0.1:5289/ node bot.mjs <1|3|6|10> 3`. The header says where to press `1` if 1.6.0 adds a
1/2/3 prep overlay at the gate. Raw JSON: `before-logs/loop{1,3,6,10}.log`. Runs were sequential, 3 per loop, 1280×720, en.

Empty metrics are counted only in the overworld, after the first key press (always at about 0.3 s) and before kills ≥ quota, so the
window is roughly 0 → gate s. **near** = no live enemy within 450 px of the hero. **all** = no live enemy anywhere.
Each cell is max / mean of the stretches, in seconds. Mean is over the stretches ≥ 0.1 s, and the count and total are in the logs.
HP is sampled on the 100 ms grid, outside drafts. Boss@ is the game-time second of boss entry, and t@boss is timeLeft at that moment.

Seeds: loop 1 is a fresh save. Loop 3 is upgrades 2/2/2/2/1. Loop 6 is 5/5/4/4/2 with sunblade (the check-7 seed). Loop 10 is 5/5/5/5/5.
The upgrade order is hourglass/whetstone/vitality/greed/swiftness. highestLoop = selectedLoop = loop, and in-game `run.loop` confirmed every seed.

## Loop 1 (quota 40, boss 960 HP)
| run | result | active s | boss@ | fight s | t@boss | HP min / end / max | tLeft end | kills | lv | picks | empty near | empty all |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | win | 61.9 | 49.2 | 12.7 | 40.3 | 90 / 184 / 184 | 41.5 | 44 | 8 | 4 | 8.8 / 6.0 | 8.2 / 6.8 |
| 2 | win | 67.1 | 49.7 | 17.4 | 41.5 | 93 / 105 / 172 | 38.7 | 42 | 7 | 4 | 8.5 / 5.6 | 7.9 / 6.5 |
| 3 | win | 68.6 | 49.4 | 19.2 | 41.4 | 93 / 172 / 172 | 36.0 | 45 | 7 | 4 | 8.4 / 7.0 | 7.8 / 6.7 |

## Loop 3 (quota 50, boss 2034 HP)
| run | result | active s | boss@ | fight s | t@boss | HP min / end / max | tLeft end | kills | lv | picks | empty near | empty all |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | win | 81.0 | 60.5 | 20.5 | 45.0 | 108 / 108 / 224 | 41.8 | 50 | 8 | 4 | 8.4 / 6.0 | 7.8 / 6.6 |
| 2 | win | 76.9 | 61.1 | 15.8 | 41.1 | 108 / 164 / 224 | 45.0 | 50 | 8 | 5 | 7.8 / 6.8 | 7.3 / 6.5 |
| 3 | win | 80.5 | 61.2 | 19.3 | 39.8 | 111 / 224 / 224 | 33.6 | 51 | 8 | 5 | 8.7 / 5.9 | 8.1 / 6.4 |

## Loop 6 (quota 60, boss 3822 HP)
| run | result | active s | boss@ | fight s | t@boss | HP min / end / max | tLeft end | kills | lv | picks | empty near | empty all |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | win | 91.5 | 71.7 | 19.8 | 37.8 | 114 / 276 / 276 | 44.1 | 61 | 9 | 6 | 7.7 / 6.4 | 7.1 / 6.2 |
| 2 | win | 83.3 | 71.6 | 11.7 | 45.0 | **38** / 107 / 276 | 45.0 | 61 | 9 | 6 | 7.7 / 6.6 | 7.1 / 6.3 |
| 3 | win | 92.5 | 70.7 | 21.8 | 36.8 | **15** / 15 / 276 | 32.5 | 60 | 9 | 5 | 8.0 / 6.9 | 7.5 / 6.6 |

## Loop 10 (quota 60, boss 6201 HP)
| run | result | active s | boss@ | fight s | t@boss | HP min / end / max | tLeft end | kills | lv | picks | empty near | empty all |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **defeat** (overworld, 52/60 kills) | 60.0 | – | – | – | 0 / 0 / 284 | 38.2 | 52 | 8 | 5 | 8.0 / 6.6 | 7.5 / 6.3 |
| 2 | win | 119.7 | 71.9 | **47.8** | 45.0 | 36 / 54 / 296 | **6.9** | 61 | 9 | 6 | 8.0 / 6.2 | 7.6 / 6.0 |
| 3 | win | 95.4 | 71.5 | 23.9 | 45.0 | 96 / 245 / 296 | 43.1 | 60 | 9 | 6 | 7.9 / 6.4 | 7.4 / 6.1 |

## Console errors
None. `ERRORS []` in all 4 logs (12 runs, sequential, no pageerror and no console.error).

## Odd things / notes for 1.6.0
- **The overworld is empty most of the time.** In the pre-gate window, "no enemy anywhere" adds up to 32–34 s of about 48 s on loop 1,
  39–40 s of about 58 s on loop 3, and 42–46 s of about 69 s on loops 6/10. That is roughly 60–70 % of the hunt. It comes as 5–7 lulls of
  6–8 s each, and the longest is about 7–8 s on every loop. The pattern barely changes with loop. It looks like wave spawns with fixed gaps
  that the bot clears in seconds. The bot heads to (1000, 800) when nothing is alive.
- "near" max is a little higher than "all" max (about 0.5 s). The hero clears its 450 px circle shortly before the last far enemy dies.
- Gate time is fixed by loop and almost the same in every run: 48.3–48.5 s, 58.4–58.5 s, 68.3–69.8 s. That is consistent with the quota
  being reached on a spawn schedule, not on the bot's kill speed.
- t@boss = 45.0 in 5/12 runs, so the clock sits at its cap. Time pressure in the overworld does not bite on loops 3+.
- Loop 6 is harder than in check-7 (min HP 15 and 38 here, against 53–148 there), with the same seed and bundle. This is bot variance, and
  3 runs are not enough to set a band.
- Loop 10: 1 death in the overworld at 60 s (8 kills short of the gate). One boss fight took 47.8 s and ended with 6.9 s on the clock.
  Max HP 284–296. This is the first loop where the bot really fails.
- The min HP is a 100 ms-grid sample, so a dip between samples can be missed. The bot reacts at about 60 ms + evaluate latency, as in verify3.
- The worktree is still registered (`git worktree list` shows the scratchpad `cb152`). Remove it with `git worktree remove --force <path>`
  when it is no longer needed. The server on 5289 is stopped.
