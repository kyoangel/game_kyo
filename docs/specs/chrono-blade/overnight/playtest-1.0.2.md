# Chrono Blade 1.0.2 playtest (2026-12-18 ~00:00, Claude)

Build labels: **[LIVE]** = https://games.kymistudio.tw/chrono-blade/game/ (bundle index-CgoXNlQk.js, v=1.0.2), driven by keyboard only, no hooks.
**[HEAD]** = local build of commit a1b0974 (game.json 1.0.2) from a detached worktree in the scratchpad, served on 127.0.0.1. Same game code as LIVE
(same strings and logic markers; ~2.4 KB larger because of the __gk test hooks). No finding below comes from the 1.1.0 working tree: one early run was
served from games/chrono-blade/dist after the other agent rebuilt it at 23:52, and I threw those results away and ran everything again on HEAD.
Configs: 1280x720 en/zh-TW, 844x390 touch en/zh-TW, 390x844 touch zh-TW. Scripts: playtest/play.mjs, probe.mjs, live.mjs. Shots: playtest/<config>/NN-*.png.
All file:line refs are to HEAD a1b0974 (the working tree has moved on).
Console: no page errors and no console errors in any config (only Chromium "GPU stall due to ReadPixels" warnings during screenshots).

1. **bug-high: Loop 1 can be won in about 8 s by running straight at the gate.** [HEAD]+[LIVE] Repro: PLAY, hold W, press Space. Lv2 reaches the
   boss after 4.9 s, and the boss (320 HP) dies in 2.9 s of game time. In all 5 configs a scripted "normal" run also won run 1 (boss fight 1.7 to 2.9 s).
   LIVE: holding W and mashing Space took the boss to 22/320 in about 11 s. Shots: playtest/live/03-boss.png, playtest/probe/01-gaterush-result.png.
   Cause: the gate has no condition (PlayScene.ts:1194), boss HP is 320 (sim.ts:357-361), and entering the boss arena adds 8 s (PlayScene.ts:1404).
2. **bug-high: mashing Space (the dash key) on the final blow skips the results screen and starts the next run.** [LIVE] The kit retries on
   SPACE/ENTER or a tap anywhere 400 ms after the results appear (packages/game-kit/src/scenes/GameOverScene.ts:11, 286-293). Shards are still saved, but
   the player never sees the victory or what they earned. Shot: playtest/live/04-after.png (in Loop 2 against the Frost Lich; R was never pressed).
3. **bug-high (mobile): portrait 390x844 shows a 390x220 letterboxed strip with about 5 px text and no "rotate your phone" prompt.** [HEAD] Shots:
   playtest/phoneP-zh/03-run1-idle-3s.png, 11-results.png. In landscape 844x390 the game is pillarboxed to 693x390 (scale 0.54). There, the card
   descriptions, pad labels and HUD numbers are about 7 to 9 px. Shots: playtest/phoneL-en/07-pause.png (blessing draft), 03-run1-idle-3s.png.
4. **ux: a win is titled "Game Over" / 「遊戲結束」, with a big "Score" and "NEW BEST" next to "DEMON LORD SLAIN!".** [HEAD] The kit's default left column
   is drawn because main.ts does not set customResultsScreen (games/chrono-blade/src/main.ts:11-33; Chrono Rush does, chrono-rush/src/main.ts:37).
   The screen also shows two retry instructions ("Tap anywhere to retry" plus PLAY AGAIN [R]) and both Home and "Back to lobby".
   Shots: desktop-en/10-results.png, desktop-zh/11-results.png, probe/02-timeup-result.png.
5. **bug-low: English strings in zh-TW.** [HEAD] Floating texts "+N ATK!" and "+N HP & DEF!" (sim.ts:307, 314), "FULL HP!" (PlayScene.ts:1160),
   "LEVEL N!" and "LV N! +2s" (PlayScene.ts:1107), the HUD label "FEVER" (PlayScene.ts:565, 1849), and "LOOP N" in the clock subtitle (PlayScene.ts:1858).
   Shot: desktop-zh/09-village-forge.png ("+7 ATK!" over 鍛造攻擊+).
6. **ux: parry, the headline mechanic, never happens.** [HEAD] "Boss Parries: 0" in every run in every config, because the boss dies before it fires
   much. The tagline promises "PARRY THE DEMON LORD". Shots: every */11-results.png.
7. **ux: first run economy floods the camp.** [HEAD] One 30 s win pays 164 to 186 shards. That buys rank 1 of all five camp upgrades at once
   (25 each) with about 45 left. In run 2 the clock starts at 33 s and HP at 120. The rest of the camp loses its pull immediately. Shots: */12-camp.png, */13-camp-after-buy.png.
8. **ux: the touch draft text tells touch players to "Click a card or press [1] [2] [3]".** [HEAD] The blessingSub string has no touch variant
   (strings.ts:28, 104). The [1]/[2]/[3] badges also show on touch (PlayScene.ts:1337). Shot: phoneL-en/07-pause.png.
9. **ux: the first 30 s say the clock is paused twice and then stop for a modal.** [HEAD] At the start, "MOVE OR DASH TO START CLOCK" and
   "SANCTUARY • CLOCK PAUSED" show together, and the controls banner (y=228) covers the first slime row. The level-3 blessing draft then opens about
   8 to 10 s in, mid-fight. Shot: desktop-en/03-run1-idle-3s.png, desktop-en/05-run1-fight-10s.png.
10. **bug-low: the "CHRONO SHRINE" label sits under the top-right HUD at spawn, so the free blessing is invisible on the first screen.** [HEAD]
    Shot: desktop-en/02-run1-start.png (top-right corner).
11. **ux: the forge pad title is hidden while the pad is in use.** [HEAD] The hero sprite and the "+7 ATK!" pop cover "FORGE ATK+" and its cost.
    The next cost (70 G) appears with no before/after stat. Shot: desktop-zh/09-village-forge.png.
12. **ux: camp's play button reads "PLAY AGAIN [R]" even on a first visit from the title screen** (CampScene.ts:84). [HEAD] Shot: */12-camp.png.
13. **bug-low (local adapter only): the pause menu's third button and the results "Back to lobby" button go to https://games.kymistudio.tw/.**
    [HEAD] This happens from a localhost build (kit.backToLobby, packages/game-kit/src/kit.ts:209-214). It is expected on the site. During local QA it
    is easy to tap by accident: the portrait run left the game this way, see phoneP-zh/12-camp.png.

Checked and OK: [HEAD] pause freezes the clock (27.2 stays 27.2 over 1.5 s). The meta save survives a reload. Camp purchases persist and apply in run 2
(t=33, maxHp 120). Loop 2 switches to the tundra biome and the Frost Lich (464 HP). The pad and fountain charge as expected. Escape is correctly ignored
during a draft. Time-up results show "TIME EXPIRED" with +8 shards (the minimum).
Not covered: the real touch joystick drag (movement was keyboard-driven in the touch contexts; HUD and card taps used real touch), audio, and
a long run that ends in "defeat".
