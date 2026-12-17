# Final live check: Chrono Blade 1.5.0 (live bundle index-CdCdCPYM.js, https://games.kymistudio.tw/chrono-blade/game/). Claude, 2026-12-18
Read-only. The live bundle is served unchanged except one injected `window.__live=` before `new at.Game(` (patched 1×), used for reading state.
Every action uses real input: WASD, Space, mouse clicks and number keys on desktop; CDP touch on touch (floating joystick drag, DASH-button taps,
card taps). Each config starts from a fresh profile. Script: playtest/liveFinal.mjs. Shots and logs: playtest/final150/.

| Check | Verdict |
|---|---|
| Title → run → results → Camp → next run, en + zh-TW, 1280x720 + 844x390 touch | **PASS**: 4 sessions plus a 10-min soak, nothing stuck |
| Gate 0/40 → waves → drafts → gate → armored boss with parries | **PASS**: 4 picks every run, 0–13 parries, 2–3 armor breaks |
| Boss fight 15–25 s target | **PARTIAL**: 11–31 s; 6 of 15 wins fall in 15–25 s (6 shorter, 3 longer) |
| Results: titles, rows, guard (1.5 s of Space/Enter/taps mashed at once) | **PASS**: 21/21 held; buttons armed after ≥1.0 s |
| Victory / defeat / time-up screens live | **PASS**: all three seen, en and zh-TW victory |
| Defeat with real input on loop 1–2 | **NOT forced** (see note 2). It happened naturally on loops 5–6 in the soak |
| Camp buys what the shards allow | **PASS**: the first win (120–155) buys 3 of the 5 rank-1 upgrades |
| Portrait 390x844 touch | **PASS**: prompt en and zh-TW, hidden in landscape; mid-run rotation opens pause and freezes the clock |
| Console errors | **PASS**: 0 in every session, afk run, portrait run and the soak |
| 10-min soak | **PASS**: 9 runs in 10 min (10 in 11.4 min); fps, heap and object count flat |

**Runs** (active s, boss-fight s, picks = rank sum, parries, shards earned, result):
| session | run 1 (loop 1 meadow) | run 2 (loop 2 tundra) | run 3 |
|---|---|---|---|
| en desktop | 62.3 / 12.3 / 4 / 9 / 155 / win | 79.2 / 29.5 / 5 / 0 / 181 / win | loop 3 caldera: 84.1 / 22.8 / 4 / 10 / 279 / win |
| zh-TW desktop | 73.7 / 24.1 / 4 / 6 / 144 / win | 64.6 / 13.3 / 5 / 11 / 216 / win | – |
| en touch 844x390 | 82.1 / 24.2 / 4 / 6 / 120 / win | 69.8 / 12.6 / 4 / 7 / 211 / win | – |
| zh-TW touch 844x390 | 73.4 / 20.3 / 4 / 10 / 139 / win | "die" bot: 67.6 / 13.6 / 4 / 10 / 216 / **still won** | – |
- The gate opens at 49–59 s every run, and the boss starts 0.5–2.7 s later. The lowest HP in any session run was 71.
- Rows show correctly, e.g. Run Time 1:12 / Enemies Slain 46 / +181 / Best 6300, and 本局時間 / 擊殺怪物 / 獲得時光魔晶 / 最高分.
- fps was about 19 in the four sessions, but they ran 4 headless browsers in parallel, so treat that number as load, not as the game. Alone, the game held about 43–44 fps.

**Soak** (desktop en, hunt bot, Camp after every odd run; the bot buys upgrades in the same fixed order each visit):
- Loops 1–4 are all wins: active 62 / 69 / 93 / 92 s, boss 11 / 18 / 31 / 22 s.
- Loop 5: one loss (HERO FALLEN at 49.6 s), then a win.
- Loop 6 caldera, with upgrades at 5/5/4/4/2:
  - The hero died in **10.8 s and 9.6 s** in two runs, and at 32.9 s in another.
  - The fourth run won (99.5 s, boss 26.2 s, +805 shards).
- fps at the boss: 44.1 → 44.2. JS heap: 29.8 MB throughout (a coarse Chromium reading). Play-scene child count: 31–50, with no growth.
  No stuck states: every results screen armed, and every Camp/Play/Next-loop transition worked.

**Findings**
1. **Difficulty cliff at loop 6.** Two deaths within about 10 s, after loops 1–4 that never dropped below 71 HP. Loops 1–4 feel easy, then loop 6 is
   lethal on arrival. Enemy attack scales about 1.25× per loop (sim.ts:437). Worth a smoother curve or a per-loop HP check.
2. **Losing on loop 1–2 is very hard.**
   - Standing still in the village for 30 s: monsters never came in → TIME EXPIRED, HP 100.
   - Standing among the knights: auto-cleave killed 40, min HP 68 → TIME EXPIRED.
   - Walking into the loop-2 boss without dashing: still won, because auto-cleave reflected 10 fireballs.
   Fine for a casual game. The defeat screen itself is correct (soak7-results.png).
3. **First 30 s (new player, shots `*/r1-first-{0,10,30}s.png`).** The start box ("Move or dash to start the clock / Defeat monsters to open the
   Demon Gate…"), the controls line and Gate 0/40 • biome • loop are all readable at 844x390, and the shrine label now shows on screen 1.
   Gold piles up unspent (382 G at 30 s): nothing points the player back to the village pads.
4. Loop 2 starts straight after a win (selectedLoop advances), so "win loop 1 twice" needs a manual loop pick in Camp. I did not script that.
   I won loop 1 four times in separate fresh profiles instead.
5. A loss pays a lot on high loops (+128 to +259 at loop 6), because the loop multiplier also applies to losses. This is by design; noted only.

**NOT verified**
- A real phone: touch was Chromium device emulation with CDP touch events, so no notch or safe areas, browser UI bars, or real rotation events (only viewport resizes).
- Safari and iOS WebKit, and Firefox. Chromium headless only.
- Real human players: no new-player comprehension test, reaction-time parries, or fun.
- Audio: sounds, music, and mute persistence were not listened to.
- Long sessions past 11 min, low-end devices, and fps on real GPUs. The heap figure is coarse.
- Defeat on loops 1–2 with real input (see finding 2). Timeout and defeat screens in zh-TW live; the zh-TW strings were checked locally in check-4.

## Live 1.5.1 (bundle index-xAhorQPI.js, liveFinal.mjs, BUNDLE env; shots playtest/final151/): **PASS**
- en desktop: win on loop 1. Active 62.5 s, boss 12.9 s, 4 picks, 13 parries, +155. zh-TW touch 844x390: win. Active 64.0 s, boss 13.0 s, 4 picks, 11 parries, +143.
  The results guard held in both. Console: 0 errors.
- Controls banner: now at the bottom (y≈634 of 720), under the village pads and clear of the slimes and the start box (`*/r1-first-0s.png`). It also fits at 844.
- Results "Next" line: "Next: Crimson Blade — 95 shards to go" / 「下一個：緋紅巨劍 — 還差 107 時光魔晶」. It sits between Best Score and the buttons without
  overlapping, though the gap at 844x390 is only about 8 px (`*/r1-results.png`).
- nit: with 155 (or 143) shards the player can already afford Storm Daggers (120), but the line only names the next unaffordable goal (the 250 blade). Consider also
  saying "You can buy: Storm Daggers", so the player goes to Camp.
