# Codex brief — Chrono Blade 1.11.2 (one button, one cooldown)

User ruling: perfect guard, guard and iai are successive states of one button. Press judges perfect guard,
holding is guard, release is iai/dash. One full operation ends in one 3 s cooldown; during it no press does
anything (walking only). This applies equally to the perfect-guard path and the iai path.

The lead's reading of 1.11.1 (commit 085e772): release already always dashes and starts the cooldown, including
after a perfect guard. Verify that with tests rather than trusting it.

## Do
1. Tests for: perfect guard -> keep holding -> release starts the cooldown, then press/perfect/iai are refused;
   same for release right after a perfect guard. Report whether they pass on unchanged code.
2. Find and close paths that end an operation WITHOUT cooldown after it gave value: cancelGuard (pause, window
   blur, touch cancel), level-up draft, draft re-arm. Rule: if a perfect guard happened during this hold and the
   hold ends for any reason, the cooldown starts (no slash on a cancel). A cancelled hold that gained nothing:
   keep current behaviour. Failing test first.
3. Check the perfect-guard counter (triple swing): it is automatic attack, not a button action; leave as is,
   but state in the report whether it runs during the cooldown.
4. zh-TW + English tutorial: say that perfect guard, guard and iai share one cooldown that starts on release.
5. Version 1.11.2 (same places as 1.11.1). No balance changes (damage, i-frames, windows, cooldown length,
   upgrade cooldown reductions).

Scope: games/chrono-blade/ and docs/specs/chrono-blade/1.11.2/ only. vitest, `npx tsc --noEmit` and the game
build must pass. Write docs/specs/chrono-blade/1.11.2/impl-report.md (conclusions, file:line).
Do not commit, deploy, call hc, or spawn sub-agents.
