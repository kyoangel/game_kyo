# Chrono Blade design principles

Decided by the user on 2026-12-18 at 12:17. Each later change and each review checks against this file.
Every principle has an acceptance test. A version that misses one says so in its report.
The bots and seeds are described in `docs/specs/chrono-blade/1.6.0/bot.mjs` and `before-1.5.2.md`.

Sources the user named:
- Chen 2007, "Flow in games"
- Hunicke & Chapman 2004, "AI for Dynamic Difficulty Adjustment in Games"
- Xue et al. 2017, "Dynamic Difficulty Adjustment for Maximized Engagement in Digital Games"
- Ryan, Rigby & Przybylski 2006, "The Motivational Pull of Video Games: A Self-Determination Theory Approach"
- Juul 2013, *The Art of Failure*
- Clark et al., near-miss studies

## P1. Flow: the minion phase never goes quiet

Rule: spawn intensity follows the player's kill speed. Faster killers get waves sooner and slightly larger. A slow player still always has
enemies coming at them. There is no fixed lull between waves.

Acceptance, measured with the bot over 3 runs each on loops 1, 3, 6 and 10:
- The longest stretch with no live enemy within 450 px of the hero is **< 2.0 s**. The window runs from the first input until the gate
  quota is met.
- This holds for the normal hunt bot and for a **slow bot** that attacks at half the rate.
- Density is kept at both speeds: the mean number of live enemies within 450 px is ≥ 3 for both bots. The ratio of the slow bot's density
  to the fast bot's density is between 0.6 and 1.4.

## P2. Dynamic difficulty: invisible tuning, visible rules

The visible rule stays as it is: boss time = 45 + the seconds left, capped at 90 (1.6.0). It is shown on entry.

Invisible tuning must not be shown to the player. It must never take away a win the player has already earned, such as HP they have
already lost.
- Overworld: spawn rate and wave size follow kill speed (P1).
- Boss: mercy for players who do not parry. Pressure for players who parry well and have a lot of time.

Acceptance, measured in the boss fight on loops 1, 3 and 6 with 3 or more runs each:
- A **no-parry bot**, which never reflects a fireball:
  - Win rate between 20 % and 80 %. It is not 0 and it is not a sure thing.
  - Its fights are longer than the parry bot's.
- A **parry bot** (the normal hunt bot, prep 1):
  - It still feels pressure: it loses at least 25 % of its max HP in the boss fight, on average.
  - The time surplus (a 45–90 s clock) does not make the fight safe.
  - Win rate ≥ 80 %.

## P3. Competence: skill growth comes first

Rule: the player sees their skill. The results screen shows skill metrics in both languages:
- the number of parries
- the number of armor breaks (staggers)
- the longest stretch without taking damage

Stat growth (enemy numbers per loop) must never fully cancel the player's upgrades.

Acceptance:
- The results show the 3 skill metrics in en and zh. The values match the run state.
- A table for loops 1–10 that uses the expected camp ranks for that loop. For slimes and goblins, the hits needed to kill at loop N are at
  most the loop-1 value + 1.
- At the same loop, camp rank 5 kills ≥ 30 % faster than rank 0.
- Both of these come with numbers from `games/chrono-blade/scripts/balance-table.ts`.

## P4. Near-miss: a loss shows how close it was

Rule:
- A boss-fight loss shows the boss's remaining HP as a percentage.
- Below 10 %, the screen shows a dedicated "so close" message.
- Time-up and defeat have separate titles and separate near-miss lines.
- All of this is in both languages.
- A loss in the overworld shows how far the player was from the gate (kills to go).

Acceptance:
- Results screenshots in en and zh for each case:
  - defeat at 40 % boss HP
  - defeat at 7 %
  - time-up at 7 %
  - an overworld defeat
- The near-miss line appears only below 10 %.
- No English appears in the zh screens.
