# R1 proposal: Chrono Blade difficulty (claude)

## 1. Concept
The player picks one of five named tiers at run start; each tier is a fixed, honest rule set (enemy numbers, gate quota, clock, and on Hard+ a structural boss rule that only parries can beat), because Chen shows flow zones differ per player and a chosen path gives autonomy (Ryan) that automatic adjustment alone cannot. Inside a tier, a hidden pressure value `p` nudges numbers by at most half the gap to the next tier, driven by real streaks and HP (Hunicke: small, unnoticed, inventory/HP-style interventions), tuned for "keeps playing" rather than 50 % wins (Xue). Losses stay readable and close (Juul, near-miss): DDA never undoes earned progress, and a suggestion to move tier is offered, never forced.

## 2. Tier table (multipliers on 1.7.1 loop stats)
| | Easy 輕鬆 | Beginner 新手 | Normal 普通 | Hard 困難 | Demon Lord 魔王 |
|---|---|---|---|---|---|
| Minion atk / HP | 0.6 / 0.8 | 0.85 / 0.9 | 1.5 / 1.25 | 2.0 / 1.5 | 2.6 / 1.8 |
| Boss atk / HP | 0.6 / 0.7 | 0.8 / 0.85 | 1.2 / 1.1 | 1.4 / 1.25 | 1.7 / 1.4 |
| Boss armor (unstaggered dmg) | 0.30 | 0.22 | 0.18 (today) | 0.10 + **lock lines** at 66 % / 33 %: chip damage cannot cross a line until a stagger since the last line | **0**: only staggered damage counts (30 % cap → ≥4 staggers) |
| Parry required? | no | no | no (no-parry 20–60 % win) | **yes** | **yes** |
| Gate quota (loop 1, +/loop, cap) | 32 (+4, 48) | 40 (+5, 60) | 50 (+6, 70) | 60 (+6, 80) | 70 (+7, 90) |
| Start clock / kill bonus | 40 / +1.5 | 35 / +1 | 30 / +1 | 30 / +0.75 | 25 / +0.75 |
| Spawn density (wave size, knight share) | 0.8x, −50 % | 0.9x, −25 % | 1.0x | 1.15x, +25 % | 1.3x, +50 % |
| Mercy rules | one revive at 50 % HP; boss HP-mercy at 50 % | boss HP-mercy at 40 % | today (35 %) | HP-mercy x0.9 melee only | none beyond `p` |
| Shard multiplier | x0.6 | x0.8 | x1.0 | x1.4 | x1.8 |
| Unlock | open | open | open | first Normal boss win | first Hard boss win |

Hourglass adds +3 s on top of the start clock (cap 45) in every tier. Normal+ hits hurt: loop-1 goblin 11 → 17, knight 16 → 24 against 100 HP. A bot that never buys pads is expected to fail, as section 6 checks.

## 3. In-tier DDA
- **State:** `p ∈ [−1, +1]` per tier, stored in MetaSave and sanitized.
- **Across runs:** a real loss moves `p` by −0.25 (−0.15 if the boss was under 10 %). A win with ≥50 % HP left moves it by +0.2; a scraped win moves it by 0. Quitting before the first wave, or a death in the first 20 s, does not count.
- **Effect size:** minion/boss atk ×(1 + 0.12p), density ×(1 + 0.10p), boss cooldown ×(1 − 0.08p). This is under half of every tier gap, so `p` never turns one tier into another.
- **Within a run (Hunicke):**
  - Hero HP < 30 % in the overworld: the next two waves lean slime and the heal-drop chance doubles.
  - 15 s without being hit: the next wave gets one extra knight.
  - The boss DDA from 1.7.1 stays.
- **Stays unnoticed:** changes land only at run start, at wave boundaries and at boss entry, never mid-attack. They are never shown, and they never refund or remove HP already lost (P2).
- **Cannot be farmed:**
  - The shard multiplier depends on the tier only, and a thrown run pays the 8-shard floor at best. Sandbagging just lowers your own income.
  - `p` never touches the structural rules (lock lines, zero chip, parry requirement), so no streak makes Hard winnable without parrying.

## 4. Interactions
- **Boss clock:** the visible rule stays (45 + left, cap 90). Tiers change what you bring in through the start clock and kill bonus, not the rule. The time-surplus pressure stays.
  - Demon check: four staggers in ≤90 s needs enough fireballs. Verify the fireball count per 90 s before shipping (risk below).
- **Loop growth:** tier multipliers are constant ratios on `combatStatsForLoop`, so the P3 "hits to kill ≤ loop-1 + 1" check holds per tier. `balance-table.ts` gets a tier column.
- **Camp upgrades:** shared across tiers. Rank 5 vs rank 0 must still be ≥30 % faster at every tier. On Hard+, camp alone is not enough: the forge/anvil pads are needed (bot-verified).
- **Shards:** the multiplier applies after greed and loop. Guard: shards per minute (not per run) must rise with the tier for a competent bot, so Easy is never the best grind.
- **Short minion phase:** the higher quotas, the lower kill bonus and the bigger HP multipliers on Normal+ push the gate time to the bands in §6. Easy stays short on purpose.

## 5. UI
- **Where:** a row of five large cards (≥72 px tall, full-width tap targets) on the existing start/camp screen, above Start.
- **Each card:** skull icons 0–4, a localized name (en or zh-TW), one line ("Enemies hit hard. Upgrade at the forge."), and "x1.4 shards". A locked card shows a lock and its unlock condition.
- **Remembered:** stored as a new `difficulty` field in MetaSave. `sanitizeMeta` sets an unknown or missing value to `beginner`, which is closest to 1.7.1's actual difficulty, so old saves keep their meaning.
- **First-ever run:** defaults to Beginner, with Normal one tap away.
- **During and after the run:** the HUD corner and the results screen show the tier badge. After two straight wins with ≥60 % HP left, the results suggest "Try Hard? x1.4 shards" (autonomy: a suggestion, never an automatic switch). After three straight losses they suggest a lower tier, worded gently.
- **What a casual player sees in 30 s:** five cards with the skull count, one highlighted, "more skulls = more shards", then Start. They need no reading beyond the name.

## 6. Bot verification (≥5 runs per tier × loops 1/3/6)
Bots: hunt (parry), noparry, nopad (never buys pads), slow (P1), and a new **human-ish parry bot** that reflects 60 % of the time.

| Metric | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win % | 100 | ≥95 | 80–95 | 60–85 | 30–60 |
| human-ish win % | ≥95 | ≥85 | 60–85 | 35–65 | 10–35 |
| noparry win % | ≥85 | 50–85 | 20–60 | 0 | 0 |
| nopad win % | — | — | ≤50 | ≤10 | 0 |
| gate time, loop 1 (s) | 20–35 | 30–45 | 40–60 | 50–75 | 55–85 |
| HP at boss entry | ≥85 % | ≥75 % | 50–75 % | 35–60 % | 25–50 % |
| shards/min (hunt) | rising across tiers, Demon ≥1.3x Normal | | | | |

DDA test:
- Inject a scripted streak: after 3 losses, win % rises; after 3 dominant wins, HP lost rises.
- `p` stays bounded and never turns one tier into another.
- P1 to P4 are re-run per tier.

**Risks:**
1. The Normal jump (x1.5 atk) could cost casual retention. Mitigations: Beginner as the default and the soft suggestions.
2. Lock lines and zero chip can feel unfair unless the armor's state is readable (grey chip numbers, a crack on stagger).
3. Demon may be structurally impossible if fireballs are too rare in 90 s.
4. The perfect-parry bot overstates human win rates; the human-ish bot exists for this.
5. Shard inflation at Demon × loop multiplier. Watch the shards-per-minute band.
6. Save migration: the new field must round-trip through `sanitizeMeta`.
