# Consensus spec: Chrono Blade difficulty system (version 1.8.0). Lead ruling, Claude t1v, 2026-12-18

Inputs:
- Round 1: r1-claude.md (t6n), r1-codex.md (t6p), r1-agy.md (t6q)
- Round 2: r2-*.md (cross-examination and revision)
- Principles: ../design-principles.md (P1–P4), which still apply in every tier.

## Agreed by all three (no ruling needed)
- **Five named tiers** chosen at run start: Easy / Beginner / Normal / Hard / Demon Lord, in zh 輕鬆 / 新手 / 普通 / 困難 / 魔王. Each tier is a fixed, honest rule set.
  - Reason: flow zones differ per player, so a chosen path supports autonomy (Chen; Ryan).
- **DDA works inside the tier, invisibly, and stays smaller than half the gap to the next tier.** It never refunds lost HP, never grants time, and never touches the shard payout (Hunicke; Xue).
- **Defaults and memory:** first run defaults to Beginner. The game remembers the last confirmed choice in a sanitized MetaSave field; old saves read as Beginner.
- **Hard and Demon:** "parry required" is enforced structurally, not by tuning. Every tier guarantees a reflectable fireball fan at least every 3.5 s outside stagger.
- **Pads:** on Normal and above, the pads must matter because minions hurt. Their value is bot-verified (nopad ablation). Buying them is never forced.
- **Unlocks:** Easy, Beginner and Normal are open. Hard unlocks after the first Normal boss win; Demon after the first Hard boss win.
- **Shards:** credited kills are capped at the quota. Leftover boss seconds pay less (0.5 per second, was 1.0). This undoes the 1.6.0 inflation.
- **Bot matrix:** hunt, noparry, nopad, slow, plus a new human-ish bot that reflects about 60 % of fans.

## Rulings on the disagreements

| # | Question | Ruling | Reason |
|---|---|---|---|
| 1 | Pads: a forced purchase to open the gate (Codex r1), or a verified need (Claude, agy) | **Verified need**, plus a one-time "pad affordable" hint on Normal+ | Codex conceded in r2. A toll proves nothing about combat value and breaks P1 pacing on touch. Competence must come from the pads actually mattering. |
| 2 | Gate quota (36–60, 32–70, 34–66) | **Claude r2 table** (below). The quotas are tunable constants. The binding target is the loop-1 gate-time band per tier. | All three r2 tables are within ±4 of each other. The real lever is HP × density, so the band is what gets verified, not a number. |
| 3 | DDA state: per-tier persisted step (Claude, agy r2), or a session-only 2-run bias (Codex) | **Persisted integer step ∈ [−2, +2] per tier**, applied at run start | 2:1. CrazyGames sessions are short, and a reload should not wipe relief the player earned. A 2-run bias also resets under alternating wins and losses (agy). |
| 4 | What counts toward DDA | A **loss** counts only if the run lasted ≥ 15 s **and** reached ≥ 25 % of the quota or the boss. A **dominant win** (≥ 50 % HP left) counts +1. A scraped win and a quit do not count. | This closes the "die at 16 s" sandbag (Claude r2 A.4; agy r2). |
| 5 | Easy shard multiplier (.90 / .75 / .60) | Starting values: **Easy .6, Beginner .85, Normal 1.0, Hard 1.4, Demon 1.8**. Binding rule: *expected shards per minute* for the hunt bot must not fall as the tier rises. | Claude r2 showed that every round-1 table paid Easy best per minute. |
| 6 | Hard boss: immune + 2 reflects (Codex), 6 % chip (agy r1), or lock lines (Claude) | **Hard = armor 0.10, plus lock lines at 66 % and 33 %**. Chip damage cannot cross a line until a stagger has happened since the last line. | Hard and Demon must be two distinct flow channels. agy's chip-only rule does not enforce parrying. |
| 7 | Hard/Demon stagger sources | **Only reflected fireballs build stagger** on Hard and Demon (melee, dash and lightning build 0). Lock lines get feedback: a floating "Armor sealed: reflect fireballs!" / 「護甲封印：反彈火球！」 when chip hits a line. | Without this, melee builds stagger and "parry required" is false (Codex r2 A.3). agy asked for clarity. |
| 8 | Demon boss | **Armor 0** (only staggered damage counts), 2 reflects per break (stagger 50), 30 % cap per window, the 3.5 s fan guarantee | Claude r2's clock budget: about 44 s for a perfect bot and about 65 s at 60 % accuracy, which fits 45–90 s. agy's 34-stagger Demon would take about 95 s for a human, over the cap (agy conceded). |
| 9 | In-run overworld DDA (slime lean, double heals on low HP) | **Rejected** | It creates a repeatable low-HP incentive (Codex r2 A.2). The 1.7.1 boss DDA stays, scaled by tier. |
| 10 | Post-run tier suggestions | **Deferred to the backlog** | The results screen is already full. The tier badge on the results is enough for 1.8.0. |

## Tier table (multipliers apply on top of the 1.7.1 loop stats)

| | Easy 輕鬆 | Beginner 新手 | Normal 普通 | Hard 困難 | Demon 魔王 |
|---|---|---|---|---|---|
| Minion atk / HP | 0.6 / 0.8 | 1.0 / 1.0 | 1.5 / 1.25 | 1.9 / 1.5 | 2.4 / 1.8 |
| Boss atk / HP | 0.6 / 0.7 | 1.0 / 1.0 | 1.25 / 1.1 | 1.45 / 1.25 | 1.75 / 1.4 |
| Boss unstaggered damage | 0.30 | 0.18 | 0.18 | 0.10 + lock lines | 0 |
| Stagger from melee/dash/lightning | yes | yes | yes | **no** | **no** |
| Parry required | no | no | no | **yes** | **yes** |
| Gate quota: loop 1 / per loop / cap | 32 / +3 / 44 | 38 / +4 / 54 | 44 / +4 / 60 | 50 / +5 / 70 | 56 / +5 / 76 |
| Start clock / kill bonus | 40 s / +1.2 | 35 s / +1.0 | 30 s / +0.8 | 28 s / +0.7 | 25 s / +0.6 |
| Wave size × / knight share | 0.8 / −50 % | 1.0 / 1× | 1.1 / +25 % | 1.2 / +25 % | 1.3 / +50 % |
| Boss HP mercy (≤ 35 % hero HP) | at ≤ 50 %, full | full (1.7.1) | full (1.7.1) | melee ×0.9 only | none |
| Shard multiplier | ×0.6 | ×0.85 | ×1.0 | ×1.4 | ×1.8 |
| Unlock | open | open | open | Normal win | Hard win |

Notes:
- Hourglass still adds +3 s per rank to the start clock (cap 45).
- The visible boss clock rule (45 + seconds left, cap 90) is the same in every tier.

## DDA step

| Per step (max ±2) | Change |
|---|---|
| Minion and boss atk | ±6 % |
| Wave size | ±5 % |
| Boss AI cooldown | ∓4 % |

At ±2 this is ±12 % / ±10 % / ∓8 %, under half of every tier gap.

## UI
- **Camp screen, above PLAY:** a row of 5 tier pills (≥ 56 px tall, tap or click). Keyboard: ←/→ moves, 1–5 picks. Each pill shows:
  - the localized name and skulls 0–4
  - "×N shards" / 「×N 魔晶」
  - a "Parry required / 必須彈反" tag on Hard and Demon
  - for a locked tier: a lock icon and its unlock condition
- **In the run:** a small tier badge on the HUD. A one-time "Forge ready! / 鍛造台可升級！" pop on Normal+ when a pad first becomes affordable.
- **Boss entry on Hard and Demon:** an extra notice line, "Reflect fireballs to break the armor — it is the only way!" / 「只有反彈火球能擊破護甲！」.
- **Results:** a tier badge next to the title.

## Verification bands
Hunt bot, loop 1, fresh camp; ≥ 5 runs per cell (paired seeds are not available in this harness, so this is a reported limit).

| Metric | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| hunt win % | 100 | ≥ 95 | 80–95 | 60–90 | 30–70 |
| human-ish (60 % reflect) win % | ≥ 95 | ≥ 85 | 60–90 | 35–70 | 10–45 |
| noparry win % | ≥ 85 | 50–90 | 20–60 | **0** | **0** |
| nopad win % (Normal+) | – | – | ≤ hunt − 15 points | ≤ hunt − 15 points | ≤ hunt − 15 points |
| loop-1 gate time, s | 18–28 | 22–32 | 25–38 | 28–42 | 30–45 |
| HP at boss entry (% of max) | ≥ 85 | ≥ 75 | 50–80 | 35–65 | 25–55 |
| expected shards per minute (hunt) | non-decreasing from Easy to Demon | | | | |

Other acceptance checks:
- P1 gap < 2 s in every tier.
- The DDA step moves correctly (unit tests and a scripted streak) and stays bounded.
- Old saves read as Beginner with step 0.
- Both dictionaries are complete.
- 0 console errors.

## Lead addendum after calibration (calib-1.8.0.md), 2026-12-18
Finding: HP at boss entry was 100 % in every tier, even on Demon (2.4× minion attack). The causes are the heal sources, not the
attack values: a level-up heals 25 % of max HP (7–9 level-ups per run), the village fountain heals to full every 6 s for free, an anvil
rank heals its HP gain, and the pads are cheap (6–8 of 8 ranks bought by about 20 s with gold left over). The gate also opened at
17–21 s against bands of 18–45 s. Ruling 11, within the agreed "Normal+ minion hits must hurt and pads must be needed":

| | Easy | Beginner | Normal | Hard | Demon |
|---|---|---|---|---|---|
| Level-up heal (% of max HP) | 25 | 25 | 10 | 0 | 0 |
| Fountain heal / cooldown | full / 6 s | full / 6 s | 50 % / 15 s | 30 % / 20 s | 20 % / 25 s |
| Pad cost multiplier | 0.8 | 1.0 | 1.5 | 2.0 | 2.5 |
| Gate quota loop 1 / per loop / cap | 42 / +4 / 58 | 58 / +5 / 78 | 70 / +6 / 94 | 86 / +7 / 114 | 98 / +8 / 130 |
| Shard multiplier | 0.6 | 0.85 | 1.0 | 1.4 | **2.4** (was 1.8; Demon shards/min fell below Hard) |

The quotas are "kills/s × band middle" from the calibration (column A). The anvil heal on purchase stays (it is paid for).

## Lead addendum 2 after check-1.8.0-r2.md, 2026-12-18
Ruling 12: the vampiric-edge blessing heal (6–10 % of max HP per kill) is scaled per tier like the other heals (ruling 11):
vampiricMult Easy 1, Beginner 1, Normal 0.4, Hard 0.25, Demon 0.25. With the blessing, HP at boss entry was 100 % on every tier;
without it the Normal/Hard bands were already met, and Demon was won 7/7 with it vs 0/3 without.
Ruling 13 (start grace): on Hard and Demon the no-pad bot died at 3.5–4.7 s, before gold or the DDA can help. During the first 10 active
seconds the minion attack multiplier is capped at 1.5. Retune: Beginner armor 0.12; Normal armor 0.08, gate 90/+6/116; Hard gate 112/+7/142.

## Lead addendum 3 after check-1.8.0-r3.md, 2026-12-18
Ruling 14: the vampiric kill heal grows with the quota, so the multiplier is sized to about half an HP bar per run at rank 1
(0.5 / (quota x 6 %)): Normal 0.09, Hard 0.075, Demon 0.065 (Easy and Beginner stay 1). Beginner boss atk 1.2 (no-parry won 10/10).
Start grace cap 1.5 -> 1.0 (Beginner parity; 1.5 did not reduce early deaths). Normal gate 92/+6/118 for margin.
Not adopted: counting deaths inside the grace window as DDA losses (it reopens the sandbag hole that ruling 4 closed).
