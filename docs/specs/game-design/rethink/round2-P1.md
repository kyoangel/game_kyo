# Round 2 / P1: "PUFFBACK" (dodge + auto-fire power fantasy)

Date 2026-12-09. Designer P1. Builds on round1-A seed 1, round1-B seed 1, round1-C stack.
Rule ids (R01-R37) refer to round1-B section 2.

## 1. Title, hook, fantasy

- **Title:** PUFFBACK
- **Store hook:** "Dodge the falling storm, puff up to bounce it back, and grow from a nervous little
  puffer into a one-bird sky-clearing hurricane."
- **Core fantasy:** "The storm is ammo." Early on you flee the junk falling from the sky. By minute 5
  you are a spinning, peashooting, lightning-tailed ball who *wants* the sky to throw more, because
  everything it throws gets smashed into gems or batted straight back at the thing that threw it.

**The twist (what makes it not-another-survivor):** one timed verb, **PUFF**. Tap and the hero
inflates for 0.3 s. Anything touching the puffed body is **batted back upward as your projectile**,
and the heavier it is, the harder it hits. Unshootable iron weights, bombs and the boss's own throws
become your best weapons. Dodging (the owner's proven fun) stays the skill floor. Puff timing is the
skill ceiling. The boss is beaten mostly with its own junk, which fixes the "boss is a timer" failure
(round1-B 1.2) at the root.

**Second twist: steer-to-pick.** Level-up never opens a menu. Time drops to 25%, hazards fade, and
three upgrade bubbles rise in three lanes. You fly into the one you want. One thumb, no pause screen,
no lost flow.

## 2. First 60 s from page load (C = moment of control)

| Load time | Game time | What happens | Rule proof |
|---|---|---|---|
| 0.0-1.5 s | - | Boot: < 2 MB first payload (code art, drums+bass stems only; other stems lazy-load) | R01 |
| 1.5 s | - | Field is already live: sky scrolls, Puffo bobs at the bottom and fires peas at drifting pebbles. A ghost thumb slides under him. Small logo top-left. No title screen on first visit | R04, R36 |
| ~2.5 s | C+0 | First touch, drag, click or key: moves Puffo immediately and unlocks audio. Drums+bass enter on the next beat. Logo whooshes off | R01 ≤3 s, R02 = 1 input |
| 3.1 s | C+0.6 | First pebble trio (pink, hard-edged) falls in Puffo's lane | R03 ≤1.5 s |
| 3.5 s | C+1.0 | Peas pop it: 3 cyan gems burst and vacuum into Puffo with rising pentatonic chimes. XP bar ticks | **first reward 1.0 s after control** |
| 3.5-12 s | C+1-9.5 | Pebble clusters every ~0.7 s, alternating lanes so the thumb must move. At C+4 a crate (3 HP) gives a bigger pop. At C+6 the first graze (within 30 px): "close!" pop and a pitch step | R06, R17, R18 |
| 12.5 s | C+10 | **Level 1.** 0.25x slow-mo, hazards fade, 3 bubbles rise: Twin Peas / Orbit Seeds / Magnet Belly (first offer is curated). Steer into one: hit-stop, chord sting, the new weapon appears on Puffo at once | first pick at 12.5 s |
| 14-20 s | C+12-18 | Density 1.2/s. First Grump (a small critter that drifts sideways and drops one slow orb). Twin Peas visibly doubles the clearing | R08 |
| 20.5 s | C+18 | **First Iron Weight**: dark steel, magenta rim, peas spark off it ("tink"). A pulsing ring plus a tapping-finger icon appear around Puffo (no words). Tap: Puffo puffs, the weight rockets upward, smashes 4 pebbles and drops a gem fountain. "BACKFIRE!" pop, 60 ms hit-stop, snare accent on the beat. If the player only dodges, another weight comes at C+24 with the same cue | R13, R04, R16 |
| 26.5 s | C+24 | **Level 2 pick** (needs ~2x the XP of level 1) | pick 2 by ~25 s of play |
| 27-47 s | C+25-45 | Arp layer joins at combo 10. Wall rows with a 2-lane gap. At C+35 the first bomb: shoot it high and it clears a circle; Puff it and it flies up and blows up a cluster | R08, R28 |
| 47.5 s | C+45 | Level 3. If 2 picks share a tag, a gold "synergy" glint on the matching bubble teaches evolutions | R27 |
| 57-62 s | C+55-60 | The sky shifts warmer and the pad stem enters. Density 2.0/s. Typical state: 3 upgrades, ~150 gems, 4-6 Puffs, 0-1 hearts lost | R29 starts |

## 3. Core game

### Verbs
- **Move** (one thumb): relative drag at 1.5x gain, no smoothing, keys reach top speed in 0.13 s
  (copied 1:1 from dodge-drop, round1-B 1.4). Free 2D movement in the bottom 40% of the field, so the
  player can step up to meet junk early. Puffo leans with velocity.
- **Auto-fire:** peas upward at 4/s; upgrades change the pattern.
- **Puff** (tap / Space / second-finger tap): inflate 1.8x for 0.3 s, 1.2 s cooldown shown as a ring
  on the body (not the HUD). Batted damage = object mass x 3. Risk: the puffed hitbox is bigger, so a
  mistimed puff eats a hit. Squash and stretch on every puff (R14).
- **Graze:** passing within 30 px of a hazard adds combo; combo multiplies gem value and drives music.

### Hazards and enemies (all in the red/magenta family, hard-edged)
| Thing | Behaviour | Answer |
|---|---|---|
| Pebble (1 HP) | Falls in clusters | Shoot: 1 gem |
| Crate (3-8 HP) | Falls slower, bigger | Shoot (gem pop), or puff back (heavy) |
| Iron Weight (no HP) | Fast and unshootable. Telegraphed as a lane shadow in the player band 0.6 s ahead | Dodge, or puff = big projectile |
| Bomb | Ticks; explodes 3 s after it lands in the player band | Shoot it high (AoE helps you) or puff it at a cluster |
| Grump | Small critter, sideways drift, drops slow orbs | Shoot: 5 gems |
| Chomper | Dives at Puffo's x after a 0.7 s glow telegraph (from 3:00) | Dodge, then it is open for 1 s |
| Wall row | A row with a 1-2 lane gap (from 0:40) | Thread the gap, or puff a hole in it (row bricks are crates) |
| Splitter | Splits into 3 pebbles when hit (from Sky 2) | Ricochet and AoE builds love it |

Every falling thing casts a lane shadow at the player band ≥ 0.5 s before contact (R24).

### Upgrades (18, each up to 5 levels, offered 3-of-N with weighting)
Behaviour changers are marked **B** (R30 needs ≥ 3; there are 10).
1-2. **Twin Peas**: +1 pea stream per level; streams spread into a fan. | **Rapid Flap**: fire rate +20%.
3-4. **Ricochet Peas (B)**: peas bounce off side walls, +1 bounce per level. | **Orbit Seeds (B)**: 2-6 seeds circle Puffo and smash on contact.
5-6. **Thunder Tail (B)**: every 8th pea chains lightning to 3-7 targets. | **Homing Feathers (B)**: 1-3 slow seeking feathers per second.
7-8. **Bubble Mines (B)**: drops bubbles that rise and pop in an AoE. | **Splash Peas**: peas get a small AoE.
9-10. **Big Puff**: puff radius +20% per level. | **Quick Puff**: puff cooldown -15% per level.
11-12. **Spiky Puff (B)**: each puff fires 6-12 spikes in a ring. | **Heavy Return (B)**: batted objects pierce and split into 2-4 fragments.
13-14. **Graze Battery (B)**: each graze charges a meter; full = 1.5 s mega-beam upward. | **Magnet Belly**: gem pickup radius.
15-16. **Gem Frenzy**: the combo decays 20% slower per level. | **Shield Cheeks (B)**: absorbs 1 hit, recharges in 20 s (shorter per level).
17-18. **Sticky Toss (B)**: batted bombs stick to whatever they hit and explode for 3x damage. | **Puffer Heart**: +1 max heart and full heal (offered at most twice).

**Evolutions** (both maxed, then the next level-up offers a gold bubble; 4 in total):
- Twin Peas + Rapid Flap = **Pea Hurricane**: a screen-wide pea storm.
- Graze Battery + Thunder Tail = **Storm Rail**: every graze arcs lightning; the beam chains.
- Big Puff + Spiky Puff = **Urchin Nova**: every puff is a screen-clearing spike burst.
- Heavy Return + Orbit Seeds = **Junk Moon**: batted objects go into orbit as wrecking balls
  (the signature thumbnail moment).

Build archetypes this creates: Gunner (peas), Batter (puff-centred, skill-heavy), Grazer (dodge-centred,
the owner's style rewarded), Orbiter (passive tank).

### Run length and escalation
- 3 Skies of ~2:30, each ending in a boss: full clear ~9-10 min, then **Overtime** (endless, loop
  speed x1.5 per loop, best-time score). Novice death target 1:30-2:30; median bot run 4-6 min (R31).
- Density only rises: 1.2 arrivals/s at start, 2.0 at 1:00, 3.0 at 2:00, 4-6 in Sky 3, speed in
  parallel. No rests; the ~2 s level-up slow-mo is the only breather.
- 3 hearts, 1 s i-frames, rare heart gem. Death to results card ≤ 1.2 s; tap anywhere restarts (R05).

### Bosses (they enter while rain continues; intro ≤ 1.5 s, R07)
The rule for all of them: **the boss physically throws the junk** from its own position. Its throws
are your best ammunition. Peas chip it; batted junk chunks it. Each boss has 3 HP phases, shown as one
HP bar in the HUD slot that the sky timer occupies. Each fight lasts 45-75 s.
1. **Crate Crab "Bulk"** (Sky 1, dawn): walks the top edge and lobs crates in arcs. Claw slam:
   2 lanes telegraphed by a red shadow for 0.8 s. After a slam its belly lid opens for 1.5 s and
   takes 2x damage. Phase 3: it throws iron weights, the first big "puff it back" payoff.
2. **Madame Magnet** (Sky 2, sunset): bends your peas sideways (fly under her to fire straight).
   She swings iron weights on chains. Phase 2: she pulls gems toward herself, so you must collect
   gems under her. Phase 3: she flings everything she has pulled; batting it back is the big damage.
3. **The Storm Kettle** (Sky 3, night): pours steam-bomb spreads and whistles a 1 s warning before
   each boil-over curtain (a bullet wall with a gap). Final phase: it spits its lid, and puffing the
   lid back into its spout is the kill shot (a 600 ms slow-mo celebration, R22).

## 4. Meta loop (light)

- **Feathers** every run, even a loss (time survived + bosses + 10% of gems). Results card: best vs
  this run, feathers earned, one moved progress bar; ≤ 3 buttons, Retry big and pre-focused.
- **Nest board:** 12 permanent nodes, all visible, cheap at first (run 1 buys one): +1 starting
  heart, +5% magnet, 1 reroll, 1 banish, a 4th level-up bubble, etc. Always an obvious next buy.
- **4 pilots**, unlocked by milestones, not grind, each with its own starting weapon and puff:
  Puffo (peas, normal puff); Bloop the jelly-bird (beat Bulk; puff = shockwave ring); Pip the
  hedgehog-bird (survive 5:00; spikes, Spiky Puff innate); Mochi the bun-bat (beat the Kettle;
  homing feathers, longer puff hover).
- **Codex:** 18 upgrade icons plus 4 evolutions. Silhouettes fill in when first taken (collection
  goal).
- **Return tomorrow: Daily Sky.** A date-seeded modifier ("Windy: all peas curve", "Heavy Day:
  double weights, 2x batted damage") with its own best; first daily run pays 2x feathers.
- **10+ min:** 4-6 min median run + < 2 s restart + a purchase after each of the first ~8 runs =
  2-3 runs per session. No consumables shop, missions or x2 ads; rewarded revive is opt-in, auto-skips
  at 3 s (R05).

## 5. Art and music direction

**Art: "candy sky, vector cute"** (round1-C stack: SVG strings rasterised at boot, multi-part rigs,
gradient shading plus rim light, Phaser postFX bloom only on gems and the puff flash).

| Role | Hex | Notes |
|---|---|---|
| Sky 1 dawn gradient | #8EC5FF to #FFD6E8 | soft, low saturation, so hazards pop |
| Sky 2 sunset | #6B4C9A to #FF8FA3 | |
| Sky 3 night | #1B1F4B to #3A7CA5 | neon accents allowed here only |
| Parallax hills/islands | #9BE8C8, #6CC4A1 | 3 layers that speed up with density (R36) |
| Hero Puffo | body #FF9F1C, belly #FFF1D6, cheeks #FF6F91, outline #A84E00 | |
| Hazards | #FF2E63, #C9184A, outline #3A0F2E; iron #39375B with #FF2E63 rim | reserved danger family (R23) |
| XP gems / feathers | #2EE6C5 cyan / #FFE066 pale gold | reserved reward family |
| UI | panel #24305E, text #FFFFFF, accent #FFD23F | |

- **Puffo:** a round tangerine puffer-bird, 96 px at 720-wide logic (bigger than the old 64 px
  plane); stubby wings flap faster with fire rate, tiny propeller tail, huge glossy eyes with 2
  highlights, blush cheeks. Nervous at 1 heart, smug at combo 20+. Puffed = spiky ball with a
  determined face: the thumbnail pose. Upgrades are worn (seed ring, lightning tail, bubble
  backpack), so by minute 5 the silhouette itself says "stronger" (R29).
- **Enemies:** chunky, angular and grumpy (square eyes, frowns). The danger hue is never cute-round
  the way the hero is.
- **Logo:** chunky bevel letters with a shine sweep; the "O" of PUFFBACK is a puffed Puffo.

**Music:** procedural generator, rendered offline to 5 time-aligned stems per Sky (drums, bass,
pad, arp, lead), 16-bar A-A-B-A sections. Bouncy major-key "sunny chiptune-pop" at 120 / 132 / 144
BPM for the 3 Skies. How it reacts to play:
- **Layers follow intensity**, changing on bar boundaries (R33): base = drums + bass; combo ≥ 10
  adds arp; density tier 2 adds pad; combo ≥ 30 or an evolution adds lead.
- **Gems play the melody:** each pickup is a note from the current chord's pentatonic, quantised to
  16ths, so collecting sounds like a solo. Each puff-back hit lands a snare/clap on the next 16th.
- **Level-up:** tape-stop pitch-down + filter close; the pick = cymbal swell, drop back on the downbeat.
- **Bosses:** boss lead replaces the lead; < 25% boss HP drums go double-time; at 1 heart a low-pass
  closes and a heartbeat kick plays.
- **SFX:** ~22 ZzFX-style presets, one per event, ±8% pitch/volume jitter (R19, R20); music ducks
  4 dB on big hits.

## 6. Check against round1-B rules

| Rules | Status | How |
|---|---|---|
| R01-R05 | pass | Live field on load, 1 input to control, threat at C+0.6, ghost thumb and icons only, ≤ 1.2 s death-to-control |
| R06, R08 | pass | Continuous density curve, no scheduler phases. Unit test on the arrival histogram |
| R07 | **bent** | Level-up slow-mo is about 2 s at 0.25x, every 20-45 s. The field is not empty and the player is steering, but it exceeds "≤ 1.0 s interruption". Accepted because it is a player decision moment, not a banner. Cap 2.5 s; auto-pick the highlighted bubble after that |
| R09 | pass (with care) | Fairness validator runs on scripted patterns. Iron weights count as solid. Puff is never *required* for a safe path |
| R10-R12, R14 | pass | Reuse the dodge-drop input. Hitbox 68% of body when not puffed, 85% of body when puffed (deliberate risk) |
| R13 | pass | Puff: target ≥ 6 uses/min; a hook counts them |
| R15-R22 | pass | fx spy hooks. Batted hits get the biggest juice (hit-stop 60-90 ms, scale punch, shake 0.4). 22 SFX ids |
| R23-R26 | pass | Reserved hue families, lane shadows in the player band. HUD = hearts, XP bar, sky timer/boss HP bar, pause (4). Text ≥ 28 px |
| R27 | pass | Gem every ~0.5 s, picks every 20-45 s, boss every ~2:30-3:00 |
| R28 | pass | Gems come *from* hazards, so 100% spawn on hazard paths |
| R29-R31 | pass | DPS hook target ≥ 5x by min 5. 18 upgrades, 10 behaviour changers, 3-of-N. Run median 4-6 min |
| R32 | pass | Results card: best vs now, moved bar, Retry / Nest / (Daily) |
| R33-R36 | pass | 5 stems, bar-quantised. Particle caps and pooling for R35 |
| R37 | pass | At 30 s: Puffo, pink hazards, cyan gems, peas. Genre reads instantly |

The only hard tension is R35: survivor-like projectile counts on a 4x-throttled phone. Mitigations:
pooled sprites, baked textures, a hard cap of 300 bullets/particles, evolutions that replace many
projectiles with fewer big ones, and a FPS-gated post-FX drop.

## 7. Scope

**Modules and screens:** boot/attract (live field from frame 1); play core (move, autofire,
puff/bat-back, graze, combo); spawn director (density curve + pattern library + fairness validator);
data-driven hazard/enemy defs; upgrade system (table, 3-of-N weighting, evolutions, steer-to-pick
bubbles); boss framework (phases, throw-from-position, weak points) + 3 bosses; XP/hearts/i-frames;
HUD (4 elements); results card; one hub screen with 3 tabs (Nest, pilots, codex); Daily Sky seeding;
save (kit); audio (stem player + intensity driver, gem-melody quantiser, SFX bank, offline render
script); art (SVG part library, hero/enemy/boss rigs, skies, logo); test hooks for every R-check plus
a bot player (R29/R31); CrazyGames wiring (reuse packages/platform).

**Estimate: ~48 tasks** for one AI developer: Phaser 4/postFX spike 1, core feel 7, director and
fairness 4, enemies 4, upgrades and evolutions 7, steer-to-pick 2, bosses 6, meta 5, art 6, audio 4,
QA hooks/bot/perf/store media 2.

**Phasing:** Phase A (about 15 tasks) is Sky 1 plus boss 1, playable for the owner's playtest gate
*before* any meta. Meta is built only after the owner says the core is fun (lesson of round1-B 1.3).

**Biggest risks:**
1. **Puff readability in dense screens.** Only puffable things wear the steel/bomb look, plus a rim
   pulse when inside puff range.
2. **Accidental picks with steer-to-pick.** Need 0.25 s of overlap (fill ring); tap-to-pick fallback.
3. **Balance across 18 x 5 levels + 4 evolutions.** Seeded bot with DPS logging; one tuning table.
4. **R35 perf** (section 6).
5. **Crowded survivor genre.** Differentiation rests on puff/bat-back plus art charm; if the art
   lands "generic", the twist alone may not carry CTR.
6. **Claude can't see the art.** Screenshot review loop per asset (round1-C risk 1).

## 8. Deliberately left out

- Free 360-degree arena movement and manual aiming: keeps the dodge-the-falling-sky identity.
- Weapon inventory screens, story/cutscenes, tutorial text, banners between waves.
- Stage select / level list: the 3 Skies are one continuous run.
- Consumable boosts shop, missions with rank, medals, tilt, x2-coin ads, default revive countdown
  (all diagnosed as clutter in round1-B 1.3).
- Multiplayer, leaderboards, 3D, skins store (pilots are the only cosmetic axis, earned by play),
  gear rarity / loot RNG beyond 3-of-N.
- More than 4 evolutions or 3 bosses at launch; content grows only after the core is proven.
