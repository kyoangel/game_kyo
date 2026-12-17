# Harbor Handoff arrival statistics recheck

Every one of 1,200 generated shifts had a close arrival. All generated gaps inside close groups were 200–520 ms. At level 0, starting with the earlier departure sometimes filled zero ferries while starting with the later departure filled one. Those reversals disappeared when both ferries were fillable at the shared decision time.

## Generated arrivals

The independent script imports the shipped Harbor modules and uses 300 distinct seeds per row. Levels are uniform across all three upgrades. A close arrival is a consecutive gap of at most 3 s. Groups chain such gaps, and the later arrival assigns each gap to the period before or from 80 s onward. The period rates use 80 s and 20 s of exposure respectively. All generated timetables passed without fallback.

| Wharf and level | Seeds | Ferries per shift | Close arrivals per shift | Shifts with a close arrival | Ferries in close groups | Groups of three per shift | Before 80 s per 10 s | From 80 s per 10 s |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Market 0 | 900000–900299 | 17.71 | 8.71 | 300/300 | 91.56% | 1.19 | 0.897 | 0.767 |
| Express 0 | 900300–900599 | 17.70 | 8.70 | 300/300 | 91.55% | 1.18 | 0.897 | 0.763 |
| Market 3 | 900600–900899 | 19.18 | 9.18 | 300/300 | 86.78% | 1.70 | 0.934 | 0.857 |
| Express 3 | 900900–901199 | 19.23 | 9.23 | 300/300 | 87.02% | 1.71 | 0.940 | 0.857 |

There were zero exact ties and no groups of four or more in the generated sample. These results agree with the lead's arrival counts and show that close arrivals are frequent throughout the shift. The 80 s split measures arrivals. The generator's rush validation counts departures, so the two measures can move in different directions.

The hand-made Market tutorial is a separate case. It has 17 ferries and seven close arrivals, including two exact ties. Close gaps range from 0 to 600 ms, and all seven groups are pairs. The split is 0.625 close arrivals per 10 s before 80 s and 1.000 from 80 s.

## Loading order in two-ferry groups

For each isolated pair I tested all three starting docks. The bridge was raised until 400 ms after both arrivals. Each policy then stayed with its first choice until it filled or departed, and switched to the other ferry. Both policies used identical decision times, initial positions and empty pre-arrival queues. There were no tied departures or same-dock pairs to exclude.

| Wharf and level | Trials | Earlier-first fills more | Tie | Later-first fills more | Earlier-first fills both | Later-first fills both |
|---|---:|---:|---:|---:|---:|---:|
| Market 0 | 5,694 | 3,665 | 1,572 | 457 | 1,806 | 0 |
| Express 0 | 5,706 | 3,989 | 1,379 | 338 | 1,975 | 0 |
| Market 3 | 5,199 | 4,767 | 432 | 0 | 4,767 | 0 |
| Express 3 | 5,229 | 4,761 | 468 | 0 | 4,761 | 0 |

All 795 later-first wins were 1–0, which gets grouped into “never both” in the lead's table. For example, Market seed 900000 with the bridge at dock index 0 presents a four-seater at index 2 that leaves at 98.06 s and a five-seater at index 1 that leaves at 99.52 s. The bridge could fill only the five-seater at the shared decision time.

I also reproduced the lead's timing convention on the new seeds. That run connects the bridge at the starting dock before arrivals and issues the first command 400 ms after the selected ferry arrives. It gives the same broad result, including zero later-first double fills, but changes the comparison: earlier-first filled both in 36.5% of base Market and 39.5% of base Express trials, and later-first still won 391 and 298 trials respectively. Under that convention the starting dock can board passengers before the first command and the two orders can have different decision times. The matched trials isolate the loading order more directly. These are paired simulation outcomes, with three starts per pair and repeated pair patterns across seeds. They do not estimate a player win rate or prove a universal ordering rule.

**Player tip:** “When two arrive together, first load the one you can fill that leaves sooner” captures the useful condition. Among the 6,233 matched level-0 trials where both ferries were individually fillable at the decision point, earlier-first won 3,781 and tied 2,452. At level 3 it won 9,528 and tied 900 across 10,428 such trials. The tutorial's hand-made table illustrates why the condition matters. At 20 s an earlier-departing 12-seater is unfillable at base crew, while its eight-seat neighbor arriving 240 ms later can be filled. Its 21 isolated starts produced five earlier-first wins, three later-first wins and 13 ties. A clearer phrasing is “Pick a ferry you can fill. If you can fill both, start with the one that leaves sooner.”

## Level-0 bot scores

Shipped timetables and the shipped bots' 400 ms reaction delay, means over 300 seeds per wharf.

| Wharf | Planner | Soonest | Blind crowd |
|---|---:|---:|---:|
| Market | 137.99 | 124.77 | 95.95 |
| Express | 136.55 | 123.95 | 92.58 |

These replicate the lead's ranking and approximate scores. The generator already selects timetables for a planner score band, planner advantage over soonest, and a planner deliveries advantage over both blind bots at all shelter levels. The ranking therefore confirms behavior on accepted tables. It is also partly a consequence of the acceptance rule.

## What the lead's spacing variants measure

- **Large later** reverses the main pair's arrival order and keeps the main departures at their original times. The small ferry gains 460–520 ms of boarding time and the big ferry loses the entire target gap. The early dock is still selected using availability at `at + earlyLead` even though the experiment now places that ferry at `at`. Some candidates can consequently fail turnaround before their scoring is considered.
- **Small later** preserves arrival order and shifts both departure deadlines by `gap - earlyLead`, subject to the 100 s cap. The small ferry usually keeps its dwell time, while the big one gains the extra time. The wave can end later, changing when a dock becomes free and when subsequent waves can start. The cap can also shorten either dwell near the end.
- Both variants change charter and relief timing. Charter eligibility still checks room at `at + 200` even when the charter arrives later. The generator spaces selected wave members and accepts cross-wave schedules subject to its existing constraints, with no global arrival-gap rule. A 1.5 s or exactly 3.0 s gap still counts as close under the inclusive 3 s metric, even when the original subsecond cluster was removed.
- All-fallback rows establish that this particular generator, with its existing structure and score gates, failed within 40 attempts on those seeds. The score-filtered variant metrics omit fallback tables, and extreme rows can retain only one successful candidate. For instance, Express 3 at 3 s reports 99.7% fallback. The structure-only rows use separately selected draws, so differences there include sampling and acceptance effects. Shorter big-ferry dwell can itself reduce berth overlap. These results leave open what a true minimum-gap design would do.

## Paired spacing experiment

I retimed the seven main waves of each already accepted timetable in place. The first arrival stays fixed. Each following ferry is delayed just enough to reach the target intra-wave gap, with its departure shifted by the same amount. A change is accepted only if the last departure of the wave stays fixed and the entire timetable still passes the shipped structural validator. Ferry count, routes, docks and dwell times stay fixed. Opening and relief sailings are held fixed. Each row compares every edited seed directly with its original seed, with no rerolls or exclusion based on scores. The score-gate column shows how many edited tables would also pass the shipped generator's four-shelter gate. The 3.02 s gap is the first simulation tick outside the inclusive 3 s cutoff.

| Wharf and level | Target | Main waves changed / 2,100 | Shifts meeting gap globally / 300 | Passing score gate / 300 | Close gaps per shift, original → edited | Shift time with 2+ in port | Mean score change, planner / soonest / crowd |
|---|---:|---:|---:|---:|---:|---:|---:|
| Market 0 | 1.50 s | 2,100 | 144 | 113 | 8.71 → 8.71 | 40.68% → 44.49% | −10.35 / −10.27 / −1.55 |
| Express 0 | 1.50 s | 2,100 | 144 | 59 | 8.70 → 8.70 | 37.68% → 41.20% | −12.51 / −13.31 / −1.27 |
| Market 3 | 1.50 s | 2,100 | 156 | 296 | 9.18 → 9.18 | 33.49% → 35.89% | −0.13 / −8.04 / −1.68 |
| Express 3 | 1.50 s | 2,100 | 144 | 300 | 9.23 → 9.23 | 31.58% → 33.94% | −0.12 / −8.50 / −2.72 |
| Market 0 | 3.02 s | 1,915 | 69 | 30 | 8.71 → 1.64 | 40.68% → 47.07% | −9.27 / −6.36 / +5.47 |
| Express 0 | 3.02 s | 1,941 | 67 | 18 | 8.70 → 1.58 | 37.68% → 43.46% | −11.53 / −8.94 / +4.14 |
| Market 3 | 3.02 s | 1,778 | 33 | 11 | 9.18 → 2.63 | 33.49% → 35.68% | −0.07 / −0.02 / +23.83 |
| Express 3 | 3.02 s | 1,771 | 27 | 14 | 9.23 → 2.72 | 31.58% → 33.65% | −0.04 / −0.08 / +20.85 |

Every row changed at least one main wave in every sampled shift. Preserving dwell and wave duration still let modest spacing move every main wave. At 3.02 s, close arrivals dropped substantially while concurrent ferries increased, and blind-crowd scores rose. Most shifts still missed the target somewhere, and most edited tables failed the existing score gate. The construction is a conservative feasibility check. It never moves the first ferry or searches over alternate orders, and the measured score changes are paired retiming effects rather than forecasts for a redesigned, rebalanced generator.

## Reproduction

- `node dist/gap/recheck.ts` completed successfully.
- `npx tsc --noEmit --module nodenext --target es2023 --allowImportingTsExtensions --strict --skipLibCheck --noUncheckedIndexedAccess dist/gap/recheck.ts` passed.
- `git diff --check` passed. The only writes for this verification were the script and this report.
