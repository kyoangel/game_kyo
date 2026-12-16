# Chrono Rush 1.2.0 — Independent Verification Report (Round 1)

**Date:** 2026-12-16  
**Target:** `games/chrono-rush` (uncommitted working tree, v1.2.0) served from `dist/local` on `http://127.0.0.1:5180/chrono-rush/` vs `HEAD` (v1.1.0, independently extracted via `git archive HEAD` and built into `dist/chrono1/agy/head-dist/`).  
**Spec:** [round1-time-currency.md](file:///Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-rush/round1-time-currency.md)  
**Test harness & artifacts:** `dist/chrono1/agy/` (single headless Chromium instance at a time with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`; zero source files modified).

> **Build freshness note:** During verification, `dist/local/chrono-rush/assets/index-B1I9QWpL.js` had mtime `18:48`, while `games/chrono-rush/src/PlayScene.ts`, `layout.ts`, and `layout.test.ts` had mtime `18:51` (not rebuilt into `dist/local` yet). Where source and `dist/local` differ (specifically `pausedBanner` Y position/font size), both are noted below.

---

## 1. Verdict Table

| # | Check | Verdict | Key Numbers / Summary |
|---|---|---|---|
| 1 | First 3 minutes (1280x720 keyboard & 390x844 touch) | **PARTIAL / PASS WITH DEFECTS** | Goal clear in <10 s via 3-step tracker + hourglass icons; no Stage 1 credits; boss-defeat to Stage 2 in **2.59 s** (1.18 s skipped) desktop and **2.66 s** phone; post-Stage-1 crystals 28–31 (Hero's Edge costs 16). Minor unfinished moments: tiny squished `MOVE OR DASH TO START!` text in portrait, dark band above portrait boss arena wall, mobile Camp hides all stat descriptions. |
| 2 | Rush straight right vs hunt+buy (Stage 1, fresh save) | **PASS** | Rush wins: **0 / 10** desktop (all 10 reached boss, died with boss at 881–891/900 HP), **0 / 10** phone (all 10 reached boss, died). Hunt+buy wins: **5 / 5** desktop (9.82–13.17 s left), **5 / 5** phone (real multi-touch, 10.4 s left on burst run). |
| 3 | Seconds economy invariants | **PASS** (1 minor caveat) | Clock waits at 20.0 s before move; ticks in stall (`19.93s → 18.73s` in 1.2 s); costs match shown (`2s`, `3s`; Vesper `+1s`; `goldPouch` 2 free then `5s`); refuses buys under 3 s left (`6.38s` for 4 s item, `4.42s` for 2 s item, `2.9s` even for 0 s free item); respawned monster gives `0s`; pause holds `0.000s` drift over 1.5 s; never negative (`min 0.00s`); crystal-paid revive gone. Caveat: timer subtracts unclamped `delta/1000` while movement clamps `dt <= 50ms`, and pause does not pause queued fireball `delayedCall`s. |
| 4 | Old 1.1.0 saves (7 fixtures live in browser) | **PASS** | All 7 saves (`fresh`, `mid`, `stage26Goddess`, `allDonePrinceBossRush`, `largeCrystals`, `brokenJson`, `brokenFields`) loaded with **0 console errors** and **0 owned items/medals/skins/talents lost**. Minor quirk: `brokenFields` with `loop: 999` clamps to 50 and flips `bossRushUnlocked: true`. |
| 5 | Independent simulation: Stages 1–5, 10, 25, 50 & Boss Rush | **FAIL** | All tested stages are beatable by `planner`, and Stages 1–5 require hunting+buying (`rusher`/`hunter`/`hoarder` all lose). **Two failures:** (a) Maxed saves drop **below 8 hits** at Stage 25 (**4.9–6.7 avg hits**) and Stage 50 (**6.3–7.5 avg hits**) when using 2–4 elixirs, 2H Ascended Crimson, Rook, or Slayer Oil; (b) Late-stage crystal income is **-39% to -46%** below 1.1.0 (spec target: within ~25%), and at Stages 10/25/50 `hunter` (never buying) beats `planner` on time left because `bossDef` drops to 0. |
| 6 | All screens × 4 viewports & rotation in every mode | **FAIL** | **Rotation: 9 / 9 modes PASS** (Title, Camp, Overworld, Stall, Boss Arena, Pause, Results, Boss Rush, Credits; 0 console errors; crystals not doubled). **Layout: FAIL** due to real defects: `compactCamp.ts` shows `CLEAR LV 50` on the currently equipped hero; `844x390` Boss Arena `JUMP` covers the Boss; `1280x720`/`800x450` Armory passive strings overflow cards and `CELESTIAL FALL V` clips behind `RUSH AGAIN! [R]`; `390x844` boost card lines overlap; widespread text `< 12 CSS px` and touch targets `< 44 CSS px` on phone modals/title/dropdown/landscape. |
| 7 | Other games (`packages/game-kit` vs HEAD) | **PASS** | `dodge-drop` (Title, Revive, Results) and `neon-rush-stages` (Title, Results) are visually and structurally identical to HEAD (`boundsIdentical: true`, `tapTargetsIdentical: true` on Revive & Results; 0 console errors). |
| 8 | Console errors & 4x CPU throttle FPS vs 1.1.0 | **PASS** | **0 console errors** across all suites. Under 4x CPU throttle: **60.0 FPS** desktop (vs 59.0 in 1.1.0; max frame 16.8 ms vs 100.1 ms) and **59.8 FPS** phone (vs 59.2 in 1.1.0; max frame 33.4 ms vs 83.4 ms). |
| 9 | Names / emoji / unit tests | **PASS** (1 minor nit) | 36/36 Vitest tests pass; no TIME GODDESS / ALUCARDO / CHRONO QUEST / Hero 30 / gold UI strings; no color emoji added. Minor nit: 2 strings still say "Demon Prince" / "魔王之子" instead of Rook / 鴉君. |

**Overall Round 1 Release Gate:** **DO NOT SHIP AS-IS** — core mechanics, controls, saves, rotation, and performance are solid, but several high-visibility mobile UI bugs (`CLEAR LV 50` on equipped hero, `JUMP` covering boss in phone landscape, overflowing Armory text, overlapping portrait boost cards, `<12 CSS px` text on phone) and the Stage 25/50 maxed-hit & crystal-income regressions must be fixed first.

---

## 2. Detailed Evidence & Measurements

### Check 1 — First Three Minutes (Real Time, Fresh Save)
Evidence: `dist/chrono1/agy/results-first3min-rush.json`, `dist/chrono1/agy/results-phone-touch.json`, `dist/chrono1/agy/burst-desktop/01..09*.png`, `dist/chrono1/agy/burst-phone/01..10*.png`.

- **Title clarity:** `PLAY` is the single dominant green CTA on a fresh save (`CAMP` secondary, stage selector & boosts hidden on fresh Loop 1). Clean and unambiguous.
- **Goal clarity within 30 s:** Immediately clear on both desktop (`burst-desktop/02-stage1-start.png`) and phone (`burst-phone/02-stage1-start.png`): top-left 3-step tracker (`1 Hunt for seconds / 2 Spend at a stall / 3 Defeat the boss`) ticks off green as each step happens; every unspent monster displays a pixel hourglass beside its HP bar; killing a monster flies `+1.6s` into the clock; walking up to a village opens the compact stall panel with `Walk away to close`.
- **Boss defeat → playing Stage 2 (real time):**
  - Desktop `1280x720` (waiting for 1.9 s celebration naturally, then clicking `NEXT STAGE`): **2,590 ms (2.59 s)**.
  - Desktop `1280x720` (skipping celebration with `Space` after 450 ms grace → `Enter`): **1,177 ms (1.18 s)**.
  - Phone `390x844` (natural celebration → tap `NEXT STAGE`): **2,663 ms (2.66 s)**.
  - All well under the 4 s spec limit. No credits roll after Stage 1 (`creditsSeen: false`).
- **Post-Stage-1 progression offer:** Desktop clear earned **31 crystals** (13 s left → `+13` bonus); phone clear earned **28 crystals** (10 s left → `+10` bonus). Result screen shows a 4-stage world roadmap (`STAGE 1 OAKVALE FRONTIER` → `STAGE 2 FROST CHRONICLE` highlighted → `STAGE 3 INFERNO SAGA` → `STAGE 4 CYBER NEON`), explicitly displays `Affordable talent: Hero's Edge` (16 crystals), and offers `CAMP` as a secondary button without forcing it.
- **Defeat flow:** On `local` builds (`rewardedAds: true`), defeat shows the 5 s rewarded-ad Revive offer (`VESPER (+10s)` + `No thanks`, zero crystal-paid revive). Declining shows the unified defeat results screen with a single concrete tip (`Try sharpening your weapon at a stall before the boss.`) and restarts Stage 1 in one tap (**361 ms** on phone).
- **Moments that look unfinished (blunt):**
  1. On phone portrait (`burst-phone/02-stage1-start.png`), `MOVE OR DASH TO START!` is crushed into microscopic ~5.4 CSS px text inside the 138 px timer box.
  2. On phone portrait boss arena (`burst-phone/05-boss-arena.png`), a flat dark horizontal band appears above the throne wall, and `◀ RETREAT` shrinks to ~5.4 CSS px.
  3. On Stage 2 start (`burst-desktop/08-stage2-start.png` and `burst-phone/08-stage2-start.png`), the `▼ MERCHANT PATH (2 Stalls)` signpost collides with the slime's `HP 20` label.
  4. Opening Camp on mobile (`layouts/390x844/04-camp-skins.png`, `layouts/844x390/04-camp-upgrades.png`) shows bare names (`Time Siphon 0/8`, `Oak Blade`) with **no descriptions**, a `RUSH AGAIN! [R]` keyboard shortcut on a touch phone, and `HERO` labeled `CLEAR LV 50`.
  5. Desktop `SKIP [SPACE] ▶` during victory celebration (`burst-desktop/06-victory-celebration.png`) fades in right over the dying Boss sprite.
  6. Nothing in the first 3 minutes feels like "the game ended" — removing Stage 1 credits and adding the 4-world roadmap + instant Stage 2 transition into Frost Chronicle completely fixed that 1.1.0 problem.

### Check 2 — Rushing Straight Right vs Hunting & Buying (Stage 1, Fresh Save)
Evidence: `dist/chrono1/agy/results-first3min-rush.json`, `dist/chrono1/agy/results-phone-touch.json`.

| Mode | Strategy | Wins | Reached Boss | Time Left (Range) | Boss HP Remaining (Range) |
|---|---|---:|---:|---|---|
| Desktop `1280x720` (keyboard) | Rush straight right + mash Dash | **0 / 10** | 10 / 10 | 13.95–16.12 s (died) | 881–891 / 900 |
| Phone `390x844` (multi-touch) | Hold joystick right + mash Dash | **0 / 10** | 10 / 10 | Died at boss (all 10) | ~880–891 / 900 |
| Desktop `1280x720` (keyboard) | Hunt 6–8 mobs + buy 3W/1A + Boss | **5 / 5** (+1 burst) | 5 / 5 | **9.82–13.17 s** | 0 / 900 |
| Phone `390x844` (multi-touch) | Hunt 6–8 mobs + tap 3W/1A + Boss | **5 / 5** (+1 burst) | 5 / 5 | **10.40 s** (burst) | 0 / 900 |

### Check 3 — Seconds Economy (Live Browser + Unit Invariants)
Evidence: `dist/chrono1/agy/results-economy-saves.json`, `dist/chrono1/agy/sim-independent.ts`.

- **Clock waits before first move:** `t0 = 20.000s`, after 600 ms idle `t1 = 20.000s` (PASS).
- **Clock runs in stall:** Opened Oakvale stall at `19.933s`, waited 1.2 s → `18.734s` (`-1.199s` elapsed while open, PASS).
- **Purchases cost what is shown:**
  - Hero Sharpen LV0→1: `-2.07s` (2 s price + ~70 ms elapsed), LV1→2: `-3.08s` (3 s price + ~80 ms elapsed).
  - Vesper (`goddess`) + `goldPouch` + `chronoDust` + `frostRobe` + time rank 3: started at **52.0 s** (`20 + 9 + 8 + 5 + 10`), Buy #1 dropped `0.07s` (Free), Buy #2 dropped `0.07s` (Free), Buy #3 (LV2→3) dropped `5.05s` (`2 + 2 + 1 = 5s` exact, PASS).
- **Nothing sold under 3 s left:** At `6.38s`, pressing `1` for 4 s item (`6.38 - 4 = 2.38 < 3`) was refused (`weapon` unchanged). At `4.42s`, pressing `2` for 2 s item (`4.42 - 2 = 2.42 < 3`) was refused (`armor` unchanged). Verified via `quoteStall`: even a `0s` free `goldPouch` purchase is refused at `2.9s` (`reason: 'reserve'`).
- **Respawned monsters give no seconds:** Killed Zone 1 slimes (`kills = 2, spent = 2`), waited 5.8 s for respawn (`respawnTimer = 5.5s`), killed respawned slime (`kills = 3`): clock dropped `15.69s → 15.57s` (`gainedTimeOnRespawn: false`, PASS).
- **No infinite time/crystal farming:** Total obtainable seconds in Stage 1 fresh save is strictly capped at **49.6 s** (20 s start + 25.6 s one-time spawns + 4 s Time Crystal POI). Respawned monsters give 0 s so every run terminates in finite time. *(Note: on Stage 50, a `hoarder` bot farming respawned mobs for ~60 s until `timeUp` reaches LV 105 / 78 kills and earns ~80 crystals on a loss — finite, not infinite, though comparable to a clear.)*
- **Pause stops clock:** Paused at `13.584s`, waited 1,500 ms → `13.584s` (`drift = 0.0000s`), resumed → `13.468s` (`0.117s` normal post-resume frame delta, PASS).
- **No negative clock:** Letting clock expire reached `minTimeObserved = 0`, `endTime = 0` (`neverNegative: true`, PASS).
- **Crystal-paid revive removed:** Verified absent in `PlayScene.ts`, `results.ts`, `GameOverScene.ts`, and live defeat screenshots (`burst-desktop/09-defeat-results.png`, `burst-phone/09-revive-offer.png`).

### Check 4 — Authentic 1.1.0 Save Migration (7 Fixtures Live in Browser)
Evidence: `dist/chrono1/agy/results-economy-saves.json`. All 7 saves were written to `localStorage['gk:chrono-rush:meta']` using the exact 1.1.0 schema from `HEAD:games/chrono-rush/src/meta.ts`, loaded on Title → Camp → Play:

| Fixture | Stage Loaded | Start Time | Owned/Medals/Skins/Talents Preserved | Console Errors |
|---|---:|---:|---|---:|
| `fresh` | 1 | 20.0 s | Yes | 0 |
| `mid` (Stage 12, 240 cryst, 3W/3A/2S, 3 medals) | 12 | 26.0 s | Yes | 0 |
| `stage26Goddess` (Vesper, `goldPouch`+`chronoDust`) | 26 | 52.0 s | Yes | 0 |
| `allDonePrinceBossRush` (Rook, 50 S-medals, all gear/skins/ascended, BR best 12) | 50 | 35.0 s | Yes | 0 |
| `largeCrystals` (`9,876,543` crystals, Stage 15) | 15 | 29.0 s | Yes | 0 |
| `brokenJson` (`"{corrupted_1_1_0_save:::[[["`) | 1 | 20.0 s | Fallback cleanly, no crash | 0 |
| `brokenFields` (negative crystals, `loop: 999`, invalid gear/hero/medals) | 50 | 20.0 s | Valid owned gear/ranks/medal kept; bogus stripped | 0 |

### Check 5 — Independent Simulation (Stages 1–5, 10, 25, 50 & Boss Rush)
Evidence: `dist/chrono1/agy/sim-independent.ts` (independent tick-by-tick simulation of overworld movement, obstacle/barrier collision, monster combat/respawns, POIs, stall shopping while clock ticks, and boss arena dash-spacing/dodging at `dodgeQuality = 0.75`).

**Bot Outcomes Across Stages (Plausible Gear per Stage):**

| Stage | `rusher` | `hunter` (no stall) | `planner` (hunt + stall) | `hoarder` |
|---:|---|---|---|---|
| 1 (fresh) | LOSS (defeated, boss 894/900) | LOSS (timeUp, boss 745/900) | **WIN** (13.98 s left, 7 hits, 32 cryst) | LOSS (timeUp) |
| 2 | LOSS (timeUp) | LOSS (timeUp, boss 905/1050) | **WIN** (6.03 s left, 11 hits, 26 cryst) | LOSS (timeUp) |
| 3 | LOSS (defeated) | LOSS (timeUp, boss 479/1060) | **WIN** (5.40 s left, 8 hits, 29 cryst) | LOSS (timeUp) |
| 4 | LOSS (timeUp) | LOSS (timeUp, boss 224/1080) | **WIN** (9.53 s left, 8 hits, 34 cryst) | LOSS (timeUp) |
| 5 | LOSS (defeated) | LOSS (timeUp, boss 805/1400) | **WIN** (10.38 s left, 12 hits, 38 cryst) | LOSS (timeUp) |
| 10 | LOSS (defeated) | **WIN** (15.67 s left, 10 hits) | **WIN** (11.05 s left, 5 hits, 43 cryst) | LOSS (timeUp) |
| 25 | LOSS (defeated) | **WIN** (17.20 s left, 19 hits) | **WIN** (9.33 s left, 11 hits, 53 cryst) | LOSS (timeUp) |
| 50 | LOSS (defeated) | **WIN** (17.50 s left, 25 hits) | **WIN** (9.68 s left, 16 hits, 71 cryst) | LOSS (timeUp) |

**Maxed Save Boss Hits at Stage 25 (`10,730 HP`) & Stage 50 (`16,180 HP`) — Target: `>= 8 hits` (200 seeds each):**

| Stage | Character / Weapon / Boosts | Run Lv | Polish | Elixirs | Total ATK | Avg Hits | Min Hits | No-Crit Hits | Meets >= 8? |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---|
| 25 | Hero / Excalibur / none | 12 | 5 | 0 | 355 | 8.94 | 8 | 11 | Yes |
| 25 | Hero / Excalibur / none | 15 | 5 | 2 | 370 | **6.67** | **6** | 8 | **NO** |
| 25 | Hero / Ascended Crimson (2H) / none | 15 | 5 | 2 | 419 | **5.68** | **5** | 8 | **NO** |
| 25 | Rook / Ascended Crimson (2H) / none | 17 | 5 | 4 (bloodlust) | 536 | **4.97** | **4** | **7** | **NO** |
| 25 | Hero / Excalibur / Slayer Oil | 17 | 5 | 4 | 380 | **4.90** | **4** | **6** | **NO** |
| 50 | Hero / Excalibur / none | 15 | 5 | 0 | 370 | 11.72 | 10 | 14 | Yes |
| 50 | Hero / Excalibur / none | 17 | 5 | 2 | 380 | 8.51 | 8 | 10 | Yes |
| 50 | Hero / Ascended Crimson (2H) / none | 17 | 5 | 2 | 429 | **7.53** | **7** | 10 | **NO** |
| 50 | Rook / Ascended Crimson (2H) / none | 19 | 5 | 4 (bloodlust) | 549 | **6.59** | **6** | 9 | **NO** |
| 50 | Hero / Excalibur / Slayer Oil | 19 | 5 | 4 | 390 | **6.25** | **6** | **7** | **NO** |

**Crystal Income Comparison (1.2.0 vs 1.1.0, Comparable Clears):**
- Stage 1 (`gold=0`): 1.1.0 = **29** vs 1.2.0 = **32** (`+10%`, within ±25%).
- Stage 5 (`gold=0`): 1.1.0 = **40** vs 1.2.0 = **38** (`-5%`, within ±25%).
- Stage 10 (`gold=2`): 1.1.0 = **58** vs 1.2.0 = **43** (`-26%`, slightly outside ±25%).
- Stage 25 (`gold=5`, 14 s left): 1.1.0 = **101** vs 1.2.0 = **61** (**`-40%`**, well outside ±25%).
- Stage 50 (`gold=8`, 20 s left): 1.1.0 = **165** vs 1.2.0 = **89** (**`-46%`**, well outside ±25%).

**Boss Rush Simulation:** Beatable and engaging across builds (Wave 1–5 take 7–10 hits each), though with maxed Aegis + Excalibur and `0.8` dodge quality, `+8s` per wave exceeds ~6.5 s kill time, allowing infinite wave chaining until player error.

### Check 6 — Layout & Rotation Audit (4 Viewports × 13 Screens + 9 Rotation Modes)
Evidence: `dist/chrono1/agy/results-layouts-rotation.json`, `dist/chrono1/agy/layouts/{390x844,844x390,1280x720,800x450,rotation}/*.png`.

- **Rotation in every mode (`390x844 → 844x390 → 390x844`):**
  - Title, Camp, Overworld, Stall, Boss Arena, Pause, Results, Boss Rush, Credits: **9 / 9 PASS**, 0 console errors.
  - Clock keeps ticking across Overworld/Stall/Boss rotation (`19.52s → 19.07s → 18.52s`), stays stopped across Pause rotation (`16.052s → 16.052s`), and Results rotation does NOT double-grant crystals (`31 → 31`).
- **Viewport scale note:** Both `390x844` (720×1280 canvas) and `844x390` (1280×720 canvas) render at `0.5417` CSS px per canvas px — so `12 CSS px` requires `>= 22.2` canvas px and `44 CSS px` requires `>= 81.2` canvas px.

### Check 7 — Other Games Unchanged (`packages/game-kit` vs HEAD)
Evidence: `dist/chrono1/agy/results-head-compare-fps.json`, `dist/chrono1/agy/compare/*.png`.

| Game | Title | Revive | Results | Console Errors |
|---|---|---|---|---:|
| `dodge-drop` | Identical layout & tap targets (only randomized daily-mission copy differs at identical coords) | **Identical** (`boundsIdentical: true`, `tapTargetsIdentical: true`) | **Identical** (`boundsIdentical: true`, `tapTargetsIdentical: true`) | 0 |
| `neon-rush-stages` | Identical layout & tap targets (only randomized daily-mission copy differs at identical coords) | Not naturally triggered in 14 s (code path identical via `GameOverScene` default) | **Identical** (`boundsIdentical: true`, `tapTargetsIdentical: true`) | 0 |

### Check 8 — Console Errors & 4x CPU Throttle FPS vs 1.1.0
Evidence: `dist/chrono1/agy/results-head-compare-fps.json`.

| Viewport | Version | Mean FPS (4x CPU) | p50 Frame | p95 Frame (FPS) | Max Frame | Console Errors |
|---|---|---:|---:|---:|---:|---:|
| `1280x720` | 1.1.0 (HEAD) | 59.0 | 16.7 ms | 16.8 ms (59.5) | 100.1 ms | 0 |
| `1280x720` | **1.2.0** | **60.0** | 16.7 ms | 16.8 ms (59.5) | **16.8 ms** | **0** |
| `390x844` | 1.1.0 (HEAD) | 59.2 | 16.7 ms | 16.7 ms (59.9) | 83.4 ms | 0 |
| `390x844` | **1.2.0** | **59.8** | 16.7 ms | 16.7 ms (59.9) | **33.4 ms** | **0** |

---

## 3. Defects List (with Reproduction & Severity)

### High Severity

1. **Mobile Camp Skins tab labels the currently equipped hero as `CLEAR LV 50` (or `CLEAR LV 25`)**
   - **Where:** `games/chrono-rush/src/compactCamp.ts:82-86` (`layouts/390x844/04-camp-skins.png`)
   - **Repro:** Open Camp on `390x844` or `844x390` → tap `SKINS`. Row 1 (`HERO`) reads `CLEAR LV 50` while `VESPER` and `ROOK` read `EQUIP`. Equipping Vesper makes Vesper read `CLEAR LV 25`.
   - **Cause:** `const enabled = selectHeroCharacter(meta, hero) !== null;` returns `false` when `hero === meta.heroCharacter`, hitting the locked-label fallback instead of `EQUIPPED`.

2. **Phone landscape (`844x390`) Boss Arena `JUMP` button covers the Boss sprite under the player's right thumb**
   - **Where:** `games/chrono-rush/src/layout.ts:14-16`, `PlayScene.ts:1110-1112` (`layouts/844x390/07-play-boss.png`)
   - **Repro:** Enter Boss Arena on `844x390` touch device. The `JUMP` button at `(1164, 550)` overlaps `DARK OVERLORD` at `(1040, 518)`.

3. **Maxed save defeats Stage 25 & Stage 50 bosses in fewer than 8 hits**
   - **Where:** `games/chrono-rush/src/balance.ts:74-98`, `systems.ts:415-462`
   - **Repro:** Run `node dist/chrono1/agy/sim-independent.ts`. With maxed Camp + Ascended gear + 2–4 elixirs (or 2H Crimson / Rook / Slayer Oil), Stage 25 falls in **4.90–6.67 avg hits** (min 4) and Stage 50 falls in **6.25–7.53 avg hits** (min 6). Fails Requirement 5 (`>= 8 hits`).

4. **Phone portrait (`390x844`) `MOVE OR DASH TO START!` banner is unreadable (~5.4 CSS px)**
   - **Where:** `games/chrono-rush/src/PlayScene.ts:3748` (`burst-phone/02-stage1-start.png`)
   - **Repro:** Start Stage 1 on `390x844`. `pausedBanner.setScale(fitScale(width, this.timerBadge.width - 14))` squeezes 22 characters into 124 canvas px (67 CSS px), shrinking text to ~5.4 CSS px. Also `dist/local` (`18:48`) is behind `PlayScene.ts` (`18:51`).

5. **Phone portrait (`390x844`) & landscape (`844x390`) have multiple texts `< 12 CSS px`, overlapping boost text, and touch targets `< 44 CSS px`**
   - **Where:** `titleExtras.ts`, `CampScene.ts`, `results.ts`, `PlayScene.ts` (`layouts/390x844/02-title-endgame.png`, `03-title-dropdown.png`, `13-title-vesper-modal.png`, `layouts/844x390/02-title-endgame.png`, `09-results-win.png`)
   - **Repro:**
     - `390x844` Title (Stage 26+): all 4 Pre-Run Boost cards overlap their two lines (`+20% SPD` / `✓ ARMED`, `+8s TIME` / `34`); `▶` touches `BOSS RUSH`; `◀`/`▶` (`10.8 CSS px`), `Support the developer` (`10.8 CSS px`), `v1.2.0` (`7.6 CSS px`).
     - `390x844` Stage dropdown: row text is `8.7 CSS px`, header `9.75 CSS px`, close `✕` button is `34×30` canvas px (`18.4 CSS px` wide, `< 44 CSS px`).
     - `390x844` Vesper unlock modal: Vesper sprite overlaps `VESPER UNLOCKED!` title; body/trait/buttons are `8.1–9.75 CSS px`.
     - `390x844` Boss Arena: `◀ RETREAT` scales with `arenaScale = 0.62` down to `5.4 CSS px`.
     - `390x844` Results: stage roadmap badges (`STAGE 1 / OAKVALE FRONTIER`) are `10.8 CSS px`.
     - `844x390` Title (Stage 26+): `CAMP` height is `27.1 CSS px` (`< 44`), boost cards are `30.3 CSS px` tall (`< 44`) with `6.5–7.6 CSS px` text; `results-win` `NEXT STAGE` is `39.0 CSS px` tall (`< 44`).
     - `390x844` & `844x390` Camp header stage title (`CELESTIAL FALL V`): `8.1 CSS px`.

### Medium Severity

6. **Desktop Camp Armory passive text overflows cards and header stage name clips behind `RUSH AGAIN! [R]`**
   - **Where:** `games/chrono-rush/src/CampScene.ts:236, 601, 723` (`layouts/1280x720/04-camp-armory.png`, `layouts/844x390/04-camp-upgrades.png`)
   - **Repro:** Open Camp → Armory at `1280x720` or `800x450`. `+25% XP / +12% monster seconds` (Iron Longsword) and `+10% SPD / +8% monster seconds` (Traveler Tunic) spill into adjacent cards (and render at `11 CSS px` on `1280x720` / `6.9 CSS px` on `800x450`). Top-right `CELESTIAL FALL V` is clipped under the left edge of `RUSH AGAIN! [R]` on `1280x720`, `800x450`, and `844x390`.

7. **Mobile Camp (`compactCamp.ts`) omits all talent/gear/boost descriptions and shows `[R]` hotkey on touch phones**
   - **Where:** `games/chrono-rush/src/compactCamp.ts`, `CampScene.ts:126` (`layouts/390x844/04-camp-skins.png`, `layouts/844x390/04-camp-upgrades.png`)
   - **Repro:** Open Camp on `390x844` or `844x390`. Players cannot see what any talent, weapon, armor, shield, or boost does before spending crystals. Header button says `RUSH AGAIN! [R]` on touch devices.

8. **Late-game crystal income drops 39–46% below 1.1.0, and stall buying loses time on Stages 10/25/50**
   - **Where:** `games/chrono-rush/src/meta.ts:572-583`, `balance.ts:98`
   - **Repro:** Run `node dist/chrono1/agy/sim-independent.ts`. Removing `ranks.gold` crystal multiplier while subtracting 15 from `clearBonus` cuts Stage 25 income by ~40% and Stage 50 by ~46% (spec target: within ~25%). Meanwhile `bossDef` drops to `0` at Stage 10+, so skipping stalls (`hunter`) beats buying upgrades (`planner`) by 4.6–7.9 s on Stages 10, 25, and 50.

9. **Timer subtracts unclamped `delta / 1000` while hero movement clamps `dt <= 50ms`**
   - **Where:** `games/chrono-rush/src/PlayScene.ts:1176-1178`
   - **Impact:** On lag spikes or frame drops > 50 ms (e.g. background tab or low-end phone), the clock drains at full real-time speed while hero motion/attacks cap at 50 ms/frame, penalizing players on slower hardware.

### Low Severity

10. **Pause does not pause `this.time` delayed fireball volleys or tweens** (`PlayScene.ts:1872-1900, 2365-2370`): pausing during a multi-shot boss volley still spawns the delayed 2nd orb 200–280 ms later while paused.
11. **Portrait Boss Victory shockwave draws off-screen** (`PlayScene.ts:2547-2554`): uses unscaled `ARENA_BOSS_X = 1040` on a 720 px portrait canvas without attaching to `arenaLayer`.
12. **Visual polish nits:** Stage 2 `▼ MERCHANT PATH (2 Stalls)` overlaps slime `HP 20` (`burst-desktop/08-stage2-start.png`, `burst-phone/08-stage2-start.png`); desktop victory `SKIP [SPACE] ▶` overlaps the Boss sprite (`burst-desktop/06-victory-celebration.png`); portrait defeat results tip nearly touches the panel top border and secondary buttons straddle the bottom border (`burst-phone/10-defeat-results.png`); `brokenFields` with `loop: 999` triggers `rawMax > 50` and sets `bossRushUnlocked: true` (`meta.ts:175`); `strings.ts` lines 73/348/526 still say "Demon Prince" / "魔王之子" instead of Rook / 鴉君.

---

## 4. What Was Not Tested

- **Real physical iOS/Android hardware & Safari/Chrome mobile:** Tested in headless Chromium with touch emulation (`hasTouch: true, isMobile: true`, CDP multi-touch) and Metal GPU flags, not on a physical phone.
- **Audio playback quality & music tempo ramp:** Verified zero audio-related console errors, not audible output.
- **Production/portal builds (`crazygames`, `gamedistribution`, `poki`, `site`):** Only `local` build (`dist/local` on port 5180, with `?clean=1` for player-facing checks) was tested; actual third-party ad SDK fills/no-fills were not exercised.
- **`neon-rush-stages` live Revive screen:** The automated 14 s idle wait did not trigger natural death in `neon-rush-stages`; its Revive code path is shared with `dodge-drop` (`GameOverScene.ts`), which was verified pixel-identical to HEAD.
- **Traditional Chinese (`zh-TW`) full layout pass:** String audit covered `zh-TW`, but browser layout screenshots were captured in English (`en`).
- **Stages 6–9, 11–24, 26–49:** Simulation covered Stages 1–5, 10, 25, 50, and Boss Rush waves 1–25 per scope.

---

## 5. Independent Opinion (Separately Marked)

### Does it feel like a demo? — **Score: 6.5 / 10** *(1 = bare prototype/demo, 10 = polished commercial release)*
**Blunt assessment:** The **first three minutes no longer feel like a dead-end demo.** Removing the Stage 1 credits roll, showing the 4-world roadmap right on the unified results card, letting the player afford their first Camp talent immediately, and dropping them into a visibly different Stage 2 ice world (`Frost Chronicle`) in 2.6 seconds makes a massive difference — it immediately communicates "there is a real multi-world RPG campaign here."

What **still makes parts of it feel unfinished / prototype-grade:**
- **Mobile Camp (`compactCamp.ts`)** looks like a debug menu slapped on for small screens — uniform unlabeled boxes (`Time Siphon 0/8`) with zero descriptions, `RUSH AGAIN! [R]` on a phone, and `HERO: CLEAR LV 50`. Any store reviewer tapping Camp on a phone will spot that in 3 seconds.
- **Phone landscape Boss Arena** puts `JUMP` right on top of the Boss, and **desktop Camp Armory** lets text bleed across neighboring cards and collide with buttons.
- **The Boss Arena itself** is still a flat 1D horizontal lane where you dash right, bounce back, jump a fireball, and repeat. It works and feels punchy for 3 minutes, though visual variety is carried mostly by palette/sprite swaps.

### How close to Half-Minute Hero is it now? — **Score: 5.5 / 10 similarity** *(1 = completely different game, 10 = clone)*
- **What genuinely differs now (the Round 1 pivot works!):**
  - **Time-as-currency** is a real, tangible mechanical split from Half-Minute Hero. Instead of farming gold and resetting the clock at a Goddess statue, you *spend your remaining seconds* at an open-world stall while the timer keeps draining, and banked seconds convert directly into permanent Camp crystals. Every purchase is a live risk/reward bet ("spend 4 s to sharpen, or keep those 4 s as +4 crystals and risk a longer boss fight?").
  - **Non-blocking live stall** instead of entering a paused town screen keeps the pace frantic and arcade-like.
  - **Side-scrolling jump-and-dash Boss Arena** (with combo multiplier and projectiles) plays nothing like Half-Minute Hero's auto-bump boss fights.
  - **One-time monster time drops** stop degenerate grinding loops and push forward momentum.
  - **Original naming** (Vesper, Rook, Oakvale Frontier) removes the blatant parody references.
- **What remains the same as Half-Minute Hero:**
  - The macro fantasy loop is still unmistakably in the same lineage: **20-second frantic overworld sprint → level up by bumping monsters → hit villages along the road → storm the Demon Castle at the right edge → defeat the Dark Overlord before 0.0 s**, complete with a divine time-rewind figure (`VESPER (+10s)`), rapid LV-up fanfare, and 16-bit top-down overworld framing.
  - On late stages (10, 25, 50), because skipping stalls actually saves time over buying polish, the new time-currency trade-off weakens and the run regresses closer to a straight sprint-to-boss. Fixing Stage 10–50 stall value (so buying at stalls stays a genuine decision all the way to Stage 50) will push Chrono Rush even further into its own identity.
