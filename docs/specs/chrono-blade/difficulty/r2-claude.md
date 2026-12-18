# R2: cross-examination and revision (claude)

## The fact I used: boss fireball cadence (PlayScene.ts:1831-1848)
- After a fan the boss rests 1.45 s; after a leap, 1.2 s.
- It picks the fan with a 55 % chance. The charge-up takes 0.45 s and the leap 0.72 s plus the slam.
- So a fan comes about every 3.6–4 s, which is roughly 22–25 fans in 90 s.
- A 50-stagger reflect therefore needs about 2 fans per break (about 8 s), and the stagger window adds 3 s.

## A. Challenges

### Codex
1. **The shard ladder pays Easy best per minute.** Using Codex's own table midpoints (shards per run / winning run length):
   - Easy: 110 / 43.5 s = 2.5 per second
   - Normal: 137 / 59.5 s = 2.3 per second
   - Hard: 152 / 70 s = 2.2 per second
   - Demon: 167 / 79 s = 2.1 per second

   That falls as the tier rises, before losses are even counted. Easy at .90× becomes the farm tier.
2. **"A forge and an anvil are required to open the gate" is a toll, not a need.** A player can buy both and then ignore them. The rule proves nothing about whether the pads matter in combat, and it makes the `nopad` metric unmeasurable without a bypass, which Codex admits. On touch it is also a forced detour mid-wave, which is exactly when P1 wants pressure.
3. **Hard (immune + 2 reflects per break) is not a separate flow channel from Demon.** The two differ only by the 30 % vs 26 % stagger cap and the multipliers. The first parry-mandatory tier jumps straight to the hardest boss rule, with no step where chip damage still helps.
4. **The DDA is coarse and slow.** Bias is ±1 after two completed runs, consumed and cleared, so a struggling player gets relief at most every third run, and it is only "one enemy per wave". That is likely below what anyone notices, which is fine, but also below what changes an outcome, so it cannot be verified as doing anything.

### agy
1. **Demon is infeasible on the clock.**
   - 34 stagger per reflect means 3 reflects per break. The 25 % cap means 4 breaks. That is 12 reflects, about 12 fans, about 46 s of fans plus 12 s of stagger windows, so about 58 s for a perfect bot.
   - A player who lands 60 % of reflects needs about 95 s, which is over the 90 s cap. It also contradicts agy's own "fights < 55 s" risk note.
2. **"Parry required" on Hard is not enforced.** With 6 % unstaggered damage and DDA mercy at low HP, a patient no-parry player can chip the boss down. The "0 %" no-parry target is a hope, not a structural fact.
3. **The shard ladder: expected value falls with tier.** Take win rate into account, using agy's own table: Easy 140 × .95 / 32.5 s ≈ 4.1 per second, against Demon 425 × .52 / 82.5 s ≈ 2.7 per second. Easy (.75) also beats Beginner per second (4.3 vs 4.2) even on wins only.
4. **The streak can be sandbagged cheaply.** Any run of 15 s or more counts. Three deaths at 16 s (48 s in total) buy −12 % enemy attack. agy also does not say where the streak is stored.
5. **The 30-second claim of buying pads at 5–22 s is unchecked.** Nobody has verified that 16–18 gold arrives that early at 1.45× minion HP.

## B. Concessions (taken)
- From Codex:
  - **Reflectable shots at least every 3.5 active seconds outside stagger.** This fixes my own Demon feasibility risk.
  - Credited kills capped at the quota.
  - A loss counts only after 25 % gate progress or reaching the boss.
  - A "Parry required / 必須反彈火球" tag on the card, and a dash-to-reflect hint at boss entry.
  - ≥30 paired seeds, and loop 10 in the matrix.
  - The fresh-camp vs expected-camp split.
- From agy:
  - Discrete DDA steps, which are simpler to test than my continuous `p`.
  - A test matrix at `streak = 0` and `±max`.
  - 48 px is acceptable as the minimum touch target; I still prefer 56.
- From both: my gate bands (40–60 s on Normal) were too long. The 25–40 s range they propose is closer to arcade pacing.

## C. Revised proposal (delta to r1-claude.md)
**Tier table:**
- **Quota (loop 1, +per loop, cap):**
  - Easy 32 / +3 / 44
  - Beginner 38 / +4 / 54
  - Normal 44 / +4 / 60
  - Hard 50 / +5 / 70
  - Demon 56 / +5 / 76
- **Hard boss:** armor 0.10 with lock lines at 66 % and 33 % (unchanged). Chip helps, but you cannot cross a line without a break.
- **Demon boss:**
  - Armor 0: only staggered damage counts.
  - 2 reflects per break, cap 30 %, so 4 breaks.
  - The 3.5 s reflectable-shot guarantee applies.
  - Time budget: about 4 × (8 + 3) = 44 s for a perfect bot, about 65 s at 60 % accuracy. That fits 45–90.
- **Shard multiplier:** a starting value only (Easy .6, Beginner .8, Normal 1.0, Hard 1.4, Demon 1.8). The binding rule is in §D2.

**DDA:**
- **State:** a persisted integer `step ∈ [−2, +2]` per tier in MetaSave, sanitized, with a missing value read as 0.
- **What moves it:** a counted loss moves it by −1 and a dominant win (≥50 % HP left) by +1; a scraped win leaves it alone.
- **Size per step:**
  - Enemy attack ±6 %
  - Density ±5 %
  - Boss cooldown ∓4 %

  The maximum is still under half a tier gap.
- **Why persist it:** CrazyGames sessions are short, and a reload should not wipe relief the player earned.

**UI:**
- Card height ≥56 px.
- The parry tag on Hard and Demon.
- On Normal+, an arrow points to a pad once it is affordable. This is a prompt, not a gate.

**Verification:**
- **New binding metric:** *expected shards per minute*, which is (win% × shards on a win + loss% × shards on a loss) / mean run length, for the human-ish bot at expected camp ranks. It must not decrease from one tier to the next.
- **Gate time, loop 1 (s):**
  - Easy 18–28
  - Beginner 22–32
  - Normal 25–38
  - Hard 28–42
  - Demon 30–45
- **Demon fight time:** the p90 for the human-ish bot must be under 80 s.

## D. Open disagreements for the lead
1. **Pads: forced purchase (Codex) or verified need (claude/agy)?**
   - Ruling: verified need, plus the affordable-pad prompt.
   - The binding targets are the `nopad` win rates: Normal ≤50 %, Hard ≤10 %, Demon 0 %.
   - Reason: the competence (Ryan) has to come from the pads actually mattering, not from a checkbox, and a toll breaks P1 pacing.
2. **Shard multipliers: .90, .75 or .60 for Easy?**
   - Ruling: none of the three is right as a constant. Adopt the expected shards per minute rule from §C, with Easy ≤ .7 as a ceiling, and tune the other values until expected shards per minute never falls as the tier rises.
   - All three round-1 tables, Codex's and agy's at least, fail that rule on their own numbers.
3. **The Hard and Demon boss rules: immune, 2 % chip, or lock lines plus zero chip?**
   - Ruling:
     - Hard = lock lines (chip helps, breaks are required).
     - Demon = zero chip, 2 reflects per break, cap 30 %, with the 3.5 s shot guarantee.
   - Reason: this gives two distinct flow channels and makes "no parry = no win" structural.
   - It rejects agy's 34-stagger Demon (over the clock for humans) and Codex's immune Hard (no step between Normal and Demon).
