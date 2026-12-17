# Verify round 1: Chrono Blade 1.1.0 (working tree, uncommitted). Claude, 2026-12-18

Build: `npm run build --workspace @gf-game/chrono-blade` of the working tree. Bundle index-CAHjBxNQ.js was copied to the scratchpad and served from
there on 127.0.0.1:5288, so later rebuilds could not change it under the bots. Script: playtest/verify1.mjs (modes rush, hunt, clock, hud, oldsave).
Shots: playtest/v1-*/. Times are game seconds (`scene.worldTime`). Headless runs at 0.84 game s per real s.

| # | Check | Verdict |
|---|---|---|
| 1 | `npm run build:local && npx playwright test e2e/chrono-blade.spec.ts` | **PASS**: 13 passed (34.2s) |
| 2 | Gate-rush bot (hold W, dash every 0.4 s, take card 1 on drafts) | **PASS** (the boss never starts) |
| 3 | Hunt bot x3 reaches the boss in time | **PASS** on the letter, **FAIL** against the brief's bar (run >= 2 min, >= 4 picks) |
| 4 | Clock rules | **PASS** |
| 5 | HUD gate progress, en + zh-TW, 1280x720 + 844x390 | **PASS** (two cosmetic issues below) |
| 6 | Old 1.0.2 save | **PASS** |
| 7 | Console errors | **PASS**: no pageerror or console.error in any mode |

**2. Gate rush.** After 14 s the bot was still in the overworld, pinned at hero y about 283–298 (gate y=210, push radius 88). Gate 9/12: the
kills it made on the way north count. The clock rose from 30 to 51.2 because of +3 s per kill. The label above the gate reads "DEMON GATE •
DEMON OVERLORD • SEALED" in red. A red "SEALED" pop appears at the gate on each contact (throttled to one per 0.65 s).
Shots: v1-rush/01-gate-sealed.png, 02-after-14s.png. A rush bot that strafes would get the last 3 kills in about 1 s, see item 3.

**3. Hunt bot** (chase the nearest first-spawn monster, then go to the gate; drafts get a random card):
| run | gate open | boss start | boss fight | parries | total active | Lv at boss | picks | clock at boss | result |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 4.6 s | 5.4 s | 3.3 s | 0 | 8.7 s | 4 | 1 | 60.0 (cap) | victory, 57.1 s left |
| 2 | 3.7 s | 4.6 s | 2.4 s | 5 | 7.0 s | 4 | 1 | 60.0 (cap) | victory, 59.4 s left |
| 3 | 3.7 s | 4.5 s | 4.3 s | 0 | 8.8 s | 4 | 1 | 60.0 (cap) | victory, 56.0 s left |
A separate real-time check (fps.mjs) gave 4.4 s of wall clock from the first move to 12 first-spawn kills. The boss is reached long before time runs
out. The clock hits the 60 s cap in every run, and in each run the player arrived at the boss with 60.0 s on the clock.
Shots: v1-hunt/run*-boss.png, run*-end.png.

**4. Clock.** Before the first input, t=30.0 stays 30.0 over 3 s. Inside the village (inVillage=true) t goes 29.7 to 27.7 over 2 s.
Killing a first-spawn monster gives +3.00 s and gate progress +1. After a respawn, `firstSpawn` is false, and killing it gives +0 s and gate +0,
while kills +1. (Kills were forced through killEnemy via __gk; the respawn ran on the real update loop.)

**5. HUD.** The clock subtitle reads "Gate 7/12 • EMERALD MEADOW • LOOP 1" and "魔王門 7/12 • 翡翠草原 • 輪迴 1". It is readable at
1280x720 and small but legible at 844x390. Shots: v1-hud/{1280x720,844x390}-{en,zh-TW}-{1-start,2-progress,3-gate}.png.
- bug-low: the English start prompt's second line ("Defeat monsters to open the Demon Gate and gain time") is wider than its 440 px panel and spills
  past both edges (PlayScene.ts showDiegeticStartGuide panel width 440; v1-hud/1280x720-en-1-start.png). zh-TW fits.
- bug-low: the "SEALED" pop is drawn under the hero and the gate art, so it is hard to read (v1-rush/02-after-14s.png). At first contact, about 5 s
  in, the kit's 5 s first-run controls banner also sits across the gate (v1-rush/01-gate-sealed.png).
- The gate art itself does not change between sealed and open. Only the label text and its colour do.

**6. Old save.** I wrote a meta produced by a real 1.0.2 session (HEAD a1b0974) to `gk:chrono-blade:v1:chronoBlade:meta`: 45 shards,
all five upgrades at rank 1, highestLoop and selectedLoop 2. After a reload the title screen shows 45 shards, and Camp shows the ranks
(v1-oldsave/02-camp.png). A run started from Camp has t=33 (hourglass), maxHp 120 (vitality), loop 2 tundra, and gate quota 14. The stored
value is unchanged after the load.

**Tuning note.**
- The boss problem is not better and is effectively worse. On arrival the hero is still Lv4 against 320 HP, and the boss dies in 2.4–4.3 s,
  the same as 1.0.2's 2–3 s. The quota adds only about 4 s, because 12 of the 17 monsters stand in the first screen around the village (7 slimes
  and 6 goblins). The hero also now enters the arena with a full 60 s clock.
- The time economy is far too generous. 12 kills x 3 s = +36 s on a 30 s start, so the clock is pinned at the cap and never creates pressure.
  The 60 s cap is the only thing stopping it.
- A whole loop-1 run is 7–9 s of active play with 1 pick. That is too short, nowhere near the ">= 2 min, >= 4 picks" bar.
- Levers, untested: give the boss about 3–4x HP on loop 1 (or scale it to hero level or attack); cut the kill bonus to +1 to +1.5 s, or start
  lower; move part of the quota to knights or goblins further from the village, or count kills only outside the first screen; round 2's
  extra drafts will raise hero power further, so retune the boss in the same round.

## Round 1b (working tree, bundle index-D0CKU6wF.js, frozen copy on 127.0.0.1:5288; shots playtest/v1b-*/)
| Item | Result | Verdict |
|---|---|---|
| e2e/chrono-blade.spec.ts (after build:local) | 13 passed (34.2s) | **PASS** |
| Gate rush, 14 s | No boss. Gate 9/12, hero pinned at y 282–298, clock 30 to 37.7 (was 51.2) | **PASS** |
| Hunt run 1 | gate 5.2 s, boss 5.6 s, fight 4.4 s, parries 3, active 10.0 s, clock at boss 54.2, Lv4, 1 pick, victory | see below |
| Hunt run 2 | gate 4.1 s, boss 5.0 s, fight 8.1 s, parries 0, active 13.1 s, clock at boss 56.2, Lv4, 1 pick, victory | see below |
| Hunt run 3 | gate 3.8 s, boss 5.4 s, fight 5.0 s, parries 0, active 10.4 s, clock at boss 58.9, Lv5, 1 pick, victory | see below |
| Boss HP 960 on loop 1 | Fight 4.4–8.1 s (was 2.4–4.3), never at the 60 cap (max 58.9) | **PASS** (as implemented) / **FAIL** vs brief (run 10–13 s, not >= 2 min; 1 pick, not >= 4) |
| Start panel fits | en and zh-TW fit inside the panel at 1280x720 and 844x390 (v1b-hud/*-1-start.png) | **PASS** |
| SEALED readable | Now drawn above the hero, but it is red on the red portal and fades fast. At first contact, about 5 s in, its top is cut by the first-run controls banner (v1b-rush/01-gate-sealed.png, 02-after-14s.png). The red "SEALED" gate label above the portal stays readable. | **FAIL** (pop text only) |
| Old 1.0.2 save | Camp shows the ranks. Run: t=33, maxHp 120, loop 2 tundra, quota 14. Stored value unchanged | **PASS** |
| Console errors | 0 in sequential runs. One parallel pass logged net::ERR_CONNECTION_RESET from Python's single-threaded http.server under 3 browsers; sequential reruns of rush and hud showed 0 | **PASS** |
Tuning: the clock still has almost no bite. Arrival is at 54–59 s because 12 x 1.5 s, crystals, and the +8 s boss-entry bonus refill it, and runs
end with 49–57 s left. A loop-1 run is 10–13 s of active play. Next levers: drop or shrink the +8 s boss-entry bonus, start the clock lower, or
make the boss fight longer (more HP, or phases).

## Live 1.1.0 (https://games.kymistudio.tw/chrono-blade/game/, bundle index-De_nZ4o_.js, 1280x720, script playtest/live110.mjs, shots playtest/live110/)
Method: the live bundle runs unchanged, except that a Playwright route adds `window.__live=` before `new ot.Game(` so the script can read state
(1 match). All input is real keyboard. The rush phase runs 12 s first, then the hunt phase continues the same run.
| lang | Rush 12 s (hold W + dash) | Gate open / boss start (active s) | Boss | Result | Console |
|---|---|---|---|---|---|
| en | **PASS**: no boss, Gate 9/12, pushed back to y 282, clock 35.3 | 14.2 / 16.0 | 960 HP, won at 22.3 s, Lv6, 0 parries, 40.7 s left | **PASS**: GKGameOver, "DEMON LORD SLAIN!" panel | **PASS**: 0 |
| zh-TW | **PASS**: no boss, 魔王門 9/12, y 298, clock 35.3 | 14.2 / 16.1 | 960 HP, won at 19.9 s, Lv6, 2 parries, 42.9 s left | **PASS**: 討伐魔王成功！, +207 shards | **PASS**: 0 |
Live behaves like the local 1b build. The boss fight is about 4–6 s, and the run ends with about 41–43 s left. The left column still says
"Game Over" / 「遊戲結束」 on a win (see the 1.0.2 playtest, item 4).
