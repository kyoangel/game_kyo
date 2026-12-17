# Harbor Handoff 0.5.7: the tutorial explains the ferry timetable

Repo: /Users/kyolai/Projects/Personal/game-factory (master). You are the implementer. Do it yourself: no subagents.
Do not commit, push, deploy or delete files. Do not touch ../kymistudio-games or submission/ (the lead rebuilds them).
Scope: games/harbor-handoff and e2e/harbor-handoff.spec.ts. Do NOT change timetable.ts, tuning.ts, shift.ts or any balance.
Round 11 (`round11-tutorial.md`) still applies except where this file differs.

## Why
The owner played 0.5.6: the tutorial never says when ferries come or how to read them (seats, seconds). Also two ferries often arrive together and nothing says what to do.

## Four steps: dock, ferry, next, stamps
1. `dock`: unchanged.
2. `ferry`: opens on the first boarding, as now. The frame must sit on the ferry's information, not on the whole ship: the tight union of the route badge, the countdown ring with its seconds, the seat dots and the seats label, plus about 5 units of margin. Funnel and hull ends outside it. Get positions from the same constants used for drawing where you can (a small shared constant is better than a copied number).
3. `next` (new): right after step 2, still stopped. Frame the "Next ..." chip of the dock whose next ferry arrives soonest.
4. `stamps`: unchanged.
Count label {step}/4. Buttons: steps 2 and 3 "Got it", step 4 "Start", skip in every step.

## Text (dictionary, exact)
| key | en | zh-TW |
|---|---|---|
| tutorial.ferry | This ferry has {seats} seats and leaves in {seconds}s. The ring is the countdown. On board: {count}. Fill every seat for +{bonus} points. | 這艘 {seats} 人座，再 {seconds} 秒離港，圓圈就是倒數。已登船 {count}，坐滿多加 {bonus} 分。 |
| tutorial.next | The next ferry is shown here: {seats} seats, arriving in {seconds}s, for {route} passengers only. When two arrive together, pick one you can fill. If you can fill both, start with the one leaving sooner. | 下一艘看這裡：{seats} 人座、{seconds} 秒後到港，只載 {route} 乘客。兩艘一起來時，挑坐得滿的；都坐得滿，就先載先離港的。 |

Values come from the live shift, never typed in: they must equal what the canvas shows at that moment (same rounding as the ring and the chip; share the rounding instead of repeating it if that is simple). {count} is like 1/7. {bonus} is TUNING.fullBonus.
If no next ferry exists (not possible in the first timetable), go straight to `stamps`.
Everything else is as before: clock stopped in every step, first visit only, old saves never, skip stores 'done', keyboard, focus, reduced motion, same simulation results.
Bubble never covers its frame and stays on screen with text of at least 14 px and no inner scrolling, at 1280x720, 390x844, 844x390, 800x450, 360x640, both languages.

## Tests
- Update the existing tutorial tests and the `tutorial` hook type to four steps.
- E2E, both languages: the numbers in the bubble of steps 2 and 3 equal the canvas labels (`dockClocks`, `fillCues`, `forecasts` in `__harbor.state`) and the sailing data; the frame in step 2 contains the clock and seats label and is clearly smaller than the old ship frame; the frame in step 3 contains the forecast chip of the right dock; elapsed stays still in all steps.
- Unit: dictionary completeness (both new texts have the same slots).
- games/harbor-handoff/game.json version 0.5.7.

## Report
Run the typecheck and the harbor unit tests. You cannot open ports; make sure Playwright `--list` finds the tests.
Write dist/gap/impl-report.md: changes per file, decisions, commands with results. Reply with one line when finished.
