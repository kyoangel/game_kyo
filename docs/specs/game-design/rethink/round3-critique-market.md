# Round 3 critique: MARKET (CrazyGames QA + portal growth lens), 2026-12-09

Evidence tags: [V] read in repo docs or search this session; [K] background knowledge; [D] my judgment.
Limit: no live CrazyGames CTR/D1/avg-time numbers exist for any title here; scores are calibrated
judgment, not measurement. Portal thresholds are benchmarked vs other games, not published
(https://docs.crazygames.com/resources/basic-launch-metrics/).

## Baseline facts that drive the scoring
- [V] "New" = passed review AND Basic Launch metrics (play time, D1, conversion, CTR); median ~23 days
  from launch to listing (research-crazygames-new-category.md).
- [V] New-list profile: 36/70 are 3D, 14 2D, 8 Pixel; Action 17, Arcade 13; tags Horde Survival 8,
  Destroy 9, Collect 17, Incremental 12, Arena 11; Both-orientation 31, Landscape 28, Portrait-only 6;
  70/70 save progress; 0 leaderboards. Covers: bright, saturated, one character or big object, chunky
  logo text, nothing dark/abstract.
- [V] Most-popular arcade on CG is Space Waves, a music-synced one-input game (round1-A, https://www.crazygames.com/t/arcade).
- [D] Our rejection was "overall quality" on a flat dodger. QA reads polish of first minute, bugs,
  clarity, and whether the game feels like a finished product. A reviewer plays 2-5 min; a visitor
  decides in 10 s.

## Name check (WebSearch)
| Name | Finding | Verdict / alternative |
|---|---|---|
| PUFFBACK | No game found; results were Puff Up (Voodoo), Pufftris, Puffbomb, Puff. (https://www.mobygames.com/game/15121/puffbomb). "Puffback" is also a furnace-explosion term [K], harmless. | Clear. Keep. Backup: "Puffo Storm". |
| BEATBLOOM | **Exists**: "BeatBloom", a one-button neon rhythm hop game on Base44, gems trigger notes, "avoid the Static" (https://base44.com/launchpad/beat-bloom-play). Also Bloom Beats (itch.io). Obscure, no trademark evidence, but same concept space. | Collision. Rename: "Bip Beat", "Groovebird", "Encore Garden". |
| CLONKBALL | No game; but "Clonk" is a long-running game series (https://en.wikipedia.org/wiki/Clonk, OpenClonk) and "clutchball" is a dodgeball game (https://store.steampowered.com/app/1167710). Mild confusion risk, weak trademark. Name is also unclear in meaning to a stranger. | Rename: "Junkball", "Wreck & Roll", "Smash Pom". |

## P1 PUFFBACK (dodge + auto-fire survivor + bat-back)
- **Best cover:** orange puffer-bird Puffo as a spiky inflated ball, mid-bat, an iron weight rocketing
  up with spark trails, cyan gems fountaining, pink sky; chunky "PUFFBACK" with the O as puffed Puffo.
  Strongest "character + action + gems" cover of the three; matches New-list taste (Collect, Horde
  Survival). Risk: reads as "yet another survivor/bullet shooter" unless the puffed pose is huge.
- **First 10 s:** field live at 1.5 s, drag controls at 2.5 s, first gem pop 1 s after control, first
  level-up pick at ~12 s. Visitor understands "fly, auto-shoot, collect gems" instantly; the bat-back
  twist is taught at ~20 s, i.e. after the 10 s decision window. Conversion is helped by genre
  familiarity (survivor loop is understood on sight). [D]
- **Play time / D1:** 4-6 min median run, 3 skies ~10 min, Nest board plus pilots plus Daily; best
  structural fit to the 10+ min benchmark and to "run -> currency -> upgrade" (70/70 New games).
  Survivor genre has the strongest portal D1 track record [K].
- **Trend fit:** high (Horde Survival/Collect/Destroy). **Saturation:** high; many survivor clones
  on CG. Differentiation rests on bat-back and charm; the doc itself admits this (risk 5).
- **Platform:** portrait native (dodge-drop lineage, bottom-40% steering). Needs landscape support:
  [V] portrait-only is only 6/70; a falling-sky design in a wide frame needs a letterboxed lane or
  re-composition. Medium risk.
- **Rejection risk:** "too similar" (survivor + Flappy-ish fire) moderate; "unclear" low;
  "overall quality" depends on art/juice, 48 tasks, R35 perf on phones, steer-to-pick accidental picks
  (the slow-mo ~2 s every 20-45 s also bends the 1 s interruption rule).

## P2 BEATBLOOM (music-generated dodge/rhythm)
- **Best cover:** Bip the headphone songbird mid-pulse, a pink-lit skyline blooming into gold lanterns,
  a shock ring shattering red diamonds into notes. Pretty, but rhythm games on CG covers rely on
  neon/abstract energy; ours is candy-night, fine. Weakest "what do I do" read: a ring and notes does
  not scream action. CTR below P1/P3 for a cold audience. [D]
- **First 10 s:** the game is a sound experience. Portal visitors often play muted or autoplay-blocked
  until the first tap; the pitch ("the music IS the game") lands only with audio and the first tap
  is also the audio unlock (smart, but then they must already be tapping). Conversion risk is the
  highest of the three: players must grasp dodge + timing ring + pulse simultaneously, and
  rhythm tolerance is polarising. [D]
- **Play time / D1:** track length 75-110 s, Sets of 3-5 tracks, 35 tracks; but session is
  5-8 min in its own R31 note, below the 10+ min bar. Rhythm games reward mastery but have lower
  casual D1. Genuine upside: shareable music, Jukebox, Daily Single. [D]
- **Trend fit:** medium. Space Waves proves demand; rhythm is an established CG shelf but
  not a heavy New-list tag. **Saturation:** moderate; **differentiation** strong in concept (player
  skill = the mix) but only if the audio is truly good; weak audio is fatal.
- **Platform:** both orientations fine (a venue skyline works wide or tall). Mobile audio latency
  (outputLatency, Bluetooth) is the main hazard; reviewers on laptops may hear sync drift. The
  Conductor design is sound.
- **Rejection risk:** "overall quality" is the highest: procedural music has to sound produced, and
  the plan relies on owner curation of 400 seeds (a manual gate, no verification that Claude can hear
  the result). Name collision with BeatBloom. Scope is the largest: generator + charts + venues.

## P3 CLONKBALL (wrecking-ball destruction toy)
- **Best cover:** yellow critter Pom swinging a house-sized ball of crate planks, bricks and jelly
  chunks, a tower toppling behind, debris flying, "WRECK & ROLL" chunky logo. The most **thumbnail-ready
  concept of the three**: big object, obvious action, ASMR destruction; matches Destroy (9) and
  Collect (17) tags, and CG's thumbnails favor "big satisfying thing". [D]
- **First 10 s:** touch at 2.5 s, first CLONK with hit-stop and planks sticking at ~3 s, visible ball
  growth at once, tower topple at 15 s. Read-in-one-look: "swing ball, smash stuff, get bigger".
  Best conversion potential, because the toy is fun before any rule is learned. [D]
- **Play time / D1:** 5-7 min districts, 4 districts, Scrapyard diorama, Wreck of the Day. Good
  match to 10+ min; "wreckage %" three-star goals feed retry. Mass-as-health is a nice,
  teachable loop. The risk is verb depth: single verb must carry 10 min.
- **Trend fit:** high (Destroy, Collect, Incremental growth; Hole.io/Snowball-style grow loops).
  **Saturation:** lower than survivors on CG for 2D wrecking-ball; closest are Hole.io-likes and
  physics-destroy games [K]. **Differentiation:** good, rope physics + ball built from your wreckage.
- **Platform:** top-down arena is orientation-agnostic: both orientations fit naturally (best of the
  three). Verlet rope + many debris objects is the main mobile perf and "feel" risk; physics that
  feels wrong reads as low quality instantly.
- **Rejection risk:** "too similar" low-moderate; "unclear" low; "overall quality" depends on
  rope physics and hit-feel being genuinely satisfying (hard to tune without eyes). Name "Clonkball" is
  meaningless to strangers; the tagline carries it.

## Scores (1-10; higher = better odds)
| Concept | CTR | Conversion | Retention | Differentiation | Review-pass | Sum |
|---|---|---|---|---|---|---|
| P1 PUFFBACK | 7 | 7 | 8 | 5 | 6 | 33 |
| P2 BEATBLOOM | 5 | 4 | 6 | 8 | 4 | 27 |
| P3 CLONKBALL | 8 | 8 | 6 | 7 | 6 | 35 |

Review-pass reasoning: P1 familiar genre, bigger scope (48 tasks), clutter and perf risk. P2 hinges on
unverifiable audio quality and has a name collision. P3 has the clearest first minute but rope
physics feel is the quality bet.

## Recommendation
1. **Best single concept: P3 CLONKBALL** (renamed, e.g. "Junkball"), because CTR and conversion are what
   fail first in Basic Launch, and it wins both: one-look cover, instant toy fun, both orientations,
   Destroy/Collect trend fit, and lower genre saturation than survivors.
2. **Best merge: P3 body + P1's retention scaffolding.** Keep Wreck/ball growth as the verb; borrow
   P1's graze/combo juice, a 3-skies-style continuous district, 3-of-N smash-to-pick (already in P3),
   evolutions (pairs of pods becoming a signature ball) and the Daily. Do NOT add P1's second verb
   (Puff) as a competing mechanic. Borrow P2's one idea cheaply: smash notes play the current chord
   (P3 already does) and a layered stem music system; skip the generator and 35-seed curation.
3. If P3's rope physics cannot be made satisfying in a Phase A playtest (gate by the owner, cut at
   ~15 tasks), fall back to P1, which has the safest retention profile and a proven genre.
4. P2 should not be the first submission: highest quality-judgment risk (audio nobody can verify
   automatically), lowest conversion for a cold visitor, name taken.
5. Process for any pick: ship Phase A as a playable build and get a real portal-style 10 s test
   (3 strangers, cover plus first 10 s, no explanation) before building meta; cover art should be made
   before the game is finished, since CTR is now measured
   (https://docs.crazygames.com/resources/basic-launch-metrics/).

## Sources
- https://docs.crazygames.com/resources/basic-launch-metrics/
- https://www.crazygames.com/t/arcade
- https://base44.com/launchpad/beat-bloom-play
- https://en.wikipedia.org/wiki/Clonk
- https://store.steampowered.com/app/1167710
- https://www.mobygames.com/game/15121/puffbomb
- repo: docs/specs/game-design/research-crazygames-new-category.md, rethink/round1-A-market.md, round2-P1/P2/P3.md
  (docs/specs/dodge-drop/crazygames-gap-analysis.md was not present)
