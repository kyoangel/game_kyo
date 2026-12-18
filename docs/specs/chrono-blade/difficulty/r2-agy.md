# Round 2 Cross-Examination & Revision (agy)

## A. Challenges

### To Claude (`r1-claude.md`)
1. **Hard lock lines (66%/33%) hurt clarity**: 10% chip plus hidden HP gates confuses touch players when damage stops. Pure `0%` armor immunity enforces parrying cleanly without new HUD rules.
2. **Easy 0.6× / Beginner 0.8× slows retention; `p` allows AFK sandbagging**: Nerfing Beginner below `1.0×` delays unlocks (Xue). Filtering only `<20s` deaths lets players AFK-die at 21s to drop `p`; mid-run slime swaps + 2× heals stack outside `p`.
3. **Long quotas (50–70, `+6/+7`/loop) and `72px` cards strain mobile**: 55–85s Demon gates push casual runs past 2 min, and `72px` cards crowd landscape viewports. Demon's 4 staggers also lack a fireball pity timer (`PlayScene.ts` uses pure 55% RNG).

### To Codex (`r1-codex.md`)
1. **Mandatory Forge+Anvil gate lock breaks autonomy (Ryan)**: Forcing purchases as a gate toll adds backtracking friction. Lethal Normal+ minions—verified by `nopad` failure—make pads organically needed.
2. **Easy `0.90×` shards invites low-tier farming**: With narrow scaling (`0.90×–1.65×`), Easy's fast safe runs beat Hard/Demon in shards/min.
3. **One-shot 2-run bias is brittle; capping blessings breaks P2**: Clearing bias after one run (same tier+loop) disables DDA under alternating W/L. Silently enforcing 2 reflects/break despite `fireball-parry` invalidates a visible choice.

## B. Concessions
- **From Codex**: Guarantee reflectable fans every `≤3.5s` outside stagger; adopt `0%` armor immunity + 2 reflects/break on Hard/Demon (dropping my 2% chip and 3-reflect Demon rule); cap kill-shards at quota and audit shards/min.
- **From Claude**: Add 60%-parry `human-ish` bot; add optional post-run tier nudges (2 dominant wins / 3 losses); trim Demon quota.

## C. Compact Delta to `r1-agy.md`
- **Tier table**: Quotas `34/42/52/60/66` (`+5/loop`, cap `+20`). Hard/Demon: `0%` armor dmg, `0` melee stagger, 2 reflects/break (`fireball-parry` explicitly boosts reach/dmg), `30%/25%` cap, `≤3.5s` fan floor. Shards: `0.75×/1.0×/1.3×/1.65×/2.0×`, kill shards capped at quota.
- **DDA**: Replace `[-3,+3]` streak with per-tier `p ∈ [-1,+1]` in `MetaSave` (`-0.3` loss, `-0.15` `<10%` near-miss, `+0.25` win `≥50%` HP), gated by `≥15s` AND `≥25%` quota; same `±12%/±15%` caps at wave/boss boundaries.
- **UI**: Keep `48px` pill row; add post-run tier nudge and boss-entry dash-to-reflect prompt (en/zh-TW).
- **Verification**: Add `human-ish` (60% parry) bot and rising `shards/min` gate across tiers.

## D. Three Open Disagreements for Lead Ruling
1. **Pad requirement (gate toll vs combat need)**: Rule **combat-verified (`nopad` ≤50% Normal, ≤10% Hard, 0% Demon)** + affordable first pad by ~60% quota.
2. **Gate quotas (36–60 vs 32–70 vs 34–66)**: Rule **34–66 (`+5/loop`)**—extends loop-1 overworld to 22–38s without 2-minute mobile runs.
3. **DDA state, Easy shards & Demon armor**: Rule **persistent `p` (gated by `≥15s` + `25%` quota)**, **Easy `0.75×` / Beginner `1.0×`** (verified by rising shards/min), and **0% Demon armor + 2 reflects/break + `≤3.5s` fan guarantee**.
