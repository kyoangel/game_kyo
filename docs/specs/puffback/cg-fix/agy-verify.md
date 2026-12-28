# PUFFBACK CrazyGames Fixes — Browser Verification Report

- **Date:** `2026-12-28`
- **Role:** Independent verifier (no edits to game code, tests, or settings; no commits; no subagents)
- **Build verified:** Fresh `npm run build:local` → `dist/local/puffback` (served on `127.0.0.1:5180`, stopped afterwards)
- **Screenshots:** `docs/specs/puffback/cg-fix/shots/`

---

## 1. Commands Run & Test Results

1. `npm run build:local` — **PASS** (`6 game(s) built for local`, `dist/local/puffback` updated in 12 s).
   - *(Note: Running `npx playwright test e2e/puffback.spec.ts` BEFORE `npm run build:local` ran against stale `dist/local` and failed 6/24 because `window.__pb.earnPod` did not exist yet; after rebuilding `dist/local`, the suite ran against Codex's uncommitted code.)*
2. `npx playwright test e2e/puffback.spec.ts --reporter=list --workers=2` — **`21 passed, 3 failed` (`24` total, 6.0 m):**
   - **PASS (`21/24`):** live-field attract/play, opening guide + Best survival, `LAUNCH` button thumb zone (`720×1280` & `1280×720`), death→control `1330 ms <= 1500 ms`, pause/resume/Esc (`720×1280` & `1280×720`), mid-run rotation, paused rotation, restart from pause, all 4 G2 contact sheets (`1920×1080`, `800×450`, `720×1280`, `360×640`), SFX event IDs, Bulk boss fight/kill + music riff, Bloom bar-boundary audio stems, touch drag + second-thumb `LAUNCH`, `upgrade bubble labels at 390×844 in en`, and both `LAUNCH stays clear of the instruction` tests (`390×844 en`, `844×390 zh-TW`).
   - **FAIL (`3/24`):**
     1. `e2e/puffback.spec.ts:440` — `upgrade bubble labels at 390×844 in zh-TW`: expected Traditional Chinese labels (`大膨脹`, `黏黏球`, `磁鐵肚`), received English (`Big Puff`, `Sticky Ball`, `Magnet Belly`).
     2. `e2e/puffback.spec.ts:440` — `upgrade bubble labels at 844×390 in en`: expected 3 labels, received only 2 (`Sticky Ball`, `Magnet Belly`) — **`Big Puff` missing**.
     3. `e2e/puffback.spec.ts:440` — `upgrade bubble labels at 844×390 in zh-TW`: both failures combined — received English AND only 2 labels (`Sticky Ball`, `Magnet Belly`).
3. Custom Playwright screenshot + persistence suite against `http://127.0.0.1:5180/puffback/` (`390×844` and `844×390`, `en` and `zh-TW` via browser `locale`) — **0 console errors, 0 page errors**.

---

## 2. Real Defects Found (With Screenshot Evidence)

### High / Blocking
1. **`?lang=zh-TW` query parameter is ignored (breaks `zh-TW` Playwright tests #1 & #3):**
   - Verified directly: loading `/puffback/?seed=5&god=1&lang=zh-TW` in an `en-US` browser renders English (`"Steer up with ↑, W or the mouse. Hit the crate!"`, `"Big Puff"`). Switching Playwright's browser `locale` to `zh-TW` (`navigator.language`) renders Traditional Chinese properly (`"按 ↑、W 或將游標往上移，撞向箱子！"`, `"大膨脹"`). Either `?lang=` override is broken/missing, or `e2e/puffback.spec.ts` needs `locale: 'zh-TW'`.
2. **Landscape `844×390` upgrade bubble missing in E2E (`Big Puff` dropped) + heavy overlaps when bubbles appear (`shots/844x390-zh-TW-04-launch-callout.png`):**
   - In `e2e/puffback.spec.ts:440` at `844×390`, `Big Puff` failed to appear in `hud.podLabels` (only 2 of 3 bubbles reported).
   - When all 3 bubbles did settle in `844×390` (`shots/844x390-zh-TW-04-launch-callout.png`):
     - The bottom instruction box (`碰泡泡就能取得升級！`) **directly covers the top half of the `黏黏球` (Sticky Ball) bubble**.
     - The **`x4`** combo counter **overlaps `吸寶石範圍 +30%`**.
     - **`發射！`** (`LAUNCH!` callout) sits **directly over Puffo's chin/lower face** and has low contrast against the light pastel clouds.
3. **Landscape `844×390` results card overlaps the top HUD timer (`shots/844x390-en-05-results.png`, `shots/844x390-zh-TW-06-skin-picker.png`):**
   - The top edge of the dark-blue results card covers the bottom half of the `0:12` / `0:03` HUD timer behind it. Portrait (`shots/390x844-en-05-results.png`, `shots/390x844-zh-TW-05-results.png`) has plenty of vertical breathing room and does not overlap.

### Minor / Polish
4. **Singular/plural grammar (`shots/390x844-en-06-skin-picker.png`):** Displays **`+1 Feathers`** instead of `+1 Feather`.
5. **HUD timer vs. results card 1-second mismatch (`shots/390x844-en-05-results.png`, `shots/390x844-zh-TW-05-results.png`, `shots/844x390-en-05-results.png`):** Top HUD timer reads `0:12` while the results card right below it reads `0:11`.
6. **Over-cap progress text (`shots/390x844-en-06-skin-picker.png`, `shots/844x390-zh-TW-06-skin-picker.png`):** Shows `Next skin · 21/15 Feathers` / `下個造型 · 21/15 根羽毛` when wallet exceeds the unlock price (functional, just slightly rough).
7. **Low-contrast `LAUNCH!` fade (`shots/390x844-en-04-launch-callout.png`, `shots/844x390-zh-TW-04-launch-callout.png`):** Over the brighter `#6EC6FF → #FFD6E8` sky, the pale yellow `LAUNCH!` / `發射！` text loses contrast quickly as it fades.

### What Looked Good
- **Opening sky & contrast (`shots/390x844-en-01-first-frame.png`, `shots/390x844-en-02-gameplay.png`):** Much brighter and more appealing than the old grey-blue sky; dark outlines on Puffo, enemies, crates, and gems read cleanly.
- **Portrait upgrade labels (`shots/390x844-en-03-upgrade-bubbles.png`):** All 3 labels (`Sticky Ball`, `Magnet Belly`, `Big Puff`) are crisp, legible, non-overlapping, and cleanly separated from the instruction box.
- **Portrait `LAUNCH!` clearance (`shots/390x844-en-04-launch-callout.png`):** `LAUNCH!` clears the instruction box (`top: 374.4 > bottom: 333.5`).
- **Skin picker & equipped non-default skin (`shots/390x844-en-07-equipped-skin.png`, `shots/844x390-zh-TW-07-equipped-skin.png`):** `Mint` (`薄荷`) unlocks cleanly for 15 Feathers, applies to Puffo in live play, and looks great against the pastel sky. Traditional Chinese results card strings (`擊破`, `破壞球`, `今日目標已完成`, `根羽毛`, `餘額`, `解鎖並裝備`, `再玩一次`, `返回遊戲大廳`) are completely translated with zero English leaks when browser locale is `zh-TW`.

---

## 3. Reload & Persistence Checks (Requirement 4)

- **Closing/reloading mid-run (`0` starting Feathers, 9 kills + 3 manual launches, then `page.reload()` without dying/restarting/lobby):**
  - `localStorage` before reload: `{"feathers":10,"owned":["sunny"],"equipped":"sunny","dailyDay":20815}`
  - `localStorage` after reload: `{"feathers":10,"owned":["sunny"],"equipped":"sunny","dailyDay":20815}`
  - **Result:** **Yes, the run's regular Feathers (survival/kills/wreckers) are lost on mid-run reload** (matching Codex's note that active runs do not settle on unload). **However**, the **+10 Feather daily goal bonus** (triggered on the 3rd manual launch) **is paid immediately mid-run and DOES survive reload**.
- **Wallet and equipped skin after reload (seeded 20 Feathers → finished run `+1` → `21` → unlocked & equipped `Mint` `-15` → `6` → `page.reload()`):**
  - Before reload: `{"feathers":6,"owned":["sunny","mint"],"equipped":"mint","dailyDay":0}`
  - After reload: `{"feathers":6,"owned":["sunny","mint"],"equipped":"mint","dailyDay":0}`
  - Visually verified in live play after reload (`shots/390x844-en-07-equipped-skin.png`, `shots/844x390-zh-TW-07-equipped-skin.png`): **Yes, both wallet (`6`) and equipped `Mint` skin survive reload.**

---

## 4. What I Could NOT Verify

- **CrazyGames SDK storage (`window.CrazyGames.SDK.data`)** and live CrazyGames portal iframe wrapper (only tested local `dist/local` with `localStorage`).
- **Audio playback / SFX volume / music stems** (headless Chromium, no human listening).
- **Berry (`40`) and Lilac (`80`) skins** in live play, and Puffo's puffed/damaged pose palettes on `Mint` (verified `Mint` normal pose in live play and preview icon).
- **Real human first-run feel / difficulty curve** with the tuned 1.65× opening strike reach and mass-2 first Wrecker.
