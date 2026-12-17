PASS

Independent read-only verification of Harbor Handoff `0.5.7` tutorial (`games/harbor-handoff` uncommitted diff against `HEAD`, served at `http://localhost:5180/harbor-handoff/`).

Verification script: `/Users/kyolai/Projects/Personal/game-factory/dist/gap/verify/verify.mjs` (`node dist/gap/verify/verify.mjs` → `509/509` checks passed, `0` failed).
Screenshots saved in: `/Users/kyolai/Projects/Personal/game-factory/dist/gap/verify/shots/`.

## 1. Live Numbers in Steps 2 & 3 (Both Languages, Immediate & Delayed)
- Verified exact dictionary match (`strings.ts:65-66`, `strings.zh-TW.ts:66-67`) against `docs/specs/harbor-handoff/round12-tutorial-timetable.md` and live `window.__harbor.state` values (`seats`, `Math.ceil((leave - elapsed) / 1000)`, `boarded/seats`, `TUNING.fullBonus = 5`, and soonest next ferry `seats`, `Math.ceil((at - elapsed) / 1000)`, `route` symbol).
- Confirmed bubble numbers match canvas labels (`dockClocks[0]`, `fillCues[0]`, `forecasts[next.dock]`) in both `en` and `zh-TW`.
- **Delayed tutorial check (both `en` and `zh-TW`)**:
  - Waited `3.2s` wall-clock on step 1 (`dock`): `elapsed` stayed `0`.
  - After leaving step 1, switched to dock 3 for `3.1s` before returning to dock 1 so first boarding occurred with `elapsed >= 2500ms` (reducing both ferry departure seconds and next-ferry arrival seconds): step 2 and step 3 bubbles still matched live sailing math and canvas labels verbatim.

## 2. Step 2 & Step 3 Spotlight Frames (Screenshots Inspected)
Inspected screenshots at `390x844`, `844x390`, and `1280x720` in both `en` and `zh-TW` (`step2-ferry-*.png`, `step3-next-*.png`), plus programmatic bounds checks across all 5 spec viewports (`390x844`, `844x390`, `1280x720`, `800x450`, `360x640`):
- **Step 2 (`ferry`)**: Frame tightly wraps the route badge, countdown ring + seconds, seat dots, and seats cue (`CAN FILL 1/7` / `可坐滿 1/7`) with ~5 game-unit margin; funnel and bow/stern hull ends remain cleanly outside the frame (game-coord width `< 165`, top `> fleetY - 45`).
- **Step 3 (`next`)**: Frame sits directly on the soonest upcoming ferry chip (`Next ● · 8 seats · 7s` / `下一艘 ● · 8 人座 · 7 秒` on Dock 02) within ±2 game units of `chipBounds ± 5`.

## 3. Bubble Placement, Viewport Fit, Scrolling & Font Size
Checked programmatically across all 4 steps × 5 viewports (`390x844`, `844x390`, `1280x720`, `800x450`, `360x640`) × 2 languages (`en`, `zh-TW`):
- Bubble never overlaps its spotlight frame.
- Bubble stays completely inside the viewport (`left >= 0`, `top >= 0`, `right <= innerWidth`, `bottom <= innerHeight`).
- No inner scrolling (`scrollHeight <= clientHeight + 1`, `scrollWidth <= clientWidth + 1`).
- Message computed font size is `>= 14px` in every step and viewport.
- Count displays `1/4`..`4/4`; Next hidden on step 1, `Got it`/`知道了` on steps 2–3, `Start`/`開始` on step 4; Skip present in all 4 steps.

## 4. Clock Stopped, Shown Once, Skip & Old Save
- **Clock stopped**: Verified wall-clock waits during all 4 steps (`3.2s` on step 1, `600ms` each on steps 2, 3, 4) leave `elapsed` strictly unchanged.
- **Shown once**: Completing step 4 (`Start` / `開始`) closes the tutorial; reloading keeps `tutorial === null`.
- **Skip in every step**: Tested skipping from each of `dock`, `ferry`, `next`, and `stamps` independently — in all 4 cases the frame/bubble hide, play resumes (`elapsed` advances), and reload does not re-show the tutorial.
- **Old save**: Seeded `gk:harbor-handoff:v1:harbor-progress` with `shifts: 0` (and no tutorial key) — `tutorial === null` on launch and remains `null` after first boarding.

## 5. Fairness & Untouched Balance Files
- `git diff games/harbor-handoff/src/timetable.ts games/harbor-handoff/src/tuning.ts games/harbor-handoff/src/shift.ts` is empty (0 bytes changed).
- Deterministic clock comparison (`page.clock.pauseAt` + identical dock moves at `elapsed = 0, 8000, 20500, 30000, 36000, 44000` through `52000ms`) produced identical outcomes with and without the tutorial (`seed: 0, elapsed: 52000, score: 62, delivered: 42, fullFerries: 4`).

## 6. `harborView.ts` Refactor & Diff Review
- Code audit of `games/harbor-handoff/src/harborView.ts` and `PlayScene.ts`:
  - Shared geometry constants (`BADGE_RIM = 3.5`, `FERRY_BADGE`, `FERRY_RING`, `SEAT_DOT`, `seatDotX`) preserve exact previous drawing coordinates, including the `-2` portrait shift for 14-seat ferries (`harborView.ts:29-31`).
  - `ferryDetails` and `forecastDetails` share rounding (`Math.ceil`) between canvas rendering and tutorial interpolation.
  - `isFull = ferry !== null && ferry.boarded === ferry.sailing.seats` matches `shift.fillAt(i) === null` during normal play (`shift.ts:310-312`).
  - `tutorialFerry` lifecycle is properly cleared in `startShift`, `showTutorialForecast`, and `finishTutorial`, and only overrides `dock.ferry` when a ferry departs on the exact first-boarding tick.
- Visual check of normal-play portrait screenshots (`normal-full-portrait.png`, `normal-14seats-portrait.png` at `390x844`):
  - Full ferry renders `FULL` badge, `10s` clock with ring removed, all 7 filled seat dots, and yellow `7/7 aboard` pill cleanly.
  - 14-seat ferry in portrait renders all 14 seat dots cleanly aligned inside the hull with badge and countdown ring intact.

## 7. i18n Purity & No Hard-Coded Player Text
- All tutorial text flows through `this.say(...)` (`tutorial.ts:33,45-48`, `PlayScene.ts:223,322`, `harborView.ts:405,441,445`).
- Confirmed zero CJK characters in English tutorial text across all 4 steps and zero Latin characters in `zh-TW` tutorial text across all 4 steps.
- `games/harbor-handoff/game.json` version updated to `0.5.7`.

> Lead note: after this check the last sentence of step 3 was reworded ("pick one you can fill. If you can fill both, start with the one leaving sooner."). All 33 Harbor browser tests, including the five-size layout test in both languages, passed again after that change.
