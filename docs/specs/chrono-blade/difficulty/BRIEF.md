# Debate brief: Chrono Blade difficulty system. Lead: Claude t1v, 2026-12-18. Read this, then write your file.
Game: Chrono Blade, a top-down Phaser action game for CrazyGames (casual web players, landscape, desktop + touch, en + zh-TW).
Repo /Users/kyolai/Projects/Personal/game-factory, source games/chrono-blade/src (sim.ts = rules, PlayScene.ts = scene).
Live: 1.7.1. Read docs/specs/chrono-blade/design-principles.md (P1 flow, P2 DDA invisible + visible rules, P3 competence, P4 near-miss).
Read-only for everyone in rounds 1–2: do not edit any source.

## The user's verdict after playing 1.6.0 (13:44)
Too easy: getting touched by minions does not matter, you never need the attack/defense pads, the boss is beaten by casual
parrying, it gets boring. The user proposes a start-of-run difficulty choice (Easy / Beginner / Normal / Hard / Demon Lord,
輕鬆 / 新手 / 普通 / 困難 / 魔王), then DDA inside the chosen band. An earlier short suggestion was judged not deep enough.

## Hard requirements for the final spec (from the task)
- Difficulty chosen at run start, remembers the last choice, bilingual, touch-friendly.
- 5 tiers: a parameter table; reward multiplier per tier.
- DDA inside the tier: losing streak eases, winning streak presses; the size of the change is invisible.
- Normal and above: minion hits must hurt, and in-run attack/defense upgrades (forge/anvil pads) must be needed.
- Higher tiers: boss parry is mandatory (a no-parry player cannot win).
- Interaction with the boss clock (visible rule: 45 + seconds left, cap 90), loop stat growth, camp upgrades, shards.
- A casual CrazyGames player must understand it within 30 s; consider retention.
- Must be verifiable by bots: win rate, run length, HP left, shards per run, gate time, per tier.

## Facts (1.7.1, numbers from sim.ts and the bot reports in docs/specs/chrono-blade/1.6.0 and 1.7.0)
- Hero: 100 HP + 12/level (+20 per camp vitality rank), dash i-frames, cleave auto-attack. 0.55 s invulnerability after a hit.
  Damage taken = enemy atk x (1 - armorTier x 0.06, cap 0.45).
- Minions per loop (HP / atk): loop 1 slime 22/7, goblin 42/11, knight 78/16; loop 10 67/20, 128/31, 238/46.
  Boss loop 1: 960 HP, atk 16; armor takes 18 % damage, reflected fireballs build stagger (50 each, 100 = stagger, 2x damage,
  30 % max-HP cap per stagger window). Boss fights last 11–25 s for the parry bot on every loop.
- Gate quota: 40 kills (+5/loop, cap 60); kills give +1 s (overworld clock cap 45). The 1.7 spawn director makes the bot open the gate
  at 8–10 s on loop 1 (13–17 s on loop 10); a whole bot run lasts 20–35 s. The minion phase is now too short (open issue).
- In-run pads: forge atk +5/+7/+10/+14, anvil HP +22/+32/+45/+65 and +6 % damage reduction per tier, bought with run gold.
- Camp (meta, shards): hourglass, whetstone, vitality, greed, swiftness, 5 ranks each, costs 40/75/120/180/260.
  Shards per win ~ (kills*0.75 + level*5 + bossDmg*20 + 15 + timeLeft) x greed x loop multiplier; ~188 on a loop-1 win.
- Boss DDA in 1.7.1 (invisible): no reflect for 8 s -> boss faster (cooldown x0.75) and melee x1.35; high clock -> fireballs up to
  1.35x faster; hero HP <= 35 % -> boss slower, melee x0.8.
- Bot data (hunt = parries, noparry = never reflects, loops 1/3/6): hunt wins 15/15 losing ~30 % HP; noparry wins 15/24.
  Minion phase: the bot rarely drops below 80 % HP on loop 1. Blessing picks: 4–6 per run.
- Save: MetaSave in localStorage key gk:chrono-blade:v1:chronoBlade:meta; sanitizeMeta drops unknown keys, so a remembered
  difficulty needs a new sanitized field (old saves must load unchanged in meaning).

## Literature you must use (cite the idea, not page numbers)
Chen 2007 (flow zone differs per player; player-chosen difficulty paths vs automatic adjustment), Hunicke & Chapman 2004
(unnoticed DDA, inventory/HP-based interventions), Xue et al. 2017 (DDA tuned to engagement/retention, not to 50 % win),
Ryan et al. 2006 (competence, autonomy), Juul 2013 + near-miss (failure that teaches, a loss that feels close).
