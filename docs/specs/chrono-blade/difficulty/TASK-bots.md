# Bot prep for 1.8.0 difficulty verification. Verifier: Claude t6n. Lead: t1v, 2026-12-18
Read CONSENSUS.md (this folder), section "Verification bands". Codex is implementing 1.8.0 in the working tree now: do NOT build from it
and do NOT edit games/ or e2e/. No commit/push, no hc send, no subagents.
Copy docs/specs/chrono-blade/1.7.0/bot.mjs to docs/specs/chrono-blade/difficulty/bot.mjs and add:
- BOT_MODE=nopad: never buys forge/anvil (avoid pad tiles, or block the purchase in a wrapper; prove 0 purchases).
- BOT_MODE=humanish: like hunt, but each fireball fan has a 40 % chance that the bot ignores it entirely (no parry attempt);
  report the achieved reflect rate (target about 60 % of fans that came within reach).
- TIER=easy|beginner|normal|hard|demon: writes meta.difficulty = TIER into the seed save (1.8.0 adds MetaSave fields difficulty,
  ddaSteps {tier: -2..2}, clearedTiers []). Also DDA_STEP=-2..2 sets ddaSteps[TIER]; and set clearedTiers to all tiers so hard/demon are
  unlocked. Fresh-camp seed by default.
- Metrics added: shards earned (from the results summary / run summary), gate time, HP % at boss entry, HP % at end, pad purchases,
  fans seen / reflects, and playScene.tierDebug if present. Keep existing metrics. A summary line per cell with win %, medians, and
  expected shards per minute = mean shards over all runs / mean run length (min).
Dry-run the new modes once on your frozen 1.7.1 build (cb171) to prove they work (TIER is ignored there). Write a short note
docs/specs/chrono-blade/difficulty/bots-ready.md, then stop.
