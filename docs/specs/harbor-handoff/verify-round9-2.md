FAIL

The 20,340-case pier count sweep and gameplay parity passed. During real boarding in the simulation, a standing pier sprite can still flash for a single 20 ms tick. This occurs on generated Express timetables without a shared-queue cut.

## Pier count and continuity

- **20,340 slot cases**, matching the earlier sweep across all queue compositions up to 14 passengers, all active-route settings, and zero to two eligible crossing passengers. **0 unrelated-route sprite losses or slot changes**, **0 accounting mismatches**, and **0 negative overflow counts**. For the earlier 8-triangle/6-circle mix with triangle active and two triangle walkers, the pier shows **2 triangle and 4 circle** standing, **2 crossing**, and **6 overflow**, totaling **14**. In 1,379 cases at least one crossing passenger came from overflow. `crowd.ts:10–26` clears slots of the crossing route, and `harborView.ts:312–325` takes the crossing count from the walkers' source dock and uses the remainder for the overflow label.
- Across **10,339,246 dock-ticks with crossing passengers**, the extracted view logic produced **0 count or overflow-label mismatches** in portrait and landscape formats. Across **10,357,944 consecutive dock states during stable boarding**, the slot comparison found **28,809** one-tick appearances. The comparison held the connected ferry and active route fixed and excluded new ferry arrivals, gangway moves, and ticks when the displayed queue grew.
- **Generated reproduction:** Express seed **1**, gangway/crew/shelter **1/1/1**, with the gangway held at dock index **1**. The square ferry and its queue produce these three consecutive states. Everything is local to dock 1.

  | Time (ms) | Boarded | Queue | Crossing | Standing | Overflow | Standing slot 1 |
  | ---: | ---: | ---: | ---: | ---: | ---: | --- |
  | 21,960 | 0 | 10 | 2 | 6 | 2 | Empty |
  | 21,980 | 1 | 9 | 1 | 7 | 1 | Square sprite |
  | 22,000 | 1 | 9 | 2 | 6 | 1 | Empty |

  The trailing seat reaches zero progress on the boarding tick and enters the walker list on the next tick (`boarding.ts:31–36`). The standing slot fills immediately when the crossing count drops to one, then clears when the count returns to two (`crowd.ts:23–25`, `harborView.ts:322–325`). The ferry stays docked and the gangway stays connected throughout.

- **Constructed shared boarding edge:** With triangle walkers crossing from dock 0 and circle active there, two waiting square sprites occupy slots **2/3 → 1/2 → 0/1** as the two triangles board. At crew level 3 these moves occur at **2,500 and 3,000 ms**, and the same slot sequence occurs at levels 1 and 2. The square count stays at two. Repacking the back row changes the positions and the slot-based sprite textures in a single tick (`crowd.ts:13–17`, `harborView.ts:75,322–325,594`).

## Known shared-queue cut

- **0 cancellations in 9,000 runs** across **500 seeds at each of crew/gangway levels 1–3** (**1,500 generated timetables**, **0 fallbacks**, **45,000,000 simulation ticks**). For each timetable I ran with the matching shelter level and shelter 0, using three policies per shelter. The bots held dock index 1, held dock index 0, or served both and preferred index 1 when choosing the next boardable ferry. None of the runs drew a remote-source walker, so the observed rate is **0 per 9,000 runs**, with zero remote walkers in the exposure denominator.
- All **13,081** shared-route ferries in those generated timetables brought enough local passengers to fill their own seats even at shelter 0, and none had a second arrival at their dock while present. This explains the lack of remote walkers. The shared ferry would need to exhaust its own queue before drawing from the other dock, and each local arrival supplies at least one passenger per seat.
- The constructed positive control from the first report still cancels **1** remote walker at **2,000 ms**, with **3** boarded before and after the cut. The arrival clears the remote triangle queue and the walker drops out of the list (`shift.ts:34–41,482–487`, `boarding.ts:23–24,31`). The ferry departs with three aboard in the original reproduction. This is the recorded limit.

## Gameplay parity

I reran parity against the HEAD source snapshot using the current `shift.ts` and `boarding.ts`. All **1,280,000 tick comparisons** matched across **256 generated timetables** (128 per wharf, every upgrade loadout), **6,922 identical moves**, and **0 fallbacks**. Scores, delivered counts, full-ferry counts, streaks, queues, ferry boarding state, and boarding events matched. Both versions delivered **12,480 passengers** and filled **861 ferries**. The result is byte-identical to the first parity output.

## Not checked

I exercised the simulation and the view's crowd and label logic in Node. I did not run Phaser in a browser, inspect pixels, measure how often a display frame lands on the 20 ms flash, or play a release. The generated run covered the stated seeds, upgrades and bot policies. I did not run `hc`, a build, or the test suite. I wrote only under `dist/boarding/codex/`.

Evidence and scripts are paired below.

- Crowd sweep and Express results and runner
- Focused boarding traces and runner
- Generated timetable structure and runner
- Parity results and runner
