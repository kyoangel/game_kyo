# Bosses and Stages for a Drag-Only Dodge Game: Competitor Research

Date: 2026-12-01. Scope: Neon Rush (games/dodge-drop). Question: how do successful games stop endless runs
going stale and make death/retry feel worthwhile, and could bosses plus stages help?
Evidence tags: [V] = fetched/searched this session, URL given. [K] = author knowledge, NOT verified this
session (treat as hypothesis). Do not duplicate: research-arcade-dodge.md (Super Hexagon, Duet, Smash Hit,
Alto, Crossy Road, Downwell basics), research-meta-progression.md, research-survivor-like.md.

Caveat up front: web search this session was thin. No postmortems or GDC transcripts were found that
quantify retention for boss/stage structures. Most evidence below is wiki/review level. Nothing here is a
measured retention number for a dodge-only game.

## 1. Sources

| Game / topic | URL | What it shows | Strength |
|---|---|---|---|
| Just Shapes & Beats (JSB) | https://en.wikipedia.org/wiki/Just_Shapes_%26_Beats | Player only dodges (no attack). Levels = one music track each; attacks timed to beat. Normal levels: 3 hits, checkpoint appears and you survive to it. Boss tracks: harder, NO checkpoints, 6 hits, rewind to start. Metacritic 83 (Switch); reviewers praise simplicity | Reference (Wikipedia) |
| JSB (lives/retry) | https://wegotthiscovered.com/?p=713196 ; https://tvtropes.org/pmwiki/pmwiki.php/YMMV/JustShapesAndBeats | Review says 3 lives per stage, game over returns to world map; wiki says boss levels get more HP to compensate for no checkpoints. Sources partly conflict on numbers | Review + community wiki |
| JSB retry changes | https://www.pressreader.com/australia/edge/20190620/282389810993657 | Edge notes a 2019 update added faster retry plus extra levels (snippet only; unverified detail) | Weak |
| Shmup boss design | https://gamedeveloper.com/design/video-game-boss-design-for-shmups | Boss health bar split into sections = one attack pattern each; fight should escalate; vary the dodging approach not just the bullets; boss should be a "final exam" of what the level taught (Ikaruga example); first boss beatable by anyone trying; mid-bosses never longer than final | Designer essay (2010), opinion |
| Super Hexagon | https://en.wikipedia.org/wiki/Super_Hexagon ; https://www.giantbomb.com/games/3030-39686/ ; https://www.engadget.com/2012/09/21/terry-cavanagh-goes-inside-super-hexagon/ | Three named tiers (Hexagon/Hexagoner/Hexagonest) plus Hyper versions unlocked by surviving 60 s; a hidden "The End" stage after 60 s of Hyper Hexagonest. Colour/speed/pattern changes mark progression. Began as one-day jam prototype | Reference + press |
| Geometry Dash practice mode | https://geometry-dash.fandom.com/wiki/Practice_Mode ; https://www.ludo.guide/guide/geometry-dash/the-ultimate-rhythm-platformer-guide/practice-mode-explained | Checkpoints (auto-placed) let you retry one section instead of the whole level; players retry sections dozens of times (anecdotal). No retention data found | Wiki + guide |
| Jetpack Joyride missions | https://gamedeveloper.com/design/enjoyride ; https://gamedeveloper.com/design/studying-gameplay-progression-on-runners | Three active missions at a time, many cumulative or near-miss based ("near-miss a zapper"), which changes how you read hazards; runner progression blocks: warm-up, then collectibles, then secondary missions | Designer commentary |
| Alto's Odyssey | https://www.imore.com/the-evolution-altos-odyssey-q-and-a ; https://www.pocketgamer.biz/indie-spotlight-altos-odyssey/ | Three biomes where differences are mechanical not just visual (only certain elements appear per biome); goal structure = "small achievable tasks" inside an endless world | Developer interviews |
| Bit.Trip Runner | https://Www.Wikipedia.org/wiki/Bit.Trip_Runner | Structure of many smaller levels rather than three long ones; a rhythm runner with discrete stages | Reference |
| Smash Hit | (see research-arcade-dodge.md, Gamezebo/GameSkinny) | Level structure with checkpoints; checkpoint restart is a paid feature in the premium version | Reference (already in repo) |
| Crossy Road | (see research-arcade-dodge.md, PocketGamer.biz) | Retention is carried by character collection, not stage structure | Reference (already in repo) |
| CrazyGames Basic Launch | https://docs.crazygames.com/resources/basic-launch-metrics/ | Scored on average play time, Day 1 retention, conversion; CTR added as 4th metric from 23 Nov 2026. Live 7 days + 500 plays. NO official numeric target found, so the "10+ minute sessions" figure is the owner's, not a documented rule | Official docs |
| Not found | n/a | No fetchable source for Helix Jump / Stack level structure, Crossy Road biome design, or any boss retention statistics. Those claims are [K] below | Gap |

## 2. Fun elements (what to design from)

Each: pattern | games | why it works | evidence.

1. **Boss = survive a scripted, escalating pattern with no shooting.** JSB boss tracks (dodge only, no checkpoints, extra HP) [V Wikipedia]. Why: converts "survive as long as you can" into a goal with a visible end, so winning exists, not just dying. Evidence: moderate (reference + reviews; no retention data).
2. **Phases tied to a health/progress bar.** Shmup bosses split the bar per pattern [V gamedeveloper]; JSB tracks follow the song structure [V]. Why: the player sees progress inside one attempt, so death feels like "got to phase 3". Evidence: moderate (essay).
3. **Boss as final exam of what the stage taught.** Ikaruga Stone-Like example [V gamedeveloper]. Why: mastery payoff; the player recognises earlier hazards recombined. Evidence: opinion essay.
4. **Pattern rhythm / music sync.** JSB attacks on the beat [V]; Geometry Dash syncs obstacles to music [K]. Why: patterns become learnable and readable, so failure is "my mistake". Evidence: moderate for JSB, [K] for GD. Neon Rush already has `musicTempo.ts`; sync is possible but not required.
5. **Section retry, not full restart.** GD practice checkpoints [V wiki]; JSB checkpoints in normal levels [V]; Smash Hit checkpoints [V in repo]. Why: lowers cost of failure so players attempt harder content. Evidence: moderate that it exists, weak that it improves retention (no data). Counter-example: JSB boss has NO checkpoint yet is acclaimed, so the cost tolerates short boss fights.
6. **Named tiers/stages unlocked by a 60 s milestone.** Super Hexagon [V]. Why: gives an explicit target and a new look/speed on unlock; fits Neon Rush's existing 15/30/60 s medals. Evidence: strong that it exists, no retention data.
7. **Biomes that change the rules, not just the tint.** Alto's Odyssey: elements differ per biome [V]; Super Hexagon changes shape/colour/pattern [V]. Why: resets player muscle memory and shows new content (the owner's "seen everything by 5:03" complaint). Evidence: moderate. Direct comment on Phase C: tint + banner + drift + thunder columns is a rules change, which is right, but see section 5.
8. **Small cumulative goals layered on endless play.** Jetpack Joyride 3 missions, near-miss missions [V]; Alto goals [V]. Why: every run advances something even if it ends early. Evidence: moderate. Neon Rush already has missions and graze; keep, but they have not solved staleness per the owner.
9. **Short attempt, instant retry.** Super Hexagon, Duet, GD [V in repo/K]. Why: failure cost near zero. Evidence: strong across reviews. Tension with boss design: a boss fight must be short (30 to 60 s) so dying in it is cheap.
10. **Collection as long-term pull (characters/skins).** Crossy Road [V in repo]. Already built (8 skins). Not a fix for staleness alone.
11. **Daily seed / daily challenge.** [K] widely used in roguelites and Alto-like games; no source fetched this session. Plan explicitly excludes it. Hypothesis only.
12. **First boss must be beatable by anyone trying; scale length with stage.** [V gamedeveloper]. Why: a boss nobody beats reads as a wall, and CrazyGames reviewers are casual players. Evidence: opinion essay.

## 3. Boss patterns for drag-only dodge (4 to 6 options)

Facts about this codebase used for costing: procedural Phaser Graphics art (`skyArt.ts`, `playArt.ts`), pure-logic
`SpawnScheduler` (`schedule.ts`) plus `firstDeadEnd` fairness validator (`fairness.ts`), existing mechanics
graze (`graze.ts`) and Chomp (eat clouds for stars). Costs are my estimates (S = 1 to 2 days, M = 3 to 5, L = 1+ week).

**B1. Survive-the-script (JSB style).** A big storm "titan" cloud at top plays 3 phases of pre-authored wave
sets (curtain with gap, diagonal sweeps, thunder columns) for ~45 s with a visible HP-style progress bar that
fills as time passes. Player "beats" it by surviving to the bar end. Cost: S/M. Reuses scheduler: boss =
a fixed `planWave` sequence plus a boss sprite and bar; fairness validator already vets waves. Risk: low
technically; risk is it feels like "just 45 more seconds of normal play" unless patterns are distinct and
telegraphed. Evidence base: JSB [V].

**B2. Graze-to-damage.** Boss HP only drains while the player grazes its attacks (existing graze gauge).
Safe hiding = boss never dies, so you must take risks. Why: reuses the risk/reward core. Cost: M. Needs
a boss-specific graze to HP conversion, and a rule so nobody parks in a safe corner (boss patterns must have
no permanent safe spot; validator must check "grazeable lane exists"). Risk: medium; tuning, and readability
of "why isn't it dying". Evidence: [K] design inference, not seen in a source.

**B3. Eat-the-attack (Chomp boss).** The boss fires edible star-clouds mixed with lethal storm clouds.
Chomp (existing) lets the player eat edible ones; eating N charges a "cannon" or fills the bar. Cost: M.
Reuses `edibleBlockTexture` and Chomp state; needs a visual distinction edible vs lethal, which the game
already has for Chomp clouds. Risk: medium; Chomp is currently a timed boost, so a boss that forces it is a
new loop that must be taught. Evidence: [K] inference.

**B4. Reflect/redirect.** Boss lightning bolts can be pushed back by touching a charged node (drag to
node), damaging the boss. Cost: L. Needs new collision type, new art, and new fairness rule (node reachable
in time). Risk: high; it's a second mechanic on a one-finger game. Not recommended first.

**B5. Weak-point window.** Boss alternates "attack" and "exposed" phases; during exposed, dropping ghost
pickups appear along the lane and collecting 3 damages it. Cost: M. Risk: medium; essentially a collectible
gate; fine for variety but is a second objective competing with dodging.

**B6. Chase/gauntlet boss (no health at all).** A giant storm front rises from the top/side; boss is a
fixed-duration gauntlet whose patterns are one long scripted sequence ending in "front passes, dawn".
Cost: S. Win condition = time. Same as B1 but with a visual that makes the threat feel like one entity.
Risk: low; weakest "beating" feel.

Summary: B1 is cheapest and best grounded (JSB). B2 and B3 are the strongest fits to Neon Rush's existing
graze/Chomp hooks and can be layered on B1 later (B1 first, B2 or B3 as the boss's "win more" bonus).

## 4. Structure options

**A. Keep endless, boss every N seconds (e.g. 90 s).** Pros: smallest change; extends Phase C zones.
Cons: death still returns to 0:00; every run replays the same first minutes; a boss every 90 s you cannot
skip becomes the new chore (this is the owner's "dying and restarting" complaint, now with a boss in the
way). Retry motivation: medium for runs that reach the boss, low otherwise. Session length: only longer if
players survive, same as today. CrazyGames: reads as "more content" but not a new structure.

**B. Discrete stages, each ending in a boss; unlock next stage; start from best stage.** Stage 1 = 60 s
ramp then boss; clearing unlocks Stage 2 (new sky zone: new hazards, tint, music). Start any unlocked stage,
or "continue from best". Pros: every run has a goal that can be won (JSB/Super Hexagon tier unlock [V]);
retry begins at the stage where you failed so progress is kept (GD practice/checkpoint logic [V], Smash Hit
checkpoints [V]); new-content reveals have a cadence; session = a few stages = plausibly the 10+ minutes
because a successful run does not end at 60 s. Cons: biggest rebuild (stage config, boss, stage select UI,
save key, results flow); endless mode and medals/ranks need re-homing (keep endless as a mode); if the stage
start is too forgiving, high-skill players are bored. CrazyGames: closest to the genre norms reviewers see
(levels, bosses, unlocks), best answer to "overall quality".

**C1. Hybrid: endless remains, but with "stage gates" (checkpoint-continue).** Every zone boundary (60/120 s)
is a checkpoint; after dying you may restart from the highest zone you reached in the last run (once per
session or cost-free but with a lower score multiplier). Pros: cheap; fixes "restart from zero" for the
current Phase C. Cons: no win condition (no boss), still no ending; risks cheapening the medals.

**C2. Roguelite stage map (3 stages, pick 1 of 3 perks between, boss at 3).** Pros: replay variety (Slay the
Spire-like [K]); matches research-survivor-like.md perks. Cons: the plan explicitly excludes in-run perks;
biggest scope. Not recommended for this resubmit.

## 5. Evaluation of the current Phase C (3 sky zones at 0/60/120 s)

- Good: zones change rules (drift, thunder columns) not only tint (element 7). Zone starts align with
  Gold/Overdrive so milestones feel earned. Cheap and shippable.
- Gap 1: all three zones are over by 120 s, but the owner reports seeing everything only at ~5:03; zones do
  not add content after 2:00, so most of a long run still repeats Zone 3.
- Gap 2: no win condition or ending; zones do not answer "dying and restarting is not fun".
- Gap 3: nothing persists across death (no checkpoint, no "stage reached" memory), unlike GD/JSB/Smash Hit.
- Verdict: keep Phase C as the Stage 1 to 3 art/behaviour foundation; it is reusable in option B (each zone
  becomes a stage with a boss at its end). Do not treat it alone as the answer to the rejection.

## 6. Recommendation

Option B-lite, built on Phase C:
1. Reuse the 3 zones as 3 stages. Each stage lasts about 60 s of ramping dodge, then a ~30 to 45 s boss
   (B1 survive-the-script, with the progress bar of element 2). Boss patterns recombine that stage's own
   hazards (element 3), and the first boss must be beatable by a casual player (element 12).
2. Clearing a boss unlocks the next stage and a first-clear reward (stars plus a skin or trail). Death
   puts you back at the START OF THAT STAGE next run ("Continue Stage 2") rather than 0:00 (elements 5, 6).
   Keep an "Endless" button for the existing medal/rank loop so the current progression is not wasted.
3. Add 2 more stages after the first three only if playtest shows Stage 3 clears take < 8 minutes total;
   target a full clear of ~6 to 10 minutes so the "10+ minute session" is met by progression, not by
   forcing one survival record.
4. Layer B2 (graze damages boss) or B3 (Chomp eats attacks) as an optional "bonus damage" after B1 works;
   both reuse existing mechanics and keep the one-finger rule.
Rationale: it is the only option giving a winnable goal, retry that preserves progress, and a content reveal
cadence; each of these maps to elements 1, 2, 5, 6, 7 with moderate (not strong) evidence. Cost is largest
here, so keep B1 as the single boss tech and ship the stages incrementally (stage structure first, boss
second).

Honest limits: no source measures retention or session length for these structures. JSB and Super Hexagon
show the pattern is successful commercially/critically but not why; the case for B is a design inference.
Playtest with the owner before the CrazyGames resubmission.

## 7. Open questions for the owner

1. Keep Endless as a separate mode (medals/rank/shop stay), or replace it with stages? (Affects save keys,
   rank, missions.)
2. After death, resume at the start of the failed stage, or only after stage clear (a stricter checkpoint)?
   Should resuming reduce score/stars (anti-farm)?
3. Boss length and difficulty: ~30 s forgiving first boss (casual, CrazyGames) vs ~60 s hard bosses (JSB-like)?
4. Which win mechanic first: pure survive (B1), graze-to-damage (B2), or eat-the-attack (B3)?
5. Is a sellable "10+ minute session" achieved by 5 stages of ~2 min each, or by a long endless score chase?
   (The 10 min figure is not an official CrazyGames threshold; only avg play time, D1 retention and
   conversion are named.)

## 8. Owner decisions (2026-12-02)
1. Boss win mechanic first: **survive the script** (3 authored phases with a visible progress bar). Graze-damage / eat-the-attack may be layered later.
2. Modes: **stages only** - Endless mode is removed (not kept as a side mode). Medals (15/30/60 s ...), goal bar, Bronze/Silver/Gold start, rank and time-based missions must be redesigned around stages.
3. After death: **restart free at the start of the failed stage** once that stage is unlocked.
4. Scope: **3 stages first, about 1.5 min each** (ramp + boss), reusing the Phase C sky-zone looks; expand to 5 after the owner has played it.
