# Verify round 2: Chrono Blade 1.2.0 waves (working tree, uncommitted). Claude, 2026-12-18
The working-tree build (bundle index-DrkIcS75.js) was frozen into the scratchpad and served on 127.0.0.1:5288. Script: playtest/verify2.mjs
(hunt, idle, rush, hud) plus `verify1.mjs oldsave v2`. Shots: playtest/v2-*/. Times are game s (`worldTime`, counted from scene start,
about 0.5–1 s before the first input).

| # | Check | Verdict |
|---|---|---|
| 1 | `npm run build:local && npx playwright test e2e/chrono-blade.spec.ts` | **PASS**: 14 passed (38.2s) |
| 2 | Waves: timing, sizes, telegraph, cap, knights, stop | **PASS** (notes below) |
| 3 | Hunt bot x3, plus the stand-in-village bot | **PASS**: runs work. Tuning below. |
| 4 | Gate rush blocked, SEALED readable | **PASS** |
| 5 | FPS at the largest wave | **PASS (rough)**: 48–49 fps with 21 live enemies, headless Chromium, 1280x720 |
| 6 | en + zh-TW HUD, 844x390, console, old save | **PASS** |

**2. Waves** (3 hunt runs, identical schedule): wave 1 at 11.0–11.1 s, wave 2 at 20.1–20.2 s, wave 3 at 29.3 s. That is about 10 s after the
first input, then every 9.1 s. Sizes are 4, 4, 5, and wave 3 holds 1 knight. The marker was visible 1.4–1.5 s before each wave.
The most live enemies were 22, in the idle bot (17 placed + 4 + 4, trimmed). Waves stop at the quota: no wave 4 in any hunt run once 30/30
was reached. e2e also covers edge rotation, trimming, and stop-at-quota.
Shots: v2-hunt/run1-telegraph-w1.png (gold arrow, top centre), v2-idle/run1-wave2-arrive.png (a pack at the village edge).
- ux: the marker is screen-anchored (PlayScene.ts:1168-1170). It points at the screen edge, not at the world entrance. The south wave spawns
  at world x=1620 (PlayScene.ts:52) while the arrow sits at the bottom centre. East and west waves spawn at the far map edge, about 900 px
  from the village, so a hunting player usually never sees them arrive (v2-hunt/run1-wave2-arrive.png: the arrow fired, nothing on screen).
- ux: the marker (24 px, y=123) sits just under the HUD subtitle and is easy to miss. The north wave spawns on the gate itself (world y=142).

**3. Hunt bot** (fight the nearest enemy; go to the gate once open; random cards):
| run | gate open | boss start | boss fight | parries | active total | Lv / picks at boss | clock min / max | clock at boss | result |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 31.7 s | 35.7 s | 4.0 s | 3 | 39.7 s | 6 / 3 | 30.4 / 45.0 | 39.6 | victory, 42.5 left |
| 2 | 31.3 s | 35.4 s | 4.9 s | 2 | 40.3 s | 6 / 3 | 28.6 / 44.3 | 37.0 | victory, 37.0 left |
| 3 | 32.3 s | 36.4 s | 6.7 s | 0 | 43.1 s | 6 / 2 | 28.2 / 44.1 | 36.1 | victory, 30.3 left |
The clock never ran out. It touched the 45 cap once (run 1) and otherwise sat at 28–45, well short of hunting time-pressure.
Stand-in-village bot (dash only, no movement), 2 runs: 0 kills, 0 damage, and **time-up at 30.3 s** both times. Wave monsters stop at the
village ring, so the village is a perfectly safe place to lose on time.

**4. Gate rush** (hold W, dash every 0.4 s, 14 s): no boss, Gate 13/30, pushed back to y 287, clock 33.4. The SEALED pop is now gold with a
dark stroke, drawn over the hero and the "+1s" and readable (v2-rush/01-gate-0.1s.png). The 1 s hold is GATE_NOTICE_HOLD_MS=1000
(PlayScene.ts:47). I could not check it in the 0.8 s shot because a level-up draft opened (02-gate-0.8s.png).

**6.** The subtitle reads "Gate 0/30 • EMERALD MEADOW • LOOP 1" and "魔王門 0/30 • 翡翠草原 • 輪迴 1", and the start panel fits at
1280x720 and 844x390 in both languages (v2-hud/*). Console: 0 errors in every mode. Old 1.0.2 save: Camp ranks are intact, and the run starts
at t=33, maxHp 120, loop 2 tundra, quota 34. The stored meta is unchanged.

**Tuning.**
- A loop-1 run is now about 40 s of active play: 31–32 s of hunting, then a 4–7 s boss. That is 4–5x longer than 1.1.0 but still under the
  1–2 min target. Picks are 2–3, against the >= 4 bar, which round 3's extra draft levels should cover.
- The run is too easy. The hero is never in danger (HP stayed near full) and is Lv6 at the boss, and the 960 HP boss still lasts only 4–7 s.
- Levers: quota 30 to 40–45, or wave sizes +1, would push hunting to about 45–60 s. Boss HP about 1.5x, or a second phase, would make the boss
  a 10–15 s climax. A wave entrance on the hero's screen edge, or an edge closer to the village, would make arrivals visible.
- The village gives total safety, so standing still loses only on time. That is acceptable, but the village could still drain hp or the
  clock faster if it turns out to be a hiding spot.

## Round 2b (working tree, bundle index-CahPuZA_.js, frozen copy; script verify2.mjs `hunt v2b` and `idle v2b 1`; shots playtest/v2b-*/)
| Item | Result | Verdict |
|---|---|---|
| e2e/chrono-blade.spec.ts | 14 passed (38.0s) | **PASS** |
| Waves | Sizes 5,5,6,6,7 at 11.1, 20.2, 29.4, 38.5, 47.7 s. 1.4–1.5 s warning. Max 22 live. 5 waves, then a stop at 40/40 | **PASS** |
| Arrivals visible | All 15 waves spawn just off-screen (0 on screen at spawn). The first one enters the camera view 0.2–0.4 s later | **PASS** |
| Arrow at the entrance | From screen centre, the angle to the arrow (last warning frame) vs the angle to the spawned formation's centroid: 0° on all 15 waves. The arrow is about 40 px (v2b-hunt/run1-telegraph-w1.png) | **PASS** |
| FPS at the largest wave | 47.5 fps with 22 live (idle bot, headless 1280x720) | **PASS (rough)** |
| Console errors | 0 (hunt x3, idle) | **PASS** |
| run | gate open | boss start | boss fight | parries | active total | Lv / picks | clock min / max | min HP | result |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 48.5 s | 49.7 s | 6.9 s | 0 | 56.6 s | 7 / 2 | 27.7 / 43.8 | 93 | victory, 33.4 left |
| 2 | 48.4 s | 49.3 s | 4.3 s | 3 | 53.6 s | 7 / 2 | 27.7 / 44.4 | 82 | victory, 42.0 left |
| 3 | 48.4 s | 49.5 s | 5.1 s | 2 | 54.6 s | 7 / 2 | 27.7 / 44.4 | 82 | victory, 39.4 left |
Tuning: a run is now about 55 s, close to the 1-min floor. The clock never ran out or sat at 45, and boss entry is at about 39 s. The boss is still
too short. At 1,440 HP (4.5x) it lasts 4.3–6.9 s against a Lv7 hero, because hero damage scales faster than boss HP. Picks dropped to 2 (the
level-3 and level-6 drafts). Min HP 82–93 of about 150, so the run is still easy. Round 3 (more draft levels) will raise both picks and hero
power, so retune the boss (HP, phases, or a damage gate on parries) in that round. The arrival-frame shot is taken at the spawn tick, when the
formation is still off-screen, so the on-screen claim rests on the per-frame metric, not a picture.

## Live 1.2.0 (bundle index-B82iiTWk.js, 1280x720, playtest/live120.mjs = the live110 approach: unchanged bundle + `window.__live=` before `new at.Game(`, 1 match; shots playtest/live120/)
| lang | Rush 12 s (hold W + dash) | Hunt (same run) | Boss | Result | Console |
|---|---|---|---|---|---|
| en | **PASS**: no boss, Gate 9/40, pushed back to y 293 | gate 40/40 at 48.3 s | 1,440 HP, won at 55.6 s, Lv7, 0 parries, 31.7 s left | **PASS**: GKGameOver | **PASS**: 0 |
| zh-TW | **PASS**: no boss, 魔王門 10/40, y 292 | gate 40/40 at 48.0 s | 1,440 HP, won at 57.9 s, Lv7, 0 parries, 29.2 s left | **PASS**: GKGameOver | **PASS**: 0 |
Live matches local 2b: about 56 s per run, a 7–10 s boss. Gate open and boss start fall on the same moment because the rush phase left the
hero at the gate, so the 40th kill there sent it straight in.
