# PUFFBACK CrazyGames fix progress

## 1. Opening colour and parallax — 2026-12-28

- Files changed: `src/art/palette.ts`, `src/art/palette.test.ts`, `src/art/textures.ts`, `src/main.ts`, `src/scenes/PlayScene.ts` under `games/puffback/`, plus `game-design.md`.
- Evidence: the first-frame Bloom gradient matches the cover's #6EC6FF / #FFD6E8 in attract and play. Full Bloom saturates toward #2CA7EF / #FF9ED6. All three tiles carry more scenery at reduced opacity. Puffo, hazards and all gem tiers retain dark texture outlines.
- Verification: the opening-colour test failed on the original palette. `npm run typecheck` passed and `npm test -- games/puffback/src/art` passed 5/5 after the change. Chromium exited at launch with Mach port permission denied, so the visual contrast and live composition need a browser pass.
- Time spent: approximately 2 minutes including source review.

Delivery: both attempts to send the item 1 message returned `cannot open core start lock: Operation not permitted`.

## 2. Feathers and cosmetic skins — 2026-12-28

- Files changed: `src/progression.ts`, `src/progression.test.ts`, `src/art/textures.ts`, `src/strings.ts`, `src/scenes/PlayScene.ts` under `games/puffback/`, plus `game-design.md`.
- Evidence: the English and zh-TW results card shows run earnings, wallet, the next unlock bar and a skin picker with previews. Finishing, restarting, or leaving an active run through the lobby button pays Feathers. Three manual launches in a run pay a 10-Feather bonus once per UTC day. Sunny is free. Mint, Berry and Lilac cost 15, 40 and 80. The skin palette applies to Puffo's normal, puffed and damaged poses. The existing kit save and legacy daily completion carry through.
- Verification: `npm run typecheck` passed. `npm test -- games/puffback` passed 151/151 across 18 files, including payout, one-time daily reward after reload, and serialised spending. Live site and CrazyGames storage, browser interactions and rendering are unverified. Closing or reloading the browser during a run does not settle that run.
- Time spent: approximately 3.5 minutes.

Delivery: the item 2 message returned the same sandbox lock error.

## 3. First-run tuning — 2026-12-28

- Files changed: `src/tuning.ts`, `src/sim/world.ts`, `src/sim/bots.ts`, `src/sim/lesson.test.ts`, `scripts/opening.ts` under `games/puffback/`, plus `game-design.md`.
- Evidence: before the first Wrecker and within the lesson's first 30 seconds, a moving strike has 1.65× reach and a 160° trigger arc (was 120°). Two or more stuck pieces can form the first Wrecker at mass 2 (was 4). All 48 stationary runs reproduce their individual baseline death times and make no kills. The novice profile was the same before and after and uses the orbit-end auto-throw.
- Verification: the new timing test failed for both layouts before tuning. `npm run typecheck` passed. `npm test -- games/puffback` passed 155/155 across 19 files. Real-player timing remains unverified.
- Time spent: approximately 4 minutes including measurements.

Run with `node games/puffback/scripts/opening.ts`. Seeds 1–24 for each layout, 150 s cap. Event times are median / max among runs that reached the event, with sample size in parentheses.

| Layout | First Wrecker before → after (s) | First throw before → after (s) | Wreckers / throws by 30 s before → after | Novices alive at 60 s | Still survival before → after, median / max (s) |
|---|---:|---:|---:|---:|---:|
| Portrait | 73.18 / 133.32 (23/24) → 13.49 / 118.98 (24/24) | 81.60 / 142.33 (23/24) → 19.25 / 127.33 (24/24) | 5/24 · 4/24 → 21/24 · 19/24 | 24/24 → 24/24 | 17.43 / 34.10 → 17.43 / 34.10 |
| Landscape | 68.85 / 145.60 (23/24) → 13.44 / 127.03 (24/24) | 69.85 / 124.72 (22/24) → 18.91 / 136.20 (24/24) | 4/24 · 2/24 → 20/24 · 18/24 | 24/24 → 24/24 | 14.93 / 31.08 → 14.93 / 31.08 |

Delivery: the item 3 message returned the same sandbox lock error.

## 4. Upgrade bubble labels — 2026-12-28

- Files changed: `src/art/pod-labels.ts`, `src/art/pod-labels.test.ts`, `src/scenes/PlayScene.ts`, `src/strings.ts` under `games/puffback/`, plus `e2e/puffback.spec.ts` and `game-design.md`.
- Evidence: all upgrades and the heart pickup get localised names and effects. Labels appear on settled bubbles and try another side of the bubble if they would clip or overlap a prompt, launch control or another bubble. The 30 px logical font scales to 16.25 px at both requested viewport sizes.
- Verification: `npm run typecheck` passed. `npm test -- games/puffback/src/art games/puffback/src/sim/upgrades.test.ts` passed 14/14 across 3 files. Playwright discovered all 4 viewport/locale combinations. Browser screenshots and the live text bounds remain unverified because Chromium cannot launch in this sandbox.
- Time spent: approximately 2.5 minutes.

Delivery: the item 4 message returned the same sandbox lock error.

## 5. LAUNCH callout clearance — 2026-12-28

- Files changed: `src/art/launch-callout.ts`, `src/art/launch-callout.test.ts`, `src/scenes/PlayScene.ts` under `games/puffback/`, plus `e2e/puffback.spec.ts` and `game-design.md`.
- Evidence: the callout is screen-locked below the instruction box in portrait and above it in landscape. Placement uses the current prompt bounds and the callout's scaled height. It starts 18 logical px away and drifts farther away during the fade. With reduced motion it stays at the initial clearance. Rotation recomputes the position.
- Verification: `npm run typecheck` passed. `npm test -- games/puffback` passed 159/159 across 21 files. Vite built both the site and CrazyGames variants in a temporary directory. Playwright discovered six new cases for items 4–5. Chromium's Mach port permission error prevented running them here. Live visuals, site and CrazyGames storage behavior, and timing with real beginners remain unverified.
- Time spent: approximately 2 minutes.

Delivery: all five requested `hc send t9n` notifications were attempted. The sandbox denied access to the core start lock (exit 5), so none was delivered.

## Fix round 2

2026-12-28 · approximately 8 minutes

1. Local Playwright tests use `en-US` and `zh-TW` browser locales. The local adapter reads the persisted site choice or `navigator.language`, and the CrazyGames adapter reads the browser locale. The game URL has no language override. Files: `e2e/puffback.spec.ts`.
2. Upgrade labels can use nearby free space if all four sides of a bubble are blocked. The layout reserves the instruction, combo, Puffo, the launch control and other bubbles/labels. The landscape prompt defaults lower and moves around bubbles. The LAUNCH callout avoids Puffo and the prompt with a darker outline and a full-opacity hold. A headless layout test fits all three labels at all 16 spawn headings, sampled at three camera-relative positions. Files: `src/art/pod-labels.ts`, `src/art/pod-labels.test.ts`, `src/scenes/PlayScene.ts`, `e2e/puffback.spec.ts`.
3. Results fit below the HUD in landscape, including with the lobby button. The HUD timer and card use the same finish time. Files: `src/art/results-layout.ts`, `src/art/results-layout.test.ts`, `src/scenes/PlayScene.ts`, `e2e/puffback.spec.ts`.
4. Results say “+1 Feather” at one, and the next-skin caption says “Next skin ready to unlock” at or above the price. Both messages have zh-TW versions. Files: `src/strings.ts`, `src/scenes/PlayScene.ts`, `e2e/puffback.spec.ts`.
5. Run earnings are checkpointed synchronously when they increase. Hidden visibility and pagehide queue settlement through the existing kit save. Reload replays any remaining checkpoint, and the profile tracks what each pending run has already paid. Returning from a hidden tab allows the same run to earn more, with settlement paying only the increase. Files: `src/progression.ts`, `src/progression.test.ts`, `src/scenes/PlayScene.ts`, `e2e/puffback.spec.ts`.

`game-design.md` records the updated screen positions, timing, and payout behavior. `npm run typecheck` passed, `npm test -- games/puffback` passed 166/166 across 22 files, and `git diff --check` passed. Playwright discovered the eight affected or new cases. Browser execution, live portal storage and the post-fix visual appearance remain unverified in this environment. Recovery across a reload relies on the browser allowing local storage.
