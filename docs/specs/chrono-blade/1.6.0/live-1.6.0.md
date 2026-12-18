# Live smoke: Chrono Blade 1.6.0 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n, 2026-12-18 ~05:25
Method: Playwright (headless Chromium) against the live site. The live build does not expose `window.__gk`, so the script routes the real live
bundle `index-DoCP_a2b.js`. It changes exactly one occurrence, `l=new ot.Game(` → `l=window.__live=new ot.Game(` (PATCHED 1 in every log), and adds
a read-only `__gk` shim on top of that handle, as liveFinal.mjs did for 1.5.0. All game input is real: keyboard and mouse on desktop. In the touch
context, the cards and drafts were taps and movement was keyboard, not the joystick. Script and logs: `overnight/playtest/c160live/live.mjs`, `*.log`.

| # | Check | Verdict |
|---|---|---|
| 1 | Live iframe loads index-DoCP_a2b.js (cache-busted) | **PASS** |
| 2 | en desktop 1280×720, fresh save, full run | **PASS** |
| 3 | zh-TW touch 844×390 mobile, fresh save, full run | **PASS** (1 nit) |
| 4 | Old 1.5.2 loop-6 save; console errors | **PASS**: unchanged; 0 errors / 0 pageerrors in all 4 sequential sessions |

**1.**
- The wrapper `/chrono-blade/?cb=<now>` has `<iframe src="./game/index.html?v=1.6.0">`, and the frame URL is `…/chrono-blade/game/?v=1.6.0`.
- The frame's script is `…/game/assets/index-DoCP_a2b.js`, with response 200. It is the only index-*.js the page requested.
- curl of `/chrono-blade/game/?cb=<now>` also references index-DoCP_a2b.js.

**2.** en desktop, loop 1, win.
- Gate at 18.3 s with timeLeft 44.3. The prep overlay showed the en title, the subtitle and 3 cards with `[ 1 ]`–`[ 3 ]`. I pressed 1, which gave parryFocus.
- Notice: `Boss time 45 + left 44 = 89s` / `Reflect fireballs to break his armor!`. The boss clock started at 89.0, and boss HP was 960.
- Fight 16.2 s, active 34.8 s. Min HP 93, end HP 172/172, timeLeft at the end 85.2. 44 kills, Lv 7, 4 picks.
- The custom results screen (GKGameOver) showed "DEMON LORD SLAIN!": Run Time 0:31, Enemies Slain 44, Chrono Shards +188, Best Score 5800,
  "Next: Crimson Blade — 62 shards to go", CAMP, NEXT LOOP [R]. The save stored shards 188 and loop 2.

**3.** zh-TW touch, loop 1, win.
- Gate at 17.6 s with timeLeft 44.9. The overlay showed 魔王戰前準備 / 輕觸卡片選擇戰前準備 / 專注彈反 · 疾風步 · 時光護盾, with no Latin letters.
  I tapped card 1, which gave parryFocus.
- Notice: `魔王時間 45 + 剩餘 45 = 90 秒` / `彈反火球擊破魔王護甲！`. 44.9 now shows as 45, so the left value is rounded; the floor nit from check-1.6.0 is fixed live.
  The 「6 秒」 wrap on the Time Shield card is also fixed (one line).
- Fight 12.8 s, active 30.7 s. Min HP 93, end HP 172/172, timeLeft at the end 90. 46 kills, Lv 7, 4 picks. The 4 blessing drafts were taps.
- The results screen was all in zh: 討伐魔王成功！ / 本局時間 0:27 / 擊殺怪物 46 / 獲得時光魔晶 +195 / 最高分 6500 / 下一個：緋紅巨劍 — 還差 55 時光魔晶 /
  營地強化 / 下一輪迴 [R].
- *Nit (pre-existing in the results layout, not 1.6.0):* the keyboard hint `[R]` also shows on the touch results button.

**4.**
- I seeded the 1.5.2 loop-6 save (5/5/4/4/2, sunblade, highest = selected = 6). The stored string was byte-identical at the title and after starting a run.
- The run is loop 6, caldera biome, t 45, maxHp 180, quota 60, `bossPrep: null`.
- Console and pageerror were `[]` in the bundle, en, zh and oldsave sessions, run one at a time.

Other observations:
- **The clock pressure is gone live too, as in check-1.6.0 item 4.** The gate came at about 18 s with about 44–45 s left. The boss started at 89–90 and the runs ended with 85–90 s still on the clock.
- **Cosmetic:** the prep title overlaps the HUD gate-status line "DEMON GATE • DEMON OVERLORD • OPEN" (see prep-en-desktop.png).

Screenshots are in `docs/specs/chrono-blade/overnight/playtest/c160live/` (gitignored):
- `wrapper-title.png`
- `prep-en-desktop.png`, `prep-zh-TW-touch.png`
- `boss-notice-en-desktop.png`, `boss-notice-zh-TW-touch.png`
- `results-en-desktop.png`, `results-zh-TW-touch.png`
- `oldsave-title.png`
