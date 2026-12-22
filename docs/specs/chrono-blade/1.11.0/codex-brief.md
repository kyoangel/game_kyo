# Codex brief — Chrono Blade 1.11.0 (one-button guard / iai)

Read `docs/specs/chrono-blade/1.11.0/task.md` (the user's full spec) first, then the 1.10.0 code in
`games/chrono-blade/src/` (sim.ts, PlayScene.ts, strings.ts, parry.test.ts, results*.ts) and the
1.10.0 report conventions in `docs/specs/chrono-blade/1.10.0/`.

## Your job (implementation only)
Implement spec items 1-9 in `games/chrono-blade/`. Bump version to 1.11.0 (same places 1.10.0 was bumped:
index.html / game.json / BUILD_INFO if applicable — grep "1.10.0").
- Replace separate block + dash buttons with ONE input: Space (desktop) / one on-screen button (touch).
  hold = guard (damage x0.5); press within a short window before an enemy hit lands = perfect guard
  (no damage, knockback for minions, boss parry feeds the existing 1.10 stun accumulation/cooldown/decay).
  release = dash; release within the enemy-attack window = iai (invulnerable frames + one-step-higher
  damage, no chained payout). Hit after the dash starts = normal damage (iai i-frames only for that segment).
- Remove enemy contact damage. Every enemy type needs a readable wind-up telegraph before it deals damage.
- Lower auto-swing frequency; DPS should shift to iai / perfect-guard counters. Document the numbers.
- Boss air-stun: boss must land / drop to an attackable height while stunned.
- Tutorial/hints/strings: zh-TW + English (browser language), explain hold / release / timing.
- Results screen: add perfect-guard count and iai count.
- Keep the bot hooks (`__gk` on local builds) working and extend them for the single button
  (hold/release API) so bot scripts can drive: always-hold, perfect-guard, iai, button-mash.
- Add vitest unit tests first (red-green) for: guard halving, perfect-guard window, iai window + i-frames,
  no contact damage, boss lands on stun, i18n dict completeness.
- Decide guard-time movement/attack rules yourself and write the reason in `docs/specs/chrono-blade/1.11.0/design-notes.md`.

## Do NOT
- Do not deploy, push, force-push, delete files outside your changes, or touch other games / prototypes/.
- No Playwright/browser screenshots, no bot matrix (separate verification agents do that).
- Do not call hc or spawn sub-agents.

## Acceptance
- `npx vitest run games/chrono-blade` (or the repo's equivalent) passes; `npm run build` in games/chrono-blade passes.
- Write `docs/specs/chrono-blade/1.11.0/impl-report.md`: what changed (file:line), constants table
  (windows ms, damage multipliers, swing interval before/after), tuning knobs, known gaps. Conclusions only.
- Do not commit; leave changes in the working tree.
