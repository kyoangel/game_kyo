# PUFFBACK: final game design (single source of truth)

Date 2026-12-09. Round-3 judge output. Workspace `games/puffback`. Inputs:
`docs/specs/game-design/rethink/` round1-A/B/C, round2-P1/P2/P3, round3-critique-{fun,market,build}.
Rule ids R01-R37 = round1-B §2. Any number marked (T) is a tunable default in `src/tuning.ts`.
Do not change numbers in this file without a dated note in §10.

## 1. Decision record

**Spine: P1 PUFFBACK.** Two of three critics picked it (FUN 34/50, BUILD ~30% fail risk, the most
verifiable because the whole game is a pure sim a bot can play). It also keeps the owner's one proven
pleasure: dense, endless falling-junk dodging with one thumb (round1-B §1.7).

| Taken | From | Why |
|---|---|---|
| Dodge falling junk + PUFF to bat it back; the boss is beaten with its own throws | P1 | Twist lands inside 30 s; fixes "boss is a timer" (round1-B §1.2); FUN "best single moment" |
| The sky falls on the beat (arrivals snapped to the 8th-note grid), no timing judge | P2 via FUN graft 1 | Amaze factor at the cost of a scheduler we need anyway. No latency windows, so BUILD's P2 risk (latency, 4/10 verifiability) is avoided |
| Bloom: music layers and sky colour fill in as you play well; the run is fully playable muted | P2 via FUN graft 1 | Reward is visible when muted (MARKET: portal players are often muted) |
| Batted junk chains, sticks, and grows into a visible wrecking ball (the Wrecker) | P3 via FUN graft 2 | Recovers P3's CTR and "Destroy/Collect" appeal (MARKET: P3 CTR 8, conversion 8) inside the P1 spine, with no rope physics |
| Touch-pods: upgrades fall as pods you fly into; no slow-mo, no menu | P3 smash-to-pick via FUN | Removes P1's R07 bend (2 s slow-mo every 20-45 s) and the accidental-steer bug |
| Destruction plays the melody (pickups/sticks = notes of the current chord) | P1 §5 + P3 §5 | Cheap, loose-timed, no calibration (BUILD §5) |
| Toy gate before anything else (G0) | P3 process, BUILD §6 | Fun is the one thing no test proves |
| Phaser 3.90, ~60 tasks, gates G0-G5, no meta before G2 owner OK | BUILD §0, §6 | Phaser 4 migration has no gameplay payoff for v1 (overrides round1-C §4.1) |
| Title PUFFBACK | MARKET name check + judge WebSearch 2026-12-09: no game of that name found (only Puff Up, Puffbomb, Puffball, Pufftris) | Clear, says the verb |

| Rejected | Source of the objection | Resolution |
|---|---|---|
| Default auto-fire (peas from second 0) | FUN "harshest point": dodging becomes optional by minute 3 | **Cut as default.** Auto-fire exists only as one upgrade, *Pea Shooter*, which cannot hurt iron, Spikers or bosses for more than chip damage. Early rewards come from hat-grid gem sprinkles and batting instead (§4) |
| Puffed hitbox bigger than normal (P1 "deliberate risk") | FUN: punishing the signature verb teaches players not to use it | Hurtbox never changes. The cost is the 1.2 s cooldown and the 25 % uptime cap |
| Second-finger puff as the way to puff | FUN ergonomics | Puff = short tap anywhere. A second finger also works but is never needed |
| Steer-to-pick slow-mo bubbles | FUN, MARKET (R07 bend) | Replaced by falling touch-pods |
| 3 named Skies as chapters + Overtime after | FUN: chapters are the structure that lost | One endless rising sky. Bosses are events at fixed times; the sky colour drifts with altitude, no chapter cards, no map |
| 4 pilots, codex, 18 upgrades, 4 evolutions | FUN cuts, BUILD balance space | 2 pilots, 12 upgrades x 4 levels, 2 evolutions at launch |
| P3 core (verlet rope, camera-follow arena, districts, stars) | FUN: throws away falling blocks, thin hour; BUILD: feel unverifiable, scope 5/10 | Keep only its look (visible chunk collage, toppling chains, collapse slow-mo). **P3 is the fallback if G0 fails** (BUILD §5) |
| P2 core (timing pulse, festival map, 35 curated songs) | FUN: maps + muted failure + latency; MARKET: name taken (BeatBloom); BUILD: 55 % fail risk | Only the beat grid and the Bloom were grafted |
| MARKET's "P3 body + P1 scaffolding" | Outvoted: FUN and BUILD both pick P1; owner evidence is for dodging | MARKET's real concern (cover/CTR, first 10 s) is met by putting the Wrecker in the first 10 s (§4) and on the cover (§2) |

## 2. Pitch

- **Title:** PUFFBACK. Store hook: *"Dodge the falling junk storm, puff up to smash it back, and roll the wreckage into a giant wrecking ball."*
- **Core fantasy:** "The storm is ammo." At second 5 you flee the sky. By minute 5 you want the sky to throw more, because every throw becomes part of the ball you hurl back.
- **Cover / thumbnail (1920x1080, 800x1200, 800x800 via `scripts/render-covers.ts`):** Puffo fully puffed (spiky ball, determined face) fills 35 % of the frame, lower-left. Above-right, a Wrecker the size of Puffo x2, a visible collage of crate planks, iron and pebbles with a cyan rim and motion trail, smashing a wall row into flying bricks and a fountain of cyan gems. Sky in full Bloom (candy pink to blue). Magenta junk in the background. Chunky bevel logo top, the O is a puffed Puffo. Must read at 320x180 (R37): one character, one big object, one obvious action.

## 3. Moment to moment

**Logical resolution.** The short side is 720 logical px. Portrait field 720x1280, landscape 1280x720.
The player band is the bottom 40 % of the field height. Lanes: 7 in portrait, 11 in landscape.
Fall time to the player band is in seconds, the same in both orientations, so the beat grid holds.

### 3.1 Controls
| Input | Move | Puff |
|---|---|---|
| Touch | Relative drag, gain 1.5, no smoothing (kit `createInput`, dodge-drop constants), anywhere on screen | A tap: touch-down to touch-up < 150 ms (T) and < 10 px travel. Fires on touch-up. Re-grips (hold > 150 ms or move > 10 px) never puff. A second simultaneous touch also puffs at once |
| Mouse | Puffo follows the pointer clamped to the band, at most 1800 px/s (T), no easing | Left click (fires on mouse-down) |
| Keyboard | Arrows/WASD, top speed 640 px/s in 0.13 s, stop in 0.08 s (R11) | Space or J |
Pause: Esc/P or the pause button. Blur pauses (also the CrazyGames ad hooks).

### 3.2 Verbs (T)
- **Move:** free 2D inside the band. Puffo leans up to 14 degrees with vx and squashes on stop (R14).
- **Puff:** inflates the visual to 1.8x for 0.30 s, cooldown 1.2 s (floor 0.6 s with upgrades) shown as a ring on the body. Puff radius 86 px from the centre. Batable junk entering the radius during the window is **batted**. The hurtbox does not change.
- **Bat:** batted junk gets speed 950 px/s + 30 px/s per mass, angle = straight up + Puffo vx x 0.02 deg per px/s (clamped +/-25 deg) + contact offset (+/-10 deg). It switches to the friendly look at once: cyan rim (#2EE6C5) + trail. Hit-stop 50 ms + 10 ms per mass (max 90), shake 0.25 + 0.03 per mass.
- **Graze:** hazard passes within 30 px of the hurtbox edge: +1 combo, pitch-stepped tick, pop scaled by closeness (R18).
- **Combo:** +1 per graze, bat, stick and pod. Decays to 0 if 2.0 s pass with no combo event. A hit sets it to the floor of the Bloom level below (§3.6).
- **Hitboxes:** Puffo visual 96 px, hurtbox circle 68 % (65 px). Junk 90 % of visual (R12). 3 hearts, 1.0 s i-frames with blink, rare heart pod.

### 3.3 Hazards and enemies (all danger-family magenta/red, hard-edged; §6)
| Thing | Mass | From | Behaviour | Answer |
|---|---|---|---|---|
| Pebble trio | 1 each | 0:00 | Falls at base speed | Dodge or bat |
| Crate | 3 | 0:04 | 0.85x speed, bigger | Bat: big stick value |
| Iron Weight | 5 | 0:18 | 1.25x speed; lane shadow 0.7 s ahead; indestructible unless batted | Dodge, or bat = the best ammo |
| Bomb | 2 | 0:35 | Ticks; explodes 2.5 s after entering the band, radius 140 | Bat it: explodes on its first impact, clears junk to gems |
| Wall row | 3 per brick | 0:40 | A row of crates with a 1-2 lane gap | Thread the gap, or bat into it: TOPPLE cascade (§3.4) |
| Grump | (5 gems) | 0:30 | Drifts sideways in the top 30 %, drops slow orbs (mass 1, batable) | Hit it with batted junk |
| Chomper | 3 | 2:00 | Glows 0.7 s, then dives at Puffo's x | Dodge, or bat it while diving |
| **Spiker** | - | 3:15 | Spiked ball, **not batable**; hurts through a puff. Spiky silhouette, no rim | Dodge only. Keeps dodging essential |
| Splitter | 2 | 4:30 | Splits into 3 pebbles when struck | Feeds Wrecker growth |
Every falling thing casts a lane shadow in the band >= 0.5 s before contact (R24). Fairness: the
validator (ported `firstDeadEnd`) treats all junk as solid. **Puff is never required for a safe path** (R09).

### 3.4 Wrecking-ball growth (the Wrecker)
1. A batted object is a projectile with mass m. When it hits falling junk j: if j.mass <= m + 2, j **sticks** (m += j.mass, radius = 18 px x sqrt(m), the chunk sprite is attached at its contact angle, a chord note plays, j drops its gems at the spot, speed -8 %). Otherwise both bounce and j is knocked aside and stunned 0.5 s.
2. Mass cap 12 (Sticky Ball upgrade +3 per level). Above the cap, struck junk shatters to gems instead of sticking.
3. Wall bricks hit by a projectile with m >= 3 are knocked out and push both neighbours, which push theirs while the push budget lasts (budget = m bricks): "TOPPLE xN". All knocked bricks become gems.
4. When the projectile leaves the top edge or drops below 300 px/s: if m >= 4 it falls back as a **Wrecker** that orbits Puffo at 140 px radius, 2.5 rad/s, for 4 s + 0.5 s x m (max 10 s), smashing and sticking any junk it touches. If m < 4 it bursts into m x 2 gems.
5. **LAUNCH:** a puff while a Wrecker orbits throws it up at 1100 px/s along the aim rule (§3.2), and it keeps sticking. If the orbit ends unlaunched, it bursts into m x 2 gems.
6. One Wrecker at a time (Junk Moon evolution: one permanent Wrecker + one normal one). Damage to enemies and bosses = 3 x m, launched x1.5. Bombs inside a ball detonate on the next impact (radius 160).
7. Visual: a cap of 16 chunk sprites per ball; extra mass only grows the radius. Baked to one texture when the ball goes to orbit (perf, BUILD §3.3).

### 3.5 Beat quantisation (no judge)
- Clock: `AudioContext.currentTime` when audio is running, else `performance.now()`. Same grid either way. Positions are integrated with dt, but each spawn **schedules its arrival time** (the moment it crosses the band top) on the grid, and spawn time = arrival - fall time.
- Tempo per movement: 120 BPM (0:00-2:30), 128 (2:30-5:30), 136 (5:30-8:30), 144 (8:30+). Tempo changes only on a bar boundary, at boss entries.
- Instrument mapping: **kick** = heavy arrivals (crate, iron, bomb, wall) on beats 1 and 3; **snare** = pebble trios on beats 2 and 4; **hats** = gem sprinkles and single pebbles on off-beat 8ths; **crash** = boss throws on bar 1 of a 2-bar phrase.
- The director picks from a library of 1- and 2-bar patterns (data, with a difficulty cost) to hit the target density (§3.8). Density rises by filling more grid slots, not by breaking the grid.
- Player events are never judged against the beat. Pickup notes and stick notes are scheduled to the next 16th (<= 125 ms at 120 BPM). The visual pop is immediate.

### 3.6 Bloom (music + sky filling in)
Levels B0-B4 at combo 0 / 10 / 20 / 35 / 50 (T). Rising: the new layer enters on the next bar, the sky
saturation/brightness lerps over 1 bar, and 1 more background layer lights up. A hit drops one level
(the layer leaves on the next bar) plus a 1-beat low-pass "flinch". Layers: B0 drums + bass; B1 + arp;
B2 + pad; B3 + lead; B4 + bell counter-melody and a full-colour sky with confetti pulsing on the kick.

### 3.7 Upgrade pods and the upgrade list
- XP = gems collected. Pods drop at XP 12, then each threshold = previous x 1.32 (T): first pod near 0:15, then every 25-40 s (R27).
- **Pod drop:** 3 pods enter in the next bar, spaced >= 2 lanes apart, placed by the fairness validator, falling at 0.6x junk speed. Fly into one (or bat it) to take it; the other two burst into gems after 1.0 s. A pod not taken in 4 s gives a free combo of +5 and bursts. No slow-mo, no menu, no pause. The pod shows a 64 px icon and the level pips.
- Offers are 3-of-12 weighted; the first offer is curated (Big Puff / Sticky Ball / Magnet Belly). Each upgrade has 4 levels. **B** = behaviour changer (7 of 12).

| # | Upgrade | Per level |
|---|---|---|
| 1 | Pea Shooter (B) | Auto peas upward 2/3/4/5 per s, 1 damage. Peas break pebbles only; iron/Spiker immune; vs boss 0.25 dmg |
| 2 | Big Puff | Puff radius +15 % |
| 3 | Quick Puff | Cooldown -12 % (floor 0.6 s) |
| 4 | Sticky Ball (B) | Wrecker mass cap +3, orbit +1.5 s |
| 5 | Heavy Return (B) | Batted objects pierce 1/1/2/2 targets and split into 2/2/3/3 fragments on their last hit |
| 6 | Spiky Puff (B) | Each puff fires 6/8/10/12 spikes in a ring (1 dmg each, can break pebbles) |
| 7 | Thunder Tail (B) | Each graze arcs lightning to 1/2/2/3 targets (2 dmg) |
| 8 | Bubble Mines (B) | Every 3rd/3rd/2nd/2nd puff drops a mine that rises and pops (radius 90-130) |
| 9 | Magnet Belly | Gem pickup radius +30 % |
| 10 | Combo Keeper | Combo decay window +0.4 s |
| 11 | Shield Cheeks (B) | Absorbs 1 hit; recharges in 20/16/13/10 s |
| 12 | Puffer Heart | +1 max heart and full heal (offered at most twice) |
Evolutions (both parents at level 4, then the next pod drop includes a gold pod):
**Urchin Nova** = Big Puff + Spiky Puff: each puff is a screen-wide spike burst. **Junk Moon** = Sticky
Ball + Heavy Return: one permanent orbiting Wrecker (the thumbnail moment).

### 3.8 Escalation curve (T)
| Run time | Arrivals/s | Fall time | New |
|---|---|---|---|
| C+0.6 s | first arrival | 1.9 s | pebbles, gem sprinkles |
| 0:05 | 1.4 | 1.9 s | crates |
| 0:45 | 1.8 | 1.75 s | bombs, walls, Grumps, iron (from 0:18) |
| 2:00 | 2.4 | 1.55 s | Chompers |
| 4:00 | 3.0 | 1.35 s | Spikers (3:15), Splitters (4:30) |
| 6:00 | 3.6 | 1.2 s | denser pattern library tier |
| 9:00+ | 4.5 cap, then +5 % fall speed per minute | floor 1.0 s | mixed boss rematches |
Density never drops (R08), except during a boss, where rain falls to 60 % and boss throws make up the rest.
No banners. The altitude meter (one HUD element) rises; the sky gradient drifts dawn -> day -> sunset -> night -> aurora over 12 min.

### 3.9 Boss events (one endless sky)
They enter while rain continues, with a <= 1.5 s intro (R07). An HP bar replaces the altitude meter.
Each boss **physically throws junk from its position**, and that junk is the best ammo. Bosses take
damage only from batted junk, Wrecker hits, spikes, mines and lightning (peas chip only). Target time
to kill 45-75 s for a median build. If it is not dead after 90 s it flies off (no chest, the run goes on).
Kill: 600 ms slow-mo, flash, sting on the bar, a gem chest, +20 feathers (R22; input never blocked).
1. **Bulk the Crate Crab** (2:30). Walks the top edge, lobs crates in arcs. Claw slam: 2 lanes red-shadowed for 0.8 s; then the belly lid opens 1.5 s (2x damage). Phase 3 throws iron weights.
2. **Madame Magnet** (5:30). Swings iron weights on chains; phase 2 pulls gems toward herself (collect under her); phase 3 flings everything she pulled, and batting it back is the big damage.
3. **Storm Kettle** (8:30). Steam-bomb spreads; a 1 s whistle before each boil-over curtain (a non-batable wall with a gap). Final phase: spits its lid; batting the lid into the spout is the kill shot.
After 11:30 the cycle repeats with HP x1.6 and a remixed attack order.

### 3.10 Run length, death and retry
Targets: novice bot dies at 60-150 s; median good bot 4-7 min; skilled human 10+ min (R31).
Death: 80 ms hit-stop, 300 ms slow-mo, the results card slides up at 0.6 s; input armed at 0.8 s; tap
anywhere / Space restarts; the field is live again at once with no countdown. **Death to control <= 1.5 s**
(hard cap 2 s). Results card: time vs best, feathers earned, one moving bar, 3 buttons max (Retry big
and focused, Nest, Daily). Rewarded revive (G5, CrazyGames only): a small opt-in button on the card,
once per run, never blocks Retry.

## 4. First 60 s storyboard (load time / C = moment of control)
| Load | Game | What happens | Rules |
|---|---|---|---|
| 0.0-1.5 s | - | Boot, first payload < 2 MB (code art, drums+bass stems; others lazy-load) | R01 |
| 1.5 s | - | Field already live: the sky scrolls in dusk colours, Puffo bobs, pebbles fall on a silent grid. A ghost thumb slides under Puffo. Small logo top-left. No title screen on a first visit | R04, R36 |
| ~2.5 s | C+0 | First touch/click/key moves Puffo and unlocks audio. Drums + bass enter on the next beat. The logo flies off | R01, R02 |
| 2.8 s | C+0.3 | Hat sprinkle: 3 cyan gems fall beside Puffo's lane; touching them chimes 3 rising notes | first reward <= 1 s |
| 3.1 s | C+0.6 | First pebble trio on the snare, in Puffo's lane, with lane shadows | R03 |
| 3.5 s | C+1.0 | A pebble enters the puff radius: a pulsing ring + tapping-finger icon on Puffo (no words). Tap: PUFF, the pebble rockets up, hits a second pebble, **they stick** (mass 2), 4 gems rain down | R13 |
| 4-12 s | C+1.5-9.5 | 1.4 arrivals/s, alternating lanes. At C+4 the first crate (kick). At C+6 the first graze: "close!" pop + pitch step. The tap icon shows for the first 3 batable approaches, then hides | R06, R17, R18 |
| 9-12 s | C+7-9.5 | A crate batted into a pebble trio makes mass 6 -> **first Wrecker** drops into orbit around Puffo, smashing pebbles for 7 s. Combo 10 -> B1: the arp enters on the bar and the sky brightens | screenshot moment in the 10 s window (MARKET) |
| 13-15 s | C+11-12.5 | Tap while orbiting: **LAUNCH!** The Wrecker climbs through 4 pebbles; gem fountain | R16 |
| 17.5 s | C+15 | **First pods** (Big Puff / Sticky Ball / Magnet Belly) fall in the gaps; fly into one: chord sting, the upgrade appears on Puffo | R27, R07 |
| 20.5 s | C+18 | First Iron Weight, shadow 0.7 s ahead, peas none. Batted = "BACKFIRE!", 90 ms hit-stop, snare accent; it smashes a crate column | twist proof |
| 22-37 s | C+20-35 | First Grump at C+28 (hit it with batted junk: 5 gems). Combo 20 -> B2: pad enters, hills light up. First hit taken around here for a novice: shake, flinch, one layer leaves on the bar | R15, R33 |
| 37.5 s | C+35 | First bomb: bat it into a cluster -> radial clear and gem burst | R28 |
| 42.5 s | C+40 | First wall row with a 2-lane gap; a mass >= 3 projectile topples it: "TOPPLE x5" | amaze beat |
| 47-57 s | C+45-55 | Second pod drop. Density 1.8/s | R08 |
| 62.5 s | C+60 | Typical state: 2 upgrades, ~120 gems, 8-12 puffs, 1-2 Wreckers made, 0-1 hearts lost, Bloom B1-B2 | R29 starts |
No text tutorial, no banner, no pause anywhere in the first minute. Max gap between positive events 1.5 s (R17).

## 5. Meta (light, built at G5 only)
- **Feathers:** every run pays: floor(seconds / 10) + 20 per boss + 5 % of gems; first Daily run x2.
- **Nest board:** 10 permanent nodes, all visible, the first costs 15 so run 1 buys one: +1 start heart, +10 % magnet, start with a level-1 pod pick, 1 reroll per run (puff a pod twice), -5 % puff cooldown, +1 pod per drop at the first drop, +15 % Wrecker orbit, gem value +10 %, combo floor +5, Shield Cheeks start. Costs 15-400.
- **Pilots (2):** Puffo (standard). Pip the hedgehog-bird, unlocked by surviving 5:00: innate Spiky Puff level 1, cooldown 1.4 s.
- **Daily Sky:** a date-seeded pattern order + one modifier (e.g. "Heavy Day: double iron, x2 batted damage") with its own best.
- Saved through kit `save.ts` + platform storage. A first visit has no title screen; the next visits open on the live field with a small Nest button.
- **Cut for v1:** codex, pilots 3-4, skins/shop, missions, medals, achievements, leaderboards, named skies, stage select, story, x2 coin ads, default revive countdown, settings beyond mute / reduce motion / quality.

## 6. Art bible and audio bible

### 6.1 Art ("candy sky, vector cute": SVG strings rasterised at boot, multi-part rigs, gradient + rim light)
| Role | Hex | Rule |
|---|---|---|
| Sky B0 (dusk, muted) | #5B6C8F -> #9AA5C4 | low saturation, hazards pop |
| Sky B4 (full Bloom) | #6EC6FF -> #FFD6E8 | altitude tints it toward sunset #6B4C9A/#FF8FA3 and night #1B1F4B/#3A7CA5 |
| Parallax hills/islands | #9BE8C8, #6CC4A1 | 3 layers; speed tracks density, lights track Bloom (R36) |
| Hero Puffo | body #FFC23D, belly #FFF1D6, beak/feet #FF8A3D, cheeks #FF8FA3, outline #8A4B00 | round, 96 px, eyes with 2 highlights |
| Danger family | #FF2E63, #C9184A, outline #3A0F2E; iron #39375B + #FF2E63 rim; Spiker #C9184A with white spikes | angular, frowning, hard edges; never round-cute |
| Friendly / reward | gems #2EE6C5, batted rim + trail #2EE6C5, feathers #FFE066, pods white glass + gold #FFE066 rim | round, soft, bloom allowed |
| UI | panel #24305E, text #FFFFFF, accent #FFD23F | chunky OFL display font, glossy 9-slice |
- Batable vs not: batable junk shows a thin cyan "tick" glint when it enters puff range; Spikers never do.
- Puffo is nervous at 1 heart, smug at combo 20+; puffed pose = spiky ball. Upgrades are worn (spike crown, seed ring, lightning tail, bubble backpack).
- **FX budget:** postFX bloom only on gems, pods, batted trails and the puff flash; camera vignette 0.25. Live particles <= 250, live entities <= 300 (asserted in tests). The FPS probe drops bloom, then halves particles, under 50 fps for 2 s.
- **Layout:** Portrait: HUD top strip (hearts left, altitude/boss bar centre, pause+mute right), XP bar as a thin rim under it. Landscape: the field uses the full width (11 lanes), HUD in the top corners, nothing over the central 60 % band (R25). HUD = 4 elements. Text >= 28 px logical, >= 16 px physical at 800x450.

### 6.2 Audio bible
- **Stems:** per movement (4 movements, 120/128/136/144 BPM, major/mixolydian, "sunny chiptune-pop"), 5 time-aligned stems: drums, bass, pad, arp, lead, plus a bell layer for B4 and one boss lead per boss. 16-bar A-A-B-A, rendered offline (OfflineAudioContext script -> ogg + mp3), 2-4 MB total; only movement 1 drums+bass are in the first payload.
- **Intensity:** Bloom drives layers (§3.6). Boss: boss lead replaces lead; drums double-time below 25 % boss HP; at 1 heart a low-pass closes and a heartbeat kick plays. Big hits duck music 4 dB for 200 ms.
- **In key:** the render script exports `chords.json` (bar -> chord, scale). All melodic SFX (gem, stick, pod, graze tick) pick from the current chord's pentatonic and are scheduled to the next 16th; their pitch never jitters (velocity/timbre jitter instead, R20 bent for melodic SFX only). Non-melodic SFX get +/-8 % pitch and volume.
- **SFX (25 ids, one event each, R19):** move-whoosh (fast drag), puff, puff-whiff (no contact), bat-light (m<=2), bat-heavy (m>=3), backfire (iron batted), stick, wrecker-form, launch, topple, bomb-tick, bomb-boom, gem (melodic), graze (melodic ladder), pod-land, pod-take, evolution, hit-taken, heart-lost, shield-pop, bloom-up, bloom-down (flinch), boss-intro, boss-hit, boss-kill. UI tap/back reuse the kit UI clicks outside play.
- **Muted-playable rule:** no game rule depends on hearing. Every audio cue has a visual twin (bomb tick = flashing fuse, kettle whistle = steam jet, bloom = sky colour). The bot gates in §8 run with audio disabled. The game never waits on AudioContext.
- **Offline checks the AI runs (`scripts/audio-check`):** integrated loudness of the full mix -16 +/- 1 LUFS (BS.1770 K-weighting in JS); true peak < -1 dBTP (4x oversampled); zero samples at |x| >= 0.999 per stem; stem lengths equal in samples; loop seam: last vs first 50 ms RMS within 3 dB and edge sample jump < 0.05; onset detection on the drums stem within +/-5 ms of the grid; every note event in the generator log is in its bar's scale; SFX peak <= -1 dBFS and SFX bus 1-4 LU over music (R34); spectral centroid per stem inside its band (bass < 400 Hz, lead 1-4 kHz). **These prove "not broken", not "good": the owner listens to the rendered .ogg at G2, and no audio task is done on numbers alone** (BUILD §6).

## 7. Listing-quality acceptance checklist (stop condition for the project)
All must be green, with evidence (test output, screenshots, perf log) committed or pasted in the gate report.
**A. Time to fun:** [ ] R01 control <= 3 s cold desktop, and gameplay <= 10 s on Playwright "Fast 4G" + 4x CPU [ ] R02 <= 1 input [ ] R03 first threat <= 1.5 s after control [ ] R04 no tutorial text at 2.5 s [ ] R05 death to control <= 1.5 s.
**B. Density:** [ ] R06 >= 2 decisions per 3 s [ ] R07 no field freeze > 1.0 s (boss intro <= 1.5 s) [ ] R08 per-10 s arrivals non-decreasing for 90 s [ ] R09 0 dead ends over 1000 seeds, with Puff disabled in the validator.
**C. Feel:** [ ] R10 1-frame drag latency [ ] R11 key accel/stop [ ] R12 hitboxes in range [ ] R13 bot puffs >= 6/min and a puffing bot beats a no-puff bot's median run by >= 25 % [ ] R14 lean/squash per input [ ] tap-vs-regrip test: 200 synthetic re-grips trigger 0 puffs.
**D. Juice:** [ ] R15-R18 fx spy [ ] R19 25 SFX ids, none shared [ ] R20 [ ] R21 shake cap + reduce motion [ ] R22.
**E. Readability:** [ ] R23 hazard vs background luminance contrast >= 3:1 by pixel sampling, at every Bloom level and altitude tint [ ] R24 telegraph >= 0.5 s [ ] R25 HUD <= 4 [ ] R26 text sizes, plus >= 16 px physical at 800x450.
**F. Progression:** [ ] R27 cadence over a 10-min bot run [ ] R28 >= 50 % of gem value within 120 px of hazard paths [ ] R29 clearing power >= 3x by minute 5 (target 5x) [ ] R30 12 upgrades, 7 behavioural, 2 seeds share <= 60 % picks [ ] R31 novice 60-150 s, median 4-7 min [ ] R32 results card.
**G. AV:** [ ] R33 layer changes on bar boundaries (hook log) [ ] R34 + §6.2 analyzer green [ ] R35 4x CPU throttle: p95 frame <= 16.6 ms, <= 2 % frames > 25 ms in the densest 30 s fixture (boss 3 + Junk Moon + Urchin Nova) [ ] R36 [ ] R37 320x180 capture judged by a fresh agent.
**H. CrazyGames technical:** [ ] initial download <= 8 MB (portal cap 20 MB mobile home), first payload < 2 MB, total < 50 MB, < 1500 files [ ] Chrome, Edge, Safari (WebKit Playwright) run with no console errors [ ] both orientations, resize/rotate mid-run without loss [ ] 1920x1080, 800x450, 720x1280, 360x640 render legibly [ ] SDK: loading start/stop, gameplayStart/Stop, midgame ad only between runs and never in the first run, pause + mute during ads, rewarded opt-in [ ] progress saved through platform storage [ ] no external links, no third-party assets except CC0 Kenney with a licence manifest in `check:assets` [ ] `npm run test:smoke`, `test:portals`, `check-artifact` green.
**I. Owner sign-off:** [ ] own site (GitHub Pages) live, verified by `gh run watch` + curl of the live version [ ] owner played >= 3 full runs and says "listing quality" [ ] owner approved the music by ear [ ] 10 s stranger test (optional, MARKET §5) [ ] then the `publish-crazygames` skill.
Post-listing metrics (10+ min avg, D1 10-15 %, conversion 80 %+) are measured by the portal; pre-launch proxies are the bot run lengths, R27 cadence and the first-60 s timeline.

## 8. Build gates (~62 tasks; no meta before the G2 owner OK)
Every gate runs automatically: `vitest` (pure sim modules), the headless sim + bots (novice/good/no-puff,
audio off), Playwright screenshots at **1920x1080, 800x450, 720x1280** (plus 360x640) as a contact sheet
under `docs/specs/puffback/shots/G<n>/`, and the perf probe (CDP 4x throttle). The gate report goes to
`docs/plans/` (the plan file) with numbers; the owner plays only after the automatic checks pass.

| Gate | Contents | Tasks | Automatic exit checks | Owner playtest |
|---|---|---|---|---|
| **G0 toy spike** | `games/puffback` scaffold (`npm run new-game`); Phaser 3.90 bloom + vignette bake test; move + puff + bat + stick + Wrecker orbit/launch; beat-quantised rain (pebble/crate/iron) with a synth click track; gems; Bloom sky saturation; 300-entity stress mode; headless sim + 3 bots; CDP perf harness. Placeholder shapes in the final palette | ~6 | p95 <= 16.6 ms at 300 entities under 4x throttle; puff bot >= 6 puffs/min and beats the no-puff bot by >= 25 %; 0 re-grip puffs; R09 0 dead ends | 5 min on phone + desktop: is puffing more fun than plain dodging at the 3-min mark? Does the beat rain feel good? |
| **Kill criteria G0** | Perf fail after one optimisation pass, or the bot shows puff is dominated (no-puff wins), or the owner says plain dodging is more fun | | -> pivot: owner fails puff but likes the beat rain = "dodge-drop 2.0" (beat rain + Bloom + pods, no bat). Owner fails both = fall back to P3 spike (BUILD §5) | |
| **G1 core** | Director + pattern library + fairness; all §3.3 hazards except boss; pods + upgrades 1-8; Wrecker rules complete; hearts, combo, Bloom visuals; results card + retry; both orientations layout; `__pb` test hook (arrivals, events, fx spy, hud) | ~15 | §7 A-F hooks (except R29-R31 full), fairness 1000 seeds, bot run 2-6 min, contact sheets at 4 viewports at t=3, 15, 20, 45 s | 10-min session: is it fun? |
| **G2 boss + audio** | Bulk; boss framework (phases, throw-from-position, flee at 90 s); kit stem player + offline render script + Bloom layer driver + `chords.json`; 25 SFX; audio analyzer | ~14 | analyzer green; boss TTK 45-75 s for the good bot; perf at boss phase 3; layer log on bars | Boss fight + listen to the rendered stems (owner = the only ear) |
| **G3 art pass** | SVG rig library: Puffo (8 parts), junk set, enemies, Bulk, pods, sky/parallax, logo, cover SVGs | ~10 | R23 contrast sampling, texture budget, `check:assets`, R37 320x180 capture judged by a fresh agent | Look and charm |
| **G4 breadth** | Madame Magnet, Storm Kettle, upgrades 9-12, 2 evolutions, tempo movements 2-4, the endless loop after 11:30 | ~9 | R29 >= 3x (target 5x) by min 5, R30 pick overlap <= 60 %, R31, worst-case perf fixture | Full 10-min run |
| **G5 meta + ship** | Feathers, Nest, Pip, Daily, platform wiring (CrazyGames + site adapters), rewarded opt-in, store covers + video (`covers`, `store-video`), deploy to own site | ~8 | all of §7 A-H; `test:smoke`, `test:portals`, `check-artifact`; live-site curl | Pre-submit run on own site, then `publish-crazygames` |
Hard rules: every pool has a cap asserted in a test; every new asset gets a contact sheet; each gate is a
batch that passes the pre-push hook; push to own site after G1, G2, G4, G5 so the owner plays the live build.

## 9. Reuse map (additive only: existing games and kit behaviour stay unchanged)
| Need | Reuse | Note |
|---|---|---|
| Boot, scenes, i18n, save, session, results, manifest | `packages/game-kit`: `defineGame`, `kit.ts`, `runFlow`, `session`, `save`, `results`, `i18n`, `manifest`, `theme`, `scenes/PreloadScene` | Do not use `GameOverScene`'s default 5 s revive; the results card is in-scene |
| Input | `input/input.ts` `createInput` (relative drag), `input/vector.ts` `keyVector` | Add the tap-vs-regrip classifier as a new kit helper `input/tap.ts` |
| Juice | `juice/fx.ts`, `juice/trauma.ts`, `juice/textures.ts` | Add scale punch, target hit-flash, zoom punch (additive) |
| Audio | `audio/audio.ts` buses, mute, ad pause; `audio/samples.ts` `SampleBank`; `audio/notes.ts` `pentatonic` | New kit module `audio/stems.ts` (synced stems, bar-quantised gains, beat clock) so it stays reusable for the sellable-template goal |
| Layout | `ui/fit.ts`, `ui/landscape.ts`, `ui/button.ts`, `ui/topRight.ts`, `frameProvider.ts` | |
| Platform | `packages/platform`: `adapters/crazygames.ts`, `site.ts`, `local.ts`, `adEvents.ts`, `intervalGate.ts`, `storage.ts`, `locale.ts`, `withTimeout.ts` | |
| Sim helpers | Copy (not import) `games/dodge-drop/src/fairness.ts`, `rng.ts`, `graze.ts`, `combo.ts` ideas into `games/puffback/src/sim/` | dodge-drop untouched |
| Tooling | `scripts/new-game.ts`, `render-covers.ts`, `store-video.ts`, `check-artifact.ts`, `check-assets.ts`, `build-portals.ts`, `publish-payload.ts`; `e2e/crazygames-viewport.spec.ts` + `rwd.spec.ts` patterns | Add `e2e/puffback.spec.ts`, `scripts/audio-check.ts`, `scripts/render-puffback-music.ts` |
New game code: `games/puffback/src/{sim/*, scenes/*, art/*, audio/*, tuning.ts}`. The sim is pure TS with fixed dt and seeded RNG, with no Phaser imports, so the bots run in vitest.
`games/chrono-rush`, `dodge-drop`, `neon-rush-stages` and `workspace-*` are not touched.

## 10. Change log
- 2026-12-09: created by the Round-3 judge.
