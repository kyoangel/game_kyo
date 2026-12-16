# Harbor Handoff round 8: gradual arrivals and early gangway (simulation)

> The owner chose gradual arrival as presentation only. It shipped in 0.5.3: [round8-implementation.md](round8-implementation.md). The early-gangway rules below were not implemented.

Date: 2026-12-16. Shipped version stays 0.5.2.

## Current behaviour
`Shift.arrive()` in `games/harbor-handoff/src/shift.ts` adds the whole `sailing.crowd` in the tick the ferry docks. Nobody walks in earlier.
Moving the gangway early is already allowed, but boarding needs a ferry in port.

## Prototype
- Passengers for a sailing walk in from 8 s to 0.6 s before it docks, at times derived from the timetable (no extra seed).
  Those who find the shelter full arrive with the ferry.
- A connected gangway lets passengers line up on it before the ferry docks, one per boarding interval. They step aboard on docking.
- From 20 s, two of every three ferries are "quick turns": same departure, docking four boarding intervals later (at least 2 s in port).
- Last variant ("3+1"): the line holds 3 people, plus 1 per gangway level.

## Bar, fixed before the last run
1. Best early play beats best reactive play by 15% at every level. 2. Weighing choices beats always going to the next ferry.
3. Every gangway level raises the best player's result.

## Result for 3+1: not met
- Final comparison (80 seeds, 400 ms): Market +14/12/11/14%, Express +17/22/17/18% at levels 0-3. From level 1 the best or equal-best bot is usually
  "always go next". So 1 and 2 fail; 3 passes in this set.
- An earlier lookahead bot (`smart-coarse`) is stronger and passes 1 and 2 at the levels measured (0, 1 and 3; seed counts differ between runs), but for it gangway level 2 adds nothing when the other
  lines are at 0 (mean Market 144.6 -> 144.6, Express 140.8 -> 140.1). So 3 fails.
- Reactive play loses about a fifth at base: 400 ms bot Market 138.5 -> 109.2, Express 137.9 -> 105.8.
- Gradual arrival alone leaves scores where they are today (`results/gradual-only.txt`).

## Limits
The three lookahead bots disagree; two of them (`smart-commit`, `smart-final`) play worse than the shipped planner under the shipped rules.
Not measured: missions, stamp income per session, people turned away by a full shelter, the hand-made first shift, human play.
`arrivals-sim/` holds the prototype patch, bots and raw output. The scripts used absolute scratch paths and need adjusting to rerun.
