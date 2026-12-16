# Harbor Handoff 0.5.6: Daily Challenge wording, history order, first-run tutorial

Repo: /Users/kyolai/Projects/Personal/game-factory (master). You are the implementer. Do it yourself: no subagents.
Do not commit, push, deploy or delete files. Do not touch ../kymistudio-games or submission/ builds (the lead rebuilds them).
Scope: games/harbor-handoff, e2e/harbor-handoff.spec.ts, e2e/site-mobile.spec.ts if it needs it, submission/harbor-handoff/LISTING.md wording.
Tests first where practical. Keep it small; match the existing style.

## Why
The owner read "每日練習" as "something to practise every day". And new players need a short guided start.

## 1. Wording (use exactly these; keep the dictionary keys as they are)
| key | en | zh-TW |
|---|---|---|
| hud.daily | CHALLENGE · {date} | 本日挑戰 · {date} |
| daily.name | Daily Challenge | 本日挑戰 |
| daily.practice | Replay challenge | 重玩挑戰 |
| board.practice | Replay mode · beat your best | 重玩模式 · 可刷新最高分 |
| mission.daily | Complete the Daily Challenge | 完成本日挑戰 |
| results.daily | Challenge done · {date} | 本日挑戰完成 · {date} |
| results.dailyPractice | Replay done · {date} | 本日挑戰重玩 · {date} |
"每日任務 / Daily missions" stays. LISTING.md: "A Daily Challenge with the same timetable for everyone".
Afterwards no player-visible "Daily Shift", "practice", "每日班次", "每日練習" or "練習模式" may remain.

## 2. History order
The seven-day history on the board goes oldest (left) to today (right). Today, the last item, needs a visible highlight and `aria-current="date"`: there is none today, so add a small one that fits the panel style. Nothing else about the history changes.

## 3. First-run tutorial: 3 steps, game clock stopped in each
State: its own key through `kit.save`, `harbor-tutorial`: absent, `'started'` or `'done'`. `harbor-progress` format must not change.
Run the tutorial when the state is `'started'` and `progress.shifts === 0`, or when the state is absent AND there is no saved progress (`data === null`) AND the kit best is 0. Anyone else (any older save, even with shifts 0) never sees it. Write `'started'` when it begins, so a reload halfway shows it again, and `'done'` on finish or skip. Put the decision in a small pure function with unit tests.
It only runs on the first regular Market shift. Restart from the pause menu while it is unfinished begins it again at step 1.

Steps:
1. `dock`: at elapsed 0, before anything moves. Frame the whole dock column that has the first ferry (ferry through queue, the area that accepts taps). Text en "Tap this dock to slide the gangway over." zh "點這座碼頭，登船橋就會移過去。" Continues only when the player chooses that dock: pointer released inside its column (so a tap and a drag both work) or its number key. Every other canvas tap, drag or key does nothing. Then the gangway moves there and the clock runs.
2. `ferry`: when the first passenger has boarded, stop again. Frame that ferry: its countdown ring and the boarded/seats label. Text en "The ring counts down to departure. Fill every seat before then for bonus points." zh "圓圈是離港倒數。離港前坐滿，就有額外加分。" Button en "Got it" zh "知道了".
3. `stamps`: right after step 2, still stopped. Frame the stamps readout at the bottom right. Text en "Every point earns a stamp. Spend stamps on upgrades after the shift." zh "每得 1 分就有 1 枚印章，班次結束後可以買升級。" Button en "Start" zh "開始". Then `'done'` and the clock runs.
Every step shows a small "Skip tutorial" / "跳過教學" button and a step count like "1/3". Skipping writes `'done'` and the shift simply continues (from elapsed 0 if skipped in step 1; the old hint then shows as before).

Behaviour:
- While a step is open use a separate scene mode so `step()` is never called: elapsed, score, queues and ferries stand still for as long as the player takes. Call `kit.session.pauseGameplay()` / `resumeGameplay()` around it. Blur, Escape and the pause button must not break it or leave it stuck (a step is already a pause; hiding the pause button during a step is fine, the sound button keeps working).
- Between steps 1 and 2 the game is normal play: pause, blur and Escape work as always and resume goes on to step 2.
- Same simulation results as without the tutorial for the same moves at the same elapsed times. No balance, score or timetable change.
- Hide the old yellow hint callout while a step is open; the bubble replaces it.

Look: a DOM overlay in its own small file (for example `tutorial.ts`), positioned from canvas coordinates converted to page pixels, updated on resize and rotation. A gold rounded frame around the target with a gentle pulse (none with prefers-reduced-motion), the rest of the screen dimmed (a large box-shadow on the frame is enough). One bubble with the text, step count and buttons, styled like the existing panels.
- Bubble never overlaps its target frame, never leaves the screen, and font is at least 14 px on a phone. Check 1280x720, 390x844, 844x390, 800x450 and 360x640, both languages.
- Buttons at least 40 px high on phones. The skip button is secondary and smaller in weight.
- The target in step 1 must be tappable through the overlay. Focus goes to the main button in steps 2 and 3; in step 1 do not steal the number keys. Bubble has role="dialog" or an aria-live region so screen readers announce it.
- Remove all listeners and nodes on scene shutdown.

## 4. Other
- games/harbor-handoff/game.json version 0.5.6.
- Dictionary test: new keys in both languages, no hard-coded player text.
- Test hook: expose `tutorial: 'dock' | 'ferry' | 'stamps' | null` in `__harbor.state`, and give `advance()` no effect while a step is open.
- Existing e2e tests start from empty saves and would meet the tutorial. Mark it done in them through one shared helper (init script that sets the `harbor-tutorial` key), except for the new tutorial tests.

## 5. Tests to add
Unit: tutorial decision table (new player, started, done, old save with shifts 0 / introSeen / only kit best), history order, dictionary.
E2E (one describe block): 
- fresh player: each step opens, elapsed is unchanged after a 1.5 s real wait and after `advance(5000)`, wrong dock and wrong key do nothing in step 1, all steps can be finished by touch/mouse, clock runs after, reload and the next visit show no tutorial;
- number key and drag also complete step 1;
- skip in step 1, and skip in step 2: never shown again after reload;
- reload halfway shows it again;
- old save: not shown;
- bubble inside the screen and not over the frame, at the five sizes in both languages;
- history dates ascending with today last and highlighted.

## Checks and report
Run `npx tsc --noEmit` (or the repo's typecheck script) and the harbor unit tests. You cannot open ports: leave Playwright to the lead but make sure `--list` finds the tests.
Write dist/tut/impl-report.md: what changed per file, decisions, anything not done, commands with results. Reply with one line when finished.
