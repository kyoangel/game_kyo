# Harbor Handoff: round 4 brief (2026-12-16): generated timetables, upgrade ladder, per-wharf records

Scope: `games/harbor-handoff/` and `e2e/harbor-handoff.spec.ts`. English UI. Version 0.4.0. Do not change the cover, tap/drag/keys 1-3,
the +5 full-ferry bonus, music, or add daily missions. Failing tests first. Settle sections 1-3 in simulation before any UI.

## 1. Three upgrade lines, three levels each (all numbers in TUNING)
| Line | Base | L1 | L2 | L3 | Costs |
|---|---|---|---|---|---|
| Faster gangway (slide per dock) | 0.56 s | 0.43 s | 0.30 s | 0.20 s | 90 / 210 / 360 |
| Two-lane boarding (time per person) | 1 lane, 0.76 s | 2 lanes, 0.66 s | 0.58 s | 0.50 s | 140 / 300 / 480 |
| Bigger shelter (people waiting per dock) | 8 | 10 | 12 | 14 | 110 / 240 / 400 |
Express Wharf stays 80. Total 2,410. Values may move a little if simulation demands it; total must stay within 1,800-2,600. Report any change.
- Two lanes: the simulation still boards one person per `boardMs`; the second lane is how it looks (wider gangway, walkers alternate sides,
  each walking for two intervals). The fill cue stays exact.
- Shelter: a dock never holds more than its capacity. When a ferry arrives, its own route's crowd takes priority: that route's queue becomes
  min(capacity, old + crowd) and other routes are trimmed to fit. Some large ferries (10, 12 and 14 seats, "liners") are given enough TIME to fill
  but need that many people waiting, so base shelter cannot fill them and each level makes one more size fillable.
- The cue gets a third state for a ferry whose reachable crowd is smaller than its empty seats: e.g. "x TOO FEW 0/10". Same shape+word+colour rule.
- Every level must raise planner's median score on both wharves. Test it per line with the other lines at 0 and at 3.

## 2. Generated timetables
- `generateTimetable(wharf, seed, loadout)`: pure, deterministic, no Math.random. 100 s, rush at 80 s. Window lengths scale with the loadout's slide and
  boarding times, so a faster player meets a busier harbor and pressure stays. Shelter level must NOT change the timetable.
- Structure per shift: generous solo opener (first boarding easy within 20 s); small-early + big-late pairs; decoys that cannot be filled on time;
  1-3 liners; busier rush. Express Wharf keeps the shared triangle queue on Docks 1-2 and 4-seat express ferries. No dock overlap, gaps >= 1 s,
  every ferry leaves by 100 s, no dead time above about 6 s. Mix docks, routes, sizes and order so shifts feel different, not just relabelled.
- `validateTimetable`: those structural checks plus bots at 400 ms with the actual loadout: planner delivered >= 1.15 x better blind bot, and planner
  score > soonest score; planner's score inside a per-loadout band so seeds are similarly hard.
- Draw up to N attempts (suggest 12) from derived sub-seeds, then fall back to the verified round 3 tables. Bounded, never loops, never blocks: worst case under
  100 ms on this machine; report p50/p95/max.
- A new seed every shift. The seed is drawn when the next shift is previewed, so the results preview (ferries, seats, rush, rules) describes exactly the shift
  that starts. Buying an upgrade regenerates with the same seed. Show the seed small on results ("Timetable #1A2B3C"); expose seed, attempts and fallback
  in `__harbor.state`, and let the test hook force a seed.
- Permanent test: at least 200 seeds per wharf for base, mid and max loadouts: all different, all valid, fallback count 0, report attempts (mean, max).
  Keep the suite under about 20 s. Also a one-off 2,000-seed run per wharf and loadout for the report.

## 3. Medals
- Fixed score targets per wharf, calibrated over many seeds at base loadout, 400 ms: blind-crowd reaches bronze in >= 85% and silver in <= 15%;
  planner reaches silver in >= 85% and gold in 5-25% of seeds ("close, not easy"). With every line at L1, planner reaches gold in >= 60%. Test this.

## 4. Records and saves
- Progress gains upgrade levels and, per wharf, best score and best medal. Persist in the same `harbor-progress` key. Medal is stored, not recomputed, so later
  retuning never takes one away.
- Migration: `fastSlide: true` (0.1.0-0.3.x) = gangway level 2 (same 0.30 s; never charged or taken away). Stamps, shifts, expressWharf, introSeen carry over.
- The single old best (kit key `best`, passengers before 0.3.0, points after) stays untouched: passengers are a lower bound of the points that shift was worth,
  so keeping it never overstates. If expressWharf is false it can only come from Market Pier, so seed Market's best and its medal from it. If expressWharf is
  true the wharf is unknown: leave per-wharf records empty and show it as "All-time best". Malformed fields fall back one by one without losing valid ones.
- Show each wharf's medal and best where the player picks the wharf (and for Market Pier alone before Express is unlocked).

## 5. Small fixes (only these)
- A ferry that could not be filled even with the gangway already there when it arrived (time or crowd) neither breaks nor extends a full-ferry streak.
  A fillable ferry left short still breaks it.
- Crowd display is honest: at most 8 figures, and "+N more" next to them when more wait. The count equals the real queue.

## 6. UI
- Results: three ladder cards (name, level pips, current -> next effect, price, affordable / need N more / max) plus the Express card until it is bought.
  The effect line must be readable before buying, e.g. "Slide 0.56 s -> 0.43 s", "1 -> 2 lanes, 0.76 s -> 0.66 s", "Holds 8 -> 10 per dock: fills 10-seat ferries".
- No scroll, no overflow and text >= 12 px at 1280x720, 390x844, 844x390, for new player, mid, all-max, with and without Express, with the normal font AND the
  Verdana test font. "Next shift" always visible. In-game cue text stays >= 17 canvas units.

## Gates
`npm run typecheck && npm test`; the lead runs the browser suites.

## 7. Generator feel gates (added after lead review of the first draft)
The first draft met sections 1-3 but plays badly: 52% of ferries could never be filled (mostly 9 seats staying about 2 s), planner filled only 22% of
ferries (35% on the round 3 tables), and from 70 s on every fillable large ferry was at Dock 3 in 300 of 300 seeds. Rebuild the waves. Hard gates, as
structure checks or permanent tests, both wharves, "hopeless" = stay shorter than seats x boardMs:
- 15-21 ferries per shift at base, at most 24 at any loadout.
- Hopeless ferries: at most 5 per shift and at most 25% of sailings; at most 1 arriving before 30 s; each stays at least 3.2 s so it can be read.
- Planner's share of ferries departing full, median over seeds: >= 0.38 at base, >= 0.48 at all-L1, >= 0.58 at all-L3.
- No positional habit: over 200 seeds, for arrivals in each of 20-45 s, 45-70 s and 70-100 s, no dock holds more than 50% of the fillable ferries with
  5+ seats on Market, 60% on Express. A `camper` bot that plays like planner until 70 s, then parks at its best single dock, scores below planner in >= 95% of seeds.
- Wave order varies: the sequence of wave types differs between seeds, and no arrival time slot always has the same type.
- Create the clock advantage mainly with small-early + big-late pairs whose order matters from where the gangway is likely to stand, not with hopeless ferries.
- Attempts may rise to 40 if mean stays <= 8, fallback stays 0 over 2,000 seeds, and worst-case time stays < 100 ms. Prefer redrawing over hopeless ferries.
Sections 1-3 still apply (15% per accepted seed, planner > soonest, medal reach rates, every level raises the median). Recalibrate bands and medals.
If everything together is impossible, keep these feel gates, get as close as possible to the rest, and report exactly what is NOT MET.
