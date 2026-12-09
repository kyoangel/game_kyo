# Round 2 / P3: "Tactile destruction toy": CLONKBALL

Date 2026-12-09. Built on round1-A (market), round1-B (diagnosis + rules R01-R37), round1-C (production).
Merges round-1 seeds "Orbit Smash" (B-3) and "Gulp City" (A-2) into a single verb. Working title;
before listing, check that no existing store title uses the name.

## 1. Title, hook, fantasy

- **Title:** CLONKBALL (subtitle "Wreck & Roll").
- **Store hook:** "Swing a wrecking ball made of everything you've smashed. Wreck more, grow
  bigger, topple towers, and dodge the rubble you just knocked down."
- **Core fantasy:** you start as a tiny chubby critter with a pebble on a rope. Five minutes later you
  drag a house-sized junkball that flattens a block of the city with one swing. **The twist:
  the ball is your health and your weapon, and it is made of your wreckage.** Every block,
  crate and enemy you smash sticks to the ball, and you can see it there (crate planks, bricks,
  jelly chunks). Getting hit knocks chunks off. When the ball is bare and you take another hit, the run ends.
- Why it fixes Neon Rush (B §1.7): the player changes the world every second (A "what successful
  games add" #1, #2). Dodging stays as the tension layer, because the things you topple fall at you.
  There is no timer-boss, and it never stops to show a banner.

## 2. First 60 s storyboard (from page load, first visit)

| t (s) | What the player sees / does | Rule proof |
|---|---|---|
| 0.0-2.0 | Chunky CLONKBALL logo over a loading bar, about 1.5 MB initial payload. The arena renders behind it | R01 |
| 2.0-2.5 | The logo slides up. The arena is the title screen: Pom (yellow critter, 48 px) sits in a ring of 6 pastel crates. A ghost hand drags in a small circle, with one line of text: "drag" | R04 |
| 2.5 | **First touch = audio unlock + control.** No menu and no Play button. Pom follows the thumb (relative drag, 1:1.5 gain), and the pebble ball trails on its rope | R01, R02 (1 tap) |
| 2.8-3.6 | Any motion swings the ball into a crate, which is 70 px from spawn on every side. **CLONK:** 60 ms hit-stop, the crate bursts into 12 planks, 3 planks snap onto the ball, a "+3" chime plays and the ball visibly grows 8% | first reward ≤ 1.1 s after control |
| 3.6-8 | Player smashes the crate ring. Each smash plays the next note of the current chord, so 6 smashes make a phrase. The combo counter appears at x3 | R17, R18-style ladder |
| 6.0 | The ghost hand fades. The first 2 "Grumps" (coral-red, spiky) waddle in from the edge, each with a red ground telegraph | R03 (threat 3.5 s after control: see §6) |
| 8-15 | Grumps take 1 hit at this size. The drum stem enters at the next bar. A Grump touching Pom knocks off 2 chunks (shake 0.35, 18 particles) and the chunks can be re-collected for 2 s | R15, R33 |
| 15 | First **tower** (5-block stack). Hitting its base topples it along the hit direction. Its fall footprint shows as a red shadow for 0.6 s, then it slams, crushing the Grumps beneath it and Pom too if he stays in it. Chain-reaction toast "TOPPLE x4!" | R24, R16 |
| 18-25 | The ball is now 1.4× its starting size. The bass stem enters. Tutorial beat 2: a sparkle prompt teaches **Lash** (lift the thumb or press Space): the rope stretches to 2× for 0.35 s and the ball whips forward. A "LASH!" pop shows when the lash breaks something | R13 |
| 25-30 | **Smash-to-pick:** 3 crystal pods drop into the arena (for example "Spiky Ball", "Magnet Rope", "Twin Ball"). Whichever you smash first becomes your upgrade and the other two shatter into gems. There is no pause and no menu | R30, R07 |
| 30-45 | Density climbs: Grumps arrive in 3s and 4s, plus a "Lobber" that throws red blocks (telegraph arc 0.7 s). **Bat-back:** a thrown block hit by the ball flies back with 2× damage | R06, R08 |
| 45-55 | The arena wall cracks. "Breakout" means smashing the wall gate (a 3-hit object) to scroll seamlessly into arena 2. The camera pans 0.8 s while enemies keep coming | R07 (no freeze) |
| 55-60 | Arena 2: a bigger city block with sheds and fences. The arp stem enters. The ball is 1.8× and now one-shots fences | R29 (visible growth) |

## 3. Core design

**Verbs (one thumb):**
1. **Drag:** Pom moves under the thumb. The ball is on a verlet rope with real momentum, so circling
   builds spin. Ball speed decides damage, and a trail glows when speed is high enough to break things.
2. **Lash:** release the thumb, or tap Space on keyboard. It works as a release-timing verb: the rope
   extends to 2× for 0.35 s, the ball gets +60% speed, and it has a 1.2 s cooldown shown as a ring on
   Pom. If you lash while the ball is fast, it gets a "SNAP" crit (×2).
3. **Bat-back:** thrown hazards that hit the fast ball reflect. This gives a parry skill with no extra input.
- Keyboard: arrows/WASD with acceleration at the R11 constants, and Space to Lash.

**Mass = size = HP = damage tier.** Mass tiers 1-8. Each tier raises ball radius
(14 → 70 px logical), rope length and damage, and **adds inertia**. A huge ball is powerful
but swings late, so dodging gets harder as you get stronger, which is good tension. Some upgrades are
built around this trade-off.

**Objects (destructible, never hurt you except when falling):**
- crates;
- fences;
- sheds;
- towers (topple along the hit vector with a fall telegraph);
- glass domes, which shatter into gems;
- "boom barrels", which give a radial chain reaction.
Each tier unlocks breaking the next material, and a material you can't break yet clanks off with a dull SFX. This makes growth readable.

**Enemies (coral-red, hard-edged):**
- Grump: a walker.
- Lobber: throws blocks that can be batted back.
- Charger: telegraphed dash line.
- Shellback: armored, needs tier+2 or a Lash crit.
- Splitter: splits in two.
- Spinner: a spike ring you must not touch with Pom, though the ball can hit it.

**Run structure:**
- One district is one run, about 5-7 min.
- A run is 5 arenas of about 50-70 s each, each ended by breaking out of the wall gate, and then a Titan boss.
- 3 stars per district:
  - clear;
  - ≥ 85% wreckage;
  - Titan down with the ball never dropping below tier 3.
- First-run novice death is expected in arena 2-3 (60-150 s, R31).

**Escalation:**
- Within an arena, spawn rate rises every 10 s.
- Across arenas, new materials and enemy types are added.
- Within a district, density, Lobber count and tower height go up.
- Across districts, there are new mutators: ice floor (slide), wind gusts, night (lantern radius).

**Titan boss** (one per district, about 60-90 s; intro ≤ 2 s; it has agency, unlike B §1.2):
- The Titan is a giant creature built from 30-60 blocks.
- You knock blocks off its body, and they stick to your ball, so you grow during the fight. That exposes a glowing core.
- Attacks are telegraphed and must be dodged:
  - stomp shockwave rings;
  - a block barrage (bat it back for core damage);
  - a sweeping arm.
- When the core breaks, the Titan collapses in a 30-block chain reaction with 400 ms of slow-mo,
  a music sting, and all of the junk rains down.

**In-run growth (R29/R30):**
- Smash-to-pick pods every 25-35 s from a pool of 18. 8 of them change behaviour:
  - Twin Ball (two ropes);
  - Chain Lightning on Lash;
  - Magnet Rope (debris flies to the ball);
  - Bomb Core (every 10th hit explodes);
  - Ice Ball (freezes, and frozen enemies shatter);
  - Sticky (enemies stick and become ammo);
  - Comet Trail (fire path);
  - Boomerang Lash (the ball detaches and returns).
- The other 10 are stat upgrades (+rope, -inertia, +lash, chunk armor, ...).
- By minute 5 a good run clears about 4× more mass per second than in minute 1.

## 4. Meta loop (fun first, every run pays)

- **Junk** (currency) is your collected chunks, banked on death or clear. A failed run still pays out.
- The **Scrapyard** screen is a diorama where unlocks physically appear as objects.
  - **Ball cores (6):** each changes the start behaviour (Pebble, Anchor = heavy start, Jelly = bouncy,
    Magnet, Bomb, Twin).
  - **Critters (4):** each has one passive (Pom balanced, Tusk = charges on Lash, Mimi = small
    and fast, Bolt = longer rope).
  - **Workshop:** 8 small permanent nodes (start tier +1, pod reroll, ...), capped so that skill still matters.
- **Districts (4 at launch):** Toy Town, Candy Quarry, Clockwork Docks and Cloud Castle,
  each unlocked by Titan kills. Each has 3 stars, and a "Wreck %" best is shown on the map.
- **Session math:** a 6-min run plus a 1-click retry gives about 2 runs = 12+ min (A: survivor runs reach 10 min naturally).
- **Reasons to come back tomorrow:**
  - "Wreck of the Day": one seeded district plus a mutator, with a single cosmetic (rope tint) for 3 stars.
  - The results screen always shows the next unlock bar at ≥ 70% when the run was decent.
- Deliberately absent: daily login calendar, ×2 coin ads, missions with ranks, boosts shop (B §3 discard list).
- **Ads:** CrazyGames midgame between runs, plus one optional rewarded "keep 50% chunks" on death,
  with a 3 s auto-skip (R05).

## 5. Art + music direction

**Look:** "candy toy diorama" in top-down 3/4 view. Objects show their height with a front face and a
contact shadow. The art is procedural vector-cute, baked from SVG at boot (C §4.2), on a bright background.

| Role | Hex | Notes |
|---|---|---|
| Ground | #DFF5E1, grid #C4E8CB | light mint; 2 parallax layers outside the arena (clouds #FFFFFF at 60%, hills #A8E0B4) |
| Hero Pom | #FFC93C, outline #C98A00, cheeks #FF9AA2 | big eyes with 2 highlights; squash on Lash, lean with velocity (R14) |
| Ball core | #2EC4B6, rope #5B4B8A | junk chunks keep their source colour, so the ball is a readable collage |
| Destructibles | crate #F4A259, brick #F7B7A3, jelly #B8A1FF, glass #BDEBFF | pastel, soft-edged, rounded corners, darker outline (C art bible) |
| **Hazards / enemies** (reserved) | #FF3B5C, outline #A3123A, telegraph #FF3B5C at 35% | the ONLY hard-edged spiky shapes; ≥ 3:1 contrast against the ground (R23) |
| Pickups | gold #FFD23F, gem cyan #3DE0FF | bloom only on these |
| UI | navy #1D2B53, white text, accent #FF7A59 | chunky OFL display font, glossy 9-slice |

- Background reacts to intensity (R36): grid pulses on the beat, and the sky tint shifts toward warm
  #FFE3B3 as combo grows.
- Juice budget per smash:
  - hit-flash 60 ms;
  - scale punch;
  - 8-20 shards;
  - chunks spring onto the ball with an elastic tween.
- Thumbnail (R37): a giant junkball mid-swing, Pom's face, a toppling red-shadowed tower, gold gems.

**Music:** 118 BPM "toybox funk" (slap-synth bass, marimba/kalimba arp, clap drums, warm pad).
- Rendered offline into 5 time-aligned stems per district (C §4.4).
- Stem gains follow **ball tier**: tier 1 = pad + kalimba; +drums at tier 2; +bass at 3; +lead at 5.
- Combo ≥ 15 opens the filter.
- Changes are quantised to the bar (R33).
- Titan: the stem set swaps to a minor-key variant with toms, and the core break plays a sting.
- **Destruction is the melody:** every smash triggers a kalimba note from the current chord, and the pitch climbs with combo. The SFX bus is ducked under music only for big hits.
- 18+ distinct SFX (R19):
  - wood crack;
  - brick crumble;
  - glass;
  - jelly splat;
  - chunk stick;
  - chunk lose;
  - lash whoosh;
  - SNAP crit;
  - bat-back;
  - topple creak;
  - slam;
  - pod smash;
  - Grump pop;
  - telegraph tick;
  - Titan stomp;
  - core crack;
  - tier-up;
  - clank-immune.

## 6. Check against round1-B rules

| Rule(s) | Status | How |
|---|---|---|
| R01, R02, R04 | pass | the arena is the title screen; first touch gives control; ghost hand fades by 6 s or after 3 smashes (text hides on first input) |
| R03 | **bent** | the first *decision* comes at 0.3 s (crates are pickups worth chasing). The first *threat* comes at about 3.5 s: a toy has to let you play before it punishes. The QA hook counts crates as decisions |
| R05 | pass | death → results (tap anywhere = retry) → control in ≤ 1.5 s; the revive offer auto-skips at 3 s |
| R06, R08 | pass | spawn director keeps ≥ 2 objects/enemies reachable per 3 s; per-10 s arrivals are non-decreasing inside an arena |
| R07 | pass | no pick menu (smash-to-pick); breakout pan 0.8 s while live; Titan intro ≤ 2 s, once per run |
| R09 | adapted | no falling-lane grid. The validator asserts that tower fall footprints and Titan rings always leave a ≥ 80 px escape gap (1000 seeds) |
| R10 | **partial** | Pom: 1-frame, no smoothing. The *ball* lags on purpose (physics is the toy). Hitting with it is skill, while dodging uses Pom's unsmoothed body |
| R11, R12, R14 | pass | R11 constants reused; Pom hitbox 65%, hazards 90%; lean + squash on Lash |
| R13 | pass | Lash (release timing), SNAP crit and bat-back; expect ≥ 15 lashes/min |
| R15, R16, R17, R18 | pass | every smash is a positive event (≥ 1/1.5 s is easy); a near miss under a toppling tower or a Charger gives a graze chime + combo bump |
| R19, R20, R21, R22 | pass | 18 SFX, one id per event; ±8% pitch; kit trauma shake; tier-up / Titan kill sting ≤ 400 ms slow-mo |
| R23, R24 | pass | red hard-edged = danger only; every hazard has a ≥ 0.5 s telegraph on the ground near Pom (towers 0.6 s, Charger 0.7 s) |
| R25, R26 | pass | HUD = junk count, arena progress pips, pause/mute, plus a diegetic lash ring and the ball itself as the HP bar (3 + diegetic) |
| R27, R28 | pass | micro = smash; meso = pod / breakout (25-35 s); macro = Titan / unlock (about 5 min). Gems and chunks from enemies drop *where the danger is* |
| R29, R30, R31, R32 | pass | 4× clear rate by min 5; 18 pods, 8 behavioural, 3-of-N; run 5-7 min, novice death 60-150 s; results show the Wreck % best + unlock bar, 3 buttons |
| R33, R34, R36, R37 | pass | tier-driven stems on the bar; kit mixing; beat grid + warm shift; thumbnail as §5 |
| R35 | **risk** | see §7. Debris caps and pooling are mandatory; the FPS probe drops bloom and shard counts |

## 7. Scope

**Architecture:**
- Phaser (3.90, or 4 after C's spike) plus **custom lightweight physics, not Matter.js**:
  - verlet rope (6 points);
  - circle-vs-circle / circle-vs-AABB against a uniform spatial hash;
  - destructibles as static AABBs until broken, then pooled ballistic debris with no stacking;
  - towers as scripted "topple" tweens with a damage footprint, not rigid bodies.
- This keeps the physics deterministic and unit-testable.

**Modules:**
- `rope.ts` (verlet + lash);
- `ballMass.ts` (tier, chunk attach/detach, inertia);
- `collide.ts` (spatial hash);
- `wreck.ts` (materials, HP, shards, chain);
- `topple.ts`;
- `enemies/*` (6 types);
- `director.ts` (density, R06/R08 logged);
- `pods.ts` (18 upgrades as data);
- `titan.ts` (block-built boss);
- `arena.ts` (layouts as data + seeded fill);
- `music stems` + `sfx manifest`;
- `art/*` (SVG part library);
- `hud.ts`;
- `results.ts`;
- `scrapyard.ts`;
- `save`;
- `__gk` test hook (positive-event log, arrival log, fx spy).

**Screens:** title-is-arena, play, results, scrapyard/map, settings (reduce motion, mute).

**Estimate: about 48 tasks for one AI developer.**

| Phase | Tasks |
|---|---|
| **P0 TOY GATE** | 6: rope + ball + crates + Lash + juice, in one arena. **The owner plays it before anything else is built.** Kill or pivot if dragging the ball around empty crates isn't fun for 2 minutes on its own |
| Core loop | 10: mass/chunks, materials, enemies ×3, telegraphs, director, death/retry, hook |
| Growth | 6: pods, 18 upgrades, tiers, inertia tuning |
| Boss | 5: Titan + 3 attacks + collapse |
| Content | 8: 4 districts × arenas/mutators, 3 more enemies |
| Meta | 5: scrapyard, cores, critters, daily |
| AV polish | 6: art library, stems render, SFX |
| QA gates | 2: R-rule hooks + perf |

**Biggest risks:**
1. **Feel tuning without eyes.** Rope stiffness, lash and inertia ARE the game. Mitigation: the P0 owner
   gate, a debug slider panel, and a hook that records ball speed so a bot can reproduce swings.
2. **Mobile performance:** a Titan collapse plus chain reactions could reach 400+ debris. Caps:
   - 250 live shards;
   - shards merge into chunks after 1.5 s;
   - static objects baked to textures;
   - no per-frame Graphics redraw;
   - spatial hash cell = 64 px.
   Budget R35 at 4× CPU throttle, tested on a Titan-collapse fixture.
3. **Readability at 800×450 portrait/landscape.** The world is larger than the screen and the camera
   follows Pom. Zoom is fixed so that about 520 logical px are visible on the short axis. At tier 8 the
   zoom pulls out 15% so the ball (70 px) never covers the threats. Offscreen enemies get edge arrows.
4. **The giant ball hides Pom.** The ball renders under Pom, and Pom gets a white outline at tier ≥ 5.
5. **Scope creep in content.** Arenas are data (layout seeds + material mix). Only the Titan is hand-scripted, and one Titan rig is reused across 4 districts with different block skins.

## 8. Deliberately left out

- Real rigid-body physics (Matter/Box2D): too costly on mobile and nondeterministic. Its look is faked with topple tweens.
- Side-view gravity platforming, aiming with a second finger, joysticks: one thumb only.
- Falling-block lanes as the main hazard: dodging lives on in telegraphed red ground zones, thrown blocks and your own toppled towers.
- Story, dialogue, missions with ranks, medals, boosts shop, ×2 coin ads, loss-streak assist, leaderboards, multiplayer, 3D.
- Endless mode at launch (could be added later as "Demolition Derby"; the district runs carry retention).
- Banners between waves, and pause menus for picks (replaced by smash-to-pick).
