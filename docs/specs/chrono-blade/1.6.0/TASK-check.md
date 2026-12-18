# Verify: Chrono Blade 1.6.0 (working tree, uncommitted). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Implementer was Codex (impl-report.md). Read-only on source: do NOT edit games/ or e2e/. Do not commit/push, no hc send, no subagents.
Freeze the working tree build (npm run build for chrono-blade, copy dist to your scratch) and serve it, like check-7.

1. e2e: npx playwright test e2e/chrono-blade.spec.ts e2e/results.spec.ts (--workers=4 ok; report flakes separately). Codex could not run
   Chromium, so the new tests in e2e/chrono-blade.spec.ts run for the first time here.
2. Boss time: entering with left N gives timeLeft = 45+N (cap 90); notice shows "Boss time 45 + left N = T s" / 「魔王時間 45 + 剩餘 N = T 秒」
   with integer N, T; the clock HUD readable; a parry in the boss fight with timeLeft > 45 adds +2 and is NOT clipped to 45.
3. Prep overlay at the gate: en + zh text (no English in zh), keys 1/2/3, mouse click, touch tap (mobile context) all work; clock paused
   while open; Esc/pause and mashed keys do not break it; each option has its effect (parry reach 58 px, speed +15% only in boss,
   shield blocks one hit and ring shows/recharges after 6 s). Old 1.0.2/1.5.2 save loads, meta save has no bossPrep field.
4. Bot: run docs/specs/chrono-blade/1.6.0/bot.mjs on this build, same seeds and counts as before-1.5.2.md (loops 1/3/6/10, 3 runs each,
   sequential; the gate prep: press 1, and also do 1 extra run per loop with 2 and with 3 if time allows). Same metrics, including the
   longest no-enemy gap (450 px and anywhere). Put a before/after table next to before-1.5.2.md numbers.
5. Console errors (sequential runs) = 0. Screenshots of the prep overlay (en, zh, mobile) and the boss entry notice into playtest/ (gitignored)
   and list their paths.
Report docs/specs/chrono-blade/1.6.0/check-1.6.0.md: PASS/FAIL per item with numbers, then stop.
