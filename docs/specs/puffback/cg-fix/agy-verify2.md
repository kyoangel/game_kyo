# PUFFBACK CrazyGames Fixes — Round 2 Browser Re-Verification

- **Date:** `2026-12-28`
- **Role:** Independent verifier (no edits to game code, tests, or settings; no commits; no subagents)
- **Build verified:** Fresh `npm run build:local` → `dist/local/puffback` (served on `127.0.0.1:5180`, stopped afterwards)
- **Screenshots:** `docs/specs/puffback/cg-fix/shots/r2-*.png`

---

## 1. Commands Run & Test Results

1. `npm run build:local` — **PASS** (`6 game(s) built for local`, 12 s).
2. `npx playwright test e2e/puffback.spec.ts --reporter=list` — **`26 passed, 0 failed`** (6.0 m). All 3 round-1 failures and both new round-2 tests (`landscape results leave the frozen HUD timer visible`, `reload recovers an active run exactly once`) passed.
3. Targeted re-shoot script (`shots/r2-*.png`) + mid-run reload Feather recovery test — **PASS, 0 console errors, 0 page errors**.

---

## 2. Round-1 Defect Re-Check (All Resolved)

| Round-1 Defect | Round-2 Status | Screenshot / Evidence |
| :--- | :--- | :--- |
| 1. `zh-TW` E2E locale failures (`?lang=zh-TW` ignored) | **FIXED** | `e2e/puffback.spec.ts` now sets `en-US` and `zh-TW` browser locales; all `zh-TW` tests pass (`26/26`) and `r2-844x390-zh-TW-*.png` render in Traditional Chinese cleanly. |
| 2. Landscape `844×390` missing `Big Puff` label + bubble/prompt/combo/`LAUNCH!` overlaps | **FIXED** | `shots/r2-844x390-en-upgrade-bubbles.png`, `shots/r2-844x390-zh-TW-upgrade-bubbles.png`, `shots/r2-844x390-zh-TW-launch-callout.png`: all 3 labels appear with zero overlap against Puffo, bubbles, `x4` combo, or the lowered bottom prompt box; `發射！` clears both Puffo and the prompt box. |
| 3. Low-contrast `LAUNCH!` fade over pastel sky | **FIXED** | `shots/r2-390x844-en-launch-callout.png`, `shots/r2-844x390-zh-TW-launch-callout.png`: crisp dark outline + full-opacity hold read clearly over the pastel sky. |
| 4. Landscape `844×390` results card overlapping top HUD timer | **FIXED** | `shots/r2-844x390-en-results.png`, `shots/r2-844x390-zh-TW-results.png`: card sits cleanly below the frozen HUD timer with visible clearance. |
| 5. HUD timer vs. results card 1-second mismatch | **FIXED** | `shots/r2-844x390-en-results.png` (`0:02` == `0:02`), `shots/r2-844x390-zh-TW-results.png` (`0:03` == `0:03`), `shots/r2-390x844-en-results-singular.png` (`0:00` == `0:00`). |
| 6. `+1 Feathers` singular grammar & `21/15 Feathers` over-cap caption | **FIXED** | `shots/r2-844x390-en-results.png` & `shots/r2-390x844-en-results-singular.png` show **`+1 Feather · 21 saved`** and **`Next skin ready to unlock`**; `shots/r2-844x390-zh-TW-results.png` shows **`+1 根羽毛 · 餘額 21`** and **`下個造型可解鎖`**. |

**New defects found in Round 2:** None.

---

## 3. Mid-Run Reload Feather Recovery Check

- **Setup:** Clean `0`-Feather wallet (`390×844`, `en-US`), autopilot run to `t = 15.0 s` (`25` kills, `1` Wrecker, no daily bonus triggered), then `page.reload()` **twice** without finishing, restarting, or clicking lobby.
- **Before reload (`t = 15.0 s`):** `gk:puffback:run-journal` = `[["7b1a9384-c451-4fbf-92c5-1c08a7b01382",2]]`.
- **After reload #1:** `gk:puffback:run-journal` = `"[]"`; `gk:puffback:v1:featherProgress` = `{"feathers":2,"owned":["sunny"],"equipped":"sunny","dailyDay":0,"runCredits":{"7b1a9384-c451-4fbf-92c5-1c08a7b01382":2}}`.
- **After reload #2:** Unchanged (`feathers: 2`, journal `"[]"`).
- **Result:** **PASS** — regular mid-run Feathers are synchronously checkpointed, recovered on reload, and never double-paid.

---

## 4. What I Could NOT Verify

- CrazyGames SDK storage (`window.CrazyGames.SDK.data`) and live CrazyGames portal iframe wrapper (only verified local `dist/local` with `localStorage`).
- Audio playback / SFX / music balance and real human touch feel.
