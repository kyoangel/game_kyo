# Two ferries at once: mechanic or flaw? (evaluation, 2026-12-17)

Nothing in the timetable changed. The owner decides. Raw data and scripts: `arrival-gap/`; independent recheck with other seeds: `arrival-gap/recheck.md`.

**It is deliberate.** `round3.md` ("pair a small ferry leaving early with a big one leaving later, so order matters") and `round4.md` ask for it; `timetable.ts` draws waves of type `pair` 460-520 ms apart and `validateStructure` rejects tables with fewer than four.

## Distribution (300 seeds per wharf and level)
- 8.7 close arrivals (at most 3 s apart) per shift at level 0, 9.2 at level 3. Every shift has them; 87-91% of ferries arrive in such a group.
- All gaps inside groups are 200-520 ms. Never the same tick in generated tables; the hand-made first shift has two exact ties.
- About 1.2 groups of three per shift (1.7 at level 3). No larger groups.
- Not a rush effect: 0.90 per 10 s before 80 s, 0.76 after.
- Two or more ferries are in port 31-41% of the time, three 6-11%.

## Does the choice matter?
- Two-ferry groups on their own: both get filled only by taking the earlier departure first. Later-first never filled both (0 cases in either run).
- Earlier-first is not always better: at level 0, when the earlier ferry cannot be filled, later-first wins (795 of 11,400 trials). When both can be filled, earlier-first never lost. Hence the tutorial wording.
- At level 0 a shift is not fully fillable by design: the planner bot fills 58-61% of ferries, 88% at level 3.
- Looking at clocks pays: planner 138 / soonest 125 / biggest crowd 96 (Market, level 0). The generator also selects for this, so it is partly built in.

## Minimum gap variants (experiment only)
| Variant | Effect |
|---|---|
| Small ferry first, large 1.5 or 3 s later | Ignoring the clock scores about as well as planning (delivered ratio 1.00 instead of 1.29). The generator rejects every table. The decision disappears. |
| Large first, small 1.5 s later | Generates fine. Level 0 gold for the planner: Market 22% -> 20%, Express 26% -> 6%. Two in port rises from 41% to 44%. |
| Large first, small 3 s later | Level 0 gold 22% -> 56% (tests allow 25% at most). Level 3 generation fails (100% and 99.7% fallback). Needs new medals and bands. |
| Recheck: same tables retimed in place, stay times kept, 3.02 s | Only 30/300 (Market) and 18/300 (Express) level 0 tables still pass the score check; planner -9 to -12 points. |
Spacing arrivals does not mean fewer ferries at once: in the fair variants two in port happens more often.

## Options
1. **Keep it and explain it (recommended).** 0.5.7 does the explaining in tutorial step 3.
2. Small gap of 1.5 s: low risk for Market, needs a new Express gold target, and two ferries still overlap.
3. Gap of 3 s or fewer pairs: a rebalance round (medals, planner bands, generator, tests).

## Limits
Bots, not people. Stamp income, missions and streaks were not simulated for the variants. A redesigned generator could do better than these variants. Fewer pairs in the first regular shifts was not tested.
