# Harbor Handoff 0.5.3: passengers walk in before their ferry

The owner chose option 1 of `round8-arrivals.md`: gradual arrival as presentation only. No anticipation play, no rebalancing.

## Principle
`Shift` stays the single source of scoring, timetables, planner, Daily Shift and fill cues. Its behaviour does not change by one tick.
The harbor view shows the next sailing's crowd coming in early; at the docking tick the picture equals `Shift.docks[i].queue` exactly.
So score difference versus 0.5.2 is zero by construction, and must also be proven by test.

## Model: new pure module `games/harbor-handoff/src/arrivals.ts` (no Phaser)
- Extract the queue-joining rule now inside `Shift.arrive()` (cap the route, then trim the other routes to what remains) into one shared pure function. `arrive()` and the model both use it. Same results.
- For a dock without a ferry, look at its next sailing. Its window opens at the latest of: `at - 8000`, 0, and the `leave` of any earlier ferry that could take these people
  (earlier ferry at the same dock; or a ferry of the same route at another dock of a shared pool that includes this dock). A pool ferry that is or will be in port between the window start and `at` closes the window until it leaves; if it leaves after `at`, nobody is early.
  Reason: never show a person as waiting whom a ferry in port cannot take. That would contradict the TOO FEW cue.
- Walk time about 1.2 s. People start walking only inside the window. The last early person is in by about 0.4 s before docking.
- Spread them evenly with a small deterministic wobble derived from the sailing (no RNG, no new seed, no saved state). Minimum spacing about 0.25 s: when the window is short, only as many as fit come early and the rest appear at docking as today.
- Only people who fit in the shelter walk in (the capacity rule decides). Nobody walks in and vanishes.
- Output per dock: shown queue (people who have reached the shelter) and walkers (route, stable index, progress 0..1). Pure function of the shift's public state and time, so pause, resume, resize, restart and replay need no extra handling.

## View (`harborView.ts`)
- "N waiting", route badges, people rows and overflow all use the shown queue. Cues, clocks, seats and "Next" chip keep using `Shift`.
- Walkers come out of the house above their dock, go sideways to the free lane beside the dock, down the lane, then to their place in the crowd. Small step bob. Same `person` drawing.
- Draw walkers on their own Graphics layer between backdrop and props, so labels, badges, gangway and the SHARED sign always stay on top.
- People already standing must not change places when someone joins, as far as the 8 visible slots allow. With no ferry in port, sort with the next sailing's route as the active route, so docking does not reshuffle them.
- A walker must end exactly where it then stands; when the crowd is over 8 visible, end beside the overflow label and let the count change.
- Reduced motion: no walking figures; the count and crowd still grow one by one.
- No sound, no new text, no layout change.

## Must not change
Scores, medal targets, stamp income, upgrade prices, timetables, Daily Shift, saves, music, horn, ship shapes, boarding rules (ferry docked and gangway connected). Early gangway placement gives neither bonus nor penalty.

## Tests
- Unit, `arrivals.test.ts`: monotonic growth; equality with the sim queue at each docking; window rules (same dock, shared pool); short gap; full shelter with leftovers of another route; deterministic; nobody early for a ferry at t=0.
- Parity: compare with the 0.5.2 `shift.ts` (`git show 20bae56:games/harbor-handoff/src/shift.ts`) over many seeds, both wharves, several loadouts and Daily dates: identical timetables, scores, deliveries, full ferries, streaks for the same moves. Commit a compact regression test with frozen expected numbers taken from 0.5.2; do not commit a copy of the old file.
- Browser (`e2e/harbor-handoff.spec.ts`): crowd grows before the second ferry docks, boarding does not start early with the gangway in place, the shown count equals the sim at docking, reduced motion has no walkers. Expose `shownWaiting` and `walkers` in the test hook.

## Lead changes after implementation
- The first-shift hint sits over the water just below the gangway (0.5.2: on the pier, where people now gather) and hides while the gangway is connected.
- The route of the current or next ferry always keeps the front row, however many others wait.
- Side lanes moved outwards so nobody walks through "+N more". At dock 1 people use the free left side and join the left edge of a crowd over 8, away from the label, to stay clear of the SHARED sign.
- People on the pier are baked sprites. The first version was about 10% slower than 0.5.2 with the CPU slowed 4 times; this one is faster (GPU rendering: 60 fps against 51). Changed after the independent verification; score parity and the test suites were run again.

## Reviewed, no change
Verifier's D2 (a walker could appear mid-path if a shared-pool ferry borrows people from a dock that is gathering another route) cannot happen with today's timetables: 8,000 random Express shifts at all shelter levels, with one of two strategies borrowing whenever possible, had no cross-dock borrowing and no such walker. Revisit if pool ferries ever bring fewer people than seats.
