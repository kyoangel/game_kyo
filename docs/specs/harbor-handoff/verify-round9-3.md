PASS

Harbor Handoff 0.5.4 fixes the one-tick pier flash. The rerun found only the two recorded limits in constructed shared-queue scenarios.

## Boarding sweep

- **3,960 long-window cases** covered crew levels **0–3**, seats **4–14**, crowds **0–14**, fixed frame steps of **20, 16, 17, 33, and 50 ms**, and a rotating **16/17/33/50 ms** schedule. Each case boarded exactly the smaller of seats and eligible crowd.
- **3,024 deadline cases** tested nine offsets around each of the first 14 potential boarding ticks, including departures between ticks. Across **3,155,319 sampled frames**, **44,448 starts** matched **44,448 boardings**. There were zero capacity overruns, duplicates, disappearances, missed starts, backward steps, or deadline violations.
- The sweep sampled **28,638 walkers at zero progress**, all on a tick when someone boarded. In the extracted landscape draw with motion enabled, the smallest forward Y step for a continuing walker on an advancing frame was **0.0081 px**. See `boarding.ts:25–36` and `harborView.ts:452–457`.

## Express continuity and pier counts

- **9,000 Express runs** covered **1,500 generated timetables** and **45,000,000 ticks**, with **0 fallbacks**. I used seeds **1–500** at each matching crew and gangway level **1–3**, with shelter 0 and the matching shelter level. The bots held dock index 0, held dock index 1, or served both with priority to index 1.
- **0 one-tick appearances**, down from **28,809** in the second verification, across **10,357,944 stable boarding dock transitions**. The comparison held the connected ferry and active route fixed and excluded arrivals, gangway moves, and increases in the displayed queue. Express seed **1**, loadout **1/1/1**, dock index **1**, now shows **two crossing and six standing** at **21,960, 21,980, and 22,000 ms**. At **21,980 ms**, seat index 2 enters the walker list at **0%**, slot 1 stays empty, and overflow changes from **2 to 1** as the queue drops from **10 to 9**. See `boarding.ts:25–36` and `harborView.ts:312–325`.
- **20,340 crowd-slot cases** produced **0 unrelated-route losses or slot changes**, **0 accounting mismatches**, and **0 negative overflow counts**. The 8-triangle/6-circle example accounted for all **14** passengers with **6 standing, 2 crossing, and 6 overflow**. The extracted view logic also produced **0 count or label mismatches** across **10,339,246 dock-ticks with crossing passengers**, alternating portrait and landscape label formats. See `crowd.ts:10–26` and `harborView.ts:312–325`.

## Recorded limits

- **Shared-source repacking.** In the constructed case, the two waiting square sprites move through slots **2/3 → 1/2 → 0/1** as two triangle walkers board from the same source dock. The sequence repeats at crew levels **1–3**, and the square count stays at **2**. The generated runs drew **0 remote walkers**, so they did not exercise this shared-source condition. See `crowd.ts:10–21`.
- **Shared-queue cut.** The constructed schedule still cancels **1 remote walker at 2,000 ms** when an arrival clears the source queue. The ferry has **3 aboard** before and after the cut. There were **0 cancellations in 9,000 generated runs**, with **0 remote walker starts**. See `shift.ts:34–41,482–487` and `boarding.ts:22–36`.

## Gameplay parity and source verification

- All **1,280,000 tick comparisons** against HEAD matched across **256 generated timetables**, **128 per wharf**, all **64 upgrade loadouts** per wharf, and **6,922 identical gangway moves**, with **0 fallbacks**. Scores, streaks, queues, ferry boarding state, and boarding events matched. Both versions delivered **12,480 passengers** and filled **861 ferries**. The result is byte-for-byte identical to the second parity run.
- SHA-256 hashes for `crowd.ts`, `shift.ts`, and `harborView.ts` match the second verification. The `boarding.ts` hash changed. The tracked diff against HEAD is empty for tuning, timetable generation, daily logic, saves, and audio.

## Not checked

I exercised the simulation and extracted view logic in Node. I did not run Phaser in a browser, inspect rendered pixels, play the release, run `hc`, build the game, or run the test suite. All files written are under `dist/boarding/codex/`.

- Boarding sweep results and runner
- Crowd and Express results and runner
- Focused traces and runner
- Parity results and runner
