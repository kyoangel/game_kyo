# Implementation round 4: custom results screen (version 1.4.0). Do NOT commit or push.
Follow your plan-2-3.md "Round 3" section (approved) with these decisions:
- customResultsScreen: true (like games/chrono-rush/src/main.ts:37). Titles: victory / defeat / time-out (never "Game Over" on a win).
- Rows: run time (m:ss, active seconds), kills, shards earned, best score (ctx.best). One line "Next: <camp upgrade or weapon> in N shards"
  if cheap to compute from MetaSave (the next affordable or nearest camp upgrade / weapon), else skip it.
- Input guard (playtest item 2, bug-high): results cannot be skipped by a held or mashed Space/Enter or a stray tap. Buttons arm after
  1000 ms AND after the save completes; then one primary button (Next Loop on win, Play Again on loss) + Camp; R = primary.
  Space/Enter/background taps do nothing. Navigation latch; clean up on shutdown.
- Save retry once on failure, then a localized error line; never pay shards twice.
- CampScene.ts:84 neutral label "PLAY [R]" / 「開始斬擊 [R]」 instead of "PLAY AGAIN [R]".
- game.json version 1.4.0. No MetaSave shape change (old saves load).
Tests first where logic (sim/results helpers). e2e: arm delay, mashed Space across the final blow does not restart, exactly one restart
via R or button, localized titles. Make every e2e wait game-state based with generous timeouts (pre-push runs in parallel).
Run vitest (chrono-blade + dictionaries), typecheck, build. Report impl-4-report.md. Do not use hc send. Do not start subagents.
