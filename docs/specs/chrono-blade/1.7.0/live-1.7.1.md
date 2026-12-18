# Live smoke: Chrono Blade 1.7.1 on https://games.kymistudio.tw/chrono-blade/ . Verifier: Claude t6n, 2026-12-18 ~15:45
Method: Playwright (headless Chromium) against the live site, the same approach as the 1.6.0 live smoke.
- The live bundle `index-anFTkSGV.js` is routed with one replacement, `l=new ot.Game(` → `l=window.__live=new ot.Game(` (PATCHED 1 in every log).
- A read-only `__gk` shim reads state through that handle.
- A wrapper on `game.registry.set` copies the run summary that the results scene reads.

Input:
- Desktop: keyboard and mouse.
- Touch (844×390, hasTouch, isMobile): prep cards and blessing drafts are taps; movement and dash are keyboard.
- The forced losses set boss HP / hero HP in the page, then end the run through the game's own `damageHero`.

Script and logs: `overnight/playtest/c171live/live171.mjs`, `*.log`. Runs were sequential.

| # | Check | Verdict |
|---|---|---|
| 1 | Live iframe loads index-anFTkSGV.js (cache-busted), ?v=1.7.1 | **PASS** |
| 2 | en desktop fresh save: full run, prep, boss notice, skill line matches the run | **PASS** |
| 3 | zh-TW touch: full run in zh incl. the skill line; forced boss loss < 10 % and overworld loss in zh | **PASS** |
| 4 | Old 1.6.0 save loads unchanged; console/pageerrors = 0 | **PASS** |

**1.**
- The wrapper `/chrono-blade/?cb=<now>` has `<iframe src="./game/index.html?v=1.7.1">`, and the frame URL is `…/chrono-blade/game/?v=1.7.1`.
- The frame script is `…/game/assets/index-anFTkSGV.js` (200). It is the only index-*.js requested.
- curl of `/chrono-blade/game/?cb=<now>` also references index-anFTkSGV.js.

**2.** en desktop, loop 1: **win**.
- Gate at 12.1 s, timeLeft 44.9. Prep overlay shown in en with `[ 1 ]`–`[ 3 ]`; I pressed 1, giving parryFocus.
- Notice: `Boss time 45 + left 45 = 90s`.
- Fight 12.6 s, active 25.1 s, min HP 93, end 153/172, timeLeft at the end 90. 42 kills, Lv 7, 4 picks.
- Results: "DEMON LORD SLAIN!".
  - Skill line `Parries 11 · Armor breaks 3 · No-hit 13s`.
  - Run summary: parries 11, armorBreaks 3, longestNoHit 13.4 s, the same as run.stats. **Exact match.**
  - Next-unlock line and `NEXT LOOP [R]`.

**3.** zh-TW touch, loop 1.
- **Full run: win.**
  - Gate at 13.0 s, timeLeft 44.4. Prep overlay in zh, no Latin letters; I tapped card 1.
  - Notice: `魔王時間 45 + 剩餘 44 = 89 秒`.
  - Fight 17.9 s, active 31.2 s, min HP 82, end 172/172.
  - Results are all zh with **0 Latin words**: 討伐魔王成功！ … skill line `彈反 8 · 破甲 2 · 最長無傷 4 秒`.
    Summary and run.stats are 8 / 2 / 4.3 s, an **exact match**. Buttons: 營地強化 / 下一輪迴 (no `[R]`).
- **Forced boss defeat at 7 %:**
  - Title 勇者倒下, progress `魔王剩餘血量 7%`.
  - Gold near-miss line `差一點！再撐一下就贏了！`. 0 Latin words.
- **Forced overworld defeat** (12 kills of 40): 勇者倒下, `距離魔王門還差 28 隻`, no near-miss line. 0 Latin words.
- On 844×390 the lines stack without overlap (`forced-boss-defeat-7-zh-touch.png`).

**4.**
- A 1.6.0 save (shards 188, loop 2, ranks 0) is byte-identical in storage at the title and after starting a run.
- The run is loop 2 tundra, t 30, maxHp 100, quota 45.
- `ERRORS []` and 0 pageerrors in all 5 sessions: bundle, en, zh, zhloss, oldsave.

Screenshots are in `docs/specs/chrono-blade/overnight/playtest/c171live/` (gitignored):
- `wrapper-title.png`
- `prep-en-desktop.png`, `prep-zh-TW-touch.png`
- `boss-notice-en-desktop.png`, `boss-notice-zh-TW-touch.png`
- `results-en-desktop.png`, `results-zh-TW-touch.png`
- `forced-boss-defeat-7-zh-touch.png`, `forced-overworld-defeat-zh-touch.png`
- `oldsave-title.png`
