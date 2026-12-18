# Implementation round 2: Chrono Blade 1.8.0 tuning. Lead: Claude t1v, 2026-12-18
Read CONSENSUS.md, section "Lead addendum after calibration" (ruling 11), and calib-1.8.0.md. Working tree = your 1.8.0 (uncommitted).
Edit games/chrono-blade only (+ tests). Do NOT commit or push. Do not use hc send. No agents. Version stays 1.8.0.
1. Add per-tier columns to the tier table in difficulty.ts: levelUpHealPct, fountainHealPct, fountainCooldown, padCostMult; update
   quota (loop1/per loop/cap) and the Demon shard multiplier exactly as ruling 11.
2. Apply them: grantXpAndGold level-up heal uses the tier value (sim.ts ~519); the fountain (PlayScene.ts ~1380) heals the tier % of max
   HP and uses the tier cooldown (show "+N HP" instead of "FULL HP" when it is not a full heal; add en/zh strings if needed);
   padUpgradeCost/applyPadUpgrade/canUse and the pad price labels use round(base cost × padCostMult); the "Forge ready!" hint uses the
   same price.
3. Tests for each (tier lookups, level-up heal 0 on hard, fountain values, pad cost rounding, quota per loop and cap).
Run vitest (chrono-blade + dictionaries), typecheck, build:local, and the chrono-blade e2e if your single-process fixture works.
Append a "Round 2" section to impl-report.md (file:line, test tails). Then stop.
