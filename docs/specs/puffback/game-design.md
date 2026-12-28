# PUFFBACK: final game design (single source of truth)

Date 2026-12-09. Round-3 judge output. Workspace `games/puffback`. Inputs:
`docs/specs/game-design/rethink/` round1-A/B/C, round2-P1/P2/P3, round3-critique-{fun,market,build}.
Rule ids R01-R37 = round1-B §2. Any number marked (T) is a tunable default in `src/tuning.ts`.
Do not change numbers in this file without a dated note in §10.

## 1. Decision record

**Spine: P1 PUFFBACK.** Two of three critics picked it (FUN 34/50, BUILD ~30% fail risk, the most
verifiable because the whole game is a pure sim a bot can play). It also keeps the owner's one proven
pleasure: dense, endless falling-junk dodging with one thumb (round1-B §1.7). **2026-12-11:** the falling
field was replaced by a full-screen arena swarm after the G0 owner playtest (last row of the table below); the spine (puff, bat, Wrecker, beat, Bloom) stays.
**2026-12-12:** the puff became automatic after the G1 owner playtest (the player only moves; LAUNCH is an optional
button); identity is kept by the momentum rule and "damage only from batting" (§3.0).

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
| **2026-12-11 pivot: full-screen arena swarm.** Free 2D movement over an unbounded sky with a follow camera; enemies come from every side; batted enemies are the weapon (bat -> stick -> Wrecker -> LAUNCH); beat spawns, Bloom, pods, boss events stay | Owner G0 playtest 2026-12-11: *"Currently it's so-so. But it's a bit like a Vampire-Survivors-like concept: monsters all come toward you, and defeating them and using them as weapons is decent; this is much more fun than pure dodging. Why can the character only move in the lower middle, not across the whole screen?"* | The owner's fun is "enemies come to me, I turn them into weapons", not dodging; the band felt cramped (G0 concern 4). Takes back only P3's camera-follow idea (not rope, districts, stars) |
| **2026-12-11 identity rule: not a Vampire Survivors clone** (owner: "Won't this end up exactly like Vampire Survivors?") | Commander decision | Hard rules in §3.0: no weapon (enemies are the weapon), timed active verb, physical growth, beat-synced swarm. Checked by a bot test (§7 C) |
| **2026-12-12 G1.5: auto-puff, optional LAUNCH, easier start, fair swarm.** Puffo puffs by itself; the player only moves. A big LAUNCH button (and click / Space / quick tap) throws the Wrecker as a super; the orbit end throws it automatically. Gentler first minute + gem heal; swarm leftovers disperse and walker density around Puffo is capped (R09); Bloom B4 is a peak, not a state | Owner G1 playtest 2026-12-12: *"After playing I understand why survivor games are popular: having to press attack myself is really annoying XD, and I lose very quickly."* | Pressing to attack was friction, not skill. Skill moves to positioning: charge batables into your front arc, lure hordes into the Wrecker, dodge Spikers. Still no gun: damage only from batted enemies, balls, the Wrecker and bat-amplifying upgrades; a Puffo that stands still kills nothing (§3.0). Numbers chosen by bots (§10, plan G1.5 report) |

| Rejected | Source of the objection | Resolution |
|---|---|---|
| Default auto-fire (peas from second 0) | FUN "harshest point": dodging becomes optional by minute 3 | **Cut as default; re-confirmed 2026-12-11 as a hard rule (§3.0).** *Pea Shooter* is an optional weak upgrade that only stuns, never kills, and is never in the first offer |
| Puffed hitbox bigger than normal (P1 "deliberate risk") | FUN: punishing the signature verb teaches players not to use it | Hurtbox never changes. The cost is the 1.2 s cooldown and the whiff penalty (§3.2) |
| Second-finger puff as the way to puff | FUN ergonomics | Puff = short tap anywhere. A second finger also works but is never needed. **Superseded 2026-12-12: the puff is automatic; taps only LAUNCH** |
| Manual tap-to-puff (G0-G1) | Owner G1 playtest 2026-12-12 ("having to press attack myself is really annoying") | Auto-puff with the momentum rule (§3.2); tapping is never required |
| Steer-to-pick slow-mo bubbles | FUN, MARKET (R07 bend) | Replaced by touch-pods |
| 3 named Skies as chapters + Overtime after | FUN: chapters are the structure that lost | One endless sky. Bosses are events at fixed times; the sky colour drifts with time, no chapter cards, no map |
| 4 pilots, codex, 18 upgrades, 4 evolutions | FUN cuts, BUILD balance space | 2 pilots, 12 upgrades x 4 levels, 2 evolutions at launch |
| P3 core (verlet rope, camera-follow arena, districts, stars) | FUN: throws away falling blocks, thin hour; BUILD: feel unverifiable, scope 5/10 | Keep only its look (visible chunk collage, toppling chains, collapse slow-mo). The camera-follow arena came back on 2026-12-11 (owner evidence); rope, districts, stars stay rejected |
| P2 core (timing pulse, festival map, 35 curated songs) | FUN: maps + muted failure + latency; MARKET: name taken (BeatBloom); BUILD: 55 % fail risk | Only the beat grid and the Bloom were grafted |
| MARKET's "P3 body + P1 scaffolding" | Outvoted: FUN and BUILD both pick P1; owner evidence is for dodging | MARKET's real concern (cover/CTR, first 10 s) is met by putting the Wrecker in the first 10 s (§4) and on the cover (§2) |

## 2. Pitch

- **Title:** PUFFBACK. Store hook: *"No weapons. Your enemies ARE the weapon. Puff the swarm back on the beat and roll it into a giant wrecking ball."*
- **Core fantasy:** "The swarm is ammo." At second 5 you flee the swarm. By minute 5 you want it to come closer, because every enemy becomes part of the ball you hurl back.
- **Cover / thumbnail (1920x1080, 800x1200, 800x800 via `scripts/render-covers.ts`):** Puffo fully puffed (spiky ball, determined face) fills 35 % of the frame, lower-left. Above-right, a Wrecker the size of Puffo x2, a visible collage of crate planks, iron and pebbles with a cyan rim and motion trail, smashing a wall row into flying bricks and a fountain of cyan gems. Sky in full Bloom (candy pink to blue). Magenta junk in the background. Chunky bevel logo top, the O is a puffed Puffo. Must read at 320x180 (R37): one character, one big object, one obvious action.

## 3. Moment to moment (arena, revised 2026-12-11)

**Arena and camera.** Puffo floats in an **unbounded open sky plane** (no gravity, no walls, no corners). The
camera is locked to Puffo with look-ahead 0.25 s x velocity (max 90 px), lerp 0.2/frame (T). The view is 720
logical px on the short side: portrait 720x1280, landscape 1280x720 (at 800x450 the scale is 0.625, Puffo = 60 px
physical). Why not a screen-sized arena: a 720-wide portrait screen leaves no room to kite a horde, corners become
unfair traps, and the two orientations would play differently. With the follow camera the screen is always full of
threats, every spawn is off-screen, and the full view is playable in both orientations (fixes G0 concern 4).
Background: 3 tiled parallax layers (far clouds 0.2x, islands 0.5x, near puffs 0.8x) so motion always shows (R36).
Plain float world coordinates (a 15-min run stays < 1e6 px). Code: `field.ts` becomes the view (w, h, no lanes/band).

### 3.0 Identity guardrails (hard rules; any change needs the owner's OK and a §10 note)
1. **No weapon.** Puffo has no default attack. Damage comes only from timed puffs (bat), batted projectiles, the
   Wrecker, and upgrades that amplify batting. Pea Shooter is an optional weak upgrade that stuns and never kills,
   and is never in the first offer.
2. **Positional verb (revised 2026-12-12, owner-approved via the commander).** Puffo puffs by itself, but only a
   *moving* Puffo bats: the puff bats what lies in the front arc of its motion, and a puff while (nearly) standing still
   only shoves (§3.2, momentum rule). So the bat (0.30 s window) is still the only way to start damage, and skill is
   positioning: charging batables into the front arc, luring hordes into the Wrecker's path, dodging Spikers.
   Standing still kills nothing (Spiky Puff / Bubble Mines fire only on batting puffs); with no bat in the last 10 s
   nothing Puffo owns can kill (an orbit lasts <= 10 s; Junk Moon only smashes for 3 s after a bat or launch).
   Checked (§7 C): a Puffo that stands still dies within 30 s and kills 0; every kill traces to a bat.
3. **Physical growth.** Power is the ball you build from enemies (mass, radius, chunks you can see), plus pods
   that change how batting works. No weapon slots, no stat-only level screens.
4. **Beat-synced swarm.** Spawns land on the 8th grid, walkers hop on the beat, and Bloom layers follow play (§3.5-3.6).
5. **First ammo without a gun:** the opening enemies are fragile Pebble Mites (mass 1, 1 HP) that a puff pops
   straight into a mass-1 projectile; the director's ammo guarantee (§3.2) brings one into range every beat early on.

### 3.1 Controls
**Revised 2026-12-12 (G1.5): the player only moves; Puffo puffs by itself (§3.2). LAUNCH is optional, never required.**

| Input | Move | LAUNCH (optional super, only while a Wrecker orbits) |
|---|---|---|
| Touch | Relative drag anywhere: Puffo moves by finger delta x 1.5, capped at 900 px/s (T), no smoothing (kit `createInput`) | The LAUNCH button: a 128 px (logical) round thumb button, bottom-right in portrait, right edge at 64 % height in landscape (the drag thumb's side is unknowable); fires on touch-down; a touch that starts on it never steers. A quick tap elsewhere (kit tap classifier: < 150 ms, < 10 px) also launches; drags and re-grips never do. Two touch pointers: one thumb drags while the other presses LAUNCH |
| Mouse | Pointer as joystick: Puffo heads for the pointer at clamp((d - 24) / 180, 0, 1) x 560 px/s (T), d = pointer-to-Puffo screen distance | Left click anywhere (the button or the field) |
| Keyboard | Arrows/WASD, top speed 560 px/s (T) in 0.13 s, stop in 0.08 s (R11), diagonals normalised | Space or J |
With no Wrecker the button is hidden and LAUNCH input does nothing. The button shows the remaining orbit time as a
ring; for the first 2 Wreckers of a session a finger icon points at it (no words).
**Pause:** a pause button top-right (64 px logical touch target), Esc/P, or blur (also the CrazyGames ad hooks).
The pause panel: Resume (big), Restart, Mute, Reduce motion. Input on the field is ignored while paused.

### 3.2 Verbs (T)
- **Move:** free 2D anywhere. Lean up to 14 deg with velocity, squash on stop (R14). Puffo (560 px/s) outruns every walker (<= 150 px/s); the Charger dash (560) is the telegraphed exception.
- **Puff (automatic since 2026-12-12):** visual 1.8x for 0.30 s, cooldown **1.5 s (floor 0.8 s)**, ring on the body, radius 86 px, hurtbox unchanged. Puffo puffs by itself when the cooldown is ready and either
  - **strike:** Puffo moves >= 120 px/s and a batable enemy/shot is inside the radius within the **120 deg front arc** of its motion (the threat that would be met first), or
  - **guard:** Puffo is (nearly) still (< 120 px/s) and a shove-able hostile would touch the hurtbox within 0.12 s (or is < 10 px away).
  **Momentum rule:** a moving puff **bats** every batable inside the radius within **240 deg around the motion heading** (the rest are shoved); a still puff only **shoves**: batables are knocked back 120 px / sqrt(mass) and stunned 0.5 s like non-batables, nothing is batted. Every non-batable inside the radius is knocked back 120 px / sqrt(mass) and stunned 0.5 s. Spikers (not shove-able) never trigger a puff: they must be dodged. A moving Puffo gets no guard puff (G1.5 bots: with it, walkers almost never landed a hit and the good bot lived 10+ min in 30/30 runs, "a perfect shield"). The whiff penalty (1.8 s) stays for the manual test puff; an auto-puff only fires with something in reach.
- **Bat:** the batted enemy is defeated at once and becomes a friendly projectile of its mass: cyan rim (#2EE6C5) + trail, panicked face, spin 12 rad/s. Direction = outward from Puffo through the enemy, bent up to 20 deg toward the densest enemy group in a 60 deg cone (aim assist), plus 0.3 x Puffo's velocity. Speed 950 + 30 per mass. Hit-stop 50 + 10 per mass ms (max 90), shake 0.25 + 0.03 per mass.
- **LAUNCH input (optional):** see §3.1 and §3.4.5.
- **Ammo guarantee:** during the first 60 s the director keeps a batable enemy within 200 px of Puffo on >= 1 of every 2 beats (1.0 s at 120 BPM), so the first bat lands by C+1.5 s without any auto-attack.
- **Graze:** an enemy or shot enters 30 px of the hurtbox edge and leaves to >= 60 px without contact: +1 combo, pitch-stepped tick, pop scaled by closeness (R18). At most once per enemy per 2 s.
- **Combo:** +1 per graze, kill, stick and pod; decays to 0 after 2.0 s without one, and **leaks 8 % per second** (G1.5) so Bloom follows the recent kill rate. A hit sets it to the floor of the Bloom level below.
- **Hitboxes:** Puffo visual 96 px, hurtbox 65 px (68 %), enemies 90 % of visual (R12). Contact with any enemy or shot = 1 heart, the enemy is knocked back 160 px. 3 hearts, 1.0 s i-frames with blink, rare heart pod. **Gem heal (G1.5):** while hurt, 120 gem value picked up restores 1 heart; each heal makes the next cost 3x more (120, 360, 1080, ...), nothing is banked at full hearts: it rescues a novice early, it cannot make a strong run immortal.
- **Default attack decision (numbers):** none (§3.0); the 2026-12-12 auto-puff is not an attack: a still Puffo only shoves. A gun at 2 kills/s would delete 1-HP Mites before they reach the 86 px radius and starve the bat (round3-FUN "harshest point"); the guarantee above already gives >= 1 ammo/s. A non-tapping novice survives 60-90 s by kiting (Mites 95 px/s vs Puffo 560).

### 3.3 Enemy roster (danger family magenta/red, hard-edged; §6). HP in damage units; a projectile deals 3 x m, a launched Wrecker x1.5
| Enemy | Mass / HP | From | Behaviour (px/s, T) | Answer |
|---|---|---|---|---|
| Pebble Mite | 1 / 1 | 0:00 | Walker: seeks Puffo at 95, turn 2 rad/s, separation 4 px, hops on every beat. Comes in groups of 2-4 | Bat: the basic ammo |
| Crate Crab | 3 / 3 | 0:08 | Walker 70, sidesteps 40 px on the snare | Bat: big stick value |
| Buzzer | 1 / 1 | 0:25 | Flyer lines of 3-5: cross the view in a sine weave (150, amplitude 60 px) aimed at Puffo's spot at entry, no homing | Bat or graze |
| Lobber | 4 / 6 | 0:35 | Holds 380 px away; every 2 bars lobs a crate shell (mass 3, batable) at Puffo's spot with a landing ring 0.8 s ahead; the shell sits 2 s, then rolls at Puffo | Not batable (knocked back). Bat its shell back at it: BACKFIRE. Drops a crate (mass 3) on death |
| Bomb Beetle | 2 / 2 | 0:45 | Walker 85; fuse lights within 200 px of Puffo (flashing), explodes 2.0 s later, radius 140 (hurts enemies too) | Bat it: explodes on its first impact, radius 160 |
| Charger | 3 / 4 | 0:50 | Stops at 300-420 px, glows 0.7 s with a dash line to Puffo's spot, dashes 560 for 0.6 s straight, then dizzy 0.8 s | Sidestep, then bat it while dizzy (only then batable) |
| Iron Brute | 6 / 18 | 1:20 | Walker 55, ground thud on the kick | Knocked back 50 px. On death drops an **Iron Weight** (mass 5, batable, the best ammo) |
| Brick Wall | 3 per brick | 2:00 | A line of 6-10 bricks drifting across the view at 70 with a >= 160 px gap | Thread the gap, or hit it with m >= 3: TOPPLE (§3.4) |
| Spiker | - / 3 | 3:15 | Drifts at 120, **not batable, hurts through a puff**; spiky silhouette, no rim | Dodge; projectiles and Wreckers kill it |
| Splitter | 2 / 2 | 4:30 | Walker 90; struck, it splits into 3 Mites | Feeds Wrecker growth |
**Swarm arc** (first at 0:40, then every 40-60 s): 16 Mites (40 by 6:00) enter as a 240 deg arc 60 px outside the
view and close at 80 px/s; the open side faces clear space and holds a gem trail as a lure. Bosses take damage only (§3.9).

### 3.4 Wrecking-ball growth (the Wrecker)
1. A batted projectile of mass m hits a batable enemy j: if j.mass <= m + 2, j is killed and **sticks** (m += j.mass, radius = 18 px x sqrt(m), chunk sprite at the contact angle, chord note, j's gem at the spot, speed -8 %). Otherwise both bounce and j is stunned 0.5 s. A non-batable enemy takes 3 x m damage and the projectile bounces off (-30 % speed).
2. Mass cap 12 (Sticky Ball upgrade +3 per level). Above the cap, struck batable enemies are killed and shatter to gems.
3. Wall bricks hit by a projectile with m >= 3 are knocked out and push both neighbours while the push budget lasts (budget = m bricks): "TOPPLE xN". Knocked bricks become gems.
4. A projectile stops after 700 px of travel (T) or below 300 px/s: if m >= 4 it returns at 1500 px/s as a **Wrecker** orbiting Puffo at 140 px, 2.5 rad/s, for 4 s + 0.5 s x m (max 10 s), killing and sticking what it touches. If m < 4 it bursts into gems (§3.7).
5. **LAUNCH (optional super, 2026-12-12):** the LAUNCH input (button / click / Space / quick tap, §3.1; never an auto-puff) while a Wrecker orbits throws it at 1100 px/s along Puffo's move direction (standing still: at the densest group within 600 px), x1.5 damage. It keeps sticking, and after 900 px it **boomerangs** back into orbit with +2 s orbit time (max 10). **Auto-throw:** when the orbit ends (or the 14 s Wrecker life cap is reached) it is thrown automatically at the densest group, with no boomerang, and bursts into gems at the end of its 900 px, so nothing is wasted.
6. One Wrecker at a time (Junk Moon evolution: one permanent Wrecker that smashes only for 3 s after a bat or launch, + one normal one). Bombs inside a ball detonate on the next impact (radius 160).
7. **Kill ladder:** kills less than 1.0 s apart chain; each raises the pop one pentatonic step and shows "xN" over Puffo; at N >= 10 "SMASH xN", 60 ms hit-stop, shake 0.35.
8. Visual: a cap of 16 chunk sprites per ball; extra mass only grows the radius. Baked to one texture when the ball goes to orbit (perf, BUILD §3.3).

### 3.5 Beat quantisation (no judge)
- Clock: `AudioContext.currentTime` when audio is running, else `performance.now()`. Every spawn happens **on an 8th-grid slot** at a point 60 px outside the view edge (T); its edge chevron pops on the same slot, so the eye sees the beat. Walkers hop on each beat (speed x (0.6 + 0.8 x beat pulse), same average), so the horde moves to the music.
- Spawn direction: 40 % inside the 120 deg arc ahead of Puffo's velocity (T), the rest spread around, so running away never empties the screen.
- Tempo per movement: 120 BPM (0:00-2:30), 128 (2:30-5:30), 136 (5:30-8:30), 144 (8:30+). Tempo changes only on a bar boundary, at boss entries.
- Instrument mapping: **kick** = heavy spawns (Crab, Lobber, Brute, Beetle, Wall) on beats 1 and 3; **snare** = Mite groups on 2 and 4; **hats** = Buzzer lines and gem sprinkles on off-beat 8ths; **crash** = swarm arcs and boss throws on bar 1 of a 2-bar phrase.
- The director picks 1- and 2-bar patterns (data, with a difficulty cost) to reach the target (§3.8). Density rises by filling more slots, not by breaking the grid. Player events are never judged; pickup and stick notes go to the next 16th; the visual pop is immediate.

### 3.6 Bloom (music + sky filling in)
Levels B0-B4 at combo 0 / 15 / 40 / 80 / 150 (T; G1.5, with the 8 %/s combo leak, so B4 is a peak: good bot ~20-30 % of the time, G1 had 64 %). Rising: the new layer enters on the
next bar, the sky lerps over 1 bar, 1 more background layer lights up. A hit drops one level (the layer leaves on the
next bar) plus a 1-beat low-pass "flinch". Layers: B0 drums + bass; B1 + arp; B2 + pad; B3 + lead; B4 + bell
counter-melody, full-colour sky, confetti on the kick, and **Overpuff**: puff radius x1.25 and cooldown x0.85 while B4 holds (G1.5; was x1.4 / x0.75).

### 3.7 Gems, pods and the upgrade list
- **Gems (G0 flood fix):** a kill drops its mass in value as the fewest gems: cyan 1, blue 5, gold 20 (T); a burst drops m x 2 value in <= 2 gems. Live gems cap 40: a new gem past the cap merges into the nearest one. Magnet 130 px at 900 px/s; gems older than 6 s fly to Puffo; a pod pick or boss kill vacuums every gem. Target <= 300 pickups in a 5-min good run (G0: ~1000) for the same XP.
- XP = gem value. Pods drop at XP 12, then each threshold = previous x 1.32 (T): first pod near 0:15, then every 25-40 s (R27).
- **Pod drop:** 3 pods appear on the next bar in a triangle 240 px around Puffo, inside the escape arcs (§3.11). Each lands with a 0.5 s shockwave pushing enemies within 200 px out by 150 px. Fly into one (or bat it); the other two burst 1.0 s later; none taken in 4 s = +5 combo and burst. No slow-mo, no menu, no pause. 64 px icon + level pips.
- Offers are 3-of-12 weighted; the first offer is curated (Big Puff / Sticky Ball / Magnet Belly). Each upgrade has 4 levels. **B** = behaviour changer (7 of 12). Every damage upgrade amplifies batting (§3.0).

| # | Upgrade | Per level |
|---|---|---|
| 1 | Pea Shooter (B) | Peas at the nearest enemy 2/3/4/5 per s: stun 0.4 s, **0 damage** (boss 0.25 chip). Sets up bats, never kills; never in the first offer |
| 2 | Big Puff | Puff radius +15 % |
| 3 | Quick Puff | Cooldown -12 % (floor 0.6 s) |
| 4 | Sticky Ball (B) | Wrecker mass cap +3, orbit +1.5 s |
| 5 | Heavy Return (B) | Batted objects pierce 1/1/2/2 targets and split into 2/2/3/3 fragments on their last hit |
| 6 | Spiky Puff (B) | Each batting puff (its first bat) fires 6/8/10/12 spikes in a ring (1 dmg each) |
| 7 | Thunder Tail (B) | Each bat arcs lightning from the projectile to 1/2/2/3 targets (2 dmg) |
| 8 | Bubble Mines (B) | Every 3rd/3rd/2nd/2nd batting puff drops a mine that drifts 1 s and pops (radius 90-130) |
| 9 | Magnet Belly | Gem pickup radius +30 % |
| 10 | Combo Keeper | Combo decay window +0.4 s |
| 11 | Shield Cheeks (B) | Absorbs 1 hit; recharges in 20/16/13/10 s |
| 12 | Puffer Heart | +1 max heart and full heal (offered at most twice) |
Evolutions (both parents at level 4, then the next pod drop includes a gold pod):
**Urchin Nova** = Big Puff + Spiky Puff: each puff is a screen-wide spike burst. **Junk Moon** = Sticky
Ball + Heavy Return: one permanent orbiting Wrecker (the thumbnail moment; rule §3.4.6).

### 3.8 Escalation curve (T)
| Run time | Alive target | Spawns/s floor | New |
|---|---|---|---|
| C+0 | 3 (already on screen) | 0.6 | Mites, gem sprinkles; walkers at 0.75x speed, ramping to 1.0x at 1:00 (G1.5) |
| 0:12 | 5 | 0.9 | Crabs |
| 0:30-1:00 | 8-13 | 1.2-1.5 | Buzzers (0:30), first swarm arc (0:45), Beetles (0:55), Chargers (1:10) |
| 1:20-1:30 | 20 | 2.0 | Lobbers (1:20), Iron Brutes (1:30) |
| 2:00 | 30 | 3.0 | Brick Walls |
| 4:00 | 55 | 4.5 | Spikers (3:15), Splitters (4:30) |
| 6:00 | 85 | 6.0 | denser pattern tier, swarm arcs of 40 |
| 9:00+ | 120 cap | 8.0 | mixed boss rematches |
G1.5: +6 % walker speed per minute from 9:00 (cap +40 %). Walker density cap (R09): hostile non-swarm walkers within
600 px of Puffo <= 6 (0:00) / 12 (1:00) / 18 (2:00) / 16 (4:00) / 18 (6:00) / 20 (9:00); extras (the farthest)
give up and flee, and the director spawns no walkers while the cap is full. Swarm Mites flee 9 s after they spawn,
Spikers 24 s after; fleeing enemies are removed 900 px out (never recycled). Live Spikers <= 2 at 3:15, +1 per 90 s,
and their share of heavy spawns grows after 3:15 (the late threat a perfect puff cannot fix).
The director tops the alive count up to the target on the grid and never spawns below the floor (R08). Caps: 160 live
enemies inside 300 entities. Enemies > 1400 px from Puffo are recycled to the spawn edge. During a boss the target
falls to 60 %. No banners. HUD shows time survived; the sky gradient drifts dawn -> day -> sunset -> night -> aurora over 12 min.

### 3.9 Boss events (one endless sky)
They enter from off-screen (edge chevron 1.0 s) while the horde continues, with a <= 1.5 s intro (R07). An HP bar
replaces the timer. Each boss **physically throws junk from its position**, and that junk is the best ammo. Bosses take
damage only from batted junk, Wrecker hits, spikes, mines and lightning (peas chip only). Target time
to kill 45-75 s for a median build. If it is not dead after 90 s it flies off (no chest, the run goes on).
Kill: 600 ms slow-mo, flash, sting on the bar, a gem vacuum + chest, +20 feathers (R22; input never blocked).
1. **Bulk the Crate Crab** (2:30). Circles Puffo at 420 px, lobs crates in arcs (landing rings 0.8 s). Claw slam: a red circle (radius 120 px, G2) at Puffo's spot for 1.0 s (G2; was 0.8 s) while it leaps onto it; then the belly lid opens 1.5 s (2x damage) and two crates are knocked loose next to it. Phase 3 throws iron weights. HP 850 (T, tuned so the good bot kills it in 45-75 s).
2. **Madame Magnet** (5:30). Swings iron weights on chains; phase 2 pulls gems toward herself (collect near her); phase 3 flings everything she pulled, and batting it back is the big damage.
3. **Storm Kettle** (8:30). Steam-bomb spreads; a 1 s whistle before each boil-over: a closing non-batable steam ring with one 180 px gap. Final phase: spits its lid; batting the lid into the spout is the kill shot.
After 11:30 the cycle repeats with HP x1.6 and a remixed attack order.

### 3.10 Run length, death and retry
Targets (revised 2026-12-12): novice bot dies at 120-180 s; median good bot 6-9 min; skilled human 10+ min (R31).
Death: 80 ms hit-stop, 300 ms slow-mo, the results card slides up at 0.6 s; input armed at 0.8 s; tap
anywhere / Space restarts; the field is live again at once with no countdown. **Death to control <= 1.5 s**
(hard cap 2 s). Results card: time vs best, kills, feathers earned, one moving bar, 3 buttons max (Retry big
and focused, Nest, Daily). Rewarded revive (G5, CrazyGames only): a small opt-in button on the card,
once per run, never blocks Retry.

### 3.11 Fairness and telegraphs (replaces the lane dead-end validator)
- **No spawn inside the view or within 400 px of Puffo (T)** (spawns sit 60 px outside the view edge; the short half-side is 360).
- **Escape arc:** on every beat the validator projects all threats 1.0 s ahead (walkers along their seek path, Charger dash lines, shells to their landing rings, fuses to their blast radius), dilated by the hurtbox + 8 px. Of 16 headings, >= 3 consecutive (>= 67.5 deg) must allow a straight run at 520 px/s for 1.0 s with no contact. The director delays (to the next slot) or drops any spawn that would break it.
- Swarm arcs <= 240 deg; walls keep a >= 160 px gap; <= 2 Chargers wind up at once, dash lines >= 30 deg apart.
- **Telegraphs (R24):** off-screen heavies, Chargers, shells, swarm arcs and bosses show an edge chevron (40 px, 24 px inset) >= 0.6 s before they can reach Puffo; dash lines 0.7 s; landing rings 0.8 s; Beetle fuse 2.0 s.
- **Puff is never required for a safe path** (R09): the validator and the escape bot run with puff disabled.
- **R09 revised 2026-12-12 (G1.5), the measurable gate:** an *escape probe* (puff off, perfect attention, 0.1 s
  re-plans, takes the straight 1.0 s path with the most clearance among 32 headings x {520, 260 px/s} or staying put)
  must die in **< 1 % of runs** over 1000 seeds x 120 s x both orientations, and in < 1 % of 100 runs (50 seeds x 2)
  in the 9:00-10:00 window after a god-mode warm-up; and **< 1 % of beats may have no clear heading at all** (of 16)
  in the 120 s sweep. The 16-heading / 3-consecutive arc is still checked by the director for every spawn and is
  reported, but it is no longer a gate. Why: 5-6 walkers scattered 300 px out block every 67.5 deg window although
  each leaves a gap a 520 px/s Puffo threads; at G1.5 the 3-arc metric stayed at ~20 % of beats while the probe died in
  0 of 2000 runs, so it measures density, not unfairness. Mechanisms that make it fair: swarm leftovers flee after 9 s,
  Spikers after 24 s, the walker density cap (§3.8), no walker spawns at the cap, a live-Spiker cap.

### 3.12 From "so-so" to "amazing": the three G1 feel gaps
1. **A horde with life.** Every enemy bobs on the beat, flashes white 60 ms + squashes 1.3x when hit, is knocked back, and shows a panicked face when batted. Deaths pop into 6-10 chunk shards + gem with a laddered note. Separation steering makes hordes read as a mass, not a stack.
2. **Screen-filling hordes and power spikes.** Swarm arcs every 40-60 s, the kill ladder (§3.4.7), boomerang LAUNCH, B4 Overpuff, first Wrecker by C+10 s. Target: a good bot gets >= 3 chains of >= 10 kills within 1 s by 3:00 and has >= 60 enemies on screen by 4:00.
3. **Sound and impact of the core loop.** 12 of the SFX ids ship in G1 (puff, whiff, bat-light, bat-heavy, backfire, stick, kill-pop, wrecker-form, launch, topple, hit-taken, pod-take), each with hit-stop/shake tuned on video; audio is not left to G2.

## 4. First 60 s storyboard (load time / C = moment of control; revised 2026-12-12 for auto-puff)
| Load | Game | What happens | Rules |
|---|---|---|---|
| 0.0-1.5 s | - | Boot, first payload < 2 MB (code art, drums+bass stems; others lazy-load) | R01 |
| 1.5 s | - | Field already live: Puffo bobs mid-screen in dusk sky, clouds drift, 3 Pebble Mites wobble 300 px away on a silent grid. A ghost thumb circles under Puffo. Small logo top-left. No title screen on a first visit | R04, R36 |
| ~2.5 s | C+0 | First touch/click/key moves Puffo and unlocks audio. Drums + bass enter on the next beat; the Mites start hopping in on it. The logo flies off | R01, R02 |
| 2.8 s | C+0.3 | Hat sprinkle: 3 cyan gems 150 px ahead of Puffo; touching them chimes 3 rising notes | first reward <= 1 s |
| 3.1-3.7 s | C+0.6-1.2 | The slow opening Mites (0.75x speed) drift in. The player steers toward them: as one enters the front arc, Puffo **puffs by itself**, all three fly out flailing, one hits a fourth Mite, **they stick** (mass 2), gem pops. No tap, no icon: moving into them is the whole lesson. Standing still only shoves them away (no kill) | R03, R13 |
| 4-12 s | C+1.5-9.5 | Mite groups on the snare from every side, ammo guarantee each beat. C+5 first graze: "close!" + pitch step. C+10 first Crate Crab (kick) | R06, R17, R18 |
| 9-15 s | C+7-12.5 | Crab batted into a Mite group: mass 6 -> **first Wrecker** orbits Puffo, kill ladder "x4". The big **LAUNCH** button pops up bottom-right with a pointing finger (first 2 times). Combo 15 -> B1: arp enters on the bar, sky brightens | screenshot moment (MARKET) |
| 13-20 s | C+11-17.5 | Press LAUNCH (optional): **LAUNCH!** It plows a Mite line and boomerangs back. Not pressed: when the orbit ends the Wrecker throws itself at the densest group | R16 |
| 17.5 s | C+15 | **First pods** (Big Puff / Sticky Ball / Magnet Belly) land around Puffo with shockwaves; fly into one: chord sting, the upgrade appears on Puffo | R27, R07 |
| 32-45 s | C+30-43 | First Buzzer line weaves across. Novice's first hit around here: shake, flinch, one layer leaves on the bar; picking up gems while hurt heals it back (+1 heart) | R15, R33 |
| 47.5 s | C+45 | **First swarm arc:** 16 Mites close from 240 deg with a gem trail in the gap. Charging through it with a Wrecker: "SMASH x12", gem vacuum. Leftovers scatter 9 s later | amaze beat |
| 57-75 s | C+55-73 | First Bomb Beetle (bat it into the crowd), first Charger at C+68 ("!" + a wide 0.9 s dash lane, sidestep, bat it dizzy). Second pod drop. First Lobber at 1:20 (landing ring, bat its crate back = "BACKFIRE!") | R08, R24, R28 |
| 62.5 s | C+60 | Typical state: 1-2 upgrades, ~40 gem pickups, 2-4 Wreckers, 40-120 kills, 0-1 hearts lost, Bloom B0-B2 | R29 starts |
No text tutorial, no banner, no pause anywhere in the first minute. Max gap between positive events 1.5 s (R17).

## 5. Meta (CrazyGames pre-submission)
- **Feathers:** every run pays the greater of 1 or floor(seconds / 10) + 20 per boss + floor(5% of gem value). The first daily goal completion (3 manual launches in one run) pays 10 Feathers per UTC day.
- **Puffo skins:** Sunny is free. Mint, Berry and Lilac cost 15, 40 and 80 Feathers respectively. The colours are cosmetic, and the run results show earnings and progress to the next skin. Browse, unlock and equip from the results card.
- The kit's platform save stores the Feather balance, owned and equipped skins, and last completed daily goal. A local run checkpoint preserves earnings on reload and settles only the unpaid portion. An existing Daily completion carries forward.
- **Cut for v1:** Nest board, extra pilots, codex, missions, medals, achievements, leaderboards, named skies, stage select, story, ads and default revive countdown.

## 6. Art bible and audio bible

### 6.1 Art ("candy sky, vector cute": SVG strings rasterised at boot, multi-part rigs, gradient + rim light)
| Role | Hex | Rule |
|---|---|---|
| Sky B0 (cover palette) | #6EC6FF -> #FFD6E8 | bright blue to pink at attract and run start |
| Sky B4 (full Bloom) | #2CA7EF -> #FF9ED6 | run time tints it toward sunset #6B4C9A/#FF8FA3 and night #1B1F4B/#3A7CA5 |
| Parallax clouds/islands | #9BE8C8, #6CC4A1 | 3 tiled layers scrolled by the camera (0.2/0.5/0.8x); lights track Bloom (R36) |
| Hero Puffo | body #FFC23D, belly #FFF1D6, beak/feet #FF8A3D, cheeks #FF8FA3, outline #8A4B00 | round, 96 px, eyes with 2 highlights |
| Danger family | #FF2E63, #C9184A, outline #3A0F2E; iron #39375B + #FF2E63 rim; Spiker #C9184A with white spikes | angular, frowning, hard edges; never round-cute |
| Friendly / reward | gems #2EE6C5, batted rim + trail #2EE6C5, feathers #FFE066, pods white glass + gold #FFE066 rim | round, soft, bloom allowed |
| UI | panel #24305E, text #FFFFFF, accent #FFD23F | chunky OFL display font, glossy 9-slice |
- Batable vs not: batable enemies show a thin cyan "tick" glint when they enter puff range; Spikers, Lobbers, Brutes and bosses never do.
- Puffo is nervous at 1 heart, smug at combo 20+; puffed pose = spiky ball. Upgrades are worn (spike crown, seed ring, lightning tail, bubble backpack).
- **FX budget:** postFX bloom only on gems, pods, batted trails and the puff flash; camera vignette 0.25. Live particles <= 250, live entities <= 300 (asserted in tests). The FPS probe drops bloom, then halves particles, under 50 fps for 2 s.
- **Layout (arena, 2026-12-11):** the whole view is play space; Puffo sits at the view centre (+ look-ahead). HUD = 4 elements: hearts (top-left), timer / boss HP bar (top-centre), pause button (top-right, 64 px target), XP bar (thin rim along the top edge). Portrait: one 96 px top strip. Landscape: the same items in the top corners/centre, strip 72 px, nothing in the central 60 % of the view (R25). Mute lives in the pause panel (M key too). Combo and the kill ladder are diegetic over Puffo, not HUD. Edge chevrons sit 24 px inside the view edge and below the HUD strip. Text >= 28 px logical, >= 16 px physical at 800x450 (0.625 scale -> 17.5 px).

### 6.2 Audio bible
- **Stems:** per movement (4 movements, 120/128/136/144 BPM, major/mixolydian, "sunny chiptune-pop"), 5 time-aligned stems: drums, bass, pad, arp, lead, plus a bell layer for B4 and one boss lead per boss. 16-bar A-A-B-A, rendered offline (OfflineAudioContext script -> ogg + mp3), 2-4 MB total; only movement 1 drums+bass are in the first payload.
- **Intensity:** Bloom drives layers (§3.6). Boss: boss lead replaces lead; drums double-time below 25 % boss HP; at 1 heart a low-pass closes and a heartbeat kick plays. Big hits duck music 4 dB for 200 ms.
- **In key:** the render script exports `chords.json` (bar -> chord, scale). All melodic SFX (gem, stick, pod, graze tick) pick from the current chord's pentatonic and are scheduled to the next 16th; their pitch never jitters (velocity/timbre jitter instead, R20 bent for melodic SFX only). Non-melodic SFX get +/-8 % pitch and volume.
- **SFX (26 ids, one event each, R19):** move-whoosh (fast drag), puff, puff-whiff (no contact), bat-light (m<=2), bat-heavy (m>=3), backfire (iron batted or a shell hits its thrower), stick, kill-pop (laddered, §3.4.7), wrecker-form, launch, topple, bomb-tick, bomb-boom, gem (melodic), graze (melodic ladder), pod-land, pod-take, evolution, hit-taken, heart-lost, shield-pop, bloom-up, bloom-down (flinch), boss-intro, boss-hit, boss-kill. UI tap/back reuse the kit UI clicks outside play.
- **Muted-playable rule:** no game rule depends on hearing. Every audio cue has a visual twin (bomb tick = flashing fuse, kettle whistle = steam jet, bloom = sky colour). The bot gates in §8 run with audio disabled. The game never waits on AudioContext.
- **Offline checks the AI runs (`scripts/audio-check`):** integrated loudness of the full mix -16 +/- 1 LUFS (BS.1770 K-weighting in JS); true peak < -1 dBTP (4x oversampled); zero samples at |x| >= 0.999 per stem; stem lengths equal in samples; loop seam: last vs first 50 ms RMS within 3 dB and edge sample jump < 0.05; onset detection on the drums stem within +/-5 ms of the grid; every note event in the generator log is in its bar's scale; SFX peak <= -1 dBFS and SFX bus 1-4 LU over music (R34); spectral centroid per stem inside its band (bass < 400 Hz, lead 1-4 kHz). **These prove "not broken", not "good": the owner listens to the rendered .ogg at G2, and no audio task is done on numbers alone** (BUILD §6).

## 7. Listing-quality acceptance checklist (stop condition for the project)
All must be green, with evidence (test output, screenshots, perf log) committed or pasted in the gate report.
**A. Time to fun:** [ ] R01 control <= 3 s cold desktop, and gameplay <= 10 s on Playwright "Fast 4G" + 4x CPU [ ] R02 <= 1 input [ ] R03 first threat <= 1.5 s after control [ ] R04 no tutorial text at 2.5 s [ ] R05 death to control <= 1.5 s.
**B. Density:** [ ] R06 >= 2 decisions per 3 s [ ] R07 no field freeze > 1.0 s (boss intro <= 1.5 s) [ ] R08 (revised 2026-12-12) spawns over 90 s >= 60 % of the floor for a killing player; the density cap may hold a window back [ ] R09 (revised 2026-12-12, §3.11) escape probe dies in < 1 % of runs over 1000 seeds x 120 s + 50 seeds at 9:00-10:00, both orientations, puff disabled; < 1 % of beats with no clear heading [ ] spawn log: 0 spawns inside the view or within 400 px of Puffo.
**C. Feel:** [ ] R10 1-frame drag latency [ ] R11 key accel/stop [ ] R12 hitboxes in range [ ] R13 (revised 2026-12-12, auto-puff): no input is needed to puff (e2e: a run with no tap/click/key puffs and bats) [ ] **identity (§3.0, revised 2026-12-12): a bot that stands still dies within 30 s (median over seeds) and kills 0; a moving novice kills far more on the same seeds and time; kills come only from batted/ball sources (every kill traces to a bat: no bats, no kills, even with every upgrade at level 4)** [ ] R14 lean/squash per input [ ] tap-vs-regrip test: 200 synthetic re-grips trigger 0 taps (now: 0 LAUNCHes); a drag never launches.
**D. Juice:** [ ] R15-R18 fx spy [ ] R19 26 SFX ids, none shared [ ] R20 [ ] R21 shake cap + reduce motion [ ] R22.
**E. Readability:** [ ] R23 hazard vs background luminance contrast >= 3:1 by pixel sampling, at every Bloom level and time-of-day tint [ ] R24 telegraph >= 0.5 s, off-screen threats show an edge chevron >= 0.6 s ahead [ ] R25 HUD <= 4, nothing in the central 60 % of the view, pause button reachable in both orientations [ ] R26 text sizes, plus >= 16 px physical at 800x450.
**F. Progression:** [ ] R27 cadence over a 10-min bot run [ ] R28 >= 50 % of gem value within 120 px of hazard paths [ ] <= 300 gem pickups and <= 40 live gems in a 5-min good run [ ] R29 clearing power >= 3x by minute 5 (target 5x) [ ] R30 12 upgrades, 7 behavioural, 2 seeds share <= 60 % picks [ ] R31 novice 120-180 s, good bot median 6-9 min (revised 2026-12-12: easier start) [ ] Bloom: good bot at B4 20-30 % of its run time [ ] R32 results card.
**G. AV:** [ ] R33 layer changes on bar boundaries (hook log) [ ] R34 + §6.2 analyzer green [ ] R35 4x CPU throttle: p95 frame <= 16.6 ms, <= 2 % frames > 25 ms in the densest 30 s fixture (boss 3 + 120 steering enemies + Junk Moon + Urchin Nova) [ ] R36 [ ] R37 320x180 capture judged by a fresh agent.
**H. CrazyGames technical:** [ ] initial download <= 8 MB (portal cap 20 MB mobile home), first payload < 2 MB, total < 50 MB, < 1500 files [ ] Chrome, Edge, Safari (WebKit Playwright) run with no console errors [ ] both orientations, resize/rotate mid-run without loss (the camera re-fits; the world is orientation-free) [ ] 1920x1080, 800x450, 720x1280, 360x640 render legibly [ ] SDK: loading start/stop, gameplayStart/Stop, midgame ad only between runs and never in the first run, pause + mute during ads, rewarded opt-in [ ] progress saved through platform storage [ ] no external links, no third-party assets except CC0 Kenney with a licence manifest in `check:assets` [ ] `npm run test:smoke`, `test:portals`, `check-artifact` green.
**I. Owner sign-off:** [ ] own site (GitHub Pages) live, verified by `gh run watch` + curl of the live version [ ] owner played >= 3 full runs and says "listing quality" [ ] owner approved the music by ear [ ] 10 s stranger test (optional, MARKET §5) [ ] then the `publish-crazygames` skill.
Post-listing metrics (10+ min avg, D1 10-15 %, conversion 80 %+) are measured by the portal; pre-launch proxies are the bot run lengths, R27 cadence and the first-60 s timeline.

## 8. Build gates (~68 tasks; no meta before the G2 owner OK)
Every gate runs automatically: `vitest` (pure sim modules), the headless sim + bots (novice/good/no-puff,
audio off), Playwright screenshots at **1920x1080, 800x450, 720x1280** (plus 360x640) as a contact sheet
under `docs/specs/puffback/shots/G<n>/`, and the perf probe (CDP 4x throttle). The gate report goes to
`docs/plans/` (the plan file) with numbers; the owner plays only after the automatic checks pass.

| Gate | Contents | Tasks | Automatic exit checks | Owner playtest |
|---|---|---|---|---|
| **G0 toy spike: DONE 2026-12-11** | `games/puffback` scaffold (`npm run new-game`); Phaser 3.90 bloom + vignette bake test; move + puff + bat + stick + Wrecker orbit/launch; beat-quantised rain (pebble/crate/iron) with a synth click track; gems; Bloom sky saturation; 300-entity stress mode; headless sim + 3 bots; CDP perf harness. Placeholder shapes in the final palette | ~6 | p95 <= 16.6 ms at 300 entities under 4x throttle; puff bot >= 6 puffs/min and beats the no-puff bot by >= 25 %; 0 re-grip puffs; R09 0 dead ends | Done. Automatic checks green (plan G0 report). Owner 2026-12-11: "so-so, but defeating them and using them as weapons is much more fun than pure dodging; why only the lower middle?" -> no kill; pivot to the arena (§1) |
| **Kill criteria G0** | Perf fail after one optimisation pass, or the bot shows puff is dominated (no-puff wins), or the owner says plain dodging is more fun | | Resolved 2026-12-11: none fired (owner prefers batting over dodging). The planned fallbacks (dodge-drop 2.0, P3 spike) are retired; the arena pivot replaces them | |
| **G1 arena core** | (1) arena: unbounded world, follow camera + look-ahead, tiled parallax, `field.ts` -> view, input remap (drag cap 900, pointer-joystick, keys 560), rotate/resize; (2) enemy sim: seek + separation steering on a 64 px spatial hash, the §3.3 roster except bosses, swarm arcs, carcass drops; (3) director: off-screen beat spawns, alive target + floor (§3.8), ahead bias, ammo guarantee, edge chevrons; (4) fairness: escape-arc validator + escape bot (§3.11); (5) verbs: radial bat + aim assist, whiff penalty, heavy knockback, Wrecker boomerang LAUNCH, kill ladder; (6) gems: tiers, merge, vacuum, cap 40; (7) pods + upgrades 1-8 (Pea Shooter stun-only), pod shockwave; (8) hearts, combo, Bloom + B4 Overpuff; (9) pause button + panel, 4-element HUD; (10) results + retry; (11) feel gap 1: enemy reactions + death pops + beat hop; (12) feel gap 2: horde waves + power spikes; (13) feel gap 3: 12 G1 SFX ids + hit-stop tuning; (14) bots rewritten (novice/good/no-puff/escape) + `__pb` hook (spawns, kills, events, fx spy, hud) | ~18 | §7 A-F hooks (except R29-R31 full); escape-arc fairness 1000 seeds; puff/no-puff run ratio 1.5-3.0x; never-puff bot kills <= 5 % of puff bot; novice 60-150 s, good 4-7 min; >= 3 chains of >= 10 kills by 3:00; <= 300 gem pickups / 5 min; p95 <= 16.6 ms with 160 enemies + 250 particles at 4x; contact sheets at 4 viewports at t=3, 15, 45, 90 s | 10-min session on phone + desktop: is it more than "so-so"? Which moment did you want to repeat? Does it feel different from Vampire Survivors? |
| **G1.5 auto-puff rework (2026-12-12)** | After the owner G1 playtest: auto-puff + momentum rule; optional LAUNCH button (touch >= 88 px, click/Space/tap) + orbit-end auto-throw; easier start (gentler first minute, gem heal, clearer Charger telegraph); R09 fairness (swarm/Spiker leftovers flee, walker density cap, revised gate §3.11); Bloom rebalance; identity checks rewritten (§7 C) | ~8 | still bot dies < 30 s with 0 kills; novice 120-180 s, good 6-9 min; good bot B4 20-30 %; R09 escape probe < 1 % deaths (1000 seeds x 2, + late window); e2e: no tap needed to puff, LAUNCH visible/works, drag never launches, no console errors; contact sheets in `shots/G1_5/` | 10 min phone + desktop: does moving-only feel good? Is LAUNCH fun to press? Still "more than survivors"? |
| **G2 boss + audio** | Bulk; boss framework (phases, throw-from-position, flee at 90 s); kit stem player + offline render script + Bloom layer driver + `chords.json`; the other 14 SFX (26 total); audio analyzer | ~14 | analyzer green; boss TTK 45-75 s for the good bot; perf at boss phase 3; layer log on bars | Boss fight + listen to the rendered stems (owner = the only ear) |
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
- 2026-12-11: arena pivot after the G0 owner playtest ("so-so", but batting enemies beats pure dodging; wanted the whole screen). Rewrote §3 (unbounded arena + follow camera, controls, verbs incl. whiff penalty and ammo guarantee, enemy roster, beat spawns off-screen, Bloom thresholds 0/15/35/60/100 + Overpuff, gem tiers/vacuum/cap, pod placement, escalation as alive targets, bosses adapted, escape-arc fairness §3.11, feel gaps §3.12), added §3.0 identity guardrails (owner: "Won't this end up exactly like Vampire Survivors?"), new store hook (§2), §4 storyboard, §6.1 layout + pause button, §6.2 SFX 25 -> 26 (kill-pop), §7 lane/band items, §8 G0 done + G1 re-scoped. Upgrades 1, 7, 8 and Junk Moon reworded so every damage source traces to a puff.
- 2026-12-11 (G1 build, tunables only, see plan G1 report): alive targets 0:00 4, 0:08 8, 0:25 12, 0:50 16, 1:20 22, 2:00 34, 4:00 70, 6:00 96 (floors unchanged; hordes for >= 60 on screen by 4:00); swarm arcs reach 40 Mites by 4:30 (was 6:00); non-ahead spawns of a 2-bar phrase come from 1-2 sectors (120 deg) and nothing spawns into a swarm's open side for 6 s; the director also judges a unit 2 s ahead (walkers converge); recycled stragglers re-enter 70 % ahead of a moving Puffo; walkers projected at their mean speed (1.0x) in the escape validator. Gems: a new gem merges into a live gem within 260 px, gems settle 1.2 s before the magnet, homing gems coalesce (90 px) and a pickup absorbs homing gems within 340 px (target <= 300 pickups / 5 min). A Wrecker lives at most 14 s in total (orbit keeps ticking during a launch), otherwise chained launches keep one forever. Pod thresholds: 12, then max(60, previous x 1.32). Carcasses (Iron Weight, crate) are harmless ammo. Sticky Ball cannot push an orbit past 10 s after the last puff (§3.0.2 wins).
- 2026-12-12 (G1.5 auto-puff rework, after the owner G1 playtest: *"having to press attack myself is really annoying XD, and I lose very quickly"*; commander decisions, owner informed). §1 decision row; §3.0 rule 2 rewritten (positional verb, momentum rule; identity check = still bot dies < 30 s with 0 kills, every kill traces to a bat); §3.1 controls (move only; optional LAUNCH button 128 px bottom-right / right edge, click, Space/J, quick tap; two touch pointers); §3.2 auto-puff strike/guard, momentum rule, cooldown 1.2 -> 1.5 s, floor 0.6 -> 0.8 s, combo leak 8 %/s, gem heal 120 x 3^n; §3.4.5 LAUNCH as an input (super, boomerang) + orbit-end auto-throw (no boomerang); §3.6 Bloom 0/15/35/60/100 -> 0/15/28/56/105, Overpuff x1.4/x0.75 -> x1.25/x0.85; §3.7 Spiky Puff and Bubble Mines fire on batting puffs only; §3.8 gentler first minute (targets 3/5/8/13/20 at 0:00/0:12/0:30/1:00/1:30, floors 0.6-2.0, walkers 0.75x -> 1.0x by 1:00, unlocks Crab 0:12, Buzzer 0:30, swarm 0:45, Beetle 0:55, Charger 1:10, Lobber 1:20, Brute 1:30), walker density cap 6/12/18/16/18/20 at 0:00/1:00/2:00/4:00/6:00/9:00 within 600 px, swarm leftovers flee after 9 s, Spikers after 24 s (<= 2 live at 3:15, +1 per 90 s, share grows), late speed-up stays from 9:00 at +6 %/min; Charger wind-up 0.7 -> 0.9 s with a body-wide lane, arrow and "!"; §3.10 targets novice 120-180 s, good 6-9 min; §3.11 R09 revised (escape-probe death rate gate, 3-arc reported); §4 storyboard; §7 B (R08, R09), C (R13, identity), F (R31, Bloom share); §8 G1.5 row. Rejected on bot numbers: guard puffs while moving (perfect shield: the good bot lived 10 min in 30/30 runs, walkers almost never hit), a 90 deg / 180 deg front arc (the good bot fell to 92 s), heal without growth (good runs immortal), late density caps 32/46/60 (escape probe died in 92 % of late runs).
- 2026-12-12 (G2 boss + audio + G1.5 polish; owner after the G1.5 playtest: *"I think it's good; keep optimizing"*). Tunables only:
  landing throws are caught by the auto-puff (`LOB_CATCH_T` 0.24 s: a moving Puffo bats them, a still one deflects them; the
  identity rule holds, a still Puffo still kills 0) and their ring fills as they fall; first minute: harmless drifting
  junk (mass 1, ammo that never hurts, <= 4 alive until 1:00), gem trails every 8 s until 0:45, an 8-Mite mini-swarm on
  the crash at ~0:24 from a 150 deg arc; the puffed pose shows 0.12 s (visual only). Bulk (§3.9): HP 850, orbit 420 px at
  150 px/s, throws on the beat every 2.0/1.6/1.6 s (1/2/2 per volley, iron in phase 3), first slam 6 s after its 1.4 s
  intro then every 9/7.5/6 s, slam circle r 120 px with a 1.0 s wind-up (bots: 0.8 s let the novice die to slams), its
  throws carry it as owner (batting them back is a BACKFIRE x2), a boss hit cooldown 0.5 s per ball (an orbiting Wrecker
  cannot grind it), aim assist toward it (35 deg within a 110 deg cone), director target x0.6 while it fights, kill =
  600 ms slow-mo + chest (60 gem value) + gem vacuum + a pod set. Audio: movement 1 rendered offline (§6.2); the boss
  tempo (128 BPM) plays the 120 BPM stems at 1.067x (the key lifts ~1 semitone; melodic SFX follow); movements 2-4 and the
  double-time boss drums are G4.

- 2026-12-28 (CrazyGames pre-submission art): B0 sky #5B6C8F/#9AA5C4 → #6EC6FF/#FFD6E8 and B4 #6EC6FF/#FFD6E8 → #2CA7EF/#FF9ED6. Far-cloud tile insets 70/60 → 82/64 px and island y inset 120 → 124 px to avoid seams. Per tile, far clouds 3 → 7, islands 2 → 4, near puffs 3 → 8. Layer opacity 0.45/0.60/0.40 → 0.38/0.48/0.28. B0 layer tints #C9D3EA/#86A89A/#D9E2F2 → #E3EDFF/#9FD4C3/#ECF1FF.

- 2026-12-28 (CrazyGames pre-submission meta): added a minimum payout of 1 Feather per finished run and a fixed once-a-day 10-Feather goal bonus in place of the proposed first-Daily ×2. Four cosmetic colours approved on 2026-12-28: Sunny (0), Mint (15), Berry (40), Lilac (80).

- 2026-12-28 (CrazyGames first-run tuning): before the first Wrecker and only in the opening 30 s of the lesson, strike reach ×1.65 and trigger arc 120° → 160° (movement still required). Two or more stuck pieces can form the first Wrecker at mass 2 instead of 4. Guard reach, normal runs, and the remaining Wreckers use their original numbers.

- 2026-12-28 (CrazyGames upgrade legibility): settled upgrade bubbles show a 30 px logical name and effect in English and zh-TW, with a 296 px wrap width and a 10 px gap to the bubble or level pips. Labels stay within the playable viewport and yield to the course prompt and launch control.

- 2026-12-28 (CrazyGames launch feedback): the 44 px manual LAUNCH callout starts 18 px clear of the instruction box and drifts up to 60 px farther away during its existing 800 ms fade. It sits below the instruction in portrait and above it in landscape.

- 2026-12-28 (CrazyGames fix round 2): the default landscape course prompt moves from 73% to 91% of the canvas height and moves to a clear slot as needed. The LAUNCH stroke grows from 7 to 10 px and darkens to #171332, with a 200 ms scale-in, 500 ms hold and 300 ms fade. The results card fits between the HUD strip plus 8 px and the canvas bottom minus 12 px, and the timer freezes at the run’s finish.
