# Round 1 / Researcher B: game feel and design diagnosis

Date 2026-12-09. Sources: games/dodge-drop/src, games/neon-rush-stages/src, packages/game-kit/src.
Timeline numbers come from running `buildStagePlan` (stages) and `SpawnScheduler.planUntil` (endless)
with seed 7 in a throwaway vitest probe, since deleted. Nothing else in the repo was changed.

---

## 1. Diagnosis: why the redesign lost the fun

### 1.1 Measured timeline of Stage 1 (neon-rush-stages, 45.4 s total)

| Stage time (s) | What happens | Threat to the player? |
|---|---|---|
| 0 – 2.0 | "STAGE 1" banner (`stageBanners.ts:6,14`) | none |
| 0 – 7.1 | stars drift down; first trap block arrives at **7.1 s** | **none for 7.1 s** |
| 7.1 – 19.1 | 4 trap blocks, one every 4 s (`collect.ts:10-11,46`) | 1 block every 4 s |
| 19.1 – 24.4 | last trap gone; stars stop 1.2 s before the end (`collect.ts:14`); "BOSS!" intro 1.5 s (`stagePlan.ts:12`); "Drizzle" banner 0.8 s (`stagePlan.ts:13`); blocks still falling for 2.1 s | **5.3 s with no threat and no reward** |
| 24.4 – 45.4 | 5 moves. Each one is banner (0.8 s), then a 1.5–2.7 s fall before its first block arrives, then 0–2.8 s of blocks arriving, then a 1.0 s rest (`stagePlan.ts:58-65`) | blocks arrive during **6.0 s of 21 s** |

- Blocks the player must dodge in Stage 1: **24 in 45 s (0.53/s)**. The endless game (dodge-drop)
  has 63 arrivals in its first 45 s, 1.4/s. Between 20 s and 45 s it has 44 arrivals, 1.8/s, and
  its longest gap between arrivals is 1.55 s. **The redesign has 1/3 of the original's decisions.**
- Boss phase: 25.4 s long, **76% of it with no block arriving**, and no stars at all (collect items
  exist only in the collect phase, `stagePlan.ts:49`). The boss phase is where the excitement should
  peak, but it is mostly waiting.
- Stage 2 is no better: 51.7 s, with 11.1 s of threat windows in a 31.7 s boss phase.
- Content depth: `STAGES` has **2 entries** (`stages.ts:29-40`). That is about 1.6 min of authored
  play. The 10 min average play time CrazyGames asks for can only come from replaying them.

### 1.2 Agency: the boss is a timer, not an opponent
- Boss HP falls on schedule: `dueClears(plan, t)` → `fight.clear()` (`PlayScene.ts:1358-1360`).
  Surviving a move = 1 HP. The player can't make it go faster, can't hit harder (except Counter Chomp,
  which also fires on a timer: `PlayScene.ts:1354-1356`), and can't fight back. **The fight plays
  itself.** All the player does is not die.
- The boss "throw" is pure decoration. Blocks spawn at `SPAWN_Y`, above the screen
  (`PlayScene.ts:982`, `waves.ts:24`). `boss.release()` only plays an animation (`PlayScene.ts:942`).
  The boss's position, state and HP never change what the player has to do. A boss whose
  "named moves" are the same rain, wall, stairs and zigzag generators (`bossScript.ts:31-44`) is
  the endless game with banners in between.
- The whole run is planned before it starts ("nothing here depends on play", `stagePlan.ts:2`). So
  nothing the player does changes what comes next, and runs feel the same.

### 1.3 Dead time and UI friction (counted)
- **Opening dead time is in both games.** The endless game's first arrival is also at 7.0 s. It
  starts at 260 px/s (`difficulty.ts:23`), so a block takes 4.05 s to fall from spawn to the plane
  line. By 10 s only 4 blocks have arrived (dodge-drop). The redesign kept this slow opening and
  added banners on top.
- **From death to the next real decision (stages): ≥ 10 s.**
  - 80 ms hit-stop, then a 500 ms slow-mo (`PlayScene.ts:1469,1499`).
  - 5 s revive countdown when rewarded ads are available (`GameOverScene.ts:10`).
  - 400 ms input guard, then a tap on Retry. Retry waits for 8 save reads (`results.ts:75,95-104`).
  - 2 s stage banner, then 7.1 s before the first threat.
  - In a 45 s stage that is ≥ 18% overhead every loop.
- First run: a tutorial overlay of up to 6 s (`onboarding.ts:9`) on top of the empty opening.
- Portrait HUD has 11 elements while dodging:
  - timer, shield gauge icon + bar, goal text + bar, loot line, shield icon row, mute, fullscreen,
    pause, drag strip (`PlayScene.ts:657-721`);
  - plus a boss sprite that fills the top strip (`placeGoalBlock`, `PlayScene.ts:1672`);
  - plus centre banners every ~4 s.
  - The eye leaves the 400 px band where the threats are.
- Meta systems built on top of a 45 s core:
  - shop, workshop (5 upgrades), skins, boosts (shield, shrink, chomp), missions with rank, medals,
    tilt control, assist, coins with a ×2 button (`results.ts:278`), loss-streak help.
  - This is a large meta for a core loop that hadn't yet earned 2 minutes of play. Hand review sees
    clutter, not depth.

### 1.4 Input feel: mostly good, keep it
- Drag is relative, 1.5× gain, applied directly with no smoothing (`layout.ts:10-14`,
  `PlayScene.ts:853`). Keys reach 640 px/s in 0.13 s (`PlayScene.ts:55-57,856-857`). Latency is one
  frame. **This is the best part of the codebase.**
- The hitbox is forgiving: 44.8 px against a 64 px sprite, about 70% (`waves.ts:18`, `skinArt.ts:5`).
  Blocks collide at 90% of their width (`PlayScene.ts:1161`). Good.
- Weaknesses:
  - The only verb is a 1-D horizontal slide. There is no second verb (dash, tap, charge), so all
    expression is position. Position stops being interesting when density is 0.5/s.
  - The plane's banking is cosmetic: 12° tilt and foreshortening (`PlayScene.ts:879-881`).

### 1.5 Feedback and juice: what exists and what is missing
- **Death has full juice:** 80 ms hit-stop, shake 0.8, flash, slow-mo, skin death FX
  (`PlayScene.ts:1469-1474`).
- **Near miss** has a pop text, a tone that climbs with the gauge, and a skin effect
  (`PlayScene.ts:1247-1267`). It has no hit-stop, no camera kick, no scaling with closeness, and no
  score multiplier.
- **The most common event, a block passing safely, gives no feedback.** No sound, no particle,
  no counter.
- **Hurting the boss** (the climax beat) gets:
  - a 14-particle burst, a "-1" pop and the generic `medal` jingle (`PlayScene.ts:1380-1386`);
  - no hit-stop, no shake, no boss knockback.
- SFX vocabulary is 9 sounds (`sfx.ts:3`), and they are overloaded:
  - `medal` = move survived + mission toast + stage clear (`PlayScene.ts:1383,1398,1451`);
  - `pickup` = star + support + eating a block (`PlayScene.ts:1225,1234,1306`);
  - `rush` = boss arrives + Chomp (`PlayScene.ts:1274,1352`).
  - Sound stops carrying meaning.
- Readability: the hazards are drawn as **clouds** (`playArt.ts:43-55`, `skyArt.ts:46`). Clouds are
  soft and friendly, the edible "fluffy cloud" (`playArt.ts:57`) looks like the deadly one, and
  stars and pickups fall in the same lanes at 0.9× block speed (`collect.ts:16`). Danger is not
  readable before the first death.
- The 0.4 s chevron warning (`PlayScene.ts:58,939`) is shown at the top edge, while the eye is at
  y = 1000.

### 1.6 Reward cadence and difficulty curve
- **Collect phase:** a star every ~0.6 s with no risk attached. The stars sit in safe lanes:
  `KEEP_OUT` (`collect.ts:19-20,49-50`) actively moves them away from traps. That is reward without
  risk, so it isn't interesting.
- **Boss phase:** risk without reward. Rewards and risk were split into separate phases, so neither
  phase has a risk/reward decision. The endless game mixed them, with stars spawning between blocks
  (`dodge-drop PlayScene` `spawnStar`/`starLaneFree`).
- Difficulty is a staircase reset every stage: clock 20 → 40 (`stages.ts:32`). There is no long
  climb into the flow channel. The endless game's 120 s overdrive and 180 s surge escalation
  (`difficulty.ts:4-11`) was the part that produced "one more run" tension, and it was retired
  (commit 869d633).

### 1.7 Root causes in one paragraph
The endless game's fun was three things:
- an uninterrupted rise in density and speed (flow channel);
- a constant stream of near misses (micro-reward every second or so);
- instant retry.

The redesign wrapped that toy in structure that breaks all three:
- banners and rests cut the flow every ~4 s;
- density fell by 2/3;
- the boss is a cosmetic timer with no player agency;
- reward and risk were split into separate phases;
- the death-to-play loop grew to more than 10 s.

Neither version fixes the endless game's own weaknesses:
- the 7 s empty opening;
- a single 1-D verb;
- hazards that read as friendly clouds;
- a 9-sound SFX palette reused for unrelated events;
- meta clutter around a thin core.

---

## 2. Measurable rules for a one-thumb 2D arcade web game

Each rule is a pass/fail check for a later QA agent. "Hook" means a `window.__gk`-style test
stat, as the current `__dd.stats()` does.

**A. Time to fun**
1. **R01:** Page load to the first frame the player controls the avatar: ≤ 3 s on desktop Chrome
   over a cold cache. **Check:** Playwright timestamp from navigation to the first input that moves
   the avatar.
2. **R02:** Clicks or taps before control on the first visit: ≤ 1, including the audio-unlock tap.
   **Check:** count the input events a script needs.
3. **R03:** First meaningful threat or decision ≤ 1.5 s after control starts. **Check:** hook,
   first `threatArrival` time.
4. **R04:** No text tutorial. Controls are taught by a ghost hand or by the first obstacle. Any
   overlay hides within 2 s or on first input. **Check:** screenshot at 2.5 s has no tutorial text.
5. **R05:** Death to control again: ≤ 1.5 s with one tap. If a revive offer is shown, it auto-skips
   at ≤ 3 s, and the run restarts on any tap. **Check:** timestamp from death event to first
   possible movement.

**B. Decision density and dead time**
6. **R06:** Over any 3 s window of play after the first 5 s, at least 2 decisions arrive (a hazard
   reaching the player band or a pickup worth chasing). **Check:** hook arrival log, sliding window.
7. **R07:** No interruption (banner, rest, cutscene) freezes or empties the field for more than
   1.0 s, except boss intros (≤ 2 s, at most once per 60 s). **Check:** arrival log, max gap.
8. **R08:** Hazard density ramps without dropping: arrivals per 10 s are not lower than the
   previous 10 s for the first 90 s, except labelled breathers of ≤ 3 s. **Check:** per-10 s
   histogram is non-decreasing.
9. **R09:** The player always has a reachable safe path. **Check:** existing `firstDeadEnd`
   fairness validator over 1000 seeds returns 0 dead ends.

**C. Input feel**
10. **R10:** Input-to-motion latency is 1 frame (≤ 17 ms at 60 fps). There is no smoothing on the
    drag path. **Check:** inject a pointer delta and read avatar x on the next update.
11. **R11:** Keyboard reaches top speed in ≤ 0.15 s and stops from it in ≤ 0.1 s. **Check:** unit
    test of the movement integrator.
12. **R12:** Player hitbox is 60–75% of the avatar's visual size. Hazard hitboxes are 85–95% of
    their visual size. **Check:** constants vs texture size in a unit test.
13. **R13:** Besides position, the player has at least one active verb that needs timing (for
    example dash, tap-burst or release), and using it well gives a visible advantage within 1 s.
    **Check:** design review plus a hook counting verb uses per minute (≥ 6).
14. **R14:** The avatar shows a visible state for every control input: lean or tilt with velocity,
    and squash or stretch when the verb fires. **Check:** frame capture shows the transform change.

**D. Feedback and juice**
15. **R15:** Every hit taken has hit-stop 40–100 ms, shake trauma ≥ 0.3, ≥ 16 particles, a
    distinct SFX, and a hitbox flash. **Check:** spy on the fx calls in a hooked run.
16. **R16:** Every hit dealt (enemy damaged or destroyed) has a hit-flash on the target ≥ 50 ms,
    knockback or a scale punch, ≥ 8 particles, and an SFX whose pitch varies ±10%. **Check:** fx
    spy.
17. **R17:** The player gets a positive feedback event (sound + visual) at least every 1.5 s of
    active play. **Check:** hook positive-event log, max gap ≤ 1.5 s after 5 s.
18. **R18:** A near miss (passing within 30 px) gives escalating feedback:
    - a pitch step up per chain;
    - a pop that scales with closeness;
    - a combo or multiplier visible ≥ 1 s.
    **Check:** fx spy plus a chain counter in the hook.
19. **R19:** Distinct SFX for each semantic event. No SFX id is triggered by more than one event
    type, and there are ≥ 15 distinct SFX. **Check:** grep the sfx call sites against the manifest.
20. **R20:** Repeated SFX get ±5–10% random pitch and volume variation. **Check:** unit test of the
    sfx wrapper.
21. **R21:** Camera shake is trauma-based (squared falloff, decay ≥ 1.5/s) and capped at 18 px. A
    "reduce motion" setting scales it to 0. **Check:** unit test plus settings toggle.
22. **R22:** Big moments (boss kill, level-up, new best) get a ≥ 300 ms celebration: slow-mo or
    hit-stop, plus flash, plus a music sting. They never block input for more than 600 ms.
    **Check:** fx spy plus an input timing test.

**E. Readability**
23. **R23:** Danger reads in one glance. Hazards use one reserved hue family (for example
    magenta/red) and pickups use another (gold/cyan). Hazards have hard edges. The two have
    luminance contrast ≥ 3:1 against the background. **Check:** screenshot colour sampling.
24. **R24:** Every hazard is telegraphed ≥ 0.5 s before it can hit, *in the player's attention
    zone* (≤ 300 px from the avatar or along its lane). **Check:** hook, telegraph start vs contact
    time.
25. **R25:** While playing, the HUD has ≤ 4 elements, and nothing overlaps the 60% central play band
    except transient pops shown for under 1 s. **Check:** count from the `hud()` hook.
26. **R26:** Every legible text is ≥ 28 px at 720-wide logic resolution. **Check:** `hud()` hook
    fontPx.

**F. Reward cadence and progression**
27. **R27:** Micro-reward ≤ 1.5 s (R17); meso-reward (level-up, choice, upgrade) every 20–45 s;
    macro-reward (boss, new unlock, new best) every 2–4 min. **Check:** hook event log over a
    10-minute bot run.
28. **R28:** Risk-reward is co-located: ≥ 50% of collectible value spawns within 120 px of a hazard
    path. Nothing pushes pickups out of danger lanes. **Check:** spawn log analysis.
29. **R29:** Power fantasy: by minute 5 of a good run the player is at least 3× stronger, measured
    by kill rate or clearing power, than in minute 1. The screen visibly shows it (more projectiles,
    bigger effects). **Check:** hook damage-per-second over time.
30. **R30:** Build variety: ≥ 12 upgrade options, ≥ 3 that change *behaviour* (not just +%), and
    choices offered as 3-of-N. Two runs from different seeds share ≤ 60% of picks. **Check:**
    data table plus a seeded bot.
31. **R31:** One run is long enough to matter but quick to restart: median bot-run length 3–8 min,
    with a first-run death between 60 and 150 s for a novice bot. **Check:** bot simulation stats.
32. **R32:** Each run ends showing progress against the best, plus at least one unlock or goal bar
    that moved. The results screen has ≤ 3 buttons, and Retry is the largest and pre-focused (Space
    or tap anywhere). **Check:** results layout hook.

**G. Audio and visuals**
33. **R33:** Music reacts to play: at least 2 intensity layers driven by game state (for example
    density or boss), with changes landing on a bar boundary. **Check:** audio hook log of layer
    changes vs. step clock.
34. **R34:** Mixing: SFX bus about 1–4 LU above music; no sound clips (peak < −1 dBTP); audio
    starts on the first user gesture without a separate prompt. **Check:** offline render plus
    loudness measurement.
35. **R35:** Steady 60 fps on a mid-range phone profile (CPU 4× throttle) with ≤ 2% frames over
    25 ms during the densest 30 s. **Check:** Playwright performance trace.
36. **R36:** There is always motion in the background (parallax ≥ 2 layers or a scrolling grid),
    and it reacts to intensity (speed or colour shift). **Check:** frame diff during idle.
37. **R37:** Thumbnail test: a still screenshot at 30 s shows the avatar, at least one enemy or
    hazard, and a reward, and the genre is identifiable at 320×180. **Check:** a human or LLM judge
    on the downscaled capture.

---

## 3. Reuse vs discard

**Keep (solid, game-agnostic):**
- `packages/platform`: SDK adapters and ad events. `game-kit` session, save, i18n and
  `defineGame`: the CrazyGames plumbing works.
- `juice/fx.ts`: burst, hit-stop, trauma shake, flash, pop text, slow-mo, all real-time aware.
  Extend it with: a hit-flash on a target, a scale punch, pitch-varied SFX, and zoom punch.
- `juice/trauma.ts`: correct squared trauma model.
- `input/input.ts` `dragDx`: relative drag. Add the drag-gain and key accel constants from
  `PlayScene.ts:55-57` and `layout.ts:10`. This is the best "feel" asset in the repo.
- `audio/audio.ts`: WebAudio buses, loudness-normalised sample playback, layered music with
  `setLayers` / `setMode` / `setRate`, and synth fallback (`sfx.ts`). Keep the engine. **Replace the
  content**: 9 overloaded SFX and pre-made mp3 loops (one is a third-party "Space Synth Wave"
  loop, `audioManifest.ts:31`). That conflicts with "built by Claude only", so render new stems with
  `scripts/render-run-music.ts`-style code.
- Fairness validator idea (`fairness.ts` `firstDeadEnd`): reusable as a QA gate (R09).
- `frame.ts` / `ui/landscape.ts` portrait/landscape framing and `ui/button.ts`.
- Pooled objects (`PlayScene.ts:502-518`): the pattern is right.

**Discard or rebuild:**
- The `PlayScene` god-class (1,720 lines, ~70 fields). Rebuild it as small systems. Its
  test-hook block (`PlayScene.ts:328-412`) is the one good idea to carry over.
- The stage/boss timeline (`stagePlan.ts`, `stageBanners.ts`, `bossHp.ts` timer damage,
  `bossThrow.ts` decorative throws): the root of the dead time and the lack of agency.
- Collect/boss phase split (`collect.ts` `KEEP_OUT`): it separates risk from reward.
- The meta layer as currently built:
  - remove: missions with rank, medals, boosts shop, tilt, loss-streak assist, ×2 coins;
  - rebuild meta from scratch only after the core passes R06–R18.
- Cloud hazard art (`skyArt.ts` storm/fluffy clouds): it reads as friendly. The chubby plane is
  fine as a character but 64 px is small.
- The kit `GameOverScene` 5 s revive countdown as a default (it breaks R05). Make it opt-in and
  ≤ 3 s.

---

## 4. Concept seeds

**Seed 1: Neon Drift Survivor (dodge-first survivor-like).**
- The core stays what the owner said was fun: one thumb drags a ship on the bottom band while
  hazards rain down.
- The ship auto-fires upward, and shots smash falling blocks. Each block breaks into XP shards, so
  you have to dive under danger to collect them (R28).
- Every 30–40 s a 3-of-N card offers upgrades. Some change behaviour: spread shot, orbiting saws,
  graze-charged laser, chain lightning, magnet.
- Density only ever rises. A boss every 3 min is a real damage sponge you shoot, with telegraphed
  attack lanes.
- One verb added: tap to dash through a block (0.15 s i-frames, 1.5 s cooldown).
- This is "plain dodging" plus Vampire Survivors-style power growth and kills that feel good.

**Seed 2: Gravity Flip Runner (one-tap rhythm).**
- An auto-running neon character. Tap flips gravity between the floor and the ceiling.
- Hazards and coin lines are generated on the music's beat grid. The music is procedural, its layers
  are tied to the speed tier, and every coin pitches up along a scale, so a clean run plays a melody.
- Near misses build a multiplier. Biome changes every 45 s are kishōtenketsu set pieces:
  1. introduce a gimmick;
  2. develop it;
  3. twist it;
  4. combine it with earlier gimmicks.
- Strengths: instant to read, under 1 s to retry, strong thumbnail. Risk: a crowded genre on
  CrazyGames.

**Seed 3: Orbit Smash (one-thumb arena brawler).**
- The player is a glowing ball on an elastic tether. Drag to swing a heavy flail around it.
- Enemies swarm in from the edges. The flail's speed sets its damage, so the skill is momentum
  management, a physics toy before it is a game.
- Hits get big hit-stop and knockback juice; enemies pop into combo gems.
- Waves escalate. A 3-of-N mod comes after each wave: chain flail, fire trail, split ball, magnet
  gems. A boss every 5 waves.
- It reuses the kit's fx, audio and drag input. It drops falling blocks entirely while keeping the
  "slide your thumb, feel powerful" hand-feel.
