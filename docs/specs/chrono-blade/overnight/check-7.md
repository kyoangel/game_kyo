# Check round 7: Chrono Blade 1.5.2 loop curve (working tree, uncommitted). Claude, 2026-12-18 03:18
The working-tree build (bundle index-COaj79dn.js) was frozen into the scratchpad and served on 127.0.0.1:5288. Script: playtest/verify3.mjs (hunt bot "random"; new `SEED` env
writes a meta save before load), logs playtest/v7-*.log.
Seeded save for loops 4–6 = the 1.5.1 soak at loop 6: upgrades 5/5/4/4/2, sunblade, highestLoop = selectedLoop = 4 / 5 / 6.
Boss max HP in the runs matched impl-7-report.md (2631 / 3225 / 3822), so the seed loop applied.

| # | Check | Verdict |
|---|---|---|
| 1 | e2e chrono-blade + smoke, `--workers=4`: **29 passed (2.9m)**, 0 flaky | **PASS** |
| 2 | Loop 1 unchanged, fresh save ×2 | **PASS** |
| 3 | Loops 4–6 with the soak's save: no 10-s deaths; winnable, not trivial | **PASS** (leans easy) |
| 4 | Console, old save | **PASS** |

**2.** Active 67.3 / 68.0 s, boss fight 17.3 / 18.0 s, min HP 89 / 93, both victories, boss HP 960.
This is inside the final-1.5.0 range (62–82 s, boss 12–24 s, min HP ≥ 71).

**3.**
| loop | run | result | active s | boss at s | boss fight s | min HP |
|---|---|---|---|---|---|---|
| 4 | 1 / 2 | win / win | 92.0 / 91.4 | 70.3 / 70.5 | 21.7 / 20.9 | 128 / 148 |
| 5 | 1 / 2 | win / win | 89.6 / 94.3 | 71.7 / 70.9 | 17.9 / 23.4 | 144 / 144 |
| 6 | 1 / 2 / 3 / 4 (run alone) | win ×4 | 89.1 / 89.6 / 86.0 / 90.3 | 71.9 / 71.5 / 70.9 / – | 17.2 / 18.1 / 15.1 / 19.1 | 117 / 141 / **53** / **65** |
- 1.5.1, with the same save at loop 6: deaths at 10.8 s, 9.6 s and 32.9 s, then one win out of 4 runs (final-1.5.0.md soak). 1.5.2: 4/4 wins and no deaths.
- Every run loses HP, but the hero is at about 180+ max HP with vitality 4 before the pads. The lowest points were 53 and 65 on loop 6, and only 128–148 on loops 4–5.
- The boss fights stay in the 15–25 s band on every loop.
- Note: with 5/5/4/4/2 upgrades, loops 4–5 look comfortable. Any real pressure comes from the gate quota (56–61 kills) and the run length of about 90 s.

**4.**
- Console: the 4 parallel bot processes plus e2e logged net::ERR_CONNECTION_RESET / ERR_SOCKET_NOT_CONNECTED. These come from the single-threaded
  Python server and appeared every time I ran in parallel before. Sequential runs logged 0 errors: the loop-6 run alone, and the oldsave check.
- Old 1.0.2 save loads: Camp ranks are intact, t=33, maxHp 120, loop 2 tundra, quota 45, and the stored value is unchanged.

Not covered: loops 7–8 (the table changes them too), touch input on high loops, and a player without upgrades on loop 4+.
