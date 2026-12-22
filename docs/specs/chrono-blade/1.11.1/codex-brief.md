# Codex brief — Chrono Blade 1.11.1 (playtest feedback round 2)

Base: commit 721d640 (1.11.0). Read ../1.11.0/task.md and ../1.11.0/design-notes.md for context.
Change only games/chrono-blade/ and docs/specs/chrono-blade/1.11.1/. Failing tests first.

## User rulings (follow exactly)
1. Remove the ring that is always drawn around the hero. A ring shows only while guarding (including the gold iai cue).
2. No attacks while guarding or perfect guarding (already so; keep, cover with a test).
3. Dash damage is frontal only, not all around: define a cone (dash direction, half-angle and range as named constants)
   and draw the slash to match it. Applies to dash and iai slashes, including their follow-ups.
4. Dash has a ~3 s cooldown (named constant), starting at every dash including iai. During the cooldown: no guard,
   no perfect guard, no iai, no dash. Walking stays available so the player can dodge. This replaces the 600 ms
   movement cooldown and the "press during dash guards" rule. A press held when the cooldown ends gives ordinary guard
   only (perfect needs a fresh press). Show the cooldown clearly on the HUD and touch button, with feedback when a press is refused.
   The separate dash-slash recharge must not outlast or contradict this cooldown.
5. Auto-swing is 2x slower again: every weapon interval doubles (540/340/800 ms -> 1080/680/1600 ms).
6. Some monsters throw damaging projectiles: a readable wind-up first, then the projectile. Perfect guard deflects it,
   ordinary guard halves it, iai i-frames pass through it. No contact damage. Keep counts/speed modest and tunable.
7. zh-TW + English tutorial/strings explain the cooldown and frontal slash.
8. Version 1.11.1 (same places as 1.11.0).

Do not retune difficulty beyond these rulings; report numbers instead. Keep `__gk` bot hooks working and expose the
dash cooldown remaining in parryDebug.

## Acceptance
`npx vitest run games/chrono-blade`, `npx tsc --noEmit`, and `npm run build` in games/chrono-blade pass.
Write docs/specs/chrono-blade/1.11.1/impl-report.md (changes with file:line, constants table, projectile rules, known gaps).
Do not commit, deploy, call hc, or spawn sub-agents.
