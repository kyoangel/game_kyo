# Chrono Blade 1.5.0 · Polish (implementer: Claude, 2026-12-18)

Implemented on top of `a01473a` (1.4.0) in `games/chrono-blade` and `e2e/chrono-blade.spec.ts` only. Nothing in game-kit or other games changed. Not committed.
Audit item 12 (Camp label) already shipped in 1.4.0 as `campPlay`, so it is untouched.

## Changes (files:lines)

1. **zh-TW leftovers (item 5).**
   - `strings.ts:17-24` (en) and `strings.ts:111-118` (zh-TW) add the same 8 keys: `feverLabel`, `hudLevel`, `levelUp`, `levelUpTime`, `fullHp`,
     `forgeGain`, `anvilGain`, `rotatePrompt`.
   - `sim.ts:362-377`: `applyPadUpgrade` now returns `{ ok, gain }` instead of the English `bonusText`.
   - `PlayScene.ts:1935` adds `fmt()` for `{name}` placeholders, used at:
     - `:1178-1179` level-up float
     - `:1296` full heal
     - `:1302` forge and anvil gain
     - `:601` and `:2063` HUD `Lv N`
     - `:621` and `:2069` HUD fever label
   - Sweep: no quoted English player text is left in `src/`. Numeric floats (`+1s`, damage, `-N`) and the gold unit `G` stay as they are.
2. **Shrine label (item 10).** `PlayScene.ts:51` moves the shrine from (1580, 690) to (1560, 830). It is now inside the spawn view, below the top-right HUD.
   The label is at about screen (1200, 102). The cobble path still runs to it, and `e2e/chrono-blade.spec.ts:259,489` uses the new position.
3. **Portrait phones (item 3).**
   - New `rotate.ts` adds a full-screen DOM overlay `#cb-rotate` with a phone outline and the localized text. It shows only when `(pointer: coarse)`
     holds and the device has no hover or has touch points, and `innerHeight > innerWidth`. It updates on resize and orientationchange.
   - The overlay sits above the canvas, so taps never reach the game.
   - `main.ts` installs it after `defineGame` resolves, using the kit's locale.
   - When it appears, it emits `cb:portrait`. PlayScene (`:340-350`, `:371`, `:1940`) then opens the pause menu if a run is live. A blessing draft
     already waits for input, so it is left as is. The player resumes with the menu after rotating back.
4. **Shards (item 7).** `sim.ts:481,484`: kills × 0.75 (was 1.5), timeLeft × 1.0 (was 1.5). `MetaSave` is unchanged.
5. **Version.** `game.json:3` is now 1.5.0.

## First-win shards (bot run, frozen bundle index-B1-KxDZw.js, `verify3.mjs bots v5`)
| bot | kills | Lv | time left | 1.4.0 formula | 1.5.0 (stored in save) | boss fight | picks |
|---|---|---|---|---|---|---|---|
| random | 44 | 7 | 39.2 s | 239 | **187** | 18.8 s | 5 |
| noparry | 44 | 7 | 30.0 s | 226 | **178** | 17.8 s | 4 |

**Flag for the lead:** this is −22% per run, but it does **not** fix item 7. Rank 1 of all five camp upgrades costs 5 × 25 = 125, so the first win
still buys every one of them. The fixed parts of the formula add up to 115 for a Lv7 win: level × 5 = 35, full boss damage = 35, win bonus = 45.
Those parts now dominate. Options, not applied:
- Lower the win bonus from 45 to about 15 and the boss share from 35 to about 20. A first win would then pay about 140–150.
- Or raise the rank-1 upgrade cost from 25 to 40.

## Tests
Red first. The two new sim tests (`sim.test.ts:284,302`) failed before the change: `expected 220 to be 175` and `expected { ok: true, bonusText: '+5 ATK!' } to match object { ok: true, gain: Any<Number> }`.
New e2e tests:
- `e2e/chrono-blade.spec.ts:633` checks a 390x844 touch context in zh-TW. The prompt is visible with 「請將手機轉為橫向遊玩」 and hidden at 844x390. Turning
  back to portrait during a live run shows it again, sets `gameplayPaused` to true, and freezes the clock for 600 ms. The prompt is hidden again in landscape.
- `:669` checks a tall 720x1280 desktop window: no prompt.

These e2e tests were written alongside the code, not before it. Before this change the element did not exist.
```text
$ npx vitest run games/chrono-blade scripts/dictionaries.test.ts   -> Test Files 3 passed (3), Tests 33 passed (33)
$ npm run typecheck                                                  -> exit 0
$ npm run build --workspace @gf-game/chrono-blade                    -> exit 0 (dist/local/assets/index-B1-KxDZw.js)
$ npm run build:local                                                -> exit 0
$ npx playwright test e2e/chrono-blade.spec.ts                       -> 22 passed (1.1m)
$ npx playwright test e2e/chrono-blade.spec.ts e2e/smoke.spec.ts e2e/results.spec.ts --workers=4 -> 35 passed (1.3m)
```
Console errors: none in the bot runs or the screenshot runs.

## Screenshots (`playtest/v5-shots/`, script `playtest/shots5.mjs`)
- **zh-TW floats.** Floats recorded in a run:
  - zh-TW: `攻擊 +5！`, `生命與防禦 +22！`, `生命全滿！`, `升到 4 級！`
  - en: `+5 ATK!`, `+22 HP & DEF!`, `FULL HP!`, `LEVEL 4!`
  - HUD: `Lv 4` / `狂熱`
  - Files: `zh-TW-pad-forge.png`, `zh-TW-pad-anvil.png`, `zh-TW-pad-fountain.png`, `zh-TW-levelup-float.png`, and the same in en.
- **Shrine label on the first screen:** `en-spawn-shrine.png`, `zh-TW-spawn-shrine.png` (時光神殿, top right, clear of the HUD).
- **Portrait prompt:** `en-portrait-prompt.png`, `zh-TW-portrait-prompt.png`. In landscape the overlay has `display: none` (`*-landscape-no-prompt.png`).

## Round 5b: shard economy (still 1.5.0, not committed)

**Changes.**
- `sim.ts:97` sets `UPGRADE_COSTS` to `[40, 75, 120, 180, 260]` (was `[25, 55, 100, 165, 250]`).
- `calculateRunShards` (`sim.ts:483-484`) lowers the boss share from 35 to 20 and the win bonus from 45 to 15.
- Nothing hard-codes a price: CampScene reads `UPGRADE_COSTS[rank]` (`CampScene.ts:177`), strings have no prices, and `sanitizeMeta`
  clamps stored ranks to `MAX_UPGRADE_RANK`, which is still 5. Old saves keep their ranks and shard balance.

**Red first.** `sim.test.ts` fails before the change: `expected 175 to be 130` (shard formula) and `expected [ 25, 55, 100, 165, 250 ] to deeply equal [ 40, 75, 120, 180, 260 ]`.
The new test also checks that 39 shards cannot buy rank 1 and 40 can.

**Checks.** vitest (chrono-blade and dictionaries): 3 files, **34 passed**. typecheck exit 0. Build exit 0 (index-Deg1agcC.js). `build:local` exit 0.
e2e/chrono-blade.spec.ts: **22 passed (1.1m)**.

**First-win shards** (frozen index-Deg1agcC.js, `verify3.mjs bots v5b`, fresh profile, so stored equals earned; console 0 errors):
| bot | kills | Lv | time left | boss fight | 1.4.0 formula | 5b (stored) | rank-1 upgrades it buys |
|---|---|---|---|---|---|---|---|
| random | 44 | 7 | 42.9 s | 17.4 s | 245 | **145** | 3 (120), 25 left |
| noparry | 44 | 7 | 40.2 s | 18.0 s | 241 | **143** | 3 (120), 23 left |
| random | 44 | 7 | 36.2 s | 21.7 s | 235 | **139** | 3 (120), 19 left |
A first win now buys **3 of the 5 rank-1 upgrades** (or rank 1 + rank 2 of one, 115), instead of all five. The fourth costs another 40.
