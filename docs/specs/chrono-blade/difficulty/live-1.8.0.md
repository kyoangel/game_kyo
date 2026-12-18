# Live smoke: Chrono Blade 1.8.0 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n, 2026-12-18

**Verdict: PASS (4/4). Console errors and page errors: 0 in every session.**

## Method
- The script is `playtest/c180live/live180.mjs`, with the same approach as `c171live/live171.mjs`.
  - Playwright loads the live site.
  - In the test browser only, the live bundle is routed and patched once (`l=new ot.Game(` → `l=window.__live=new ot.Game(`). This gives a read-only `__gk` shim. `PATCHED 1` in every log.
  - Nothing on the site was changed.
- The four checks ran one after another, never in parallel.
- Each session starts from a fresh context with cleared `localStorage`, except the old-save check, which seeds a save first.
- Logs: `bundle.log`, `en.log`, `zh.log`, `oldsave.log`. Screenshots are in `playtest/c180live/`.

## Results

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Live iframe loads `index-Cbuml3cP.js` and `?v=1.8.0` | **PASS** | See notes on check 1 |
| 2 | en desktop (1280×720), fresh save, pick Normal, one full run | **PASS** | See notes on check 2 |
| 3 | zh-TW touch (844×390): tap Easy, one run, no Latin text | **PASS** | See notes on check 3 |
| 4 | An old 1.7.1 save loads as Beginner, nothing else changed | **PASS** | See notes on check 4 |
| – | Console errors and page errors | **PASS: 0** | `ERRORS []` in all 4 logs |

**Check 1: iframe and bundle**
- The iframe `src` is `./game/index.html?v=1.8.0`, and the frame URL is `…/chrono-blade/game/?v=1.8.0`.
- The only game script is `…/game/assets/index-Cbuml3cP.js`, returned with status 200.
- Screenshot: `wrapper-title.png`.

**Check 2: en desktop run on Normal**
- **Camp:** 5 pills, Beginner preselected, Hard and Demon locked ("🔒 Win on Normal", "🔒 Win on Hard"). Key 3 selected Normal.
- **Run:** the run tier was `normal`.
  - HUD badge: "Normal".
  - Results badge `cb-results-tier`: "Normal".
  - Summary tier: `normal`.
- **Save:** the saved `difficulty` is `normal`.
- **Run outcome:** the run ended in a defeat at 89/92 kills, 18.8 active seconds. That is enough for this check: it reached the results screen.
- Screenshots: `camp-en-desktop.png`, `camp-en-desktop-normal.png`, `hud-en-desktop.png`, `results-en-desktop.png`.

**Check 3: zh-TW touch run on Easy**
- **Camp:** Beginner was preselected, and tapping the Easy pill selected it. The pill labels are 輕鬆 / 新手 / 普通 / 困難 / 魔王, with "必須彈反" and "🔒 通關普通難度" / "🔒 通關困難難度". There is no Latin text in the pills.
- **Run:**
  - Run tier: `easy`.
  - HUD badge: "輕鬆".
  - Outcome: a win, 42/42 kills, 21.4 s.
  - Results badge: "輕鬆".
  - Saved `difficulty`: `easy`.
- **Results screen:** no Latin text. It shows 討伐魔王成功！, 本局時間, 擊殺怪物, 獲得時光魔晶, 最高分, 彈反 8 · 破甲 2 · 最長無傷 14 秒, 營地強化 and 下一輪迴.
- Screenshots: `camp-zh-TW-touch.png`, `hud-zh-TW-touch.png`, `results-zh-TW-touch.png`.

**Check 4: old 1.7.1 save**
- **Save used:** the 1.7.1 shape — 1450 shards, 3 weapons with Crimson equipped, highest loop 7, selected loop 6, and camp ranks 5/5/4/4/2.
- **Difficulty:** Camp shows `difficulty: beginner`, with Beginner selected.
- **Other new fields:** `ddaSteps` are all 0 and `clearedTiers` is `[]`.
- **Legacy fields unchanged:** 0 changed. Only `difficulty`, `ddaSteps` and `clearedTiers` were added, and only in memory.
- **Stored save:** byte-identical at the title and at Camp.
- **Run start:** tier `beginner`, loop 6, HUD "Beginner".
- Screenshot: `oldsave-camp.png`.

## Notes (not failures)
- **zh wording:** the Camp pills say "×0.6 魔晶", while the results screen says "獲得時光魔晶". Both are Chinese, but the short form differs from the full name. This is a consistency choice for the lead.
- **Short en run time:** the en Normal run lasted 18.8 active seconds, and the results show 0:16. The live script is the plain hunt loop without PADSEEK, so it never bought pads. A quick death on Normal is expected for it, and its balance is covered by check-1.8.0-r4, not by this smoke test.
