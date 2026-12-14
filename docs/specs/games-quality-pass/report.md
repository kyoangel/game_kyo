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
