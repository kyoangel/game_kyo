# Round 3 critique: BUILD lens (lead engineer, Claude-only devs, no eyes, no ears)

Date 2026-12-09. Inputs: round1-B (reuse list, R01-R37), round1-C (stack), round2-P1/P2/P3. Repo skim:
`packages/game-kit/src/{audio,juice,input,scenes}`, `packages/platform/src`, `games/dodge-drop/src`
(`fairness.ts`, `difficulty.ts`, `layout.ts`, `schedule.ts`), `e2e/*.spec.ts`, root `package.json`.
Basis for numbers: [V] read in repo or docs, [I] my engineering judgement. Task counts are mine, not the
proposers' (they ran 40-48; I add 20-30% for the screenshot-only review loop, which costs extra iterations
per asset and per feel parameter).

## 0. Ground truth about our pipeline (applies to all three)

- What we can verify automatically today [V]: vitest unit tests (jsdom, pure logic), Playwright viewport
  specs (`e2e/crazygames-viewport.spec.ts`, `rwd.spec.ts`), `window.__dd`-style test hooks gated by
  `__GK_TEST_HOOKS__` (`games/dodge-drop/src/titleExtras.ts:139`), and `npm run test:smoke` (builds then runs
  playwright). Fairness validator and seeded RNG exist (`fairness.ts`, `rng.ts`, `schedule.ts`).
- What we cannot do [V]: no CPU-throttled perf run, no real-device latency, no listening. `grep` shows no
  use of `outputLatency` or `baseLatency` anywhere in `packages/` [V]. So the whole latency story is new work.
- Kit audio is a pre-rendered-mp3 player with synth fallback (`audio.ts` 441 lines, `music.ts` 248,
  `samples.ts`); layers are a count, not stems with bar-quantised crossfade. Any of the three needs a NEW
  stem player + offline render script (round1-C section 4.4). That is shared cost, about 6-8 tasks: not a differentiator.
- Kit juice (`fx.ts` 216 lines: burst, trauma shake, hit-stop, flash, pop, glow) and `trauma.ts` cover R15, R16,
  R21. `createInput` (`input.ts`) gives relative drag. All three reuse them.
- No bloom, vignette or shader code exists. One spike (Phaser 3.90 postFX vs 4.x filters) is shared. I
  recommend staying on 3.90 for the first ship: Phaser 4 is 8 months old, and a game-kit/platform/e2e
  migration is a risk with no gameplay payoff. Revisit only if bloom on gems fails the perf probe.
- **Verification tools I would mandate for every proposal** (cheap, all Claude-runnable):
  1. Headless deterministic sim: game logic as pure functions stepped with fixed dt, seeded; property tests
     (fairness, density histogram R06/R08, no NaN, entity caps never exceeded).
  2. Bot player driving the sim (novice/good) to produce run length, DPS-over-time, upgrade-pick stats
     (R29-R31). Runs in vitest in seconds, no Phaser.
  3. Playwright screenshot probes at 360x640, 412x915, 1280x720, 800x450, with pixel-sampling assertions
     (hazard hue vs background luminance contrast, R23; HUD element count from the hook, R25;
     nothing outside safe area). A "contact sheet" of 12 frames per scene that the dev reads.
  4. Offline audio analysis in Node: render with `OfflineAudioContext` (or a small pure-JS DSP mirror),
     compute integrated LUFS, true peak, onset times per stem, spectral centroid per stem, bar-to-bar
     self-similarity, key/scale conformance of every note event (assert all notes in scale), stem
     phase alignment (all stems same length in samples, loop seam energy discontinuity < threshold).
     This verifies "not broken, not clipped, in key, in time". It does NOT verify "good". Say so plainly.
  5. Perf proxy: count entities, draw calls (`renderer.drawCount` hooks), JS frame time under
     `--cpu-throttle` via Playwright CDP `Emulation.setCPUThrottlingRate` (this one DOES work headlessly;
     round1-B R35 already assumes it). Not a phone, but a repeatable regression number.

## 1. P1 PUFFBACK (dodge + auto-fire survivor, bat-back verb)

**Hardest technical problems**
1. Projectile/entity load on mid Android: peas + gems + orbiting seeds + lightning + debris + particles.
   Proposal caps at 300. [I] Phaser sprite pooling and a fixed cap work; the danger is Graphics redraws and
   per-gem tweens, not count. Upgrades multiply emitters (Twin Peas, Orbit, Thunder Tail, Nova).
2. Balance: 18 upgrades x 5 levels + 4 evolutions + 3 bosses. A combinatorial tuning space nobody can playtest.
3. Readability: only puffable things wear the steel look; the screen at density 4-6/s with gems, peas,
   lane shadows and bat-back projectiles. Bat-back is the novelty and it is a 0.3 s timing window.
4. Steer-to-pick accidental selections; 0.25 s fill ring is fine, but it is untested UX.
5. Music: layer gating by combo/density (not sync-critical). Gem pickups quantised to 16ths needs a real
   scheduler (small). Both orientations: free 2D movement in the bottom 40%; landscape band is much wider,
   so the spawn-lane count and lane shadows must be parameterised by width (dodge-drop `layout.ts` is
   portrait-first).
**Automated verification**
- Pure-logic modules testable in vitest: spawn director (arrival histogram, R06/R08), fairness over 1000 seeds
  (`fairness.ts` reuse), damage/upgrade tables, evolution unlock rules, XP curve, puff geometry
  (circle overlap + batted-velocity function). Bot with a DPS log gives R29/R31 numbers directly.
- Playwright: contact sheets at 4 viewports at t=3, 12 (level-up), 20 (first weight), boss intro;
  pixel-contrast assertion for the danger-hue family; entity-cap and frame-time probe under CDP throttle with a
  "worst case" fixture (all four evolutions active, boss phase 3).
- Audio: layer-change log vs bar clock (hook); offline loudness/key checks as section 0.
**Kit reuse (high)**: `createInput` drag, `fx.ts`, `trauma.ts`, kit `save`/`runFlow`/`results`/`session`/`scenes`
(GameOver, Preload, Title), `platform` ad/storage adapters, `fairness.ts`, `rng.ts`, `difficulty.ts` ideas,
`schedule.ts`, e2e viewport fixtures. New: upgrade system, boss framework, stem player, SVG art rigs.
**Tasks (realistic): ~60** (proposer 48). Phase A through boss 1 about 22.
**Risk of failure to ship at quality: ~30%.** Biggest: survivor genre is crowded, so quality of juice and art
carries it (not a build risk per se); second, perf at evolutions.
**ONE spike (about 5 tasks):** "Puff-feel toy": pooled falling pebbles/crates/iron weight at density 2-3/s,
autofire, puff with bat-back damage, gems vacuum with pitched chime, level-up slow-mo with 3 steer-to-pick bubbles,
300-entity stress mode. Kills it if: (a) CDP 4x throttle frame time > 16.6 ms p95 at the stress fixture; (b) the
bot cannot get Puff >= 6 uses/min without dying more (verb not dominant or not needed); (c) owner says puffing is
not more fun than dodging alone at the 3-minute mark.

## 2. P2 BEATBLOOM (music is the game, adaptive song + timing pulse)

**Hardest technical problems**
1. **Audio-visual sync and input latency on mobile**: the verb is a +/-70 ms Perfect window judged against the
   audio clock. Android output latency is 40-150 ms and unknown per device; Bluetooth 150-300 ms; Safari and
   `outputLatency` differ [I]. Calibration code and a latency slider are required, and the only real test is on
   physical phones, which we do not have in the loop. Zero existing code to build on [V grep].
2. **A scheduler** with 25 ms tick / 120 ms lookahead on main thread, voice budget 24, reverb and delay, on a
   4x-throttled CPU, plus bloom, plus bullet-hell hazards as pure functions of `songTime`. Main thread jank
   becomes audible glitching, not just a dropped frame.
3. **Generated music quality that nobody on the team can hear.** Chart and song are one data structure so sync
   is exact, but "does it sound good" is unobservable. The proposal itself bets on owner curation of 35 of ~400
   seeds, so the owner becomes the QA for the core promise.
4. The chart generator must emit hazards that are fair AND musical AND varied across 35 tracks; hazard
   position is a function of song time, so every telegraph needs a deterministic lead.
5. iOS silent switch / muted portal play: game must still be playable from visuals; the timing ring covers it.
6. Both orientations: wall/laser/slab patterns are authored for a width; landscape changes every gap size.
**Automated verification**
- Strong on the DETERMINISTIC half: song->chart is a pure function; vitest can assert every hazard time equals
  a grid event, telegraph lead >= 0.5 s, fairness validator pass on 1000 seeds, all notes in scale,
  Perfect/Good judging from synthetic (tap time, song time) pairs, calibration estimator convergence
  (property test with injected bias and jitter). Playwright can drive a fake `AudioContext.currentTime`.
- Weak on the PERCEPTUAL half: loudness, onset alignment between stems, loop-seam discontinuity, repetition score,
  motif recurrence, spectral balance are all checkable offline. "Does the drop feel like a drop" and "is the
  mix muddy" are not. Real device offset scatter (the spike-1 threshold, 60 ms) cannot be measured by us at all.
**Kit reuse (low-medium)**: `createInput`, `fx.ts`, `trauma.ts`, `fairness.ts`, `save`, scenes, `platform`.
The existing `music.ts` step sequencer is a useful seed (step patterns, layer gains) but the scheduler,
voices, FX bus, conductor, theory, arranger, seed scorer (10 modules) are new; `samples.ts` is of little use.
**Tasks (realistic): ~58** (proposer 42), because the audio engine is the product and needs several rounds
of blind tuning; 12+ of them are audio with unverifiable quality.
**Risk of failure: ~55%.** Dominated by items 1 and 3; both are exactly where our blindness is total.
**ONE spike (about 5 tasks):** "Conductor + one hand-built 32-bar song": Conductor, scheduler, 4 voices, kick/snare/
hat hazards as pure functions of songTime, pulse judging, tap-offset logging with `outputLatency` mapping. Run the
offline analyzer (LUFS, peaks, in-key, loop seam). Kills it if: (a) CDP-throttled main thread produces scheduler
late-fires > 5 ms p99 or audible-underrun proxy (`ctx` gaps); (b) the owner's phone/Bluetooth tap-offset scatter
(owner does a 1-minute test, we log it) exceeds 60 ms sd; (c) owner rates the song "not listenable". Note (b) and (c)
need the owner in the loop at the FIRST gate, not the third.

## 3. P3 CLONKBALL (tactile destruction toy, verlet rope + growing junk ball)

**Hardest technical problems**
1. **Feel of the rope/ball**: stiffness, damping, lash, inertia growth with tier, and the ball-lags-Pom design
   (R10 deliberately partial). Tuned by feel, which nobody on the team has. Custom verlet is deterministic and
   testable, but "fun" is not.
2. Collision: verlet rope (6 pts) vs circle/AABB spatial hash, destructibles to pooled ballistic debris,
   topple as scripted tween with damage footprint. Contained by design (no Matter), a real plus.
3. Debris and perf: Titan collapse 30-60 blocks + chain reactions; caps (250 shards, merge to chunks at 1.5 s).
   Chunks attached to the ball (visible collage) means a dynamic sprite composite that grows; must bake to a
   texture or cap attached chunks, or per-frame cost grows with tier.
4. **Camera and world**: world larger than screen, camera follows Pom, fixed zoom (about 520 logical px on the short
   axis), tier-8 pull-out, edge arrows for offscreen enemies, arena-to-arena pan. Two orientations change how
   much world is visible, so enemy telegraph distances and "R24 near Pom" need per-aspect tuning. This is new
   vs the dodge-drop codebase (fixed screen, lanes).
5. Readability: giant ball under Pom, tier-5 outline; towers, pastel destructibles on a light ground. Danger hue
   is reserved (good); contrast measurable by pixel sampling.
6. Music: tier-driven stems (not sync-critical), kalimba note per smash (scheduler-lite, loose timing OK).
   Lowest audio risk of the three.
**Automated verification**
- Excellent for the sim: fixed-dt verlet + spatial hash are pure, so property tests are easy (rope length bounded,
  energy does not blow up, no tunnelling at max ball speed with swept test, ball never NaN, chunk count
  conserved on attach/detach, escape gap >= 80 px for tower footprints over 1000 seeds). A "swing bot" replays
  recorded drag traces for regression of ball speed and smash counts.
- Playwright: contact sheets per arena, material tier (clank vs break), Titan phases; entity-cap + CDP throttle
  run on a Titan-collapse fixture.
- Fun itself (Does dragging a ball feel good?) is NOT verifiable; that is why P0 gate exists.
**Kit reuse (medium)**: `createInput`, `fx.ts` (hit-stop, shards, trauma), `trauma.ts`, `save`, `runFlow`,
`results`, scenes, platform. NOT reused: `fairness.ts` lane model (adapted), `difficulty.ts`/`schedule.ts`
(fall-lane based), `layout.ts` (lane grid). New: rope/ball/collide/wreck/topple/titan/arena/camera.
**Tasks (realistic): ~62** (proposer 48): physics tuning rounds, camera/world, chunk composite, Titan block rig.
**Risk of failure: ~40%.** Mostly "feel" (pivot at P0 is cheap) and scope (4 districts of data-driven arenas is fine;
Titan rig is the one hand-scripted heavy item).
**ONE spike (about 5 tasks, matches their P0):** rope + ball + 12 crates + lash + hit-stop/chime juice, one arena,
debug slider panel. Kills it if: (a) swing bot cannot make the ball break N crates in 20 s at default tuning
(too sluggish) or tunnels/jitters (physics unstable); (b) 400-debris fixture exceeds 16.6 ms p95 under 4x
throttle; (c) owner says dragging the ball is not fun for 2 minutes with no enemies.

## 4. Scores (1-10; perf 10 = safe)

| Concept | Feasibility | Verifiable w/o eyes+ears | Perf risk (10=safe) | Polish reachable | Scope fit | Fail risk | Tasks |
|---|---|---|---|---|---|---|---|
| P1 PUFFBACK | 8 | 8 | 6 | 7 | 7 | ~30% | ~60 |
| P2 BEATBLOOM | 4 | 4 | 5 | 6 | 5 | ~55% | ~58 |
| P3 CLONKBALL | 6 | 7 | 6 | 7 | 5 | ~40% | ~62 |

Notes on the scores: P2's verifiability is 4 because the two things that sell it (latency feel and song quality)
are the two things we cannot measure; its deterministic logic is very testable (that is why it is not 2). P1 scores
highest on verifiability because the whole game is a pure sim a bot can play; its feel risk is smaller because
move/dodge input is copied 1:1 from the proven dodge-drop. P3 polish is 7 (physics toy with juicy debris is
attractive in screenshots) but its scope fit is 5 because a new camera/world and physics replace most of the
proven lane-based code the owner already likes. P2 polish is capped at 6 by the unlistenable-music problem.

## 5. Recommendation

Best bet to ship at quality: **P1 PUFFBACK as the spine**, with two cheap borrowings: P2's "pickups are notes of the
current chord" (already in P1 section 5; keep it loose-timed so no latency calibration is needed) and P3's
"destruction as melody plus chunks fly to the player" feel for gem vacuum. Do not merge P2 or P3's core systems
into it (a merge adds the risk of both). Fallback if the P1 spike fails: **P3** (its P0 gate is cheap and its
sim is fully testable). P2 is the highest-variance and should be parked unless the owner insists on a music game,
in which case move spike (b)/(c) to week 1 and run it with a physical phone.

## 6. Staged build order for P1 (owner playtest at each gate)

| Gate | Content | Tasks | Automatic exit checks | Owner plays |
|---|---|---|---|---|
| G0 spike | Phaser 3.90 postFX+vignette bake test; Puff-feel toy (section 1 spike); CDP throttle perf harness | ~5 | frame p95 at 300 entities, bot Puff use | 3 min feel check |
| G1 core | Sky 1 no boss: director, hazards x4, upgrades x8, steer-to-pick, hearts, results card, retry < 1.5 s, placeholder art in final palette | ~15 | R01-R09, R15-R18, R23-R26 hooks green, fairness 1000 seeds, bot run 3-6 min, 4-viewport contact sheet | 10 min run: is it fun? |
| G2 boss + audio | Boss 1 (Crate Crab), stem player + offline render + layer driver, 22 SFX, loudness/in-key/loop-seam gates | ~14 | audio analyzer green, boss TTK bot window, throttle perf at boss phase 3 | boss fight + listen (owner ears are the only ear) |
| G3 art pass | SVG rig library: Puffo, enemies, 3 skies, logo; screenshot review loop per asset at 3 sizes | ~10 | contrast sampling, texture budget < 8 MB, `check:assets` | look and charm |
| G4 breadth | Skies 2-3, bosses 2-3, remaining upgrades, evolutions | ~12 | bot DPS curve >= 5x by min 5, build-variety (<= 60% shared picks) | full 10-min run |
| G5 meta + ship | Nest, pilots, codex, Daily Sky, platform wiring, store media, CrazyGames QA pass (`publish-crazygames`) | ~8 | `test:smoke`, `test:portals`, `check-artifact` size | final pre-submit |

Hard rules for the dev agents: no meta before G2 owner OK; every entity pool has a hard cap asserted in a test;
every new asset gets a contact-sheet screenshot committed under `docs/`; owner is the sole ear, so audio tasks
ship offline-analyzer numbers plus a rendered .ogg path for the owner to listen to, and no audio task is called "done"
on analyzer numbers alone.
