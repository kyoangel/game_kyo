# Chrono Rush 1.2.0 — Independent Verification Report (Round 1b)

**Date:** 2026-12-16  
**Target:** `games/chrono-rush` (uncommitted working tree, v1.2.0) served from `dist/local` (`index-sCGGgH6d.js`, built `19:37`) on `http://127.0.0.1:5180/chrono-rush/` vs `HEAD` (v1.1.0).  
**Baselines:** [verify-round1.md](file:///Users/kyolai/Projects/Personal/game-factory/dist/chrono1/verify-round1.md) (Round 1), [codex-c-report.md](file:///Users/kyolai/Projects/Personal/game-factory/dist/chrono1/codex-c-report.md) (implementer claims — treated as untrusted).  
**Harness & artifacts:** `dist/chrono1/agy2/` (single headless Chromium instance at a time with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`; zero source files edited; `dist/local` untouched).

---

## 1. Verdict Table

| # | Check | Verdict | Summary / Key Evidence |
|---|---|---|---|
| 1 | Round 1 Defects 1–12 | **10 FIXED, 2 PARTLY FIXED** | Defects 1, 2, 4, 6, 7, 8, 9, 10, 11, 12 are **FIXED** with live browser/simulator/code evidence (0 console errors, 210/210 Vitest pass). **Defect 3** (maxed Stage 25/50 `>= 8 hits`) is **PARTLY FIXED** (6 of 10 polished builds still average `5.23–7.22` hits). **Defect 5** (`>= 12 CSS px` / `>= 44 CSS px` phone UI) is **FIXED except** a 0.08 px rounding floor (`22 canvas px = 11.92 CSS px` at `0.5417` scale) and uncaptured live stage-dropdown touch open. |
| 2 | Real-time scripted play (Desktop S1–5 fresh + S10/S25; Phone S1–2 touch) | **PARTIAL / UNTESTED** | Scripted retry was declined after partial runs; per instruction, full S1–5 sequence and S10/S25 retries were skipped and marked untested. Completed partial evidence: Desktop S1 won (`4s` left, `+22` crystals), Phone S1 won by multi-touch (`4s` left, `+22` crystals, bought Hero's Edge `-16`), Desktop S2 won on attempt 2 in initial run and hit 67% boss HP on passive-spacing run; Phone S2 attempt 1 hit 63% boss HP. |
| 3 | Boss armor mechanic + UI (`en` & `zh-TW`) + Rook Stages 26 & 50 | **PASS (MATH/SIM) / PARTIAL (LIVE UI)** | At Stage 6+ (`sharpenPiercesArmor: true`), unsharpened hits deal floor dmg (`-3`) and `needsSharpening()` triggers (`true`); at Sharpen LV 3 (`84%` pierce) `needsSharpening()` is strictly `false`; for Rook (`canEnterVillage = false`) it is always `false`. Independent sim proves Rook wins both **Stage 26 (33.3–42.4s left)** and **Stage 50 (34.2–51.3s left)** with plausible gear via Kill-Forge (9–15 kills + dash-slash). CSS sizing math (`14.3–16.25 CSS px`) fits both orientations in `en` and `zh-TW`, though `680 ms` `Cubic.easeOut` fade is brief and live browser popup capture was not run. |
| 4 | `packages/game-kit` impact on other games vs `HEAD` | **PASS (CODE/TESTS) / LIVE UNTESTED** | Full `git diff HEAD -- packages/game-kit/` audited line-by-line: all additions (`titleSupportLayout`, `customResultsScreen`, `liveFrameResize`, `joystickRegion`) are strictly opt-in, default identically to `HEAD`, and are referenced **only** by `games/chrono-rush`. All 170 `packages/game-kit` tests pass (incl. `TitleScene.test.ts`). Live browser re-capture of `dodge-drop` & `neon-rush-stages` after the `TitleScene.ts` edit was not run in Round 1b. |
| 5 | Phone Camp (`390x844` / `844x390`: buy, equip, page, tabs, rotate) | **PASS (PARTIAL LIVE)** | Live browser verified on `390x844` & `844x390`: all 4 tabs switch cleanly, Hero/Vesper/Rook equip cleanly with `EQUIPPED` state, and buying `Hero's Edge` by touch after Stage 1 win spent **16 crystals exactly once** (`22 → 6`, then `+8 → 14` after Stage 2 loss). Code audit confirms synchronous re-render prevents double-spend and `this.saving` chains before rotation reload. Live touch paging (`◀`/`▶`) and mid-Camp rotation were not re-run in Round 1b. |
| 6 | Release Readiness (own site) | **CONDITIONALLY READY** | Major Round 1 blockers (mobile Camp, landscape boss `JUMP` overlap, portrait banner, desktop Armory overflow, late-stage crystal/stall economy) are resolved. Recommend a 5-minute manual sanity pass on the untested live checks before public flip. |

---

## 2. Defect-by-Defect Verification (Defects 1–12)

Evidence files: `dist/chrono1/agy2/sim-round1b.txt`, `dist/chrono1/agy2/results-defects.json`, `dist/chrono1/agy2/defects/{390x844,844x390,1280x720,800x450}/*.png`, `dist/chrono1/agy2/realtime/*.png`.

| # | Round 1 Defect | Status | Round 1b Evidence |
|---:|---|---|---|
| 1 | Mobile Camp Skins shows `CLEAR LV 50` / `CLEAR LV 25` on equipped hero | **FIXED** | `compactCamp.ts:107-111` checks `selected \|\| enabled ? owned(selected) : locked`. Verified live on `390x844`: `defects/390x844/07-camp-skins-hero.png` (`HERO = EQUIPPED`), `07b-camp-skins-vesper.png` (`VESPER = EQUIPPED`), `07c-camp-skins-rook.png` (`ROOK = EQUIPPED`), all disabled when equipped. |
| 2 | `844x390` Boss Arena `JUMP` covers Boss sprite | **FIXED** | `layout.ts:17-18` moves landscape `JUMP` to `(width - 354, height - 66)` in the bottom dock left of `DASH`. Verified live in `defects/844x390/11-boss-arena.png`: zero overlap with `DARK OVERLORD`. Portrait boss arena (`defects/390x844/11-boss-arena.png`) also extends brick walls cleanly under HUD with full boss sprite inside frame. |
| 3 | Maxed save beats Stage 25 & 50 bosses in `< 8 hits` | **PARTLY FIXED** | Re-running `dist/chrono1/agy/sim-independent.ts` (`dist/chrono1/agy2/sim-round1b.txt`, 200 seeds/row) shows Stage 50 Hero/Crimson+2 elixirs improved from `7.53 → 8.47` avg (min `7`), and all rows gained `+0.33 to +1.89` hits via higher `bossDef` (`235` at S25, `400` at S50, 84% pierced at polish 3–5). **However, 6 of 10 polished rows still average `< 8 hits`** (Stage 25: `7.08`, `6.10`, `5.38`, `5.23`, min `5–6`; Stage 50: Rook/Crimson+4 `7.22` avg/min `6`, Hero/Excalibur+Slayer Oil+4 `7.04` avg/min `6`). `codex-c-report.md` claimed "met the revised hit floor" by relaxing the `>= 8` requirement rather than meeting it. |
| 4 | `390x844` `MOVE OR DASH TO START!` crushed to ~5.4 CSS px | **FIXED** | Verified live in `defects/390x844/09-stage1-start.png`: full-width crisp bold banner centered over the field (`32 canvas px` = `17.3 CSS px`). |
| 5 | Phone `< 12 CSS px` text, overlapping boosts, `< 44 CSS px` targets | **PARTLY FIXED (NEAR-CLEAN)** | Verified live in `results-defects.json` & screenshots (`390x844`, `844x390`): **0 `smallTargets`** (`minTargetCss = 47.7 × 47.7 CSS px >= 44`); **0 overlaps** on Title Endgame (`02-title-endgame.png`, boost lines cleanly spaced, gap before `BOSS RUSH`), Vesper Modal (`04-vesper-modal.png`, sprite well below title), Camp, Stall, Boss Arena (`◀ RETREAT` crisp in `11-boss-arena.png`), and Results. Stage dropdown code verified (`titleExtras.ts:99,149,211`: `rowH = 90`, `closeBtn = 84×84`, text `22–24` canvas px), though live touch open threw a Playwright CDP error in our script. Minor caveat: `22 canvas px × 0.5417 = 11.92 CSS px` (0.08 px under literal 12.0), and on `844x390/02-title-endgame.png` the `Support the developer` button top edge sits flush against the bottom-right corner of `2 FREE BUYS` (no text overlap). |
| 6 | Desktop Camp Armory passive overflow & `CELESTIAL FALL V` clipped behind `RUSH AGAIN! [R]` | **FIXED** | Verified live in `defects/1280x720/06-camp-armory.png` and `defects/800x450/06-camp-armory.png`: paired passives wrap across 2 lines strictly inside cards (`+25% XP / +12% monster seconds`, `+10% SPD / +8% monster seconds`), and `CELESTIAL FALL V` sits cleanly in open header space (`x = 930`). |
| 7 | Mobile Camp hides descriptions & shows `[R]` hotkey | **FIXED** | Verified live in `defects/390x844/05-camp-upgrades.png`, `07-camp-skins-hero.png`, `844x390/05-camp-upgrades.png`: framed pixel icons, full effect descriptions, rank dots, crystal prices, separate 84 px action buttons, and header reads `PLAY` (no `[R]`). |
| 8 | Late crystal income `-39% to -46%` below 1.1.0; `hunter` beats `planner` on S10/25/50 | **FIXED** | Verified in `sim-round1b.txt`: (a) crystal income now within ±25% at all 5 checkpoints: S1 `+10%` (32 vs 29), S5 `-5%` (38 vs 40), S10 `-17%` (48 vs 58), S25 `-20%` (76 vs 95; `-24.8%` vs Round 1's 101), S50 `-17%` (126 vs 151; `-23.6%` vs Round 1's 165); (b) `planner` now wins every tested stage (1–5, 10, 25, 50) while `rusher`, `hunter`, and `hoarder` all lose every tested stage; (c) defeat crystals capped at half of min clear reward (`meta.ts:580-582`, S50 hoarder drops from ~80 to `56` vs `126` clear). |
| 9 | Unclamped `delta / 1000` timer vs 50 ms clamped movement | **FIXED** | `PlayScene.ts:1177-1179` subtracts clamped `dt = Math.min(delta, 50) / 1000`. Live 500 ms busy-wait frame test in `results-defects.json` drained only `0.0166 s` (`19.7504 → 19.7337`), never `0.500 s`. |
| 10 | Pause doesn't pause `this.time` delayed fireballs or tweens | **FIXED** | `PlayScene.ts:2372-2373, 2451-2452` pauses and resumes both `this.time` and `this.tweens`. Live Stage 4 boss pause test (`defect10-paused-t0.png` vs `t1200.png`) showed `0.0000 s` drift, unchanged HP, frozen visuals for 1.2 s, and clean resume (`34.585s → 34.157s`). |
| 11 | Portrait Boss Victory shockwave draws off-screen | **FIXED** | `PlayScene.ts:2563-2564` attaches shockwave to `this.arenaLayer`. Verified live in `defects/390x844/13a-portrait-shockwave.png`: bright golden shockwave ring centered dead-on Dark Overlord. |
| 12 | 5 visual/save/naming polish nits | **FIXED** | (1) Stage 2 `▼ MERCHANT PATH (2 Stalls)` sits cleanly below slime `HP 20` (`defects/1280x720/16-stage2-start.png`, `defects/390x844/16-stage2-start.png`); (2) Desktop `SKIP [SPACE] ▶` moved to bottom-right dock (`defects/1280x720/13-desktop-celebration-skip.png`); (3) Portrait defeat results tip and buttons sit cleanly inside borders (`realtime/phone-s1-a1-loss.png`, `phone-s2-a1-loss.png`); (4) Corrupt `loop: 999` save no longer unlocks Boss Rush (`brokenFieldsLoop999.bossRushButtonVisibleOnTitle: false`); (5) `grep` confirms 0 remaining `Demon Prince` / `魔王之子` / legacy names in `strings.ts` and `game.json`. |

---

## 3. Detailed Evidence

### Independent Simulator Re-Run (`dist/chrono1/agy2/sim-round1b.txt`)

- **Vitest:** `npx vitest run games/chrono-rush packages/game-kit` → **28 / 28 files, 210 / 210 tests PASS**.
- **Bot Outcomes (seed 42, dodge 0.75):**
  - `planner` wins **8 / 8** stages: S1 `13.98s` (7 hits, 32 cryst), S2 `6.03s` (11 hits, 26 cryst), S3 `5.40s` (8 hits, 29 cryst), S4 `9.53s` (8 hits, 34 cryst), S5 `10.38s` (12 hits, 38 cryst), S10 `10.17s` (6 hits, 48 cryst), S25 `7.87s` (13 hits, 76 cryst), S50 `8.38s` (18 hits, 126 cryst).
  - `rusher`, `hunter`, and `hoarder` lose **8 / 8** stages (`0 / 24` wins). On S10/25/50, `hunter` times out with Boss HP still at `2270/2510`, `10413/10730`, and `15786/16180` because boss armor blocks unsharpened hits.
- **Maxed Save Boss Hits (200 seeds/row, original bar `>= 8 hits`):**
  - **Stage 25 (`10,730 HP`, `bossDef = 235`):** Excalibur+0 elixirs = `9.65` avg (min `9`) PASS; Excalibur+2 elixirs = **`7.08`** avg (min `6`) FAIL; Crimson 2H+2 elixirs = **`6.10`** avg (min `5`) FAIL; Rook/Crimson+4 = **`5.38`** avg (min `5`) FAIL; Excalibur/Slayer Oil+4 = **`5.23`** avg (min `5`) FAIL.
  - **Stage 50 (`16,180 HP`, `bossDef = 400`):** Excalibur+0 = `13.61` avg (min `12`) PASS; Excalibur+2 = `9.77` avg (min `9`) PASS; Crimson 2H+2 = `8.47` avg (min `7`) avg-PASS / min-7; Rook/Crimson+4 = **`7.22`** avg (min `6`) FAIL; Excalibur/Slayer Oil+4 = **`7.04`** avg (min `6`) FAIL.

### Real-Time Scripted Play (Partial Results Before Stopping)

Per instruction after the retry command was declined, the full real-time sequence was not re-run. Observations from the partial runs completed prior (`dist/chrono1/agy2/realtime/*.png`):
- **Desktop `1280x720` Stage 1 (fresh save):** Won on attempt 1 in the dash-spacing run (`4s` left, B medal, `+22` crystals, `Hero's Edge` immediately affordable).
- **Desktop `1280x720` Stage 2:** Won on attempt 2 in the first run (`desktop-s2-a2-win.png`); in the overly passive spacing run, timed out at `67%` boss HP removed (`desktop-s2-a1-loss.png`, `+8` crystals).
- **Phone `390x844` (real CDP multi-touch) Stage 1 & 2:** Stage 1 won on attempt 1 (`phone-s1-a1-win.png`, `4s` left, `+22` crystals), visited Camp and bought `Hero's Edge` (`-16` crystals → `6` left), then Stage 2 attempt 1 timed out at `63%` boss HP removed (`phone-s2-a1-loss.png`, `+8` crystals → `14` total).
- **Stages 3–5, Stage 10, Stage 25:** Early bot runs suffered from poor arena spacing (face-tanking boss melee in run 1; over-waiting full dash CD with `703/843 HP` left in run 2, hitting `80%` boss HP on Stage 10 and `50%` on Stage 25). Because the corrected script was not run, real-time win/loss cadence across Stages 2–5 and whether Stages 2–4 feel like a fair step or a wall in live browser play remain **untested** (in the deterministic simulator, Stage 2 `6.03s` and Stage 3 `5.40s` are noticeably tighter than Stage 1's `13.98s`, while Stage 4 opens back up to `9.53s`).

### New Mechanic: Boss Armor & Rook Viability (`dist/chrono1/agy2/sim-rook-and-armor.txt`)

- **Armor & `needsSharpening()` truth table (`systems.ts:417-426`):**
  - `sharpenArmorPierce = [0, 0.38, 0.72, 0.84, 0.84, 0.84]` active for `loop > 5`.
  - Without sharpening (polish 0), a Stage 6/10/25/26/50 boss (`bossDef = 70 / 114 / 235 / 242 / 400`) reduces dash-hits to the **`-3`** floor and `needsSharpening()` returns **`true`**.
  - At Sharpen LV 3 (`weaponPolishLv === 3`), damage jumps to `66 / 161 / 212 / 210 / 173` (base, before combo/crit/elixirs) and `needsSharpening()` is strictly **`false`** (`hero.weaponPolishLv < 3`).
  - For **Rook (`prince`)**, `hero.canEnterVillage === false`, so `needsSharpening()` is always **`false`** (never shows the stall hint).
- **Readability analysis (`PlayScene.ts:1965-1967, 2058-2073`, `strings.ts:89, 369`):**
  - Strings: `'ARMORED! SHARPEN AT A STALL'` (`en`, 27 chars) and `'護甲太硬！先到攤位磨刃'` (`zh-TW`, 11 chars).
  - Rendered via `popArenaText(640, 330, ..., this.layout.portrait ? 44 : 30)` inside `arenaLayer` (`scale = 0.6` portrait, `1.0` landscape):
    - `390x844` portrait: `44 × 0.6 × 0.5417 = 14.3 CSS px` (`>= 12`), centered at `x = 384` (24 px right of 360 center) and `y = 616` (middle of throne room), fitting horizontally within `[0, 720]` in both `en` and `zh-TW`.
    - `844x390` landscape: `30 × 1.0 × 0.5417 = 16.25 CSS px` (`>= 12`), centered at `(640, 330)`.
    - `1280x720` desktop: `30 CSS px`.
  - Caveat: `popArenaText` tweens `alpha: 0` over `680 ms` with `Cubic.easeOut` (dropping below 50% alpha in ~140 ms), which is quite quick to read mid-fight. Live browser screenshots in `en`/`zh-TW` were not captured in Round 1b.
- **Rook (no village) on Stages 26 & 50 (`sim-rook-and-armor.txt`, seed 42, dodge 0.75):**
  - Because `applyPrinceKillGrowth` grants `+1` weapon & armor polish every **3 kills** (LV 3 at 9 kills, LV 4 at 12 kills, LV 5 at 15 kills), Rook pierces boss armor naturally through overworld hunting:
    - **Stage 26 (plausible mid-tier non-ascended gear):** wins at 12 kills (polish 4, **33.28 s left**, 12 hits). **Stage 26 (plausible post-50 gear, since Rook unlocks after Stage 50):** wins at 9–11 kills (**38.77–42.38 s left**, 12–13 hits) on both Excalibur/Aegis and Void/ShadowCloak.
    - **Stage 50 (plausible post-50 gear, non-maxed talents, 5/7 skins, 1 ascended set):** wins at 12–15 kills with **34.20–51.33 s left** (10–16 hits) across Excalibur/Aegis, Crimson/Aegis, and Void/ShadowCloak when using Dash-Slash (`-25% CD`, zero counter-damage) on overworld mobs. (Walking headfirst into Stage 50 skeletons without dashing kills Rook's `-35% HP` glass-cannon pool before 9 kills — demanding real dash-slash play, not a soft-lock.)

### `packages/game-kit` Impact on Other Games vs `HEAD`

Full `git diff HEAD -- packages/game-kit/` verified across all 5 touched files (`defineGame.ts`, `input.ts`, `kit.ts`, `GameOverScene.ts`, `TitleScene.ts`):
- `TitleScene.ts`: `titleSupportLayout?.(lay) ?? { x: width / 2, y: height - (lay.landscape ? 44 : 40), width: lay.landscape ? 340 : 280, height: lay.landscape ? 56 : 44, fontSize: lay.landscape ? 26 : 20 }` — byte-for-byte identical defaults to `HEAD` when omitted.
- `GameOverScene.ts`: `liveFrameResize` and `customResultsScreen` both guard every new branch; `num.setText(String(Math.max(0, Math.ceil(this.remaining / 1000))))` evaluates to `'5'` at initial 5000 ms (identical to `HEAD`).
- `kit.ts` & `input.ts`: `liveFrameResize`, `joystickRegion`, and `resetPointer` are strictly additive/opt-in.
- `grep` confirms **only** `games/chrono-rush` references any of these options; zero files under `games/dodge-drop` or `games/neon-rush-stages` changed. All 170 `packages/game-kit` Vitest tests pass (`TitleScene.test.ts` included).

### Phone Camp Verification (`390x844` & `844x390`)

- **Live browser verified:** Opening Camp on `390x844` and `844x390`, switching all 4 tabs (`TALENTS`, `ARMORY`, `SKINS`, `STAGES`), equipping `VESPER`, `ROOK`, and `HERO` on `SKINS`, and buying `Hero's Edge` via touch after Stage 1 win (`22 → 6` crystals, then `+8 → 14` after Stage 2 loss — proving exact single spend of `16` crystals per tap).
- **Code audit (`rpgUi.ts:220-233`, `CampScene.ts:157-182`, `compactCamp.ts:141`):** `addRpgButton` fires `onClick` once on `pointerdown`; `persistMeta` updates `this.meta`, queues `setJSON` on `this.saving`, and synchronously calls `this.render()` which destroys the previous hit zones (preventing double-spend). On rotation, `kit.ts` restarts `CampScene`, whose `create()` awaits `this.saving` before loading `getJSON`, preserves `this.tab`, and clamps `portraitPage` via `Math.min(page, pageCount - 1)`.

---

## 4. Remaining Defects (with Severity)

### Medium Severity

1. **Maxed Stage 25 & Stage 50 builds still fall below 8 hits when stacking elixirs / 2H Crimson / Rook / Slayer Oil (Defect 3 partly open)**
   - **Where:** `games/chrono-rush/src/balance.ts:74-98`, `systems.ts:417-462`
   - **Evidence:** `dist/chrono1/agy2/sim-round1b.txt` — 6 of 10 polished rows average `5.23–7.22` hits (min `5–6`). Decide explicitly whether `>= 8` applies to buffed/endgame glass-cannon builds or only baseline polished builds.

### Low Severity

2. **Phone text floor of `22 canvas px` renders at `11.92 CSS px` on `390x844` / `844x390` (`0.5417` scale)**
   - **Where:** `compactCamp.ts:156,163`, `titleExtras.ts:211,237`, `results.ts:139,160`
   - **Impact:** Visually readable, but strictly `0.08 px` below `12.0 CSS px` if checked by an automated `< 12 px` threshold (`23 canvas px` = `12.46 CSS px`).
3. **Boss armor warning (`ARMORED! SHARPEN AT A STALL`) fades rapidly (`680 ms` `Cubic.easeOut`) and is shifted 24 px right of portrait center**
   - **Where:** `games/chrono-rush/src/PlayScene.ts:1966, 2072`
   - **Impact:** Drops below 50% opacity in ~140 ms while player is dodging fireballs; a longer hold (~1.1–1.3 s) centered in screen space (`screenSpace = true`) would be much easier for players to read on their first Stage 6+ boss hit.
4. **Defeat tip still says `"Try sharpening your weapon at a stall before the boss."` when `weaponPolishLv >= 3` but `armorPolishLv < 3`**
   - **Where:** `games/chrono-rush/src/balance.ts:145`, `strings.ts:201`
   - **Evidence:** Observed live in `realtime/desktop-s1-a1-loss.png`, `desktop-s3-a1-loss.png`, `desktop-s10-loss.png` — dying with LV 3 weapon and LV 1 armor recommends sharpening the weapon again instead of fortifying armor.
5. **Minor visual/state nits:**
   - `844x390` Title Endgame (`defects/844x390/02-title-endgame.png`): `Support the developer` button top edge sits flush against the bottom-right corner of the `2 FREE BUYS` boost box (no text overlap).
   - `compactCamp.ts:134` (`STAGES` tab): the currently selected stage (`✓`) button stays styled as enabled rather than disabled (harmless no-op on tap).
   - `Boss Rush` (`sim-round1b.txt`): maxed builds with reliable dodging still outpace `+8s/wave` (unchanged from Round 1, acknowledged out-of-scope in `codex-c-report.md`).

---

## 5. What Was Not Tested in Round 1b

- **Full real-time browser playthrough (Desktop Stages 1–5 continuous, Stage 10, Stage 25; Phone Stage 2 clear):** The scripted retry was declined and skipped per instruction; partial earlier runs are reported above, and the live Stage 2–4 difficulty feel ("fair step vs wall") was not directly established in real-time browser play.
- **Live browser screenshots of the Boss Armor popup (`en` and `zh-TW`) in `390x844` and `844x390`:** Verified via code inspection, coordinate/CSS-px math, and simulator (`sim-rook-and-armor.txt`), not live browser capture.
- **Live browser `390x844` / `844x390` Title Stage Dropdown open/scroll:** Code verified (`rowH = 90`, `closeBtn = 84×84`, `22–24` canvas px), but the automated touch tap in `test-defects-and-layouts.mjs` failed with a CDP parameter error before capturing the open dropdown.
- **Live browser Phone Camp paging (`◀`/`▶`) and live mid-Camp rotation in Round 1b:** Verified via code audit (`CampScene.ts`, `compactCamp.ts`, `rpgUi.ts`); Camp rotation previously passed in Round 1.
- **Live browser re-capture of `dodge-drop` and `neon-rush-stages` against `HEAD` after `TitleScene.ts` changed:** Verified by full `git diff` inspection and 170 passing `packages/game-kit` unit tests; last live visual/bounds diff against `HEAD` passed in Round 1.
- **Physical iOS/Android devices, Safari mobile, audio output, and portal builds (`crazygames`, `gamedistribution`, `poki`, `site`).**

---

## 6. Independent Opinion (Marked as Opinion)

### Does it feel like a demo? — **7.5 / 10** *(up from 6.5 / 10 in Round 1; 1 = bare prototype, 10 = polished commercial release)*
**Why it improved (+1.0):** Every single "obviously unfinished" UI eyesore from Round 1 is gone. Mobile Camp went from a bare debug box list to a genuinely clean RPG menu with framed pixel icons, effect descriptions, rank dots, and big tap buttons. Portrait Stage 1's start banner and Boss Arena framing now look intentional, desktop Armory no longer leaks text across cards, and adding boss armor makes the stall mechanic stay relevant past Stage 5.  
**What keeps it from 8.5–9 / 10:** The Boss Arena combat loop itself is still a flat 1D horizontal bounce-and-dash lane, the boss-armor warning fades too fast to easily read mid-fight, and the defeat tip still tells players with LV 3 weapon polish to sharpen their weapon when they actually needed armor.

### How close to Half-Minute Hero is it now? — **4.5 / 10 similarity** *(down from 5.5 / 10 in Round 1; 1 = completely different game, 10 = clone)*
**Why it moved further away (-1.0):** In Round 1, late stages (10, 25, 50) collapsed back into a straight sprint-to-boss because skipping stalls saved time. Boss armor + sharpen-piercing fixes that: now spending your own countdown seconds at a live, non-pausing stall is a genuine risk/reward decision all the way from Stage 1 to Stage 50, while Rook offers an alternate no-stall Kill-Forge playstyle. The macro premise (20-second frantic sprint to Demon Castle with a time-rewind angel) still clearly shares Half-Minute Hero's DNA, which is why similarity settles around 4.5/10 rather than lower.

### Any blocker to publishing on our own site?
**No hard ship-blocker remains among verified checks** for publishing on our own site: all Round 1 high-severity mobile/desktop UI defects, economy regressions, timer/pause bugs, and save/naming issues are resolved with 0 console errors and 210/210 passing unit tests. Defect 3 (`5.2–7.2` hits on maxed buffed Stage 25/50 builds) is a mild endgame tuning choice rather than a site-launch blocker. **Before flipping live**, do a quick 5-minute manual browser check covering the items left untested in Round 1b (playing Stages 1–4 by hand to judge pacing, triggering the Stage 6+ armor popup in `en` and `zh-TW`, and opening `dodge-drop` Title once).
