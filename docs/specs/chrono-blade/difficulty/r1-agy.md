# Chrono Blade Difficulty Proposal (agy)

## 1. Concept
Player-chosen tiers establish five skill channels (**Chen 2007**) supporting autonomy and earned competence (**Ryan et al. 2006**), while bounded invisible DDA tunes pacing without exposing tweaks or negating skill (**Hunicke & Chapman 2004**). Rather than forcing a 50% win rate, tier bands and gentle streak mercy maximize engagement and retention (**Xue et al. 2017**). Higher tiers make minion chip, Forge/Anvil upgrades, and boss parrying mandatory so defeats teach clear mechanical gaps and feel close via P4 near-miss feedback (**Juul 2013**).

## 2. Five-Tier Parameter Table

|Tier (en/zh-TW)|Minion Atk/HP|Boss Atk/HP|Armor%/Stagger (Melee/Parry/Cap; 100=break)|Parry Req|Gate (+5/loop)|Clock Start/Kill|Spawn Cap/Rate|Mercy|Shards|Unlock|
|---|---|---|---|---|---|---|---|---|---|---|
|Easy 輕鬆|0.7x/0.8x|0.7x/0.75x|45%/4/65/35%|No|35 (cap55)|35s/+1.2s|16/0.85x|Full HP+streak|0.75x|Open|
|Beginner 新手|1.0x/1.0x|1.0x/1.0x|25%/2/55/30%|No|45 (cap65)|30s/+1.0s|20/1.0x|Full HP+streak|1.0x|Open|
|Normal 普通|1.45x/1.25x|1.3x/1.2x|15%/2/50/30%|Soft|60 (cap80)|28s/+0.8s|24/1.15x|HP<=35%+streak|1.35x|Open|
|Hard 困難|1.9x/1.55x|1.65x/1.45x|6%/0/50/28%|Yes|70 (cap90)|26s/+0.65s|26/1.25x|Light HP(1.12x CD)+streak|1.75x|Clear Normal|
|Demon Lord 魔王|2.4x/1.85x|2.0x/1.75x|2%/0/34/25%|Yes(3x)|80 (cap100)|24s/+0.5s|28/1.35x|Streak only|2.25x|Clear Hard|

## 3. In-Tier DDA
- **Triggers/sizes/bounds**: Per-tier streak `[-3,+3]` shifts enemy atk `±4%/step` (cap `±12%`), boss cooldown `∓5%/step` (cap `±15%`), and spawn aggression `±4%/step` (cap `±12%`). In-run: HP `<=35%` eases boss cooldown `1.35x` and melee `0.8x` (Easy–Normal; `1.12x` CD Hard; off Demon); clock `>40s` speeds fireballs `+35%` and trims cooldown `0.65x`; `noReflect >=8s` ramps melee `1.35x` and cooldown `0.75x`.
- **Unnoticed**: Adjusts only continuous floats within `±15%`—never crosses tiers, alters visible clocks/HP, or surfaces UI.
- **Anti-farming**: Only runs `>=15s` update streak; DDA never boosts shards/gold, and mercy reduces surplus time-bonus shards.

## 4. System Interactions
- **Boss clock**: Keeps visible `45+left` (cap 90); larger quotas and smaller kill bonuses trim banked surplus, making Hourglass meaningful.
- **Loop/Camp**: Tier multipliers stack on `combatStatsForLoop`, keeping P3 hit-count scaling and `>=30%` camp-rank speedup while requiring Forge/Anvil pads on Normal+.
- **Shards/Minion phase**: Shard mult scales `calculateRunShards` (Beginner ~188/win). Quotas 60–80 plus tapered kill bonuses stretch loop-1 overworld from 8–10s to 22–35s.

## 5. UI & 30-Second Comprehension
- Landscape 5-pill bar (`>=48px` touch targets) above Play with en/zh-TW labels, shard badge, one-line trait (`Parry required / 必學彈反`), and lock-condition hint on locked tiers.
- First run defaults to **Beginner** (`新手`) for retention; persists in sanitized `MetaSave.difficulty` (old saves default `'beginner'`).
- **In 30s**: Player sees tiers+shards (0–5s), feels minion damage and buys Forge/Anvil pads (5–22s), hits boss with `45+left` clock and parry feedback (22–30s).

## 6. Bot Verification & Risks
Test `hunt`, `noparry`, `nopad` (no Forge/Anvil), and `slow` bots across loops 1/3/6 (`streak=0,±3`), verifying P1 `<2s` dry spell on all tiers:

|Tier|Hunt Win|NoParry Win|NoPad Win|Gate(s)|Run(s)|HP Left (Win)|L1 Shards|
|---|---|---|---|---|---|---|---|
|Easy|>=95%|>=85%|>=85%|12–18|25–40|75–90%|~140|
|Beginner|>=90%|55–80%|>=75%|16–24|35–55|65–80%|~188|
|Normal|80–92%|20–50%|30–55%|22–32|45–70|50–70%|~255|
|Hard|65–82%|0%|<=15%|26–38|55–85|35–55%|~330|
|Demon Lord|40–65%|0%|0%|30–45|65–100|20–40%|~425|

**Risks**: (1) Low armor dmg making Hard/Demon bosses drag—cap fights `<55s`; (2) Casuals picking Normal first and churning—mitigate via Beginner default and P4 near-miss; (3) Streak DDA widening bot variance—test `streak=0` and `±3` separately.
