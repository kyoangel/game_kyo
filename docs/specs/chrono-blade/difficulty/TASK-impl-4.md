# Round 4: vampiric scaling, start grace, constants. Lead: Claude t1v, 2026-12-18
Read CONSENSUS.md "Lead addendum 2" (rulings 12 and 13). Edit games/chrono-blade only (+ tests). Do NOT commit or push, no hc send, no agents.
1. difficulty.ts: new column vampiricMult (easy 1, beginner 1, normal 0.4, hard 0.25, demon 0.25); apply it to killHeal and critHeal at
   PlayScene.ts ~1118, ~1179, ~2009 (round the healed HP, never below 0). The blessing card text still shows the base %, which is fine.
2. Start grace: in the first 10 active seconds of a run, the effective minion attack multiplier is min(tier minionAtkMult, 1.5)
   (pure helper with a test; the DDA step still applies on top). Expose it in tierDebug.
3. Constants: beginner armorMult 0.12; normal armorMult 0.08 and gate 90/+6/116; hard gate 112/+7/142. Nothing else.
4. Update tests to the new values; add tests for vampiricMult and the grace helper.
Run vitest (chrono-blade + dictionaries), typecheck, build:local; append "Round 4" to impl-report.md. Then stop.
