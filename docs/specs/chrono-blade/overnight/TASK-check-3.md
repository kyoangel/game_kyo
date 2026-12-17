# Verify round 3 + 3b (1.3.0: picks at 2/4/6/8/10 + ranks; boss armor). You did not write it. Read-only on code.
Notes: impl-3-report.md (incl. Round 3b), CONSENSUS.md Updates 01:08. Freeze the bundle as before.
1. `npm run build:local && npx playwright test e2e/chrono-blade.spec.ts` — summary. Then ALSO run it under load once:
   `npx playwright test e2e/chrono-blade.spec.ts e2e/smoke.spec.ts --workers=4` (pre-push runs in parallel; earlier a wave test was flaky).
2. Hunt bot x3 (random cards) + 1 "parry" bot that dashes into fireballs in the boss fight if you can script it: gate open, boss start,
   boss fight length, parries, armor breaks (stagger count), active total, Lv / picks, ranks reached, clock min/max, min HP, result.
   Target: 4+ picks, boss fight 15-25 s, run ~1-1.5 min.
3. Drafts: queued picks after an XP burst open one after another and return to the right phase; shrine pick; rank shown on the card;
   touch (844x390 touch context): tap prompt, no [1][2][3] badges; a held/repeated number key picks only once.
4. Boss: armor shield visible while armored, gone while staggered; entry hint shown en + zh-TW; non-parrying bot still wins or times out
   (say which, and how long).
5. Console errors none; old save loads; en + zh-TW card text fits (no overflow) at 1280x720 and 844x390.
Write docs/specs/chrono-blade/overnight/check-3.md (max ~45 lines), PASS/FAIL per item + tuning note. Do not use hc send.
