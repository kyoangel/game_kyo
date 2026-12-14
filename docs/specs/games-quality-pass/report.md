# Games quality pass

## Phaser games

| Game | Changes |
| --- | --- |
| Chrono Blade | Added a dismissible, device-specific control hint while keeping the clock-start prompt. Enabled a second touch for steering while using Dash-Cleave and enlarged the touch controls. Pause now stops the platform gameplay session, supports the displayed R restart shortcut, and can exit to the lobby on the site. [PlayScene](../../../games/chrono-blade/src/PlayScene.ts) |
| Chrono Rush | Shows the visual guide once per save, with localized keyboard and touch labels and tap-to-dismiss. Removed the blocking rotate prompt so players can start in portrait and rotate during a run. The pause menu offers restart, Camp, and the lobby exit. [PlayScene](../../../games/chrono-rush/src/PlayScene.ts), [page](../../../games/chrono-rush/index.html), [mobile regression](../../../e2e/smoke.spec.ts) |
| Dodge Drop / Neon Rush | Shows the existing movement tutorial once, even if the player times it out without moving. Coarse-pointer devices get the touch copy. Pause offers quick restart and lobby exit. End Run still settles a run and keeps earned rewards. [PlayScene](../../../games/dodge-drop/src/PlayScene.ts), [onboarding](../../../games/dodge-drop/src/onboarding.ts) |
| Neon Rush Stages | Matches Dodge Drop's tutorial and pause flow. The manifest declares campaign progress so the lobby can use its own record key and show the stage and percentage. [PlayScene](../../../games/neon-rush-stages/src/PlayScene.ts), [onboarding](../../../games/neon-rush-stages/src/onboarding.ts), [manifest](../../../games/neon-rush-stages/game.json) |
| Puffback | Added a first-play keyboard or touch guide and lobby actions in the game's own pause and results panels. Fixed restarting from pause so the simulation and sound resume. The game now owns rotation through attract, play, and results, and loads reduced-motion settings from the versioned save with the old preference as fallback. [PlayScene](../../../games/puffback/src/scenes/PlayScene.ts), [entry point](../../../games/puffback/src/main.ts), [restart regression](../../../e2e/puffback.spec.ts) |

The shared results screen offers a lobby exit alongside the game title button. On the site it takes the entire page out of the iframe. The local adapter uses the public lobby URL. Portal builds keep their own navigation and contain no lobby URL. [Results](../../../packages/game-kit/src/scenes/GameOverScene.ts), [site adapter](../../../packages/platform/src/adapters/site.ts), [local adapter](../../../packages/platform/src/adapters/local.ts)

The shared save layer reads the current version, earlier versions, then the original key. Read failures and invalid serialized values fall through without changing any stored copy. Writes update the current version and mirror the original key for older builds. Best scores and sound preferences use the same path. Audio sample fetching starts at the first gesture while synth playback remains available. Puffback already streams its stems after input. [SaveData](../../../packages/game-kit/src/save.ts), [session](../../../packages/game-kit/src/session.ts), [bootstrap](../../../packages/game-kit/src/defineGame.ts), [preload scene](../../../packages/game-kit/src/scenes/PreloadScene.ts)

## Lobby

- **Action, Puzzle, and Strategy** each have a bilingual section. Each card has one sentence per language, play tags, and a consistent record line when the browser has a record. Neon Rush is the single **Start here** game because players can start with one movement control and get an early medal goal.
- **Math Merge 10X** has an **Advanced** tag for its board sizes and additional matching rule. Separate links preserve each version's entry point and record. **Neon Rush Stages** has the same tag because it extends Neon Rush's dodging with a three-stage boss campaign. Each version retains its own record type and URL.
- **Chrono Blade and Chrono Rush** have separate cards with equal treatment. Both race a clock, with distinct combat and progression. Blade uses automatic cleaves, fireball parries, and blessings. Rush uses contact combat, village upgrades, and its chapter and boss-rush progression.
- The lobby reads points, minutes and seconds, or stage progress. For 10X it reads the higher record from the two board sizes. Pixel Squad shows the highest total of earned stage stars across its three save slots. Missing records are hidden. The lobby reads local saves without changing them.
- The site browser checks cover language switching, mobile layout, top-level navigation from the embedded game, and GA4's `game_name`, `sponsor_location`, and `sponsor_provider` parameters. [Lobby rendering](../../../site/src/render.ts), [card styles](../../../site/static/site.css), [legacy entries](../../../site/legacy-games.json), [browser checks](../../../e2e/site-mobile.spec.ts)

## Legacy scope

- **Math Merge 10** gained a lobby link on the mode menu and endless results. **Math Merge 10X** gained one on setup and results. **Pixel Squad** gained one on its save-slot screen. [Merge 10](../../../workspace/index.html), [Merge 10X](../../../workspace-merge10x/index.html), [Pixel Squad](../../../workspace-pixel-squad/src/scenes/TitleScene.ts)
- Legacy gameplay, onboarding, audio loading, and save formats were left outside this pass. Applying the full Phaser checklist to those separate implementations would require game-specific changes beyond the small legacy fixes in the plan.

## Startup and orientation

Cold local Chromium runs used gzip, a 10 Mbit/s download rate, and 40 ms simulated latency. Timing ends at the first title or attract scene. The phone run used iPhone 13 emulation, started the game with a tap, and checked that the active canvas fit after rotating from portrait to landscape. All five games made zero audio requests before input. The two Neon games still preload their title art.

| Game | JavaScript raw / gzip | Desktop first screen | Phone first screen |
| --- | ---: | ---: | ---: |
| Chrono Blade | 1,615 / 381 kB | 1.18 s | 0.71 s |
| Chrono Rush | 1,763 / 422 kB | 0.95 s | 0.78 s |
| Dodge Drop | 1,640 / 394 kB | 1.09 s | 1.06 s |
| Neon Rush Stages | 1,658 / 400 kB | 1.03 s | 1.04 s |
| Puffback | 1,677 / 405 kB | 0.89 s | 0.77 s |

## Verification

The required commands passed in order.

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed with no diagnostics. |
| `npm test` | 157 files, 1,297 tests passed. |
| `npm run test:smoke` | 77 browser tests passed. |
| `npm run test:site` | 6 browser tests passed. |

The `npm run test:rwd` sweep passed all 14 device and locale cases. Six focused Puffback browser checks passed for first input, pause in both orientations, restart, rotation during play, and two-thumb touch controls.

All six local portal fixtures passed artifact validation. All three legacy builds passed. Legacy unit checks passed with 597 tests for Math Merge 10, 63 for Math Merge 10X, and 1,472 for Pixel Squad.

The smoke harness now exercises movement without random clicks on menu buttons. The focused site tests click the lobby actions to verify both exit paths.

## Legacy checklist

This follow-up applies the full checklist to the three legacy workspaces. Startup was measured on cold production builds in Chromium, using gzip, 10 Mbit/s download and 40 ms latency. The phone measurement used iPhone 13 emulation. All three showed their first screen within three seconds and made zero audio requests before input.

### Math Merge 10

| Item | Status and evidence |
| --- | --- |
| First-run tutorial | **Fixed.** The mode menu shows a dismissible, reopenable swipe or keyboard hint once per browser. [flow.ts](../../../workspace/src/flow.ts#L10) |
| Start, pause, restart, lobby | **Fixed.** The existing mode and Continue buttons remain the entry points. Both modes have an in-game pause menu with resume, restart, and a root lobby link. Endless and Adventure results also link to the lobby. [menu.ts](../../../workspace/src/adventure/menu.ts#L48), [flow.ts](../../../workspace/src/flow.ts#L12), [index.html](../../../workspace/index.html#L866), [Adventure results](../../../workspace/index.html#L943) |
| Persisted sound | **Already OK.** Both modes use the shared synthesizer mute preference. The preference now goes through the same safe storage path as progress. [audio.ts](../../../workspace/src/audio.ts#L19), [Adventure mute](../../../workspace/src/adventure/view.ts#L585) |
| Touch and orientation | **Fixed.** Existing swipes work in both modes. The endless HUD wraps on narrow screens and short landscape Adventure windows put the board beside the spell controls. [Endless touch](../../../workspace/src/game.ts#L555), [Adventure touch](../../../workspace/src/adventure/view.ts#L557), [landscape CSS](../../../workspace/index.html#L629), [rotation test](../../../workspace/tests/e2e/adventure-layout.spec.ts#L62) |
| First screen under 3 s | **Already OK.** The mode menu measured 0.16 s desktop and 0.14 s phone. The build contained 79.1 kB JavaScript raw and 27.2 kB gzip. Audio is synthesized after use of a control. [main.ts](../../../workspace/src/main.ts#L24), [audio.ts](../../../workspace/src/audio.ts#L49) |
| Safe, versioned localStorage | **Fixed.** Versioned reads fall back to original keys. Unreadable Adventure saves are preserved, including an original save written by a newer build when the player starts again. A valid versioned run can still be continued. [storage.ts](../../../workspace/src/storage.ts#L5), [Adventure save](../../../workspace/src/adventure/save.ts#L247), [recovery test](../../../workspace/tests/e2e/quality.spec.ts#L35) |

### Math Merge 10X

| Item | Status and evidence |
| --- | --- |
| First-run tutorial | **Fixed.** The picker opens a dismissible swipe or keyboard hint once. Existing players who already chose a board see it in the dismissible Info panel, where it can be reopened. [game.ts](../../../workspace-merge10x/src/game.ts#L823), [control guide](../../../workspace-merge10x/index.html#L192) |
| Start, pause, restart, lobby | **Fixed.** Existing board and rule selection starts play. The pause dialog blocks movement and offers resume, restart with the selected rules, and a root lobby link. Setup and results keep their lobby links. [game.ts](../../../workspace-merge10x/src/game.ts#L577), [movement guard](../../../workspace-merge10x/src/game.ts#L609), [restart](../../../workspace-merge10x/src/game.ts#L767), [pause and results markup](../../../workspace-merge10x/index.html#L218) |
| Persisted sound | **Already OK.** The HUD mute button uses the existing preference, now backed by safe versioned storage. [game.ts](../../../workspace-merge10x/src/game.ts#L746), [audio.ts](../../../workspace-merge10x/src/audio.ts#L19) |
| Touch and orientation | **Fixed.** Existing swipes now clear cancelled gestures. The board reserves room for the wrapped HUD and the setup card can scroll on short screens. A mobile regression rotates mid-game and scores with a touch swipe. [touch input](../../../workspace-merge10x/src/game.ts#L718), [resize](../../../workspace-merge10x/src/game.ts#L790), [mobile test](../../../workspace-merge10x/tests/e2e/merge10x.spec.ts#L207) |
| First screen under 3 s | **Already OK.** Picker startup measured 0.12 s desktop and 0.10 s phone. The build contained 22.1 kB JavaScript raw and 8.1 kB gzip. Audio is synthesized. [startup](../../../workspace-merge10x/src/game.ts#L819), [audio.ts](../../../workspace-merge10x/src/audio.ts#L49) |
| Safe, versioned localStorage | **Fixed.** Reads check versioned and original keys. Trophy JSON is parsed and checked before use. A corrupt current copy can fall back to the original trophies and later save new trophies alongside them. Original best-score keys remain available to the lobby. [storage.ts](../../../workspace-merge10x/src/storage.ts#L1), [trophies.ts](../../../workspace-merge10x/src/trophies.ts#L29), [regression](../../../workspace-merge10x/tests/unit/trophies.test.ts#L162) |

### Pixel Squad

| Item | Status and evidence |
| --- | --- |
| First-run tutorial | **Fixed.** The save-slot screen shows a one-time, dismissible and reopenable guide for touch or arrow keys and Enter. [legacyControls.ts](../../../workspace-pixel-squad/src/ui/legacyControls.ts#L6), [browser test](../../../workspace-pixel-squad/tests/e2e/pixel-squad.spec.ts#L50) |
| Start, pause, restart, lobby | **Fixed.** Save slots still start the campaign. The pause dialog freezes the battle scene and restarts from its entry snapshot. Ordinary defeats can retry directly. The root lobby link is available on all screens, including results. [TitleScene](../../../workspace-pixel-squad/src/scenes/TitleScene.ts#L124), [battle pause](../../../workspace-pixel-squad/src/ui/legacyControls.ts#L22), [defeat retry](../../../workspace-pixel-squad/src/scenes/ResultScene.ts#L139), [lobby link](../../../workspace-pixel-squad/index.html#L46) |
| Campaign result exceptions | **Skipped direct replay.** Chapter defeat retains retry through preparation because defeat closes the expedition. Victory retains its preparation transition, and a terminal Hard Mode wipeout or doomsday retains its ending. Replaying these from the pre-battle snapshot would bypass the existing campaign outcome. [ResultScene](../../../workspace-pixel-squad/src/scenes/ResultScene.ts#L54), [chapter and terminal defeat](../../../workspace-pixel-squad/src/scenes/ResultScene.ts#L130) |
| Persisted sound | **Already OK.** The title has separate persisted SFX and music toggles. Both now use guarded, backward-compatible storage reads and writes. [Title controls](../../../workspace-pixel-squad/src/scenes/TitleScene.ts#L50), [SFX](../../../workspace-pixel-squad/src/audio/SfxManager.ts#L17), [music](../../../workspace-pixel-squad/src/audio/MusicManager.ts#L28) |
| Touch and orientation | **Fixed.** The existing touch targets on the canvas use Phaser FIT in a viewport-sized, centered parent. The touch browser test starts an encounter, pauses, restarts, and rotates the active canvas. [FIT configuration](../../../workspace-pixel-squad/src/main.ts#L21), [viewport sizing](../../../workspace-pixel-squad/index.html#L27), [mobile test](../../../workspace-pixel-squad/tests/e2e/pixel-squad.spec.ts#L71) |
| First screen under 3 s | **Fixed.** The title measured 0.73 s desktop and 0.50 s phone. The build contained 1,619.7 kB JavaScript raw and 375.0 kB gzip. Font and audio loading starts after a tap or keypress. Battle sprites still load on entry to battle. [bootstrap](../../../workspace-pixel-squad/src/main.ts#L28), [audio scene](../../../workspace-pixel-squad/src/audio/AudioLoadScene.ts#L5), [battle preload](../../../workspace-pixel-squad/src/scenes/BattleScene.ts#L124) |
| Safe, versioned localStorage | **Fixed.** Slot reads catch invalid JSON, check the saved shape, and fall back to original data. Unreadable occupied slots are shown as occupied and kept until explicit deletion. The lobby can still read the original star-record keys. [slot validation](../../../workspace-pixel-squad/src/save/SaveSystem.ts#L15), [versioned storage](../../../workspace-pixel-squad/src/save/storage.ts#L8), [regressions](../../../workspace-pixel-squad/tests/unit/SaveSystem.test.ts#L133) |

### Legacy follow-up verification

| Workspace | Build | Unit | Browser |
| --- | --- | ---: | ---: |
| Math Merge 10 | Passed | 597 | 105 |
| Math Merge 10X | Passed | 64 | 14 |
| Pixel Squad, run directly on the host | Passed | 1,474 | 5 |

The root `npm run typecheck && npm test && npm run test:site` chain also passed. TypeScript reported no diagnostics, all 1,297 unit tests passed across 157 files, and all six site browser tests passed.

## Fix round 1

- **Chrono Blade.** The interactive zone of every fantasy button now uses the same scroll factor as its container. HUD Pause, Mute, and Dash and the pause-menu controls stay aligned with their visible buttons as the camera follows the hero. The mobile Gold pill has its own clearance from Mute. [Button hit zone](../../../games/chrono-blade/src/ui.ts#L152), [mobile HUD](../../../games/chrono-blade/src/PlayScene.ts#L551), [browser regression](../../../e2e/chrono-blade.spec.ts)
- **Chrono Rush.** RPG button hit zones use their container's scroll factor. The control hint wraps inside the left HUD area, clear of the progress bar, and uses the selected locale on desktop and touch screens. The start and clock status text now lives inside the timer badge, away from world labels such as Time Crystal. [Button hit zone](../../../games/chrono-rush/src/rpgUi.ts#L208), [timer badge](../../../games/chrono-rush/src/PlayScene.ts#L906), [control hint](../../../games/chrono-rush/src/PlayScene.ts#L1017), [localized copy](../../../games/chrono-rush/src/strings.ts), [browser regression](../../../e2e/chrono-rush.spec.ts)
- **Puffback.** Rotation resizes all background tile layers and redraws the sky, including while paused. The shared first-run guide recenters and wraps to the new canvas with its vertical position picked from the new height. [Viewport handler](../../../games/puffback/src/scenes/PlayScene.ts#L660), [guide reflow](../../../packages/game-kit/src/kit.ts#L214), [rotation regression](../../../e2e/puffback.spec.ts#L193)

The four Chrono tests failed at the HUD Pause assertion before the fixes, then passed with mouse and touch. Each test waits for the camera to scroll, presses the visible Pause control, resumes through the on-screen button, and checks the saved mute preference. I also inspected the mobile spacing and Chrono Rush's Traditional Chinese desktop HUD in Chromium.

## Fix round 2

- **Math Merge 10.** Validated numeric and boolean `:v1` storage reads (`readBestScore`, `saveBestScore`, `readNonNegativeNumber`, `readBoolean`) so corrupt `:v1` values fall back to valid original keys, and `saveBestScore` never overwrites an existing higher valid best score. [Storage helpers](../../../workspace/src/storage.ts#L47), [mute read](../../../workspace/src/audio.ts#L20), [best score and counters](../../../workspace/src/game.ts#L108), [unit regressions](../../../workspace/tests/unit/storage.test.ts)
- **Math Merge 10X.** Applied the same numeric and boolean validation and monotonic `saveBestScore` guard for `merge10xBestScore4`, `merge10xBestScore5`, play count, grid/rule preferences, and mute state. [Storage helpers](../../../workspace-merge10x/src/storage.ts#L25), [mute read](../../../workspace-merge10x/src/audio.ts#L20), [best score and prefs](../../../workspace-merge10x/src/game.ts#L80), [unit regressions](../../../workspace-merge10x/tests/unit/storage.test.ts)
- **Pixel Squad.** Refit the Phaser scale manager (`getParentBounds()` + `refresh()`, scheduled immediately and on the next animation frame) on `resize`, `orientationchange`, `screen.orientation` `change`, and `visualViewport` `resize` so portrait-to-landscape rotation fits the canvas inside the viewport without clipping. Also cancelled active crossfade intervals/timeouts on track replacement or sound stop/destroy and guarded `.volume` reads/writes in `MusicManager` so battle restarts never throw on destroyed Phaser sounds. [Viewport refit](../../../workspace-pixel-squad/src/main.ts#L29), [crossfade lifecycle](../../../workspace-pixel-squad/src/audio/MusicManager.ts#L120), [rotation browser regression](../../../workspace-pixel-squad/tests/e2e/pixel-squad.spec.ts#L93), [crossfade unit regressions](../../../workspace-pixel-squad/tests/unit/MusicManager.test.ts#L303)

All new regressions failed before the fixes and passed afterward: Math Merge 10 (604 unit, 105 browser, build), Math Merge 10X (69 unit, 14 browser, build), Pixel Squad on the host (1,478 unit, 6 browser, build), and root `npm run typecheck && npm test` (157 files, 1,297 tests).
