# Bots + 1.6.0 baseline for the design principles. Verifier: Claude t6n. Lead: t1v, 2026-12-18
Read docs/specs/chrono-blade/design-principles.md (acceptance P1, P2). Codex is implementing 1.7.0 in the working tree right now:
do NOT build from the working tree and do NOT edit games/ or e2e/. Use your frozen 1.6.0 build (cb160, bundle index-JPhRplB0.js) or a
worktree at f1df5ae. No commit/push, no hc send, no subagents.

1. Copy docs/specs/chrono-blade/1.6.0/bot.mjs to docs/specs/chrono-blade/1.7.0/bot.mjs and add, by env vars:
   - BOT_MODE=hunt (today's random hunt bot, default) | slow (attacks at half the rate, same movement) | noparry (never dashes or cleaves
     toward a fireball; it must not reflect any; count reflects to prove 0).
   - New metrics: mean live enemies within 450 px (overworld window, as the gap metric), reflects in the boss fight, HP lost in the boss
     fight as % of max HP, boss HP % left at the end, result. Keep all existing metrics.
   - If window.__gk.playScene.ddaDebug exists, sample it (1.7.0 will add it); log min/max.
2. Baseline on 1.6.0, sequential runs:
   - P1: hunt and slow, loops 1/3/6/10, 3 runs each: longest near gap, mean near density.
   - P2: noparry and hunt, loops 1/3/6, 3 runs each: win rate, fight s, HP lost % in boss, reflects.
Report docs/specs/chrono-blade/1.7.0/before-1.6.0.md with tables, then stop.
