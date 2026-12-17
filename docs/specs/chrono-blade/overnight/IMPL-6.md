# Implementation round 6 (version 1.5.1), small. Do NOT commit or push. 1.5.0 is pushed as d59c72a. games/chrono-blade only.
1. First-30-s: the first-run controls banner (y~228) covers the first slime row (playtest-1.0.2.md item 9, see
   playtest/v5-shots/zh-TW-pad-forge.png). If the banner's position is set by chrono-blade code or a per-game option, move it to the bottom
   area (above the touch DASH button, not covering the village pads) for both desktop and touch. If it is only in packages/game-kit, do NOT
   change the kit: skip this item and say so.
2. Results screen "next unlock" line (D1 retention): under the rows, one line "Next: <name> — N shards to go" / 「下一個：<name> — 還差 N 碎片」
   for the cheapest camp upgrade or weapon the player cannot yet afford after this run's payout (use existing names in strings.ts;
   if everything is maxed, show nothing). Must not overlap the buttons or the save-error line at 844x390 and 1280x720.
3. game.json version 1.5.1.
Tests first for the next-unlock helper (pure function in sim.ts or results-state.ts). e2e: line present after a win with a fresh save;
waits game-state based. Run vitest (chrono-blade + dictionaries), typecheck, build. Report impl-6-report.md. Do not use hc send.
