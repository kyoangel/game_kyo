# Chrono Blade overnight: consensus spec (Claude, Codex, agy)

Sources: r1-*.md (proposals), r2-*.md (challenges). Decided by the lead, 2026-12-18 ~00:10. Where the three disagree, the majority wins; the reason is noted.

## What all three agreed on in round 1
- The 10-second gate rush is the biggest hole (FACTS.md:4). Seal the Demon Gate behind a kill quota.
- Stop pausing the clock in the village: this is the Half-Minute Hero trope. Time comes from combat instead.
- Draft more often (only 3 picks per run today).
- Use the custom results screen (a win currently shows "Game Over").
- Not tonight: remove the clock, new art or audio, procedural maps, a portrait rewrite, covers, video, any submission.

## Disagreements and decisions
| Question | Claude | Codex | agy | Decision |
|---|---|---|---|---|
| Time per kill | +2 s | +7 s per first defeat | +2.5 s per first-spawn kill, 45 s cap | **+3 s per first-spawn kill, 60 s cap.** Codex: +7 s makes 12 kills worth about 84 s, so the clock stops mattering (Claude and agy). agy: +1.5 s (its round-1 figure) cannot fund a 2-minute run (Codex). |
| Do respawns count? | yes | no | no | **No, 2:1.** Respawns take 8 s, so counting them would allow farming (Codex: sim.ts:213, PlayScene.ts:36,449). |
| Reflected fireball | +2 s | +2 s | +3 s | **+2 s.** |
| Clock start | — | on first input | — | **On first input** (no objection). |
| Camp economy | stretch ranks | defer until replay is seen | stretch to 8 ranks | **Stretch, 2:1.** Every upgrade is maxed at about 5 min with 5,868 shards unspent, which leaves no reason to return on D1 (FACTS.md:6). |
| Late-loop damage | — | soften after loop 5 | soften | **Soften.** Loop 8 kills the hero in 5–9 s. |
| New boss attack | — | Tundra slow ring | Tundra + Caldera attacks | **Tundra slow ring only, if time is left (round 5).** Caldera deferred: risky. |
| Daily seed | yes | defer | (against: bosses are palette swaps) | **Deferred, 2:1.** No replay data yet. |
| Loop picker in Camp | — | — | yes | Deferred. It conflicts with the auto-advancing loop (results.ts:24-25) and needs design. |

## Rounds (one change per round, each tested and deployed, version bumped)
1. **1.1.0 Sealed gate and a clock that runs.**
   - The gate needs 12 first-spawn defeats on loop 1 (+2 per loop, capped at the map's first-spawn count). The HUD shows "Gate n/12".
   - The clock starts on the first input and keeps running in the village.
   - Time: +3 s per first-spawn kill, +2 s per reflected hit, crystals +3 s, 60 s cap.
2. **1.2.0 Draft at levels 2/4/6/8/10, blessings stack ranks.** Picks crossed in one XP burst are queued. The shrine stays.
3. **1.3.0 Custom results screen.** Show win or loss, time, kills and shards. Wait for the save before accepting input.
4. **1.4.0 Camp ranks 6–8 with steeper costs, softer damage after loop 5, a "next unlock" line.** sanitizeMeta clamps old saves.
5. **1.5.0 (if time) Tundra boss slow ring, with a telegraph.**

## Pass bars (measured by the verifier with bots and a scripted playthrough)
- The gate-rush bot cannot start the boss on loop 1.
- The hunt bot reaches the boss before the clock runs out. Active play is at least 2 minutes (guess) with at least 4 picks once round 2 lands.
- No console errors. en and zh-TW are complete. Old saves load.
- Human-only items stay unverified: real phone, Safari, fresh human testers, 30-s comprehension.

## Update 00:25: round 1b and the waves decision (after verify-1.md, r3-*.md)
The verifier showed loop 1 is 7–9 s of active play. 12 of the 17 monsters sit on the first screen, and the clock was pinned at the cap.
- **Round 1b (in 1.1.0):** +1.5 s per kill, boss HP x3, start panel fits, SEALED drawn on top.
- **Waves: all three agree** (r3-agy, r3-codex, lead). This overturns the round-2 "respawns don't count" decision. That rule was about farming fixed 8-second respawns, and waves are meant to be fought.
- **Numbers (merged):**
  - The 17 placed monsters stay.
  - Fixed respawns are replaced by waves from a telegraphed, rotating map edge: first wave at 10 s, then every 9 s, sizes 4,4,5,5,6,6,7…
  - At most 22 live enemies. Elites from wave 3.
  - Every kill counts toward the quota: 30 on loop 1, +4 per loop.
  - Spawns stop once the gate opens.
  - Clock: 30 s start, 45 s cap, +1 s per kill, crystals +3 s, reflected hit +2 s, a 20 s floor on boss entry.
  - Survivor-clone guard (agy): the gate pulls the player out of farming, the clock cap stops hoarding, and the boss and parry stay the climax.
- **New order:**
  1. 1.1.0 deploy.
  2. 1.2.0 waves.
  3. 1.3.0 picks and ranks (plan-2-3.md).
  4. 1.4.0 results (plan-2-3.md, fixes the Space skip).
  5. 1.5.0 polish: zh-TW leftovers, touch draft text, shrine label, camp label, portrait rotate prompt, first-win shard flood.

## Update 01:08: boss armor (round 3b, inside 1.3.0)
The boss lasted 4–7 s even at 4.5x HP, because hero damage outscales boss HP (verify-2.md Round 2b). Lead proposal (Q-R4.md), agy agrees (r4-agy.md).
Codex's round-2 view already put parry at the centre ("convert parries into boss time").
- **Armor:** the boss takes 35% damage while armored and full damage x2 while staggered (the existing stagger window). Boss HP goes back to x3 (960 on loop 1).
- **Stagger:** +50 per reflected fireball (Chrono Parry+ ranks keep their higher values), +10 per Dash-Cleave hit, so players who cannot parry still win, only slower (agy's guard).
- **Readability:** a visible armor shield while armored and a one-line hint on boss entry: "Reflect fireballs to break his armor!" (en and zh-TW).
- **Target:** a 15–25 s fight, with parries as the fastest way to win.
