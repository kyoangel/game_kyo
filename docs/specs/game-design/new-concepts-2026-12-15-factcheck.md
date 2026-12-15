# Fact-Check Report: `docs/specs/game-design/new-concepts-2026-12-15.md`

Checked on **2026-12-15** against live web sources and repo files.

## Executive Summary

- **(A) CrazyGames factual claims:** All core CrazyGames policy, technical, metric, test-length, and `2026-11-23` rollout claims are **CONFIRMED** directly from live `docs.crazygames.com` pages. Every cited category example is **CONFIRMED** (with one minor title abbreviation: *Color Tap* is listed as *Color Tap: Coloring by Numbers*). One **inaccurate/understated comparable characterization** was caught: the doc claims *Scoops in the Shade* only shields ice cream while Lights on the Block adds simultaneous illumination + concealment, whereas cited source [12] (*Scoops in the Shade 2*) already includes simultaneous sun-needed + shade-needed targets ("fruit that want sun, so the shade has to miss them") and a sliding awning. Source `https://www.gamepix.com/play/scoops-in-the-shade` returned HTTP 403 to automated fetch (verified via search + Y8 sequel page).
- **(B) Originality:** All three concepts are **distinct enough** to avoid being clones, though **Postcard on Cue** has a notable uncited closest match directly on CrazyGames itself: Nicky Case's ***We Become What We Behold*** (single-screen draggable viewfinder snapping timed character moments). **Harbor Handoff** sits near the crowded "Bus/Ferry Jam" color-queue genre (*Harbor Seat Jam*, *Car OUT! Jam Parking Puzzle*), so its single-shared-gangway real-time triage mechanic must stay front-and-center. **Lights on the Block** is mechanically distinct in its constrained stage-shutter interaction, though dual light/dark targeting overlaps with *Scoops in the Shade 2* and *Light Up (Akari)*.
- **(C) Logic & constraint check:**
  - **10+ min average playtime:** Technically possible (CrazyGames counts consecutive runs on the same page as one "play"), **but fragile as drafted**. Reaching a 10+ min *mean* across 1.25–2 min runs requires 5–8+ chained runs per sitting (and 8–12+ for retained players), which burns through >50% of the budgeted content (12 timetables / ~30 scenes / 12 assignments) in Session 1 — creating tension with D1 retention — and none of the three concepts includes the run→currency→upgrade loop flagged as dominant in Kymi's own 2026-12-05 CrazyGames snapshot.
  - **Constraint audit:** No concept hard-violates the six constraints or repeats Kymi's 8 existing games, but there are **three design risks / borderline violations**: (1) *Lights on the Block* hides its signature dark/puppeteer constraint until ~30s ("rules in 3s" risk) and has unbounded puzzle solve time ("1–3 min runs" risk); (2) *Postcard on Cue*'s hold-and-release shutter on touchscreens risks finger occlusion, accidental release misfires, or degenerate spam-releasing if misses are free, plus dense 3-second UI parsing (4 simultaneous elements).

---

## (A) Verification of CrazyGames & Cited Web Sources

Every web URL in the doc's Sources section (#1–#14) was fetched live on 2026-12-15.

### 1. CrazyGames Technical, Submission & Policy Claims

| Claim in doc | Verdict | Verification & Source |
|---|---|---|
| Basic Launch caps initial download at **50 MB** | **CONFIRMED** | Exact wording: *"The game must have an initial download size ≤ 50MB."* (Also notes max total size 250 MB and 1,500 file limit for Basic Implementation.) — https://docs.crazygames.com/requirements/technical/ |
| Mobile-homepage eligibility caps initial download at **20 MB** | **CONFIRMED** | Exact wording: *"In order to be eligible for the mobile homepage, the initial download size needs to be ≤ 20MB."* — https://docs.crazygames.com/requirements/technical/ |
| With SDK: initial download measured to first `gameplayStart` event; without SDK: total bundle size is used | **CONFIRMED** | Exact wording: *"measured between the start of loading and the occurence of the first Gameplay start event triggered through the Game module... In case the SDK is not integrated, total file size is used and thus should be ≤ 50MB (20MB to be eligible for the mobile home page)."* — https://docs.crazygames.com/requirements/technical/ |
| Bundle asset references must use **relative paths** | **CONFIRMED** | Exact wording: *"Use only relative paths when referring to other files in the game bundle. Never use absolute paths, as they will fail to load."* — https://docs.crazygames.com/requirements/technical/ |
| Game must support **English** | **CONFIRMED** | Under Basic Gameplay Requirements: *"Language Support: The game must have English localization."* (Fallback to English if user locale is unavailable.) — https://docs.crazygames.com/requirements/gameplay/ |
| **SDK optional for Basic Launch, required for Full Launch** | **CONFIRMED** | *"No SDK is needed for Basic Launch"* / *"optional for basic implementation, mandatory for full implementation"* / Full Launch *"Requires Full Implementation of CrazyGames requirements... where you'll integrate our SDK for monetization."* — https://docs.crazygames.com/ , https://docs.crazygames.com/resources/basic-launch-metrics/ , https://docs.crazygames.com/requirements/technical/ |
| Basic Launch metric collection is automatic and monetization is disabled | **CONFIRMED** | *"Zero setup: KPI tracking is automatic."* *"Monetization (video ads, banners, in-game purchases) is disabled."* — https://docs.crazygames.com/ , https://docs.crazygames.com/resources/basic-launch-metrics/ |
| Gameplay QA checks include legibility in responsive iframes & mobile screens, intuitive controls, and originality | **CONFIRMED** | All three appear explicitly under Basic Gameplay Requirements (*Readable Content* listing 16×9 desktop/mobile/tablet iframe sizes at `devicePixelRatio: 1`, *Intuitive controls*, and *Originality*). — https://docs.crazygames.com/requirements/gameplay/ |
| Test length: **≥7 days AND ≥500 plays**, with a **21-day cap** | **CONFIRMED** | Exact wording: *"Basic Launch ends once your game has been live for at least 7 days and has reached at least 500 plays. Both thresholds need to be met. If your game hasn't reached 500 plays, the period ends automatically after 21 days."* — https://docs.crazygames.com/ , https://docs.crazygames.com/resources/basic-launch-metrics/ |
| Four-metric system **applies to tests started or restarted on or after 2026-11-23** | **CONFIRMED** | Both pages verbatim state: *"CTR is measured for games that start or restart Basic Launch on or after 23 November 2026"* and *"Games that start or restart Basic Launch on or after 23 November 2026 will be measured on all four metrics. Games that started Basic Launch before this date keep the current scoring, even if their Basic Launch is extended."* — https://docs.crazygames.com/ , https://docs.crazygames.com/resources/basic-launch-metrics/ |

### 2. The Four Metrics, Definitions & Indicative Benchmarks

| Metric & Claim | Verdict | Verification & Source |
|---|---|---|
| **Average playtime**: mean time per play; successful titles often average **10+ minutes**; multiple runs on the same game page can contribute to the same play | **CONFIRMED** | Basic Launch Guide: *"The average time a player spends in your game in a single play."* / *"Successful titles often see 10+ minutes of average play time."* Data Dictionary: a play starts when loading finishes, pauses on tab switch, and *"ends when the player leaves the game page, or after 30 minutes of inactivity. Refreshing the page ends the play and starts a new one."* Multiple runs without leaving/refreshing therefore accumulate into one play. — https://docs.crazygames.com/resources/basic-launch-metrics/ , https://docs.crazygames.com/resources/data-dictionary/ |
| **Gameplay conversion**: share of game-page visits reaching **≥1 minute** of play; guide cites **80%+**, **<10s load**, **<20 MB** build | **CONFIRMED** | Data Dictionary: *"Gameplay conversion: the share of game page visits that lead to a play of at least 1 minute (step 4 ÷ step 1)."* Basic Launch Guide: *"Top-performing titles typically convert 80%+ of players, load in under 10 seconds, and have a build size below 20 MB."* — https://docs.crazygames.com/resources/basic-launch-metrics/ , https://docs.crazygames.com/resources/data-dictionary/ |
| **Day 1 retention**: share of first-time players returning **exactly 1 day later**; guide cites **10–15%** | **CONFIRMED** | Basic Launch Guide: *"The percentage of new players who come back to play exactly 1 day after their first play."* / *"Strong games often achieve 10-15% Day 1 Retention."* Data Dictionary matches verbatim. — https://docs.crazygames.com/resources/basic-launch-metrics/ , https://docs.crazygames.com/resources/data-dictionary/ |
| **Thumbnail CTR**: thumbnail clicks ÷ on-screen impressions; guide cites **top 20% within a Basic Launch category** | **CONFIRMED** | Data Dictionary: *"Clicks divided by impressions... Thumbnails hidden off-screen... don't count until they're visible."* Basic Launch Guide: *"Strong games are among the top 20% of games in Basic Launch in their category."* — https://docs.crazygames.com/resources/basic-launch-metrics/ , https://docs.crazygames.com/resources/data-dictionary/ |

### 3. Category Examples & Cited Comparable Games

| Claim in doc | Verdict | Verification & Source |
|---|---|---|
| Google Play app listing calls out Puzzle, Arcade, Idle/Clicker/Tycoon, Racing, Sports, Multiplayer and `.io` as popular | **CONFIRMED** | Under *"Popular categories:"* the listing names `.io games & battle arena`, `Car & racing games`, `Puzzle & brain games`, `Multiplayer & 2 player games`, `Idle, clicker & tycoon`, `Sports`, and `Arcade & mini games`. (Doc accurately condenses the labels.) — https://play.google.com/store/apps/details?hl=en_US&id=com.crazygames.crazygamesapp |
| Casual (`/t/casual`) and Simulation (`/c/sim`) both feature *Bid Boss* and *Dig A Hole* | **CONFIRMED** | Both titles appear verbatim on both pages (`Bid Boss` is featured in the page meta description of both; `Dig A Hole` links to `/game/dig-a-hole-jav` on both). — https://www.crazygames.com/t/casual , https://www.crazygames.com/c/sim |
| Puzzle (`/c/puzzle`) features *Hidden Objects*, *Piles of Mahjong*, and *Color Tap* | **CONFIRMED** *(minor title abbreviation)* | All three appear on `/c/puzzle`. Exact full title of the third is ***Color Tap: Coloring by Numbers*** (`/game/color-tap-coloring-by-numbers`), shortened by the doc to *Color Tap*. — https://www.crazygames.com/c/puzzle |
| Arcade (`/c/arcade`) features *Rob a Garden*, *Ultimate Plane Upgrade*, and *Ragdoll Archers* | **CONFIRMED** | All three appear verbatim on `/c/arcade` (*Rob a Garden* is featured in the page meta description). — https://www.crazygames.com/c/arcade |
| *Island Ferry* & *Tideline — Ferry Dispatch* center on scheduling sailings or dispatching boats | **CONFIRMED** | *Island Ferry*: *"A timetable strategy game about a small island ferry service. Assign a boat, tap the next island, and shift a departure..."* *Tideline*: *"Dispatch the ferries of a sunlit Mediterranean harbor. Every crossing or wait costs one beat."* — https://games.iopatina.com/games/island-ferry , https://cicada-tideline.itch.io/tideline |
| *Scoops in the Shade* "revolves around shielding ice cream in physics puzzles" vs Lights on the Block adding simultaneous illumination & concealment | **WRONG (partially inaccurate / understated)** | While the first game focuses on shading melting scoops, the doc itself cites ***Scoops in the Shade 2*** in [12], whose Y8 listing explicitly features **both** illumination and concealment on the same level (*"fruit that want sun, so the shade has to miss them"*) as well as a *"sliding awning"* and generous drop snapping. Also note `https://www.gamepix.com/play/scoops-in-the-shade` returned HTTP 403 to curl (bot-blocked; game existence on GamePix/Y8 confirmed via web search). — https://www.y8.com/games/scoops_in_the_shade_2 |
| *Take Photo* on CrazyGames is Casual-tagged and uses 3D exploration photographing individual map targets | **CONFIRMED** | Listed tags include `Casual`, `3D`, `Adventure`, `Relaxing`, `Collect` (desktop-only Unity game). Description: *"capture stunning photos of various objects on the map. Navigate diverse environments and take pictures that perfectly frame each target."* — https://www.crazygames.com/game/take-photo |
| CrazyGames New listings URL (#14) & repo facts (#14–#17) | **CONFIRMED** | `https://www.crazygames.com/new` returns HTTP 200. Local repo confirms 70-game snapshot numbers (Action 17, Arcade 13, Simulation 12, 70/70 progress saves, 6 portrait-only), Phaser 3 (`^3.88.0`), relative Vite base (`base: './'`), and `packages/platform/src/adapters/crazygames.ts` (SDK v3). *(Minor technical note: `crazygames.ts` uses `detectLocale` rather than CrazyGames SDK `systemInfo` locale as recommended in Gameplay Requirements.)* |

---

## (B) Originality Check

No existing games were found under the exact working titles *"Harbor Handoff"*, *"Lights on the Block"*, or *"Postcard on Cue"*. Closest mechanical/thematic matches found via web search:

### 1. Harbor Handoff
*Concept: drag one shared gangway between docks to board color/symbol crowds onto timed ferries.*

**Closest existing matches:**
1. **Harbor Seat Jam** — https://bobotang8688.itch.io/harbor-seat-jam  
   Color-coded passengers wait on island piers and walk across gangways onto docked color-matching ferries; player manages berth/lane dispatch order to avoid gridlock.
2. **Car OUT! Jam Parking Puzzle** (CrazyGames) — https://www.crazygames.com/game/car-out-jam-parking-puzzle  
   Represents the ubiquitous "Bus Jam / Color Boarding Queue" subgenre on CrazyGames: color-coded passenger queues board matching vehicles under slot constraints (turn-based/untimed rather than real-time scheduled departures).
3. **Island Ferry** — https://games.iopatina.com/games/island-ferry  
   Timetable strategy puzzle where you adjust ferry sailings so passengers and cargo meet deadlines (planning/scheduling, not live gangway allocation).
4. **Tideline — Ferry Dispatch** — https://cicada-tideline.itch.io/tideline  
   Turn-based beat-driven harbor dispatch puzzle deciding which ferry crosses a channel next.
5. **Harbor Master** (Imangi Studios, classic mobile/web time-management) — https://en.wikipedia.org/wiki/Imangi_Studios  
   Real-time dock-routing and timed cargo unloading across multiple piers (player routes boats rather than sliding one shared gangway between fixed timetables).

**Distinct enough?** **Yes — with a positioning caveat.** Moving a *single shared boarding bottleneck (gangway)* in real time while ferries follow independent departure schedules is mechanically distinct from turn-based Bus/Harbor Jam puzzles (where you pick which vehicle/crowd moves) and boat-dispatch games. However, visually it sits close to the saturated color-coded "Ferry/Bus Jam" mobile genre, so the cover and first 3 seconds must emphasize the **single sliding gangway + departure countdown** rather than looking like a generic Bus Jam clone.

### 2. Lights on the Block
*Concept: slide spotlight shutters on rails to light performers while keeping backstage puppeteers dark.*

**Closest existing matches:**
1. **Scoops in the Shade 2** — https://www.y8.com/games/scoops_in_the_shade_2  
   Closest *dual light/dark constraint* match: levels require shading melting ice cream while keeping sun-loving fruit illuminated, including a sliding awning mechanic (though primarily a drop-object physics puzzle rather than constrained rail shutters).
2. **Light Up (Akari)** — https://en.wikipedia.org/wiki/Light_Up_(puzzle)  
   Classic Nikoli logic puzzle about placing lights to illuminate every valid cell while satisfying exclusion constraints (grid-based discrete placement, not continuous/rail shutter bands).
3. **Shadow Shift** — https://yychainsaw.itch.io/shadow-shift  
   2D puzzle-platformer on a dark film soundstage controlling both performer and overhead spotlight (platformer with avatar, not pure shutter placement).
4. **LUMEN MORTIS** — https://mineogames.itch.io/lumen-mortis  
   3D top-down theater backstage light-avoidance puzzle pushing props along rails to block spotlights (avatar stealth/sokoban rather than stage-director shutter sliding).

**Distinct enough?** **Yes.** Combining *fixed-width rail-mounted spotlight shutters* with *simultaneous positive (performers) and negative (puppeteers) visibility targets* in a pure, avatar-free miniature paper theater has no close 1:1 match on CrazyGames or itch.io. (Just correct the doc's overstatement about *Scoops in the Shade 2* lacking simultaneous light/shade goals.)

### 3. Postcard on Cue
*Concept: drag a fixed viewfinder and release to photograph looping street performers when poses align.*

**Closest existing matches:**
1. **We Become What We Behold** (Nicky Case — hosted on both CrazyGames and itch.io) — https://www.crazygames.com/game/we-become-what-we-behold and https://ncase.itch.io/wbwwb  
   **Major uncited comparable directly on CrazyGames.** Single-screen 2D crowd of characters where the player drags a rectangular camera viewfinder and clicks/snaps to photograph specific timed character actions/poses. (Different core loop: WBWWB is a 5-minute satirical social-feedback narrative toy with reactive crowds, whereas Postcard on Cue is a repeatable arcade/assignment timing game with pinned pose requests and looping choreography.)
2. **Take Photo** (CrazyGames) — https://www.crazygames.com/game/take-photo  
   3D exploration photo-objective game on CrazyGames (already cited by the doc; mechanically distant due to 3D free navigation and static/single targets).
3. **TOEM: A Photo Adventure** — https://store.steampowered.com/app/1307580/TOEM_A_Photo_Adventure/  
   Stylized indie photography puzzle adventure completing a checklist of specific framed scenes/poses (exploration-driven, not single-screen looping choreography).
4. **Picture Imperfect** (*Mario Party* minigame family) — https://www.mariowiki.com/Picture_Imperfect  
   Classic timing-based framing minigame where you wait for moving/looping characters to align and snap the camera at the peak moment for a score.

**Distinct enough?** **Yes, marginally — but the doc missed its closest platform neighbor.** *We Become What We Behold* already proves single-screen viewfinder-dragging works on CrazyGames, and Postcard on Cue differentiates itself through repeatable multi-pose synchronization puzzles, pinned assignment briefs, and album progression rather than social satire. However, the framing-timing arcade loop is closer to existing party minigames (*Picture Imperfect*) and *WBWWB* than the doc acknowledges.

---

## (C) Logic & Constraint Audit

### 1. Can 1–3 minute runs plausibly reach CrazyGames' 10+ minute average playtime?

**Verdict: Technically possible, but fragile and under-supported by the current content budgets and progression design.**

- **Platform math check:** CrazyGames defines a single *play* as continuous time on the game page until the player leaves, refreshes, or is inactive for 30 minutes (Data Dictionary). Chaining multiple 1–3 min runs on the same page *does* accumulate into one play.
- **Mean vs. run-length gap:** To achieve a **10+ minute average (mean)** playtime — where early drop-offs (players leaving at 1–3 min) pull the average down — engaged players must routinely stay **15–25 minutes** per session, i.e., **7–12 consecutive runs** (mean ~5–8 runs across all players).
- **Content-exhaustion vs. D1-retention trap:**
  - **Harbor Handoff** (90–120s shifts, **12 timetables**): Total authored playtime is ~18–24 minutes. One strong 15-minute session consumes **60–80% of the entire game**, leaving little fresh content for Day 1 return (10–15% D1 benchmark).
  - **Lights on the Block** (1–3 min acts of 3–5 scenes, **~30 scenes = 6–10 acts**): Fast solvers can finish all 30 scenes in a single 10–15 minute sitting; stalled solvers will quit at 2–4 minutes if a two-beam puzzle feels opaque before the hint fires. The "rotating encore built from verified scenes" only recycles solved puzzles, which is weak for D1 retention.
  - **Postcard on Cue** (75–120s assignments, **12 assignments** from only **5 character rigs × 2 poses = 10 total poses**): Reaching 10+ minutes requires 6–8 consecutive assignments — over half the game — watching the same 10 poses loop. High risk of perceived repetition around minute 5–6.
- **Missing upgrade loop:** Kymi's own 2026-12-05 CrazyGames "New" snapshot (`docs/specs/game-design/research-crazygames-new-category.md`) observed that *"Almost every game has a run → currency → upgrade → run again loop"*. All three concepts rely on **unlocking next levels/stages + cosmetic stamps/medals/postcards**, with **no run-to-run upgrade/power curve** to create a "one more run so I can afford X" pull. That makes sustaining 6–8 consecutive short runs significantly harder.

### 2. Constraint Compliance Matrix

Constraints checked: (1) one-finger drag, (2) rules in 3 s, (3) 1–3 min runs, (4) progression/unlocks, (5) consistent art, (6) not a variant of Kymi's 8 existing games (*Chrono Blade*, *Chrono Rush*, *Dodge Drop/Neon Rush*, *Neon Rush Stages*, *Puffback*, *Merge10*, *Merge10X*, *Pixel Squad*).

| Constraint | 1. Harbor Handoff | 2. Lights on the Block | 3. Postcard on Cue |
|---|---|---|---|
| **One-finger drag** | **PASS.** Drag one shared gangway between 3 docks; auto-streams on snap. | **PASS** *(caveat)*. Sequential single-shutter rail drags; never require simultaneous two-finger sliding. | **PASS with UX risk.** Hold-to-aim and release-to-shoot on touchscreens risks (a) finger occluding small subjects if handle isn't strictly offset, (b) hand fatigue / accidental-lift misfires while waiting for loops to align, and (c) a degenerate **release-spam exploit** if missed shots carry zero penalty (or high frustration if they carry a penalty). |
| **Rules in 3 s** | **PASS.** 1 ferry + 1 matching crowd + gangway drag is immediately legible. *(Minor caveat: departure-timer triage only appears by ~30s, which is fine for progressive disclosure.)* | **BORDERLINE.** First 3s only teaches lighting a performer; the signature **concealment rule** (keep eye-marked puppeteers dark) doesn't appear until ~30s, and "eye-marked backstage positions" is less self-explanatory than a visible puppeteer silhouette reacting negatively to light. | **BORDERLINE.** Opening 3s requires parsing 4 elements simultaneously: pinned request card, animated pigeon pose, offset viewfinder handle, and frame-corner readiness glow + release-to-capture. Highest cognitive load of the three. |
| **1–3 min runs** | **PASS.** Fixed 90–120s shifts guarantee run length. | **BORDERLINE.** 3–5 scene acts target 1–3 min, but **untimed logic puzzles have unbounded variance** — fast players may finish an act in <45s while stuck players stall >3 min unless hints appear reliably. | **PASS.** Fixed 75–120s assignments with 4–6 requests bound run length cleanly. |
| **Progression / unlocks** | **PASS** *(thin meta)*. Stamps unlock layouts/timetables; permits & medals saved; rotating timetable. Lacks upgrade loop. | **PASS** *(thin replay)*. Playbill stamps unlock stage shapes/ensembles on a saved map; rotating encore recycles verified scenes. | **PASS** *(thin asset pool)*. Stamps unlock streets/cast pairings, saved postcard album, daily editor's brief; only 10 total poses (5 rigs × 2 poses) across 12 assignments. |
| **Consistent art** | **PASS.** Layered paper-diorama harbor fits shared kit cleanly. | **PASS.** Paper theater diorama fits shared kit cleanly; high thumbnail contrast. | **PASS.** Paper street parade fits shared kit, though carries the highest character-animation burden. |
| **Not a variant of existing 8 games** | **PASS.** Real-time shared-resource queue triage ≠ action/dodge/survivor/merge/RPG. | **PASS.** Dual light/shade spatial constraint puzzle ≠ any of the 8 games. | **PASS.** Single-screen framing/pose-timing photography ≠ any of the 8 games. |

### 3. Summary of Key Gaps to Fix Before Prototyping

1. **Fix the *Scoops in the Shade 2* claim** in Concept 2 (acknowledge its dual sun/shade mechanic; differentiate on constrained stage-shutter rails + live silhouette theater rather than claiming it only shades ice cream) and **acknowledge *We Become What We Behold*** (already on CrazyGames) in Concept 3.
2. **Fix the *Color Tap* title** to *Color Tap: Coloring by Numbers* for exactness.
3. **Solve the 10+ min playtime vs. content-exhaustion gap** before committing: expand procedural/remixed variety or add a light run→currency→upgrade/tool loop (e.g., faster gangway slide / dual-boarding speed upgrades in Harbor Handoff) so players don't exhaust 60%+ of authored levels in Session 1.
4. **Resolve Postcard on Cue's release-shutter contradiction** (if misses are free, players spam-release; if misses penalize, touch-hold drift/accidental lift frustrates — consider a small film/cooldown bar plus a generous offset drag tab).
5. **Bring Lights on the Block's puppeteer-concealment rule into the first 5–10 seconds** (or Scene 2) and add an adaptive hint trigger to bound act duration inside 1–3 minutes.
