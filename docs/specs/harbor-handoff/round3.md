# Harbor Handoff: round 3 brief, "make the clock matter" (2026-12-15)

Scope: `games/harbor-handoff/` and `e2e/harbor-handoff.spec.ts` only. Cover/thumbnail, tap/drag/keys 1-3, the shop's
contents and prices stay as they are. No new upgrades.

Why: today a bot that never reads departure clocks delivers 98, one that always serves the soonest departure 97.
Missed ferries cost nothing, departures are silent, and the next ferry is unknown until it docks.

## 1. Score
- `TUNING.fullBonus` = 5 (tunable 3-6). A ferry that departs with every seat taken earns it once.
- `score = delivered + fullBonus * fullFerries`. Score drives the HUD goal bar, medals, session best and stamps.
  "Delivered" always means passengers; never label the score as passengers.
- Full-ferry streak: feedback only (e.g. "FULL x3"), no extra points. Any non-full departure resets it.
- Results show where the score came from: passengers + full ferries x bonus = score = stamps earned.

## 2. Timetables (both wharves, still 100 s, rush from 80 s)
- Pair a small ferry leaving early with a big one leaving later, so order matters.
- Mix in decoys: ferries leaving soon that can no longer be filled when the player is free, so chasing the soonest
  departure is sometimes wrong. Express Wharf keeps its shared triangle queue and 4-seat express identity.
- First ferry stays generous; a new player boards someone within 20 s without rushing. Pressure ramps after about 20 s.
- No dock may have overlapping sailings. Each dock needs a visible gap after a departure before the next arrival.

## 3. Balance test (a permanent unit test, bots live in a test helper, run on the real `Shift`)
Bots react after 400 ms, act only on what a player can see, and are defined as:
- `blind-crowd`: stay until nothing can board, then the dock with most boardable people. Never reads clocks.
- `blind-near`: stay likewise, then the nearest boardable dock. Never reads clocks.
- `soonest`: always the boardable ferry leaving soonest, even mid-boarding.
- `planner`: reads clocks and seats; skips ferries that cannot be filled when a fillable one exists.
Required per wharf, with AND without Faster gangway:
- planner delivered >= 1.15 x the better blind bot's delivered;
- planner score > soonest score by at least 5%;
- at least 2 moments per wharf where soonest targets a ferry that cannot be filled while another can be.
Also check planner still beats both blind bots and soonest on score at 200 ms and 600 ms reaction.
Do not weaken these numbers or cripple a bot to pass; change the timetable. If impossible, report BLOCKED with numbers.

## 4. Feedback
- Departure, full: horn/bell sound and a stamp such as "FULL! +5" at that dock. Departure, short: a softer distinct
  sound and "2 short" at that dock; with nobody aboard say "Missed". Shown about 1 s, never covering countdowns.
- Next ferry per dock: route symbol, seats and seconds to arrival, visible while a ferry is docked and while empty;
  blank when none is left. Derived from the timetable.
- Fill cue on each docked, unfilled ferry: a countdown ring plus words/shape, e.g. "CAN FILL" with a check or
  "TOO LATE" with a cross. Computed by a pure tested function from time left, seats left, boardable crowd, boarding
  progress and slide time from the current gangway position. Never colour alone. It must agree with what the simulation allows.
- Rush warning about 5 s before the rush ("Rush in 5"), then stronger visuals and a faster music/pulse rhythm during it.
  Respect mute and any reduced-motion setting the kit has.

## 5. Goals and results
- Reset bronze/silver/gold per wharf on score: bronze reachable by blind-crowd, silver by a decent clock reader,
  gold above planner without Faster gangway but reachable with it. Cover these relations with tests.
- Challenge preview (ferries, seats, rush, rules) keeps deriving from the timetable and states the goal in points and the
  full-ferry bonus. Results fit 1280x720, 390x844 and 844x390 without scrolling, text at least 12 px.

## 6. Compatibility
- Saves from 0.2.0 keep stamps, shifts, unlocks, introSeen and best. AFK still earns 0.
- `game.json` version 0.3.0. Build stays far below 20 MB.

## Gates
Failing tests first. `npm run typecheck && npm test`, then `npm run test:smoke`.
