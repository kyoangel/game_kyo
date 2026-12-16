FAIL

## Verification by point

### 1. Wording (`workspace/src/i18n/en.ts` and `workspace/src/i18n/zh-TW.ts`)
- Read both dictionaries completely (257 keys each) and checked every mechanic/number against `workspace/src/grid.ts`, `workspace/src/powerups.ts`, `workspace/src/adventure/battle.ts`, `workspace/src/adventure/relics.ts`, `workspace/src/adventure/unlocks.ts`, `workspace/src/adventure/viewModel.ts`, `workspace/src/trophies.ts`, and `git diff HEAD -- workspace/`.
- **Real wording defects found in `en.ts`** (detailed under Findings below):
  1. `complementCharmDesc` states the opposite of the actual rule (`"even with few open spaces"` instead of with many / any number of open spaces).
  2. Several career-trophy English names are ungrammatical or overly verbose (`"100 Points Regular"`, `"1,000 Points Master"`, `"Two-Hundred-Thousand-Point Legend"`, `"First of 1"` / `"Flood of 1"`).
  3. `comboGoal` (`"Now ×{n} / Goal ×{goal}"`) describes career best chain as `"Now"` and omits the colons used in all other trophy progress lines.
- **Chinese (`zh-TW.ts`)**: All strings match `git show HEAD:workspace/...` verbatim, except the intentional spec-requested replacements of leftover English (`Score`/`Best`/`Game Over`/`Hammer`/`Shuffle`/`Add One`/`Bomb`/`COMBO`/`Boss` -> `分數`/`最高分`/`遊戲結束`/`敲除`/`洗牌`/`加一`/`炸彈`/`連鎖`/`首領`), new aria-labels (`hpLabel`, `manaLabel`, `unmute`, `spellLabel`, `powerupCount`, `powerupLocked`), `unknownRelic` fallback, and `documentTitle` (`"Math Merge 10｜湊十消消樂"`, matching the site's Chinese title per spec A.4). Only allowed proper nouns/keys remain (`Math Merge 10`, `WASD`, `Game Center`, `Safari`, `App Store`).
- **Plurals**: Verified `*One` variants for `logPairs`, `logRockfall`, `logFreeze`, `logScramble`, `logZero`, `logSurge`, `logSurgeHurt`, `scoreTimes`, `scoreTimesGoal`, `scoreTrophyDesc`, `playGoal`, `playBeyondDetail`, `tipWait`. (`totalGoal` / `totalBeyondDetail` only ever display multiples of 10 since every pair/addOne-on-9 awards 10 points.)

### 2. Hard-coded visible text scan
- Ran a Perl Unicode Han scan across all `workspace/src/**/*.ts` (excluding `src/i18n/zh-TW.ts`) and `workspace/index.html`: **0 matches**.
- Grepped all `textContent`, `innerHTML`, `innerText`, `aria-label`, `title`, `setAttribute`, `document.title`, `fillText`, `strokeText`, `placeholder`, and `alt` usages across `workspace/src/` and `workspace/index.html`.
- All visible text, aria-labels, titles, inline scripts (moved to `workspace/src/host.ts`), modals, cues, toasts, and log lines go through `t(...)` or render purely numeric/symbolic HUD values (`❤ 10/10`, `🔷 0`, `🛡 10`, `×n`, `-${dealt}`, `❄${turns}`). Static `<title>Math Merge 10</title>` in `index.html` is overridden at startup by `localizePage()` while `body[data-localizing]` prevents FOUC.

### 3. Screenshot inspection (`dist/m10/shots/`)
- Opened and visually inspected all 28 screenshots (`{en,zh}-{desktop,phone}-{menu,endless,help,battle,offers,trophies,result}.png`) one by one.
- **Result**: No text overlap, clipping, horizontal overflow, or mixed-language text in any of the 28 screenshots. All 4 spell buttons fit cleanly on phone (`Hammer`, `Add One`, `Bomb`, `Shuffle`), dialogs fit cleanly within viewport width, and `zh` shots contain no leftover English labels. (The `complementCharmDesc` wrong-meaning copy is visibly present in `en-desktop-offers.png` and `en-phone-offers.png`.)

### 4. Interactive browser verification (`dist/m10/verify/play.mjs`)
- Served `workspace/dist` at `/merge10/` on a local ephemeral port (`127.0.0.1`) and drove Chromium via Playwright across:
  - `en-US` and `zh-TW` browser locales at both `1280x720` and `390x844`: checked `<html lang>`, `document.title`, manifest `<link rel="manifest">` (`manifest-en.json` vs `manifest.json`), `body[data-localizing]` cleared, `scrollWidth <= clientWidth`, menu, adventure trophies modal, endless HUD, power-up help modal, career trophies modal, pause dialog, and zero page errors. All passed.
  - Language precedence: `gk:lang=en` over `zh-TW` browser -> `en`; `gk:lang=zh-TW` over `en-US` browser -> `zh-TW`; `?lang=zh-TW` overrides stored `gk:lang=en` and updates `gk:lang`; reload without query keeps `zh-TW`; invalid `?lang=fr` is ignored and falls back to stored `gk:lang`. All passed.
  - Pre-change save (`version: 1` `mathMerge10AdventureRun`, `mathMerge10BestScore=420`, `mathMerge10Stats`, `mathMerge10Trophies`, `mathMerge10AdventureTrophies`): loaded cleanly in English (`▶ Continue adventure | Battle 1/9 · Forest 1/3 · ❤ 9/10`, unlocked `adv_treeKing`, career trophy stats & singular `1 time / Goal: 1` verified).
  - Adventure battle casting all 4 spells in English:
    - Hammer on a stone -> hint `Hammer: Break a tile, a stone, or a 0.`, log `Cast Hammer · Stone broke`.
    - Add One on a `9` -> hint `Add One: Add 1 to a tile. A 9 clears as one pair.`, log `Cast Add One · Add One cleared 1 pair`.
    - Bomb on center tile -> hint `Bomb: Clear a tile and its four neighbors.`, log `Cast Bomb`.
    - Shuffle -> log `Cast Shuffle`.
    - Clicked relic -> `💎 Mana Crystal: Start each battle with 2 extra mana`.
  - Switched same session via `?lang=zh-TW`: adventure save (`▶ 繼續冒險 | 第 1/9 場 · 森林 1/3 · ❤ 9/10`) and best score (`最高分：420`) survived intact with zero page errors.

### 5. `git diff HEAD -- workspace/src` review
- Inspected the full diff of all 14 modified files under `workspace/src/` plus new files (`src/host.ts`, `src/i18n/*`).
- Confirmed no changes to game rules, balance numbers, RNG call order, storage keys (`mathMerge10*`), save version/schema, trophy/relic/enemy/spell IDs, IAP product IDs (`com.kyoangel.mathmerge10.tip.*`), ECPay URL (`https://p.ecpay.com.tw/17369E9`), `window.askParentalGate` contract, or Capacitor-only branching.

### 6. Service worker (`workspace/public/sw.js`)
- Audited `workspace/public/sw.js` (and built `workspace/dist/sw.js`) against `git show HEAD:workspace/public/sw.js` and tested the upgrade + offline lifecycle live in Chromium (`dist/m10/verify/play.mjs`):
  - **v1 -> v2 upgrade**: Served HEAD's `sw.js` + old HTML referencing `/merge10/assets/index-OBSOLETE.js`, created an unrelated same-origin cache `other-game-v1` and `localStorage` entry `mathMerge10BestScore=777`, then switched the server to `workspace/dist` (where `index-OBSOLETE.js` is 404). Navigating to `/merge10/` automatically installed v2, detected the obsolete v1 asset, deleted `math-merge-10-v1` while keeping `other-game-v1` and `localStorage`, refreshed the tab via `client.navigate(client.url)`, and booted the v2 bilingual app without any manual reload or cache clear.
  - **Offline start**: With context set offline after one online visit, both `/merge10/` (English) and `/merge10/?lang=zh-TW` (Traditional Chinese) booted cleanly from `math-merge-10-v2`.
  - **Cache deletion scope**: `keys.filter((key) => key.startsWith("math-merge-10-") && key !== "math-merge-10-v2")` deletes only Math Merge 10 caches and never touches `localStorage`.

### 7. Site (`dist/site`, `site/`, `scripts/`)
- Audited `git diff HEAD -- site/ scripts/ e2e/`, `dist/site/index.html`, and `dist/site/search-index.json`.
- Confirmed `dist/site/` contains zero references to `merge10x` or `pixel-squad` (no cards, no search entries, no leftover directories, and the `strategy` category was removed so no empty category remains: only `Action`, `Casual Simulation`, and `Puzzle`).
- Confirmed `gkLinks` in `dist/site/index.html` now updates all `a.card` elements (including `.card.legacy` for `./merge10/`) to carry `?lang=<lang>`.
- Confirmed `scripts/stage-kymistudio-games.sh` and `scripts/stage-game-analytics.ts` no longer build, copy, or inject analytics for `merge10x` or `pixel-squad`.
- Confirmed `workspace-merge10x/`, `workspace-pixel-squad/`, `.github/`, and `scripts/skeleton.test.ts` are untouched in `git status`.

---

## Findings (ordered by severity)

### 1. [Medium] Wrong rule meaning in `complementCharmDesc` (states the opposite of code behavior)
- **Location**: `workspace/src/i18n/en.ts:34` (compare `workspace/src/grid.ts:294-315` and `workspace/src/adventure/relics.ts:188-190`)
- **Problem**: `complementCharmDesc` reads `"A new tile has a 30% chance to help make a pair, even with few open spaces"`. In the engine, default `COMPLEMENT_BIAS` *already* gives a 50% chance when there are **few** open spaces (`emptyCount < 4`), and 0% otherwise. `complementCharm` sets `baseProbability: 0.3` so the 30% chance applies even when there are **many / plenty of** open spaces (at any board fill level, matching `zh-TW.ts:36`: `"預防層在任何空格數下都有 30% 機率生效"`). Because Pair Charm is a starter relic, English players see this inverted description on the first screen of Adventure mode.
- **Fix**: Update `workspace/src/i18n/en.ts:34` to:
  ```ts
  complementCharmDesc: "A new tile has at least a 30% chance to help make a pair, even with plenty of open spaces",
  ```

### 2. [Low] Ungrammatical and overly verbose English career-trophy names
- **Location**: `workspace/src/i18n/en.ts:139-145, 192-202, 239-245` (and `workspace/src/trophies.ts:144, 334`)
- **Problem**:
  - `score100..score1000` (`"100 Points"`..`"1,000 Points"`) combined with `scoreSilver`/`scoreGold`/`scoreDiamond` produce `"100 Points Regular"`, `"500 Points Streak"`, and `"1,000 Points Master"` (plural `"Points"` used as a noun modifier instead of singular `"-Point"`). Meanwhile `scoreGroup` (`"{n}+ in one game"`) and `scoreTrophyDesc` (`"Reach {score} points {n} times"`) render `"1000"` without a comma, inconsistent with `"1,000 Points"`.
  - `totalDiamond: "Two-Hundred-Thousand-Point Legend"` (33 chars, hyphenated words) is clumsy compared to numeric milestones.
  - `numberBronze..Diamond` (`"First of 1"`, `"Gathering of 1"`, `"Flood of 1"`, `"Master of 1"`) read awkwardly with bare singular digits.
- **Fix**:
  - In `workspace/src/i18n/en.ts:192-202`, use singular hyphenated modifiers: `score100: "100-Point"`, `score300: "300-Point"`, `score500: "500-Point"`, `score1000: "1,000-Point"`, and `scoreBronze: "First {label} Game"` (yielding `"First 100-Point Game"`, `"100-Point Regular"`, `"100-Point Streak"`, `"100-Point Master"`), and format `score.toLocaleString()` in `workspace/src/trophies.ts:144` and `334` (note: check whether `zh-TW` `單場 ≥1000 分` / `得分達到 1000 分` expects no comma before changing `trophies.ts` — if `zh-TW` must stay exact, pass `score` formatted or keep `1,000` in `en` only).
  - In `workspace/src/i18n/en.ts:239-245`, shorten to numeric names: `totalBronze: "1,000-Point Journey"`, `totalSilver: "10,000-Point Trail"`, `totalGold: "50,000-Point Expert"`, `totalDiamond: "200,000-Point Legend"`.
  - In `workspace/src/i18n/en.ts:139-145`, pluralize the digit: `numberBronze: "First {n}s"`, `numberSilver: "Cluster of {n}s"`, `numberGold: "Flood of {n}s"`, `numberDiamond: "Master of {n}s"`.

### 3. [Low] Minor wording/punctuation inconsistency in `comboGoal`
- **Location**: `workspace/src/i18n/en.ts:29`
- **Problem**: `comboGoal: "Now ×{n} / Goal ×{goal}"` labels the career best chain (`gs.maxCombo`) as `"Now"` and omits the colons used by all other trophy progress lines (`Most: {n} / Goal: {goal}`, `{n} games / Goal: {goal}`, etc.).
- **Fix**: Change `workspace/src/i18n/en.ts:29` to `comboGoal: "Best: ×{n} / Goal: ×{goal}",`.

---

## What was not checked
- Did not re-run `npm run test:unit`, `npm run test:e2e`, `npm run build`, `npm run build:ios`, or `npm run build:site` (existing `workspace/dist` and `dist/site` builds were verified directly; kept workspace read-only).
- Did not test `360x640` or `844x390` viewports interactively in Playwright (tested `1280x720` and `390x844` as requested).
- Did not test live Safari iOS "Add to Home Screen" hint or real Capacitor native StoreKit/Game Center runtime (inspected `workspace/src/host.ts` and `workspace/scripts/fix-ios-manifest.mjs` statically).
- Did not run `scripts/stage-kymistudio-games.sh` end-to-end against a deployment directory (audited the script diff statically).
