# Round 2 / P2: "The music IS the game", BEATBLOOM

Date 2026-12-09. Inputs: round1-A (market), round1-B (diagnosis + rules R01-R37), round1-C (production).
Tags: [D] = design decision, [I] = inference, [V] = checked in repo or round-1 docs.

## 1. Title, hook, fantasy

- **Title:** BEATBLOOM (working title, original).
- **Store hook:** "Dodge the beat, play the melody. Every song is written as you play it, and the
  better you groove, the better it sounds."
- **Core fantasy:** *you are the band's lead player.* The generator plays the rhythm section, and
  drums and bass become the hazards. The player earns every other layer (chords, arp, lead) by playing
  well. A clean run sounds like a finished track. A sloppy run drops back to bare drums, and the
  world loses its colour with it.
- **The twist:** in most beat-synced dodgers the song is fixed and you survive it. Here **your
  skill is the mix.** You hear the music get better as you play better, every second of the
  run. Each collected note is a melody note in key, so a good run plays a tune you made. Because we
  generate the song and the level from one seed and one data structure, sync is exact by
  construction (no audio analysis), and the supply of tracks has no end.

## 2. First 60 s from page load (120 BPM: 1 beat = 0.5 s, 1 bar = 2 s)

| t (s) | What the player sees / hears / does |
|---|---|
| 0.0-1.2 | Boot. Bake only the title textures (Bip, logo, 3 hazard shapes). Bake the rest lazily after the first frame. |
| 1.2 | Title over the venue skyline. Logo "BEATBLOOM". **Bip** (the chubby hero) bobs on a silent visual metronome: rings pulse at 120 BPM. A ghost hand taps. Desktop: the mouse already steers Bip. |
| ~2.0 | **First tap (the only tap before control, R02).** It unlocks audio and starts the song. The tap *is* the downbeat: the kick lands on it. Bip fires a pulse ring that pops 3 note bubbles placed around him: chime C-E-G, sparkles, "+30". **First reward at +0.1 s.** The logo flies off and drag control is live (R01 ≤ 3 s). |
| 2.0-3.5 | Intro bar 1: kick only. Gold note bubbles drift in on each beat along an arc next to Bip. Touching one plays the next note of a pentatonic phrase. |
| 3.0 | First hazard: a red diamond's telegraph ring appears 140 px from Bip (1 beat ahead). It lands on the 3.5 s beat (R03: 1.5 s after control). The ghost-hand "drag" hint hides on first move. |
| 4-10 | Bars 2-4: hats join and a pellet stream begins. A **timing ring** shrinks onto Bip on beats 1 and 3. Tap as it closes: "PERFECT", a bigger ring, nearby shards shatter into notes. On the first perfect the bass layer fades in on the next bar (Groove 1). Teaching is done with no text. |
| 10-26 | Verse (8 bars). **Bass slabs** slide in from the sides. Their height follows the bassline's pitch, so you *see* the bassline. Note trails weave through the slab gaps (risk = reward, R28). About 1.8 decisions/s. |
| ~18 | Example hit: shatter, 60 ms hit-stop, shake, and the music low-passes for 1 beat (the song flinches). The Hype bar loses a segment. |
| 20 | Groove 2: the chord pad enters and the first lanterns in the skyline light up (the bloom starts). |
| 26-34 | Build (4 bars). Snare roll, noise riser, screen edges vignette inward, density climbs to 2.2/s. Snare **lasers** flash one beat before they fire. |
| 34 | **DROP.** Zoom punch, bloom flash, full palette, sidechained pad. The lead melody starts, and the notes you collect now harmonise with it. No banner: the music and the camera carry the moment. Density 2.6/s. |
| 34-50 | Drop (8 bars). Kick walls, lasers and pellets, at the peak of the flow. Groove 3 adds the arp; Bip's pulse radius grows 90 → 150 px. |
| 50-58 | Break (4 bars, labelled breather). Hazards thin to the hat pellets (still ≥ 2 per 3 s), a shower of notes falls, and **3 Remix gates** (example: ECHO / MAGNET / BIG BASS) float up. Fly through one; the game never pauses. |
| 58-62 | Drop 2 starts with the remix active (example ECHO: each pulse repeats one beat later). |
| ~74 | Outro. A track card slides in *during* the outro: "Opener cleared, A, 91%, 2/3 ★". The next track **DJ-crossfades in** (tap ✕ to go to the map instead). |

## 3. Core rules

**Verbs (one thumb)**
- **Move:** relative drag in 2D across the lower 70% of the screen. Reuse the kit drag (1.5× gain,
  1-frame latency, R10). Keys: arrows/WASD with ≤ 0.13 s acceleration.
- **Pulse:** fires on **touch-down** (Space or click on desktop). A ring shatters hazards ("beat shards")
  inside its radius and turns them into notes and score. Timing is judged against the song clock:
  - **Perfect ±70 ms**, **Good ±130 ms**: full radius, plus 1 groove charge on a perfect.
  - **Off-beat:** a small radius and no charge.
  - A re-grip mid-drag gives a harmless small pulse, never a penalty.
  - Cooldown: 1 beat.
- **Graze:** passing within 30 px of a hazard gives a pitch-stepped tick plus groove charge (R18).
- Hitbox: Bip's body is 96 px; his hitbox is a 60% circle (R12). The small core is the bullet-hell convention.

**Hazards (each one is an instrument, so the ear can read it before the eye)**

| Instrument | Hazard | Telegraph |
|---|---|---|
| Kick | Horizontal wall with one gap, sweeping down on the beat | gap glows 1 beat ahead |
| Snare | Laser beam, row or diagonal | thin line flickers 1 beat ahead, fires on the snare |
| Hats | Pellet stream in small arcs from the edges | visible flight ≥ 0.6 s |
| Bass | Slabs whose y follows bass pitch | slab edge slides in 2 beats ahead |
| Crash / fill | Radial burst from a point near Bip | ring on that point 1 beat ahead |
| Lead (friendly) | Note bubbles in the melody's contour | always pickups, never hazards |

**Groove (the in-run power curve, R29)**
- Levels G0-G5. Charges come from perfects, grazes and note chains.
- Each level adds a music layer: G1 bass, G2 pad, G3 arp, G4 lead, G5 "Encore".
- Each level grows the pulse radius: 90 / 120 / 150 / 190 / 230 px, and at G5 pulses auto-chain once.
- A hit costs 1 groove level and 1 Hype segment. Losing groove *audibly* strips a layer on the next bar.

**Hype:** 4 segments. Perfects refill 1 segment every 8 perfects. At 0 Hype the run fails: the
record scratches and the tape stops (a 300 ms moment) and the results card shows.

**Track structure** (generated together with the song)
- Sections in order: Intro 4 bars, Verse 8, Build 4, Drop 8, Break 4, Drop2 8, Outro 2.
- Tempo 110-150 BPM by venue, so a track runs 75-110 s.
- The chart generator:
  - spends a per-section difficulty budget on the song's actual note events;
  - then runs the fairness validator (`firstDeadEnd`, reused from the kit) and repairs dead ends.

**Scoring / grades**
- Score = notes × groove multiplier + perfect bonus + graze chain.
- Grade S/A/B/C from accuracy (perfect = 1, good = 0.6) and hits taken.
- Stars per track:
  - ★ clear;
  - ★★ grade A or better;
  - ★★★ "Full Bloom": reach G5 before the final drop.
- The level map shows the best % reached on uncleared tracks.

**Escalation**
- Within a track, the song's energy arc sets density (intro < verse < build < drop).
- Across a session, consecutive tracks auto-continue as a **Set**:
  - tempo rises +4 BPM per track;
  - groove carries over between tracks;
  - a remix stack grows by one card per track's break.
- One break gate is the only choice point per track, at about 50 s, so a choice comes roughly every
  50-60 s. Round1-B's R27 asks for 20-45 s; see §6.

**Headliner (boss) songs:** one per venue, the 7th track.
- The boss is a giant character who *is* the song, for example a whale built from speaker
  cones, or a chandelier made of bells.
- Its attacks are its instruments, so its kick is the wall pattern.
- HP falls **only from your play**: shards you shatter with on-beat pulses fly into it (hit flash,
  knockback, R16).
- Song sections are the boss phases; the drop is its rage.
- If it survives the last chorus, the song **extends** in 4-bar encores with rising tempo
  until it dies or you do.
- Its intro happens over the intro bars while hazards are already falling (no freeze, R07).

## 4. Meta loop (lean on purpose; round1-B warned against meta clutter)

- **Festival map:** 5 venues × (6 tracks + 1 headliner) = 35 tracks.
  - Each track is a **curated seed**: we generate about 400 seeds offline, auto-score them, and the
    owner picks the 35 that sound best.
  - That gives hand-made quality from a procedural pipeline.
  - 12 ★ unlocks the next venue. Each venue has its own genre and palette: Rooftop Synthpop,
    Arcade Chiptune, Rainy Lo-fi, Jungle DnB, Disco Moon.
- **Bandmates** (playable characters, unlocked by Fans level). Each is an instrument with its own
  pulse shape *and* its own lead timbre in the mix:
  - Bip: a ring;
  - Taro the drum frog: a wide but slow slam;
  - Lumi the bell moth: chain bounces;
  - Ozzy the bass bear: a knockback wave;
  - Pia the synth cat: a beam along the movement direction.
- **Remix cards:** 16 in total, and 8 of them change behaviour:
  - Echo (the pulse repeats 1 beat later), Chorus (twin pulse), Sustain (hold to make a beam);
  - Magnet, Swing (perfect window on offbeats too), Reverse (shards fly to the boss);
  - Halftime (slows hazards for 2 bars, once), Harmony (2 notes per bubble).
  - The other 8 are stat cards.
  - New cards join the pool at Fans levels. In a run, 3 of the pool are offered at each break.
- **Fans:** XP earned by every run, failed or not, plus a bonus for new stars.
  - Fans levels unlock cards, bandmates, venues' hidden tracks and cosmetic stage lights.
  - There is no shop, no coins and no ×2 button.
- **Jukebox:** every cleared track goes on your mixtape. It plays at full groove with *your best
  run's* collected melody overdubbed. The owner asked for good music, and this lets players keep it
  (it is also a good idle screen).
- **Why come back tomorrow:**
  - The **Daily Single**: one fresh seed per UTC day, and the same song for everyone. Its chart is
    one tier harder, and its tape joins the mixtape only if you get ★★.
  - Plus the next venue being 2-4 stars away.
  - Plus **Radio** (endless chained seeds per genre, unlocked after venue 2).
- **How it reaches 10+ min:**
  - A track lasts about 90 s and retry is instant.
  - Auto-continue Sets make 3-5 tracks (5-8 min) the natural session.
  - The map always shows a 2-star track you are 1 star short on.
  - [I] The bet: about 8 tries × 75 s + continue = 10-12 min average for players who pass the
    first track.

## 5. Art and music direction

**Art: "night festival in candy colours"**
- Mid-tone backgrounds keep R23 contrast. Neon is only an accent, per round1-C.
- Per-venue background gradient, using Rooftop as the example: #2E2A6B (top) → #6A4CA8 → #F2876E (horizon).
  - Skyline silhouettes: #241F55.
  - Lanterns and plants are #5A577D until the bloom lights them to #FFD447, #4DF2C1 or #FF8FC8.
- Hazards: one hue family, hot red #FF3456 with a darker outline #3A0A22, hard-edged diamonds, bars and beams.
- Pickups: gold #FFD447 (notes) and mint #4DF2C1 (groove orbs), round and soft, with a bloom glow.
- Hero, Bip: a chubby round songbird.
  - Body cream #FFF4E0, belly #FFE1B8, big teal headphones #12B5A8, coral cheeks #FF8A80.
  - Outline 6 px #3B2A4F; a 5-part rig (body, eyes, headphones, wings, tail).
  - Animation: squash on pulse, eyes close happily on a perfect, wings flap with velocity, tilt
    with drag (R14).
  - Baked from SVG strings at boot (round1-C stack).
- The **bloom** as visual state: saturation and lit-element count track groove level through a
  GradientMap or tint lerp. At G0 the world is dusky; at G5 it is fully lit, with confetti
  leaves pulsing on the kick.
- Background: 3 parallax layers that bob on the beat (R36).
- HUD (4 items): Hype pips top left, Groove ring around Bip (no extra HUD slot used), score top
  right, pause.

**Music: generator design** (WebAudio, live, built on the kit's buses)
1. **Theory layer.** Pure TS, unit-testable, deterministic from the seed.
   - Key and mode: major, minor, dorian or mixolydian.
   - Progression from a curated list of about 24 proven progressions per genre, with 7th/sus
     voicings and voice-leading (nearest inversion).
   - Song form from the section template.
2. **Melody.** Build a 2-bar motif, then develop it:
   - phrases as A, A' (sequence or transposition), B (contrast in rhythm and register), A'' (cadence to tonic);
   - chord tones on strong beats and passing tones on weak beats;
   - leaps of more than a 4th resolve stepwise; range limited to a 10th.
   - The note bubbles *are* this melody, so collecting them plays it. Missing a bubble leaves a
     rest, never a wrong note.
3. **Drums.** Genre templates plus probabilistic ghost notes and a fill on each section's last bar.
   Builds get a snare roll and a riser.
4. **Sound design.**
   - Voices: detuned supersaw (5 osc), FM bells/keys, a sub plus a saw bass through a filter envelope.
   - Drums: kick with a pitch envelope, snare as noise plus a body tone. Drums are pre-rendered at
     boot with OfflineAudioContext into one-shot buffers (tiny and cheap).
   - FX bus: a generated-noise convolution reverb, ping-pong delay, sidechain ducking (gain
     automation on each kick), and a master DynamicsCompressor plus limiter, peak < -1 dBTP (R34).
5. **Scheduler.**
   - A lookahead scheduler (25 ms tick, 120 ms horizon) on `AudioContext.currentTime`.
   - The game reads a **Conductor** each frame: `songTime = ctx.currentTime - outputLatency - userOffset`.
   - **All hazard positions are pure functions of songTime**, not integrated with dt. A dropped
     frame cannot desync them.
   - Voice budget ≤ 24 concurrent voices. A low-end tier drops the delay and the reverb tail.
6. **Quality gate.**
   - Offline-render each candidate seed in a Playwright/Node script, then compute:
     - loudness (LUFS);
     - spectral balance;
     - a repetition score (bar-to-bar self-similarity);
     - motif recurrence.
   - Reject outliers, then the owner listens to a shortlist. The 35 campaign seeds are hand-picked
     from it.
   - The generator gets a "listening log" with ratings so later tuning has data.
   - [I] This is the only reliable way to reach "music worth listening to". The rules make the music
     *competent*. Curation makes it *good*.

## 6. Check against the round1-B rules

| Rules | Status | How |
|---|---|---|
| R01-R05 | pass | First tap = audio unlock + start. Reward +0.1 s, threat +1.5 s, ghost hand only. Death → results card → tap anywhere restarts on the next downbeat (≤ 1.5 s, the music restarts on the tap). |
| R06, R09 | pass | Hats keep ≥ 2 decisions per 3 s even in breaks. The validator runs on every generated chart; curated seeds are checked over 1000 seeds. |
| R07 | pass | No banners. The boss intro plays over live bars. Gates never pause. |
| R08 | **bent** | Density is non-decreasing for intro → drop (0-50 s), then the 8 s break dips. It is labelled (visibly a breather full of notes) but longer than the 3 s limit. Music needs breath. Mitigation: the hats stream continues and a note shower adds rewards. |
| R10-R14 | pass | Kit drag. Pulse is the timing verb (≥ 30 uses/min). Bip squashes, tilts and flaps. |
| R15-R18 | pass | Hits: hit-stop, shake, 20 particles, flash, the music flinches. Shatters: flash, punch, particles. Note chain every ~0.5-1 s. Grazes pitch-step. |
| R19 | pass | ≥ 18 distinct SFX ids: pulse-perfect / good / off, graze, shatter, note (melodic), hurt, hype-lost, groove-up, groove-down, gate, card, boss-hit, boss-kill, track-clear, star, fail-scratch, UI tap/back. |
| R20 | **bent** | Pickup notes must stay in key, so they get no random pitch; they vary velocity and timbre instead. Non-musical SFX (shatter, hurt, UI) get ±7% pitch. |
| R21-R22 | pass | Kit trauma shake plus reduce-motion. The drop, boss kill and new best get slow-mo/flash plus a sting quantised to the bar, with input never blocked. |
| R23-R26 | pass | Red hard-edged hazards vs gold/mint round pickups on mid-tone backgrounds. Telegraphs ≥ 0.5 s near Bip. 4 HUD items. Text ≥ 28 px. |
| R27 | **bent** | Micro and macro pass. Meso (gate) comes every ~55 s, not 20-45 s. Groove level-ups (every ~15-25 s, each with a new instrument) serve as the meso beat. |
| R28 | pass | Note trails are routed *through* slab gaps and laser lanes by design. |
| R29 | pass | G0 → G5 pulse radius 90 → 230 px (6.5× area) plus remix stacking across a Set. |
| R30 | pass | 16 cards, 8 behavioural, 3-of-N. Bandmates add 5 pulse shapes. |
| R31 | at risk | Median *session* 5-8 min via Sets. A single track is 75-110 s, shorter than a 3-8 min "run". The first-run fail target is the first drop of track 1 or 2 (60-150 s). Needs bot tuning. |
| R32 | pass | The results card shows best % or the grade bar plus the Fans bar. Buttons: Retry (biggest, tap anywhere), Map, Next. |
| R33-R34 | pass (core) | Up to 5 adaptive layers quantised to bars. SFX are quantised to the 16th grid where musical. |
| R35 | at risk | Synth CPU plus bloom on mid Android. FPS and audio-underrun probe, tiered quality. |
| R36-R37 | pass | Parallax bobs on the beat. Thumbnail: Bip mid-pulse, red lasers, gold note trail, the lit skyline. |

## 7. Scope (one AI developer, about 40 tasks)

**Modules**
- **Music engine:** `conductor`, `scheduler`, `theory`, `melody`, `drums`, `arranger`, `voices`,
  `fxbus`, `mixer`, `seedScore` (offline).
- **Chart:** `chartGen` (song events → hazard specs), `budget`, `fairness` (reused), `telegraph`.
- **Play systems:** `player`, `pulse`/`judge`, `hazards` (5 types, pooled), `pickups`, `groove`,
  `hype`, `remix`, `boss`.
- **Visuals:** `bloomState`, `art/bip` rig, venue backgrounds ×5, `fx` (reuse the kit), postFX tier.
- **Screens:** Title (merged into the first play), Play, Results card (overlay), Festival Map,
  Bandmates, Jukebox, Settings (latency slider, reduce motion, volume).
- **QA:** `__gk` hooks (arrivals, judge log, layer log), seeded bots (novice/good), Playwright perf.

**Estimate**
| Group | Tasks |
|---|---|
| Spikes (do first, gate the whole project) | 3 |
| Music engine | 10 |
| Chart | 5 |
| Play systems | 9 |
| Art and bloom | 6 |
| Meta screens | 4 |
| Seed-curation pipeline | 2 |
| QA bots and hooks | 2 |
| Store media | 1 |
| **Total** | **42** |

The 3 spikes:
1. Conductor sync on a real iPhone and a mid Android: measure tap-offset distributions.
2. Synth voice budget on a 4× CPU throttle.
3. A 64-bar generated song judged listenable by the owner.

**Biggest risks (honest)**
1. **Audio latency and sync on mobile.**
   - Android output latency varies by device (often 40-150 ms or more [I]). Bluetooth headphones
     add 150-300 ms [I].
   - `outputLatency` is not reported reliably everywhere [I]. Mitigation:
     - judge on the touch-down `event.timeStamp` mapped to the audio clock;
     - **auto-calibrate** from the median offset of the player's first 16 good-ish taps, clamped to ±250 ms;
     - a manual slider in Settings;
     - generous Good windows.
   - If the spike shows offset scatter (not just bias) of more than 60 ms on target phones, widen
     the windows. Then the game becomes "rhythm-flavoured" rather than strict, which is acceptable.
2. **iOS silent switch** mutes WebAudio on iPhones [I, known platform behaviour]. Many portal
   players also play muted. **The game must be fully playable from visuals alone**: every hazard has
   a visual telegraph and the timing ring shows the beat. We lose the fantasy, not the game.
3. **Music quality.** Generated music can sound samey or amateur, and Claude cannot hear it.
   Mitigation: theory constraints, objective seed scoring, owner curation of the 35 campaign seeds,
   and a no-go gate at spike 3. If the owner doesn't like any of the first 20 songs, stop here.
4. **Main-thread jank and tab throttling.** The scheduler runs on a timer, so background tabs
   throttle it. Pause on blur. Positions derive from the song clock, so frame drops never cause desync.
5. **Genre crowding.** Music-synced one-touch games are popular on the portal (round1-A row 1).
   We differ through 2D movement + pulse + the adaptive "you are the mix" layer + endless generated
   songs. If the twist isn't audible in the first 30 s, we are a clone.

## 8. Left out on purpose

- **User-uploaded songs and beat detection:** licensing risk, analysis latency, and it breaks the
  "generated together" sync.
- **Vocals or lyrics:** we cannot make them sound good from code.
- **Mid-song tempo changes and swing grooves beyond a simple 16th shuffle:** they make judging harder.
- **Multi-lane or hold-note rhythm charts:** the game is a dodger with one timing verb, not a
  note highway.
- **Shop, coins, ×2 ads, missions, medals and boosts:** the clutter round1-B warns about.
  Rewarded ads only as an optional 1-segment Hype revive, auto-skipped at ≤ 3 s.
- **Leaderboards, multiplayer, level editor, story, 3D:** a seed-share code is a cheap
  post-launch maybe.
- **Paused card picks:** choices are spatial gates in the music, never menus.
