# Round 1 (independent proposal). Read /Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-blade/difficulty/BRIEF.md
and docs/specs/chrono-blade/design-principles.md; skim games/chrono-blade/src/sim.ts as needed. Read-only. Do not read the other
proposals (r1-*.md) yet. No hc send, no subagents.
Write a complete difficulty-system proposal to docs/specs/chrono-blade/difficulty/r1-<you>.md (<you> = claude | codex | agy) with:
1. Concept in 3 sentences, with the literature reasons (Chen, Hunicke, Xue, Ryan, Juul).
2. Five-tier parameter table: minion atk/HP mult, boss atk/HP mult, armor/stagger rules, parry required?, gate quota, starting clock /
   kill time bonus, spawn density, mercy rules, reward (shards) multiplier, what unlocks a tier.
3. In-tier DDA: triggers (losing/winning streak, HP, time), sizes, bounds, how it stays unnoticed, how it cannot be farmed.
4. Interaction with boss clock 45+left cap 90, loop growth, camp upgrades, shard economy, and the too-short minion phase.
5. UI: the choice screen (first run default?, remember last, en/zh labels, touch), what a casual player sees in 30 s.
6. How to verify with bots (metrics and target bands per tier) and the main risks.
Max ~900 words (agy: max ~500 words). Then stop.
