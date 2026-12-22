# Chrono Blade 1.13.0 — implementation brief (playtest round 3)

Repo: /Users/kyolai/Projects/Personal/game-factory, game in games/chrono-blade. Do not commit, do not push,
do not start other agents. Do not touch files outside games/chrono-blade and docs/specs/chrono-blade/1.13.0
(there are unrelated uncommitted changes in the repo: leave them alone). Write failing tests first.

## 1. Bug: stunned boss cannot be hit (root cause already located — confirm it with a failing test)
- `applyBossDamage` (src/sim.ts ~830): while staggered, damage is limited to BOSS_STAGGER_DAMAGE_CAP (30% max HP).
  Once used up, requestedDamage = 0 and armorBlocked = false, so `damageBoss` returns early: no number, no flash,
  no sound, no hint. A single 2x iai can use the whole budget.
- Parry stun (`parryStunTimer > 0`, not staggered) still applies armorMult (0.08 on Normal, 0 on Demon).
- Fix, one rule: a stunned boss (staggerTimer > 0 OR parryStunTimer > 0) always takes real damage, at least
  `max(0.25, armorMult)` of raw damage (new constant BOSS_STUNNED_DAMAGE_FLOOR). Keep 2x up to the 30% stagger
  budget; after it, hits continue at the floor. Only the 2x portion counts against the budget. A single hit that
  crosses the budget must never deal less than the floor amount. Lock-line behaviour (hard tier) is unchanged,
  but if a lock line clamps damage to 0 the player must see the armorSealed hint.
- Second, smaller cause: `tryAutoCleave` triggers on the boss at `d < cleaveRange*1.18 + 48` while the hit reaches
  `cleaveRange + BOSS_TARGET_RADIUS`, so greatsword / fever swings can whiff and eat the cooldown. Use the reach.
- Regression tests for both.

## 2. Contact damage (reverses 1.11.0 "no contact damage")
- Touching a minion (center distance <= CONTACT_RADIUS = 34) hurts: round(enemy atk * 0.6), via damageHero.
- Guard (hold) and perfect guard (tap) do NOT reduce or stop contact damage. Telegraphed lunges and thrown
  projectiles stay exactly as today (guardable).
- A separate hero contact i-frame of 0.8 s after a contact hit (it must not block attacks or projectiles).
- Exempt: iai invulnerability (the 500 ms window) and existing invulnTimer; stunned enemies (stunTimer > 0);
  an enemy whose lunge is live and unspent (the strike rule handles it); 0.6 s grace for an enemy after its own
  strike resolved (hit, block or parry), so blocking is not followed by an instant contact hit.
- Applies to slime, goblin, knight and the new mini-bosses. NOT to the final demon boss body.
- Put the decision in a pure sim function and unit test every exemption.

## 3. Movement speed
- Base hero move speed 280 -> 215, +10 per level above 1, level bonus capped at +80 (L9). Weapon, fever,
  camp swiftness and boss prep multipliers still multiply. Keep the existing atk/HP per level.
- Make sure every minion walk speed (ENEMY_MOVE_SPEED) stays below 215 * slowest weapon mult; report values.
- On level-up show a floating "Speed up" text (en + zh-TW).

## 4. Skills: exactly three, earned from mini-bosses, one rank each
- Remove level-up blessing drafts, the eastern shrine draft (remove the shrine object and its texts) and the
  vampiric-edge, twin-echo and chrono-freeze blessings. No random pool, no draft UI. MetaSave must not change.
- Three skills:
  - whirlwind: every 2nd swing is 360 degrees with +38% range (today's rank 2).
  - thunder-iai (rename of thunder-dash): every iai slash calls 3 lightning strikes (atk*1.2 each) along the dash,
    in overworld and boss arena. No cooldown reduction any more.
  - parry-mastery (today's fireball-parry rank 2): perfect window +55 ms, reflected hits add 78 boss stagger.
- Mini-bosses, one per skill, spawn once per run when kills reach 14% / 38% / 65% of the gate quota, in this order:
  Slime King (kind slime, hp x10) -> whirlwind; Goblin Chief (kind goblin, always a thrower, hp x7) -> parry-mastery;
  Knight Captain (kind knight, hp x6) -> thunder-iai. Only one alive at a time (the next waits).
  They reuse the kind's AI and telegraphs, are visibly bigger with a crown/outline, name label and wide HP bar,
  ignore knockback, still stun on perfect guard, do not count against MAX_LIVE_ENEMIES limits that would block
  their spawn, and are announced by a banner plus an off-screen direction arrow.
- On death: kill counts normally, +6 s time, and a relic drops with a light pillar. It never expires and also has
  an off-screen arrow. Walking onto it grants the skill with a short ceremony (brief hit-stop/flash, burst, large
  centred card with skill name and one-line effect for ~2 s, non-blocking, enemies within 160 px pushed back).
- A relic or living mini-boss must not block the demon gate. HUD shows the three skill slots (empty / owned).
- Results screen and any blessing list must show owned skills correctly.
- Expose on the scene's existing debug surface what a bot needs: mini-boss position/alive, relic position, owned
  skills, contact damage total.

## 5. Tutorial / copy (en and zh-TW, both)
Contact hurts and guard cannot stop it; skills come from mini-bosses' relics; levelling up makes you faster.
Remove any stale mention of blessings, the shrine, or "no contact damage". Dictionary completeness test must pass.

## Finish
Bump game.json to 1.13.0. Run `npx vitest run games/chrono-blade`, `npx tsc --noEmit`, `npm run build`.
Write docs/specs/chrono-blade/1.13.0/impl-report.md (what changed, deviations, anything you could not do).
Then report with `hc send t9n "<short result>"`.
