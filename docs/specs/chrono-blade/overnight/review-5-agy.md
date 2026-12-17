# Round 5 Code Review (agy)

1. **Leaked listeners & DOM node (`games/chrono-blade/src/rotate.ts:40,50-51`)**: `installRotatePrompt` registers `window` `resize`/`orientationchange` listeners and appends `#cb-rotate` to `document.body` without removing them on `game.events.once('destroy', ...)`.
2. **Input/pause bypass behind rotate overlay (`games/chrono-blade/src/PlayScene.ts:303-326,373-381,1940-1943`)**:
   - `onKeyDown` never checks `isPortraitTouch()`: on touch+keyboard devices, `Esc`/`P` calls `closePause()`, `R` restarts, and `1`/`2`/`3` exits `'blessing'` into unpaused play behind `#cb-rotate` (since `pauseForRotate()` skips `'blessing'`).
   - Save-load `.catch()` (`PlayScene.ts:373-381`) omits `if (isPortraitTouch()) this.pauseForRotate()`.
3. **Spec deviation in shard economy (`games/chrono-blade/src/sim.ts:97,483-484`)**: `IMPL-5.md:10-11` asked only for `kills * 0.75` and `timeLeft * 1.0`, but the diff also raised `UPGRADE_COSTS` (`[25,55,100,165,250]` → `[40,75,120,180,260]`) and cut boss share (`35` → `20`) and win bonus (`45` → `15`).

Old saves remain compatible (`MetaSave` unchanged). Minor leftover: literal `"G"` in `zh-TW` (`PlayScene.ts:647,1437,2070`).
