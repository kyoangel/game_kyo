# Check: Chrono Blade 1.6.0 (working tree, uncommitted). Verifier: Claude t6n, 2026-12-18
Build: `npm run build` in games/chrono-blade produced the bundle `index-JPhRplB0.js`. I froze it into the scratchpad (`cb160`) and served it with
`python3 -m http.server` on 127.0.0.1:5289. For e2e, the same bytes were copied into the ignored `dist/local/chrono-blade`, which held a stale
Codex build (`index-B9wNGIhw.js`) before. I did not edit games/ or e2e/.
Scripts: `1.6.0/check.mjs` covers items 2, 3 and 5. `1.6.0/bot.mjs` is item 4; it now presses `PREP` (default 1) on phase `bossPrep`.
Logs are in `1.6.0/after-logs/`.

| # | Check | Verdict |
|---|---|---|
| 1 | e2e chrono-blade + results | **FAIL (test bug, not game)**: 28 passed, 2 failed, the same 2 in both runs, 0 flaky |
| 2 | Boss clock 45+N (cap 90), notice, HUD, parry +2 above 45 | **PASS** (1 nit) |
| 3 | Prep overlay: text, input, pause, effects, saves | **PASS** (2 cosmetic nits) |
| 4 | Bot before/after | **Done.** The wave-gap goal is met; the clock no longer creates pressure (see below) |
| 5 | Console errors / screenshots | **PASS**: 0 errors in every sequential run (check + 20 bot runs) |

**1.** `npx playwright test e2e/chrono-blade.spec.ts e2e/results.spec.ts --workers=4`: 28 passed and 2 failed (1.2 min). A second run gave the same result.
The two failures are the new `boss prep freezes the clock … scrolled playfield` tests, desktop and touch. The zh assertion received English text.
Cause: `startBlade(page, …, 'zh-TW')` (e2e/chrono-blade.spec.ts:93) only does `goto('/chrono-blade/?lang=zh-TW')`. game-kit never reads `?lang=`
(no URLSearchParams in packages/game-kit/src), so the game stays in English. The other zh tests set `localStorage gk:lang`.
I added one line to a copy of the spec in the scratchpad: `page.addInitScript(l => localStorage.setItem('gk:lang', l), lang)` before goto.
With it, **both tests pass** (2 passed, 6.0 s). Fix for the lead: put that line into startBlade.

**2.** Results, entered through the real gate overlay:

| lang | left at gate | timeLeft on entry | notice | HUD |
|---|---|---|---|---|
| en | 5.28 | 50.27 | `Boss time 45 + left 5 = 50s` | 49.9 |
| en | 19.98 | 64.95 | `Boss time 45 + left 19 = 64s` | 64.6 |
| zh | 20.68 | 65.67 | `魔王時間 45 + 剩餘 20 = 65 秒` | 65.3 |
| en/zh | 44.98 | 89.95 | `… 44 = 89` | 89.6 |

- The notice uses 20 px text with a second line (the armor hint). It is fully opaque at 0.5 s and gone by about 3.2 s (2.8 s hold + 0.35 s fade).
- Parry +2 (a reflected fireball hitting the boss): 60 → 61.98 (+2, minus 0.07 s elapsed), so it is not clipped to 45. 89.5 → 90.0, capped at 90.
- The HUD shows one decimal place, and 89.6 fits the box.
- *Nit:* the notice floors both numbers, so the left value can be 1 lower than what the HUD showed at the gate. At 19.98 the HUD read "20.0" and the notice says "left 19 = 64".
  A player who reaches the gate on a full clock (44.98) sees "44 = 89", never "45 = 90". Suggestion: `Math.round(left)` and `total = min(90, 45 + round(left))`.

**3.**
- **Text.** en and zh are both correct, and the zh overlay has no Latin letters (only the `[ 1 ]` badges). Mobile uses the touch subtitles 「輕觸卡片選擇戰前準備」 / "Tap a card to prepare".
- **Input.** Keys 1, 2 and 3 give parryFocus, swiftStep and timeShield, each going to phase boss. A mouse click on card 3 (en and zh desktop) and a touch tap
  on card 3 (844×390 mobile, en and zh) both give timeShield and boss.
- **Pause.** The clock and worldTime are frozen while the overlay is open (identical after 1.2 s).
- **Esc / P while open.** These are ignored: phase stays bossPrep, no pause, 3 cards remain.
- **Mashing.** I held 2+3+1, then pressed 3 1 2 Space Esc 3. Exactly one prep was taken (swiftStep, the first key), blessings were unchanged, and the overlay was cleared.
  The later Esc then opened the normal boss pause, which is expected.
- **Level-up at the gate.** A pending blessing draft opens first: blessing → bossPrep → boss.
- **Effects.**
  - Parry reach: the max dash-parry distance is 234 px by default and 254 px with Parry Focus (+20, so padding goes 38 → 58).
  - Swift Step: boss move speed is 280 → 322 (+15.0 %). In the overworld it is 280 with or without swiftStep, so the bonus is boss-only.
  - Time Shield, counted in game-clock seconds: the ring is on at entry. The first hit is blocked and the ring goes off. A 2nd hit during cooldown does 10 damage and restarts the 6 s.
    The ring is back after 6.0 s with no damage, and the next hit is blocked again. The cooldown is paused during hit-stop, like the clock.
- **Saves.** The 1.0.2 save (loop 2, 1/1/1/1/1) and the 1.5.2 loop-6 save both load unchanged (stored string is the same, run loop 2 / 6, t 33 / 45, maxHp 120 / 180).
  After a win with timeShield, the stored meta has **no bossPrep field**. The only changes are shards and highestLoop/selectedLoop +1.
- *Cosmetic nits.*
  - zh Time Shield wraps as 「抵擋一次攻擊。6⏎秒未受傷…」, which splits "6 秒" across lines (desktop and mobile).
  - The title 魔王戰前準備 / PREPARE FOR THE BOSS overlaps the HUD gate-status line behind it (the blessing draft shares this layout).

**4.** Same seeds as before-1.5.2.md, 3 runs per loop with prep 1 (Parry Focus). Ranges over the 3 runs:

| loop | ver | result | gate s | boss@ | fight s | t@gate | t@boss | min HP | tLeft end | near gap max / mean | all gap max / mean | all-empty total s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1.5.2 | 3 wins | 48.3–48.5 | 49.2–49.7 | 12.7–19.2 | 40.3–41.5 | 40.3–41.5 | 90–93 | 36–41.5 | 8.4–8.8 / 5.6–7.0 | 7.8–8.2 / 6.5–6.8 | 32–34 |
| 1 | 1.6.0 | 3 wins | 16.8–17.0 | 17.9–18.7 | 11.2–21.6 | 44.3–44.8 | 89.1–89.6 | 80–93 | 72.6–90 | 1.9–2.0 / 1.2–1.6 | 1.4–1.6 / 1.0–1.3 | 5–7 |
| 3 | 1.5.2 | 3 wins | 58.4–58.5 | 60.5–61.2 | 15.8–20.5 | 39.8–45 | 39.8–45 | 108–111 | 33.6–45 | 7.8–8.7 / 5.9–6.8 | 7.3–8.1 / 6.4–6.6 | 39–40 |
| 3 | 1.6.0 | 3 wins | 19.9–20.1 | 22.1–22.3 | 13.7–20.3 | 43.0–43.2 | 87.7–87.9 | 61–134 | 84.9–90 | 1.9–2.1 / 1.1–1.3 | 1.5–1.6 / 0.8–1.1 | 5–7 |
| 6 | 1.5.2 | 3 wins | 68.3–69.3 | 70.7–71.7 | 11.7–21.8 | 36.8–45 | 36.8–45 | 15–114 | 32.5–45 | 7.7–8.0 / 6.4–6.9 | 7.1–7.5 / 6.2–6.6 | 43–46 |
| 6 | 1.6.0 | 3 wins | 24.4–25.3 | 27.0–28.1 | 20.2–21.5 | 42.6–44.7 | 87.4–89.5 | 128–141 | 85.6–86 | 1.9–2.0 / 1.2–1.3 | 1.6 / 1.0–1.1 | 7–7.5 |
| 10 | 1.5.2 | 1 defeat, 2 wins | 69.5–69.8 | 71.5–71.9 | 23.9–47.8 | 45 | 45 | 0–96 | 6.9–43.1 | 7.9–8.0 / 6.2–6.6 | 7.4–7.6 / 6.0–6.3 | 38–43 |
| 10 | 1.6.0 | 3 wins | 24.4–25.7 | 25.9–28.1 | 14.8–17.0 | 42.6–43.7 | 87.3–88.5 | 92–149 | 85.1–90 | 1.9–2.0 / 1.0–1.3 | 1.5–1.6 / 0.8–1.1 | 6–8 |

Extra runs, 1 per loop for loops 1/3/6/10:
- **Prep 2 (Swift Step):** 4 wins. Fights 15.0 / 16.0 / 11.8 / 14.4 s, min HP 82 / 129 / 141 / 102.
- **Prep 3 (Time Shield):** 4 wins. Fights 13.1 / 17.9 / 23.3 / 19.0 s, min HP 93 / 112 / 141 / 107.
- In all of them the gaps were ≤ 2.1 s near and ≤ 1.6 s anywhere. Kills, level and picks were unchanged from 1.5.2: 44–51 / 60–61 kills, Lv 7–9, 4–6 picks.

Findings for the lead (balance, not bugs):
- **Wave gaps are fixed.** The longest stretch with no enemy anywhere dropped from about 8 s to ≤ 1.6 s, and the empty total from 32–46 s to 5–8 s per run.
  The gate now opens at 17 / 20 / 25 s instead of 48 / 58 / 69 s, so a whole run is about 30–50 s (it was 62–120 s).
- **The clock no longer matters.** The overworld clock is still near its 45 cap at the gate (42.4–44.8), because kills at +1 s outpace it.
  The boss then starts at 87–90, and parries keep it there: the lowest timeLeft at the end of any of the 20 runs was 72.6.
  In 1.5.2 it reached 6.9. Neither phase threatens a timeUp any more.
- **Loop 10 got easier.** It went from 1 death in 3 to 3/3 wins with min HP 92+. The bot's boss fights stay 11–23 s on every loop.

**5.** Console errors: `ERRORS []` in check.log and all 20 bot logs (sequential), and 0 pageerrors. Screenshots are in `docs/specs/chrono-blade/overnight/playtest/c160/` (gitignored):
`prep-en.png`, `prep-zh-TW.png`, `prep-en-mobile.png`, `prep-zh-TW-mobile.png`, `boss-entry-notice-en.png`, `boss-entry-notice-zh-TW.png`,
`boss-entry-timeshield-zh.png`, `boss-hud-after-parry-en.png`, `boss-timeshield-ring-en.png`.
In the prep screenshots the HUD shows 30.0 and 0/40 because the gate was reached by script (kills/time set while paused). The real timeLeft is 20.
