# Chrono Blade difficulty · Round 1 · Codex

## Concept

Choose a challenge band at run start so players can find their own flow zone and exercise autonomy, then show concrete signs of mastery to support competence ([Chen, 2007](https://www.ccs.neu.edu/home/lieber/courses/cs4500/sp09/resources/p31-chen-flow-in-games.pdf), [Ryan et al., 2006](https://doi.org/10.1007/s11031-006-9051-8)).
Quietly tune future enemy pressure using performance, HP and time, and judge tuning by voluntary retries and return play across skill groups ([Hunicke & Chapman, 2004](https://users.cs.northwestern.edu/~hunicke/pubs/Hamlet.pdf), [Xue et al., 2017](https://archives.iw3c2.org/www2017/proceedings/companion/p465.pdf)).
Make failure teach through actual boss HP or kills to gate, with distinct defeat and timeout messages and “so close” below 10% boss HP ([Juul, 2013](https://mitpress.mit.edu/9780262529952/the-art-of-failure/), [Clark et al., 2009](https://pubmed.ncbi.nlm.nih.gov/19217383/)).

## Tier parameters

Multipliers apply after loop scaling. Armor is damage taken outside stagger. Staggers last 3 s at 2× damage. Density targets count live enemies within 450 px.

| Tier | Minion ATK/HP | Boss ATK/HP | Armor / stagger | Parry required | Loop-1 quota | Start / kill | Density | Mercy HP / max cooldown increase | Shards | Unlock |
|---|---|---|---|---|---:|---|---|---|---:|---|
| Easy / 輕鬆 | .80/.85 | .75/.80 | 60%, all hits build, 35% cap | No | 36 | 36 s / +.80 s | 3–4 | 45% / 15% | .90× | Initial |
| Beginner / 新手 | 1.05/.95 | .95/.95 | 40%, all hits build, 30% cap | No | 42 | 34 s / +.70 s | 3–5 | 40% / 12% | 1× | Initial |
| Normal / 普通 | 1.55/1.10 | 1.15/1.05 | 22%, all hits build, 30% cap | No | 48 | 32 s / +.60 s | 4–6 | 35% / 10% | 1.20× | Initial |
| Hard / 困難 | 1.85/1.25 | 1.35/1.15 | Immune, reflected hits build, 30% cap | Yes | 54 | 31 s / +.55 s | 5–7 | 30% / 8% | 1.40× | Normal win |
| Demon Lord / 魔王 | 2.15/1.40 | 1.60/1.25 | Immune, reflected hits build, 26% cap | Yes | 60 | 30 s / +.50 s | 5–8 | 25% / 5% | 1.65× | Hard win |

Both mandatory tiers require two landed reflections per break, including with blessings. Apply immunity and max-HP caps to every damage source. Offer reflectable shots at least every 3.5 active seconds outside stagger.

## In-tier DDA

Two consecutive completed wins or losses at the same tier and loop set a +1 or −1 bias for the next attempt. Consume it at start and clear the streak. Aborts clear streaks. Count losses only after 12 active combat seconds and 25% gate progress. 

At wave boundaries, low HP (table threshold) or clock ≤12 s overrides bias toward relief. HP ≥75% and clock ≥28 s permit positive bias. Adjust next wave by one enemy inside density bounds. In boss, apply at most the table’s mercy increase to the next melee cooldown, including under low time. Positive bias with HP ≥75%, clock ≥55 s and two landed reflections shortens melee cooldown 8%. Base timing resumes when conditions clear. Keep telegraphs, damage, projectiles already fired, and visible rules stable. No adaptive payouts, free heals or extra time grants. Bias cannot stack, and relief cannot generate extra reward-bearing kills.

## Progression and pacing

Show boss entry clock as min(90, 45 + remaining seconds). Keep +2 s per parry. Add +4 quota per loop, capped at +16. Pace replenishment to density bands and retain the kill-speed response, with nearby reinforcements and <2 s gaps. Tune for a first affordable pad by ~60% quota. Normal+ requires one forge and one anvil purchase to open the gate. Price both first ranks within guaranteed quota gold. Camp stats retain their bonuses, with Hourglass adding 3 s/rank up to 45. Flatten late enemy HP growth if slime/goblin hits-to-kill exceed loop-1 +1 at expected ranks.

Scale existing shards by tier after Greed and loop bonuses. Cap credited kills at quota and pay 0.5 shards per leftover boss second. Audit shards/minute across tiers, deliberate losses and delayed gate entry.

## UI

Preselect Beginner on fresh and legacy saves, then remember the last confirmed choice in a sanitized save field. Use full-row 48 px touch targets, one Start button and visible unlock criteria. Show shard multiplier and “Parry required / 必須反彈火球” where applicable. Within 30 s the player can choose, fight, see kills-to-gate and follow an affordable pad prompt. At boss entry teach dash-to-reflect in both locales. Results show parries, breaks and longest no-hit streak.

## Bot acceptance and risks

Run ≥30 paired seeds per tier on loops 1/3/6/10 with hunt, no-parry and half-speed bots, fresh and expected camp ranks. Loop-1 first-pass targets with pads where required:

| Tier | Hunt / no-parry win % | Gate / winning run s | HP left on wins | Shards/run |
|---|---|---|---|---|
| Easy | 90–100 / 65–80 | 18–26 / 32–55 | 55–85% | 85–135 |
| Beginner | 85–98 / 45–70 | 20–30 / 37–65 | 40–75% | 90–150 |
| Normal | 80–92 / 20–45 | 24–34 / 44–75 | 25–60% | 100–175 |
| Hard | 65–85 / 0 | 27–38 / 52–88 | 15–50% | 110–195 |
| Demon Lord | 45–70 / 0 | 30–42 / 58–100 | 8–40% | 115–220 |

Check slow/hunt density ratio .6–1.4, ≥25% hunt boss-phase HP lost on Normal+, and ≥30% faster kills at camp rank 5 versus 0. Test pad value with paired purchase ablations bypassing the gate check. Main risks are touch parry reliability, pad friction and shard farming. Compare touch retries and first-pad completion in playtests.
