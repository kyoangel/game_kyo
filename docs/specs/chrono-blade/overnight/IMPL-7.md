# Implementation round 7 (version 1.5.2): smooth the loop difficulty curve. Do NOT commit or push. games/chrono-blade only.
Evidence: final-1.5.0.md finding 1. Loops 1–4 never took the hero below 71 HP; loop 6 (camp upgrades 5/5/4/4/2) killed it in about 10 s, twice.
Enemy attack scales about 1.25x per loop (sim.ts:437); check the enemy HP, boss attack and wave elite scaling too.
Change: make loops 1–3 a little harder and 5+ much softer, so the curve is steady. For example, enemy attack per loop 1.25x compounding ->
1 + 0.18*(loop-1) linear, and the same idea for boss attack. Keep loop 1 numbers within ±10% of today, so the verified loop-1 pacing holds.
Put the numbers in a pure helper, test it (table loop 1..8, old vs new), and report the old/new attack and HP for loops 1..8.
game.json 1.5.2. Run vitest (chrono-blade + dictionaries), typecheck, build. Report impl-7-report.md. Do not use hc send.
