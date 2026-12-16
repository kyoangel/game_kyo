# Chrono Rush 1.2.0, round 1 report

Spec: `round1-time-currency.md`. Independent checks: `verify-round1.md` (first pass, "do not ship as-is") and `verify-round1b.md` (after fixes). Screens: `shots/r1-*.png`.

## Rules as shipped
| Rule | Value |
| --- | --- |
| Clock | 20 s, starts at the first move, runs in stalls, stops only for Pause and cutscenes |
| Monster seconds | 1 / 1.5 / 2 s by zone, once per monster; a respawn gives XP only |
| Sharpen, Fortify | 2, 3, 4, 5, 6 s |
| Elixir (+25% boss damage each) | 2, 3, 4, 5 s |
| Heal to full | 3 s |
| Reserve | nothing is sold if under 3 s would remain |
| Victory | each full second left = 1 crystal; S from 15 s, A from 7 s |
| Boss HP, stages 1-5 | 900, 1050, 1060, 1080, 1150 |
| Boss attack, stages 1-5 | 26, 31, 37, 46, 57 |
| Boss armor | grows with the stage; from stage 6 Sharpen 1 / 2 / 3 pierces 38 / 72 / 84%, with an on-screen hint when unsharpened |

The gold currency and the crystal-paid revive are gone. Old save keys and ids stay.

## Simulator, seconds left (planner = hunt, buy a few, boss)
| Stage | planner | never buys | buys all | hunts too long | planner buys | extra runs |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 11.2 | loss | 2.9 | loss | 2 | 0 |
| 2 | 8.5 | loss | 2.8 | loss | 2 | 0 |
| 3 | 7.2 | loss | loss | 1.1 | 2 | 0 |
| 4 | 4.2 | loss | loss | loss | 2 | 0 |
| 5 | 11.9 | loss | loss | 4.0 | 2 | 0 |
| 10 | 10.5 | loss | loss | loss | 3 | 0 |
| 25 | 5.8 | loss | loss | loss | 5 | 0 |
| 50 | 9.3 | loss | loss | loss | 6 | 0 |

All 50 stages are cleared by the planner.

## Real-time scripted play (desktop, new save, simple bot)
- Straight to the boss and mashing: 0 wins in 15 tries (5 by the lead, 10 by the verifier); phone 0 of 10.
- Stages 1 and 2: first try. Stage 3 took 14 tries before boss attack was lowered, 3 after. Stage 4: 3 tries.
- Stage 5 with one elixir: 1 win in 3, two elixirs: 2 wins in 3. Without elixirs: no win. Live fights are slower than the simulator assumes, so its stage 5 time is optimistic.

## Known limits
- Late stages (6-50) are checked by simulation and arranged screens, not by full live play.
- Not tried on a real phone or in Safari.
- Boss rush can be prolonged by a maxed hero with good dodging, as before.
- The boss arena is still one flat lane.

## 1.2.1
Labels on the result screen shrink to their button, because system fonts on Linux and Android are wider (found by the CI screen tour). Live screenshots `shots/r1-live-*.png` were taken on 1.2.0.
