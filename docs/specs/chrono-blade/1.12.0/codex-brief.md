# Codex brief — Chrono Blade 1.12.0 (tap / hold redesign)

Base: commit 8190304 (1.11.2). Scope: games/chrono-blade/ and docs/specs/chrono-blade/1.12.0/. Failing tests first.
These rules replace the earlier release/dash rules where they conflict.

## Rules (put every number in a named constant)
1. TAP = released in < 200 ms. No iai/dash slash, no dash movement. A tap opens the tier's perfect-guard window
   from the press; an early release does NOT cancel that window. Every tap, hit or miss, then costs a 1 s button
   cooldown (no press does anything, walking only), starting at release. A tap must never be a free probe.
   This replaces the old 450 ms timing lockout where it becomes redundant.
2. HOLD = 200 ms or more. Ordinary guard halves damage (a perfect guard can still happen from the press window).
   Release performs the dash (movement as now) with a 360-degree iai slash, radius 200 px (boss target radius
   counts). The 55-degree frontal cone is removed, including for Twin Echo and Thunder Dash follow-ups.
3. TIMED release (an attack that would hit the hero lands within 0-140 ms after release): 0.5 s invulnerability,
   iai damage x2.0 (replaces x1.4) and a clearly visible critical-hit effect (flash/label/particles).
4. A hold release costs the 3 s button cooldown (existing upgrade reductions still apply; the 1 s tap cooldown is fixed).
5. Cancelled hold (pause, blur, touch cancel, draft) with a perfect guard earned: 1 s cooldown if it was still a tap,
   3 s if it was already a hold; no slash. Without a perfect guard: as 1.11.2.
6. Boss stun meter: perfect guard keeps stunning as now. A timed iai adds 50 (was 35) and the meter does not decay
   while the button cooldown is running. Existing 6 s stun cooldown stays. Test: realistic consecutive timed iais
   on boss attacks can stun.
7. Perfect-guard counter (triple swing), auto-swing, goblin throws, difficulty values: unchanged.
8. HUD/touch button shows which cooldown is running. zh-TW + English tutorial explains tap, hold, release timing,
   both cooldowns. Results labels stay correct (define whether "iai" counts timed only; keep timed only).
9. Version 1.12.0.
Keep `__gk` hooks (guardDown/guardUp/predictNextImpactMs/parryDebug incl. dashCooldownMs) and add tapMs and
boss stun meter to parryDebug.

## Acceptance
`npx vitest run games/chrono-blade`, `npx tsc --noEmit`, `npm run build` in games/chrono-blade pass.
Write docs/specs/chrono-blade/1.12.0/impl-report.md (changes file:line, constants, edge-case decisions, gaps).
Do not commit, deploy, call hc, or spawn sub-agents.
