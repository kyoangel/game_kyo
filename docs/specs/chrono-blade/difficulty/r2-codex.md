# Chrono Blade difficulty · Round 2 · Codex

## A. Challenges

### Claude

1. Normal’s 1.20× boss ATK under maximum pressure becomes 1.344×, above Hard’s 1.232× under maximum relief. That contradicts the half-gap claim. Meanwhile Easy’s revive and Normal’s jump from .85× to 1.50× minion ATK risk a sharp break between Chen’s skill channels. Five seeds yield 20-point win-rate steps, too coarse for the proposed bands.
2. A player can fight past 20 s, then deliberately die. The existing formula pays for kills, levels and boss damage on losses, so the eight-shard floor provides no protection. Persisting pressure per tier also lets losses on cheap loops subsidize later runs on harder loops. Doubling heal drops creates a repeatable low-HP incentive.
3. Hard’s lock lines require a **reflected** stagger. Ordinary hits currently build stagger, and nominal zero armor damage still deals at least one per hit. Demon needs four windows at best. Random fan selection provides no deadline for them, and 90 s is the clock ceiling. Test at 45 s with touch misses and skipped openings.
4. Five cards with traits, shard values and locks compete with Start on a short landscape screen. At the 40–60 s Normal gate target, a new player may reach 30 s without knowing the pads matter unless the affordability cue comes early.

### agy

1. Normal’s quota of 60 in 28 starting seconds leaves a half-speed player exposed to a timeout spiral. A live cap of 24 and 1.15× spawn rate guarantee neither three nearby foes nor 22–32 s to gate. Measure nearby density and gate time separately at both attack rates. The promised boss encounter by 30 s conflicts with the tier's own gate bands.
2. Fifteen seconds qualifies a thrown run for relief. Streak, surplus and no-reflect factors multiply to roughly .41× cooldown before any clamp, outside the stated adjustment range. Faster projectiles and a sharp tempo shift can be felt on touch. Mercy-dependent time payouts can also punish close wins.
3. Six and two percent chip leave a damage path with zero parries unless a separate damage lock exists. Three reflections per break × four perfect windows means 12 landed reflects before misses or lost openings. Replay actual volley timing at the minimum entry clock. Test forge and anvil separately since a combined no-pad run cannot show both purchases matter.
4. Easy’s ~140 shards per win in 25–40 s implies ~210–336/min before losses or menus. Per-win payouts cannot establish progression incentives. Specify seeds, outcome denominators and wall-clock throughput.

## B. Concessions

Take Claude’s imperfect-parry bot and optional tier-change suggestion. Take agy’s explicit shop ablation and concise tier traits. Both proposals make a better case for earning the value of pads through combat than for my purchase lock.

## C. Revised delta

| Tier | Quota at loop 1 / cap | Shards |
|---|---:|---:|
| Easy | 36 / 52 | .75× |
| Beginner | 42 / 58 | 1× |
| Normal | 48 / 64 | 1.20× |
| Hard | 54 / 70 | 1.40× |
| Demon Lord | 60 / 76 | 1.65× |

Keep +4 quota per loop and the R1 clocks. Open on quota alone. Make both first ranks affordable together by ~60% quota. Give the selected difficulty one trait line, show pad affordability during combat, and teach reflections interactively on Hard+ with a safe first volley and readable shield/crack feedback.

Keep two-result bias, session-only and scoped to tier and loop. Count active losses meeting R1 progress criteria. Quits clear it. Consume on next attempt. Apply mercy only to future waves or melee recovery, with a neutral band between triggers. Schedule telegraphed fan opportunities independently. Hard+ takes zero damage outside stagger across all sources, with one credited reflect per volley and two per break.

Keep paired seeds and report gate median among entrants plus gate reach rate, total duration over all attempts, HP on wins, and shards/minute including retries. Compare both-pad, forge-only, anvil-only and neither at matched camp ranks. Require each missing pad to cost ≥15 win-rate points on Normal+. Measure zero-parry immunity deterministically and replay a 60%-reflect policy at 45 s entry, logging missed volleys, breaks and damage per window.

## D. Lead rulings

1. **Minion pacing and pads.** Use 36–60 with modest loop growth and purchase ablation. Raise quotas only if measured pacing falls short while P1 holds.
2. **Adaptation and farming.** Use short-lived bias over persistent pressure or ±3 streak. Start Easy at .75× and retune if it leads competent shards/minute or deliberate-loss routes beat honest play.
3. **Boss armor.** Use true immunity with two reflections per break over chip or three-reflect windows. Require a passing touch timing replay before shipping.
