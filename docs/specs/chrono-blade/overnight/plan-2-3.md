# Chrono Blade rounds 2–3

References are to the current working tree. Bare filenames are under `games/chrono-blade/src/`.

## Round 2 · 1.2.0 · Queued, ranked blessings

- `sim.ts:72,136,341,361,370`: add milestone and rank tables. Return ordered `draftLevels` instead of a boolean. Roll up to three distinct eligible blessings, including owned ranks 1–2 and excluding rank 3. Cap upgrades in the picker and skip an empty draft defensively.
- `PlayScene.ts:195,261,742,1090,1130,1204,1319,1415`: reset the queue on create. Collect all XP for the frame, then open one draft and preserve its original phase. The shrine queues one extra pick once per run. Each selection applies the rank before rolling the next queued hand. Resume the original phase after the last choice.
- `PlayScene.ts:281,1344,1360,1386,1403`: ignore repeated number keydowns. Center decks with fewer than three cards. Use touch instructions and hide number badges on touch. Show each offered rank and its full resulting effect. Consume each selection once before replacing its zones.
- `PlayScene.ts:322,671,688,706,806`: combine the start prompt and device-specific controls in one compact guide above the opening combat area. Fit its longest line and dismiss on first move or dash. Keep the clock and draft pause behavior from round 1.
- `../game.json:3`: bump to `1.2.0`.

**Tuning proposal. Values are rank 1 → 2 → 3.**

| Blessing | Rank effects and edit points |
| --- | --- |
| Whirlwind | Every second non-echo cleave spins 360° at +28% → +38% → +48% range. Keep dash range independent (`PlayScene.ts:880`). |
| Thunder Dash | Three bolts at every rank. Dash cooldown reduction 20% → 25% → 30% (`sim.ts:268`, `PlayScene.ts:818`). |
| Chrono Parry+ | Normal cleaves can reflect at every rank. Each reflected hit gives 68 → 78 → 88 stagger out of 100, versus 45 unblessed (`PlayScene.ts:856,964,1617`). |
| Vampiric Edge | Heal 6% → 8% → 10% max HP on kills and 4% → 5% → 6% on boss melee crits or a successful reflection. Cap healing at max HP (`PlayScene.ts:983,1046,1660`). |
| Twin Echo Slash | One echo at 55% → 65% → 75% cleave damage. Echoes never schedule another echo (`PlayScene.ts:900,918`). |
| Chrono Freeze | Enemy slow stays 35% for 1.6 → 2.0 → 2.4 s. Level-ups add 2 → 3 → 4 s within the 60 s clock cap (`PlayScene.ts:927,1235`, `sim.ts:362`). |

**Strings** (`strings.ts:30–43,109–122`)

- Add `blessingSubTouch` = `Tap a card` / `輕觸卡片選擇祝福` and `blessingRank` = `Rank {rank}` / `第 {rank} 階`.
- Rewrite the six existing `.desc` entries in both languages as templates driven by the same rank values as combat. Keep existing names and keyboard hint.

**Tests and risks**

- `sim.test.ts:107`: test one burst crossing all five levels, no extra pick beyond 10, unique choices across ranks, max-rank exclusion, rank math, and clock clamping. Keep the boss-stagger checks.
- `e2e/chrono-blade.spec.ts:195,345,429`: update the forced-draw fixture for the eligible pool. Verify queued picks plus one shrine pick, one choice per keypress/tap, original phase restoration in both arenas, and reset on restart. Add touch copy and badge checks.
- The earlier modal can interrupt the first fight. Check guide obstruction and run the hunt bot for boss entry, ≥4 picks and ~2 active minutes. Check that stacked healing, stagger and echoes leave the boss time to attack.

## Round 3 · 1.3.0 · Results with deliberate replay

- `main.ts:24`, `../game.json:3`: enable `customResultsScreen: true` and bump to `1.3.0`. Follow `games/chrono-rush/src/main.ts:37` for the flag. The kit returns before installing generic retry listeners (`packages/game-kit/src/scenes/GameOverScene.ts:202,287`).
- `sim.ts:107`, `PlayScene.ts:205,695,719,1705,1832`: add run-local active seconds to `RunSummary`. Accumulate the same active delta as the countdown, excluding pre-input time, pause, draft and hit-stop. Capture the win and freeze simulation at the lethal blow. When preserving the 650 ms celebration, defer only the results launch.
- `results.ts:14–28`: consume the summary once. Keep the existing shard and loop calculation. Await one save before any navigation. If the write rejects, retry the same computed snapshot once, then show a localized error if needed. Reusing the snapshot avoids paying twice after a partial write.
- `results.ts:30–59`: keep outcome titles for victory, defeat, and timeout. Show elapsed `m:ss`, kills, shards earned, and best score from `ctx.best`. Keep the existing score scale and best-save key.
- `results.ts:62–102`: after both 1,000 ms from render and save success, enable Camp and one primary button (Next Loop on win, Play Again on loss). Require a fresh button press or non-repeat `R` routed to that same primary action. Space, Enter, and background taps have no action. Set a navigation latch before transitioning and clean up on scene shutdown.
- `CampScene.ts:84`: use a neutral start label for title-to-Camp and results-to-Camp visits, retaining the R shortcut.

**Strings** (`strings.ts:66–81,145–160`)

- Add `statElapsed` = `Run Time` / `本局時間`, `statBest` = `Best Score` / `最高分`, `resultsSaveError` = `Progress could not be saved` / `無法儲存進度`, `campPlay` = `PLAY [R]` / `開始斬擊 [R]`. Reuse existing result titles and action labels.

**Tests and risks**

- `e2e/chrono-blade.spec.ts:378`: wait for the primary action to arm before the existing results restart. Add win, defeat and timeout coverage with localized titles and rows, held and mashed Space across the finishing blow, early button taps, and stray taps after the guard. Verify exactly one restart via fresh `R` or a button press.
- Exercise delayed and rejected persistence, single shard payout, correct next loop, legacy saves, and Camp immediately after saving. Check a near-zero-clock boss kill still yields victory. The kit saves the record before showing results, so also check a record-setting win for a stalled transition.
- Run dictionary tests, Chrono Blade tests, typecheck, build, and the verifier after each round. Smoke-test both languages at desktop and landscape touch sizes.
