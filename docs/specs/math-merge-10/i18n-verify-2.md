FAIL

All three `dist/m10/fix.md` wording fixes, unchanged-copy checks, and trophy overflow checks at `360x640`, `390x844`, and `844x390` passed. However, visual inspection of the English Adventure trophies modal revealed a real layout/text defect on every row where the description and relic-unlock line run together with no space (`KingUnlocks`, `QueenUnlocks`, `timeUnlocks`, `winUnlocks`, `battleUnlocks`), plus `1234 games` omits comma formatting in English while `250,000 points` and `1,000+` include it.

## What was checked

### 1. Three `dist/m10/fix.md` fixes
- Read `workspace/src/i18n/en.ts`, `workspace/src/i18n/zh-TW.ts`, `workspace/src/scoring.ts`, `workspace/src/trophies.ts`, `workspace/src/game.ts`, `workspace/tests/unit/adventure/relics.test.ts`, and inspected the built `workspace/dist/assets/index-D5gX7j7A.js`.
- **Fix 1 (`complementCharmDesc`)**: Verified `en.ts:34` is `"New tiles have at least a 30% chance to help make a pair, even with plenty of open spaces"`, matching `COMPLEMENT_BIAS` + `complementCharm`'s `baseProbability: 0.3` in `src/grid.ts` and pinned by the new unit test in `workspace/tests/unit/adventure/relics.test.ts:84-90`. Confirmed present in `workspace/dist` and old `"even with few open spaces"` string is gone.
- **Fix 2 (trophy names & English comma formatting)**:
  - Verified `en.ts` has `"100-Point"`, `"300-Point"`, `"500-Point"`, `"1,000-Point"`, `"First {label} Game"`, `"{label} Regular"`, `"{label} Habit"` (no `"Streak"`), `"{label} Master"`.
  - Verified `"1,000-Point Journey"`, `"10,000-Point Trail"`, `"50,000-Point Expert"`, `"200,000-Point Legend"`.
  - Verified `"First {n}s"`, `"Cluster of {n}s"`, `"Flood of {n}s"`, `"Master of {n}s"`.
  - Verified `formatScore` (`workspace/src/scoring.ts`) adds `"en-US"` comma grouping for English scores (`Best: 1,250`, `1,000+ in one game`, `Reach 1,000 points ...`, `250,000 points 🔄`, `+50,000 points`) while keeping Chinese formatting exact (`最高分：1250`, `單場 ≥1000 分`, `250,000 分 🔄`, `+50,000 分`).
- **Fix 3 (`comboGoal`)**: Verified `en.ts:29` is `"Best: ×{n} / Goal: ×{goal}"` and rendered in `workspace/dist`.
- **No unintended edits**: Diffed `en.ts`, `zh-TW.ts`, `scoring.ts`, `trophies.ts`, and `game.ts`. `zh-TW.ts` is completely unchanged from the previous round; no other English strings changed wrongly.

### 2. Trophy row overflow check (`dist/m10/verify/recheck.mjs` against `workspace/dist`)
- Served `workspace/dist` at `/merge10/` and tested both `en` and `zh-TW` across `360x640`, `390x844`, and `844x390` with a seeded save (`bestScore: 1250`, `playCount: 1234`, `totalScore: 250000`, `maxCombo: 5`, all `play_*` and `score_total_*` tiers unlocked so beyond-diamond rows render, plus 3 unlocked and 3 locked adventure trophies).
- **26/26 automated checks passed**: zero page horizontal overflow, zero modal card horizontal overflow (`scrollWidth === clientWidth` on all 6 viewport/language combinations for both Career and Adventure trophies), zero `.tm-prog-label`/`.tm-prog-val` overlap, zero `.tm-medals` overflow or child overlap.
- Inspected screenshots (`dist/m10/verify/recheck-{en,zh-TW}-{360x640,844x390}-*.png`) visually: Career trophy rows (including `1234 games 🔄` / `250,000 points 🔄` / `All unlocked ✦` / `Beyond diamond: +50,000 points`) render cleanly with no clipping or overlap at `360x640` and `844x390`.

## Findings

### 1. [Medium] English Adventure trophy description and relic unlock line are glued together without whitespace
- **Location**: `workspace/index.html:571` and `workspace/src/adventure/view.ts:546`
- **Problem**: Adventure trophy items render two adjacent `<small>` elements (`<small>${trophy.description}</small><small>${t("relicUnlock", ...)}</small>`), but `.tm-single-body small` has default `display: inline`. In English, every single Adventure trophy row runs the last word of the description directly into `"Unlocks"` with no space or line break (visible in `dist/m10/verify/recheck-en-360x640-adv-trophies.png`):
  - `Defeat the Triangle Tree KingUnlocks relic: 🌳 Forest Heart`
  - `Defeat the Hexagon Ice QueenUnlocks relic: 🔷 Ice Prism`
  - `Defeat the Zero Lord for the first timeUnlocks relic: 👁️ Void Eye`
  - `Trigger Surge 3 times in one battle and winUnlocks relic: 🔌 Surge Conduit`
  - `Clear 3 or more pairs in one move and win the battleUnlocks relic: 🔨 Inlaid Hammer`
  - `Break 6 stones in one battle and winUnlocks relic: 🌋 Magma Core`
- **Fix**: Add `display: block;` to `.tm-single-body small` in `workspace/index.html:571` (so each `<small>` renders on its own line in both languages):
  ```css
  .tm-single-body small { color: #6b7280; font-size: 10px; display: block; }
  ```

### 2. [Low] `playCount` (`1234 games`) is not comma-formatted in English beyond-diamond rows
- **Location**: `workspace/src/trophies.ts:352-353`
- **Problem**: With `playCount = 1234`, English displays `1234 games 🔄` directly above `250,000 points 🔄` (and `Beyond diamond: +1000 games` at `playCount >= 1500` would also omit the comma).
- **Fix**: Pass `formatScore(gs.playCount)` and `formatScore(gs.playCount - 500)` in `workspace/src/trophies.ts:352-353` (which leaves `zh-TW` unchanged as `1234 局 🔄`).
