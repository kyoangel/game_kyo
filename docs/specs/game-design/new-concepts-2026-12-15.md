# Kymi Studio · Three concepts for CrazyGames Basic Launch

Research checked 2026-12-15 · games.kymistudio.tw

**Prototype Harbor Handoff first.** Moving one crowded gangway gives players a choice they can see immediately, and the same small terminal can support several shifts with different decisions. **Lights on the Block** comes next if Kymi wants a puzzle with a stronger before-and-after image. **Postcard on Cue** has the most character, with the largest animation and content burden. These are design judgments. Review outcomes, player metrics, and working-title availability are unverified.

## What CrazyGames currently rewards

CrazyGames first reviews submissions against its technical and quality requirements. Approved Basic Launch games then go live to a limited audience. Promotion to Full Launch depends on performance against platform benchmarks and a further implementation and QA review. The audience test runs until the game has at least seven days live **and** at least 500 plays, with a 21-day cap. The four-metric system applies to tests that started or restarted on or after 2026-11-23. [1–5]

| Metric | Official definition and indicative performance |
| --- | --- |
| Average playtime | Mean time per play. CrazyGames says successful titles often average **10+ minutes**. Multiple runs on the same game page can contribute to the same play. |
| Gameplay conversion | Share of game-page visits that reach at least **one minute** of play. The guide cites **80%+** for top performers alongside loads under **10 seconds** and builds under **20 MB**. |
| Day 1 retention | Share of first-time players who play again exactly one day later. The guide cites **10–15%** for strong games. |
| Thumbnail CTR | Thumbnail clicks divided by on-screen impressions. The guide cites the **top 20% within a Basic Launch category** as strong performance. |

The figures above are public reference points. Exact promotion cutoffs, metric weighting, and Kymi’s likely results are **unverified**. Conversion makes the first minute consequential, while playtime makes the fifth two-minute run consequential. Give players a payoff in the opening seconds and a visible, different job to start immediately after each result. [1–3]

**Verified submission requirements.** Basic Launch caps the initial download at **50 MB** and mobile-homepage eligibility at **20 MB**. With the SDK, the initial transfer is measured up to the first gameplay-start event. Without the SDK, CrazyGames uses the entire bundle for the size check. Bundle asset references must be relative, and the game must support English. The SDK is optional for Basic Launch and required for Full Launch. Basic Launch metric collection is automatic and monetization is disabled. Gameplay QA checks include legibility in responsive iframes and on supported mobile screens, intuitive controls, and originality. [1–5]

**Current category signals.** CrazyGames’ app listing calls out Puzzle, Arcade, Idle/Clicker/Tycoon, Racing, Sports, Multiplayer and .io as popular. The web catalog’s own lists add more specific positioning signals. Casual and Simulation both feature *Bid Boss* and *Dig A Hole*. Puzzle features *Hidden Objects*, *Piles of Mahjong* and *Color Tap*. Arcade features *Rob a Garden*, *Ultimate Plane Upgrade* and *Ragdoll Archers*. These are snapshots of what CrazyGames highlights within categories. Relative category traffic shares and the method behind those popularity lists are **unverified**. [6–10]

**What Kymi’s earlier research adds.** The December 5 studio snapshot of 70 New listings counted Action (17), Arcade (13), and Simulation (12) most often. All 70 were marked as supporting progress saves, and six were portrait-only. This measures recent listings in that sample. The inference that New listing metadata proves each title cleared the metrics is **unverified**. The rethink notes and Puffback playtests give more directly applicable lessons for Kymi: lead with a satisfying action, remove interruptions, and make the first meaningful reward arrive before a progress screen. Individual review outcomes across Kymi’s eight games are **unverified**. [14–16]

**Portfolio baseline.** *Chrono Blade* and *Chrono Rush* are top-down time-attack action. *Dodge Drop/Neon Rush* and *Neon Rush Stages* center on dodging falling blocks. *Puffback* is an arena survivor where movement auto-bats enemies and junk. *Merge10* and *Merge10X* merge numbers to make 10. *Pixel Squad* is a turn-based RPG. The new concepts use queue management, light placement, and photo timing respectively. [16]

## 1. Harbor Handoff · Casual Simulation / Arcade

**Pitch.** Slide the harbor’s only gangway between docks to get the right crowds aboard before the ferries pull away.

**First 3 seconds.** A triangle ferry docks beside a triangle-tagged crowd. Its gap lines up with a highlighted gangway handle. “Drag to board” appears at the handle. One short drag snaps the gangway into place, and the whole crowd walks aboard with a stamped ticket and a bell. Symbols and colors mark each destination.

**By 30 seconds.** The player has boarded several groups and faces the first overlap. A full triangle ferry will leave soon, while a circle ferry has room and a larger queue. Slide one shared gangway between three dock positions. Groups board automatically in a short, visible stream while connected. Holding the gangway to finish one group costs time at the other docks. A missed ferry leaves its crowd waiting for the next matching arrival.

**By 3 minutes.** A 90–120-second shift ends with a departure rush and a visible count of passengers delivered. Every boarding earns stamps toward unlocking layouts with different tradeoffs, such as two adjacent docks serving the same route or a limited-capacity express ferry. The first shift unlocks a second timetable with a different opening decision. Save harbor permits and medals, and show the next shift on the results card. A rotating timetable at a familiar pier gives returning players a new problem.

**CrazyGames fit.** Casual Simulation gives the game a familiar storefront category for a small job with immediate feedback. Arcade fits the fast queue decisions. Early boarding and a meaningful choice well before 60 seconds support conversion. Remixed arrival schedules and quick re-entry give players a reason to chain shifts. Saved permits and a fresh timetable support Day 1 retention. For CTR, put a mint ferry, a bright yellow gangway and a line of paper passengers in the same shot. [2, 7, 9–10]

**Difference and originality.** The player allocates a shared service resource under competing deadlines. The boats sail on their own timetable. Existing ferry comparables center on scheduling sailings or dispatching boats. The in-the-moment decision here is where to spend boarding time and whether to interrupt a queue. That same verb separates it from Kymi’s time-attack combat, dodging, merging, and turn-based RPG. [11]

**Art and scope.** Layered paper harbor with teal water, coral roofs, thick destination icons and three crowd rigs made from interchangeable hats and bodies. Reuse the dock/boat kit across three piers and 12 checked timetables. **12–16 person-days and 5–6 agent rounds** for queue logic, input and pacing, the reusable art kit, progression/content, and portal QA. Main risk is a dominant “serve the flashing deadline” strategy. Test whether players sometimes choose a fuller later ferry for a better outcome, and hold that decision until two large, readable queues make the tradeoff obvious.

## 2. Lights on the Block · Puzzle / Casual

**Pitch.** Slide the shutters on a miniature theater’s spotlights to light every performer while keeping the puppeteers hidden.

**First 3 seconds.** One bright beam stops just short of a waving performer with an empty spotlight marker. “Slide to light” points at the shutter’s large handle. Dragging moves the light band in real time. The performer lights up and bows.

**By 30 seconds.** The player has cleared a few miniature stages. Each shutter rides along a short rail and shifts a fixed-width light band. Every performer needs light and the eye-marked backstage positions must stay dark. With a second beam, control shifts from simple alignment to assigning performers between lights without revealing a puppeteer. Light and shade previews update as the finger moves, and the scene resolves on release when all conditions are met.

**By 3 minutes.** A three-to-five-scene act lasts 1–3 minutes in normal play. Scenes advance on success and offer a hint after a stall. The last scene asks the player to use a stage where moving one beam to hide a puppeteer leaves a performer for the other beam to pick up. Each completed scene earns a playbill stamp. Acts unlock new stage shapes and ensembles in a saved theater map, with a rotating encore built from verified scenes. The first act opens the next one immediately.

**CrazyGames fit.** Puzzle and Casual currently feature directly readable games such as *Color Tap* and *Hidden Objects*. The opening gives a visible solution with one drag and puts the first light-vs-dark decision well inside the conversion minute. A one-tap next act and increasing scene variety give players a reason to keep solving. Playbills and a rotating encore provide a concrete reason to return. For CTR, show an amber beam picking out a paper lion while a puppeteer’s silhouette stays tucked behind the curtain. [2, 7–8]

**Difference and originality.** The puzzle is simultaneous placement of light bands on positive and negative targets. The action has no avatar or numeric tiles. The nearest light-and-shade comparison reviewed, *Scoops in the Shade*, revolves around shielding ice cream in physics puzzles. This concept uses live constrained stage lighting, with illumination and concealment both required on the same scene. [12]

**Art and scope.** Paper theater with cream figures, a saturated plum stage, warm light bands, folded curtains and reusable one-motion character rigs. Budget three stage sets and approximately 30 checked scenes. **10–14 person-days and 4–6 agent rounds** for the shutter prototype, puzzle authoring and validation, art, progression, and QA. Main risk is trivial early play followed by a muddy two-beam screen. Give each beam a distinct edge pattern and accept generous snaps. Check full-scene solutions against the discrete shutter positions, and validate them on a small touch screen.

## 3. Postcard on Cue · Casual / Arcade

**Pitch.** Drag a viewfinder and release to photograph tiny street performers at the exact moment their acts line up.

**First 3 seconds.** A pigeon in a paper hat is already lifting its wings. Its pose is pictured on a pinned request, and a viewfinder handle sits nearby. “Frame and release” guides a short drag into place. The bird lights the frame corners while the requested pose is available. Releasing prints a postcard.

**By 30 seconds.** The player has filled two easy requests. The next request asks for the pigeon’s wings and a street drummer’s raised sticks in one exposure. Each pose repeats on a readable short loop. The player positions a fixed-size frame with one finger, holds it over the pair, then releases during the overlap. Misses let the player reframe immediately. Wide capture windows reward anticipation as well as precision.

**By 3 minutes.** A 75–120-second assignment is complete, with a strip of 4–6 postcard requests and marks for partial and complete shots. Saving postcard stamps unlocks new streets with distinct, reusable cast combinations. A daily editor’s brief pairs familiar characters or poses in a new way. The results strip shows the next available assignment alongside the best shot from the last one.

**CrazyGames fit.** *Hidden Objects* gives the game a visual-search audience, and CrazyGames already lists *Take Photo* as a Casual-tagged photography game. The easy first print and the paired-subject request within 30 seconds serve conversion. Chaining assignments and completing a postcard album support playtime and give players a Day 1 goal. A pigeon and drummer caught inside one sharply defined frame is the CTR proposition. [2, 7–9, 13]

**Difference and originality.** The skill is choosing framing and timing for two acts in one exposure. Kymi’s current games use direct movement, avoidance, piece merging or battle selection. *Take Photo* uses 3D exploration and photographing individual map targets. Here the street fits on one screen and its recurring choreography drives every assignment. [13]

**Art and scope.** A colorful paper street parade with five reusable cutout character rigs, two poses per character, three backdrops and one postcard-print effect. Plan 12 assignments assembled from tested pose pairs. **14–19 person-days and 6–8 agent rounds** for framing and timing feel, choreography and validation, character polish, content and meta, and portal QA. Main risk is tedious waiting for an overlap and ambiguity about near misses. Author a quick repeat for every required pose pair, indicate which subject is ready using frame corners and icons, and verify timing on touch hardware. Store the subjects, poses and frame parameters needed to redraw earned postcards.

## Production assumptions and review check

All three use Phaser 3 and the existing game-kit input, responsive UI, save/session, and audio/FX primitives. The repo already sets a relative Vite base and has a CrazyGames platform adapter. Reuse those pieces while budgeting concept-specific simulation, onboarding, illustration, sound, and device checks. A paper-diorama art system can serve all three through reusable layered parts, a single shadow treatment, and a theme-specific accent palette. Each estimate is for a polished, single-player Basic Launch candidate with the stated content, a matching cover, and a cross-device QA pass. Person-days are focused effort estimates. An agent round is one implementation, verification, and feedback cycle. The estimates assume owner feedback at prototype and pre-submission review. [15–17]

On the first prototype, show the actual cover and open the game cold in a mobile browser and a small landscape iframe. Check whether players can explain the rule and make the first deliberate action within three seconds of seeing the playfield, what they do around 60 seconds, and whether they choose another run without prompting. Try 4–7 distinct runs back to back to see if there is enough variation for a roughly 10-minute play. Three-second comprehension, retention, and all launch odds are **unverified** until measured with players.

## Sources

Web sources accessed **2026-12-15**. Repo documents and files consulted on the same date.

1. [CrazyGames publishing overview and launch stages](https://docs.crazygames.com/)
2. [CrazyGames Basic Launch guide and indicative performance](https://docs.crazygames.com/resources/basic-launch-metrics/)
3. [CrazyGames Data Dictionary](https://docs.crazygames.com/resources/data-dictionary/)
4. [CrazyGames technical requirements](https://docs.crazygames.com/requirements/technical/)
5. [CrazyGames gameplay requirements](https://docs.crazygames.com/requirements/gameplay/) and [quality guidelines](https://docs.crazygames.com/requirements/quality/)
6. [CrazyGames’ official app listing and popular category labels](https://play.google.com/store/apps/details?hl=en_US&id=com.crazygames.crazygamesapp)
7. [CrazyGames Casual catalog](https://www.crazygames.com/t/casual)
8. [CrazyGames Puzzle catalog](https://www.crazygames.com/c/puzzle)
9. [CrazyGames Arcade catalog](https://www.crazygames.com/c/arcade)
10. [CrazyGames Simulation catalog](https://www.crazygames.com/c/sim)
11. [Island Ferry](https://games.iopatina.com/games/island-ferry) and [Tideline — Ferry Dispatch](https://cicada-tideline.itch.io/tideline)
12. [Scoops in the Shade](https://www.gamepix.com/play/scoops-in-the-shade) and [Scoops in the Shade 2](https://www.y8.com/games/scoops_in_the_shade_2)
13. [Take Photo on CrazyGames](https://www.crazygames.com/game/take-photo)
14. Studio snapshot, `docs/specs/game-design/research-crazygames-new-category.md` (2026-12-05), based on the [CrazyGames New listings](https://www.crazygames.com/new).
15. Studio market, onboarding, production and critique notes, `docs/specs/game-design/rethink/`, especially rounds 1 and 3 (2026-12-09).
16. Studio playtest notes, `docs/plans/2026-12-09-puffback.md`, especially G1.5 and G2 (2026-12-12).
17. Studio implementation, `packages/game-kit/package.json`, `packages/game-kit/vite-config.ts`, `packages/game-kit/src/`, and `packages/platform/src/adapters/crazygames.ts`.
