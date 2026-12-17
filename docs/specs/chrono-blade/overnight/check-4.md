# Check round 4: Chrono Blade 1.4.0 custom results (working tree, uncommitted). Claude, 2026-12-18
The working-tree build (bundle index-Bb1bPGIa.js) was frozen into the scratchpad and served on 127.0.0.1:5288. Script: playtest/verify4.mjs (outcomes,
guard, savefail, camp), arm.mjs, and `verify1.mjs oldsave v4`. Shots: playtest/v4-*/. Outcomes were forced through __gk (kill quota, boss hp=1,
damageHero, timeLeft=0.1), so "Run Time 0:01" and "Enemies Slain 40" are artifacts.

| # | Check | Verdict |
|---|---|---|
| 1 | e2e chrono-blade: **20 passed (1.0m)**. With smoke and `--workers=4`: **27 passed (1.2m)**, 0 flaky | **PASS** |
| 2 | Titles, rows and buttons for win / defeat / time-out, en + zh-TW, 1280x720 + 844x390 | **PASS** |
| 3 | Input guard, single restart, Camp, arm delay | **PASS** |
| 4 | Shards paid once | **PASS** |
| 5 | Save failure | **PASS** on the shipped local/site storage; **FAIL** if the platform's storage rejects |
| 6 | Camp label, console, old save | **PASS** |

**2.** All 12 screens show the outcome title: DEMON LORD SLAIN! / HERO FALLEN / TIME EXPIRED, and 討伐魔王成功！/ 勇者倒下 / 時間耗盡.
The rows are Run Time m:ss, Enemies Slain, Chrono Shards +n, Best Score. The buttons are Camp plus one primary: NEXT LOOP [R] on a win,
PLAY AGAIN [R] otherwise. No "Game Over" / 「遊戲結束」 text appears anywhere, and the kit's left column and "Tap anywhere" are gone.
Everything fits at 844x390 (v4-outcomes/*.png).

**3.**
- Space held (25 repeat keydowns) across the final blow, then 3 s of Space, Enter and background clicks: results stayed open (`["GKGameOver"]`).
- The buttons appear 1.17–1.33 s after the results scene starts (arm.mjs, 3 runs, rAF-timed). The kill-to-results delay is 1.05 s.
- R, R, then a click on the primary button gave exactly 1 Play `create`/`start`, and the new run started with kills 0.
- The Camp button opens Camp, en and zh-TW.

**4.** Meta went from null to shards 200 (shown "+200"), with highestLoop/selectedLoop set to 2. A restart left it unchanged, and it was identical after a reload.

**5.**
- **localStorage.setItem throws** for the meta key on both attempts (QuotaExceeded simulated). The player sees the normal results with no error, and the
  buttons arm. R leaves the screen. The kit storage (packages/platform/src/storage.ts:24-31) catches the throw and keeps a memory copy, so
  the shards are kept for this session but silently lost on reload. Not stuck, but the player is not told.
- **The kit.save.setJSON promise rejects** (I replaced the method on the kit object to stand in for a platform storage that reports failure;
  CrazyGames/GameDistribution adapters were not run). The player sees "Progress could not be saved" under the rows, and **no buttons ever appear**.
  R, Esc, Space, Enter and taps do nothing. The screen is **stuck** (scenes stay `["GKGameOver"]`; v4-savefail/kit.save-rejects.png).
  Cause: results.ts arms only when `saved` is true, and the reject handler only adds the text. Fix: arm anyway after the error (and maybe add a
  Retry button).

**6.**
- Camp's top-right button reads "PLAY [R]" / 「開始斬擊 [R]」 (v4-camp/*-camp-from-title.png). The same CampScene, with the label from
  CampScene.ts:84, opens from results.
- Console: 0 errors in all modes.
- Old 1.0.2 save loads: Camp ranks are intact, t=33, maxHp 120, loop 2, quota 45, and the stored value is unchanged.

## Item 5 re-check (bundle index-Cz8WbgYt.js, frozen; `verify4.mjs savefail v4b`): **PASS**, with 1 nit
- When kit.save.setJSON rejects (2 failed attempts), the buttons now arm. R, Esc, Space, Enter and taps lead to `["Play"]`. Not stuck.
- When localStorage throws, behaviour is the same as before: buttons arm, the player can leave, and shards are kept in memory for the session only.
- e2e chrono-blade: **20 passed (1.0m)**. Console: 0 errors.
- nit: "Progress could not be saved" is drawn at cy+146 (results.ts:91), under the buttons at cy+162, so only "…uld" shows
  (v4b-savefail/kit.save-rejects.png). Move it to about cy+112, or above the rows.
