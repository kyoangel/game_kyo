# Chrono Rush 1.2.0, polish round 1: a complete first three minutes, and time as the currency

Background: `docs/specs/game-design/rush-revival/report-2-rejection-reason.md`. The store rejected the game for "quality" with no details. This round must (a) make the first three minutes feel like a full game, (b) move the core away from Half-Minute Hero, (c) make phone portrait fully playable.

Stop rule: if it still feels like a demo or like Half-Minute Hero, we say so and stop. No later-round work here.

## Core rule: seconds are the only currency inside a stage
1. The clock starts at 20 s (was 30) and never stops once the player has moved, in villages included. Only Pause and cutscenes stop it.
2. Gold is gone from stages: no gold on the HUD, no gold drops, no gold prices.
3. Every monster carries seconds. The first time it is beaten in a run it gives them, shown as "+1.5s" flying to the clock. Monsters that come back give XP only and look visibly "spent" (no hourglass mark), so farming cannot go on forever.
   Starting values to tune by simulation: zone 1 about 1 s, zone 2 about 1.5 s, zone 3 about 2 s.
4. Villages sell for seconds: sharpen weapon, fortify armor, heal, elixir. Prices are small round seconds that rise with each level (start from 2, 3, 4, 5, 6). A purchase that would leave under 3 s is refused with a clear reason. The clock visibly drops by the price.
5. The village is a stall, not a screen: walking up to it opens a compact panel that leaves the field, clock and hero visible; the world keeps running; walking away closes it. Keys 1-4 and taps buy. No full-screen overlay and no accidental trap. Grey out what cannot be bought and say why.
6. Seconds left when the boss falls become bonus crystals (visible on the result screen: "12 s left = +12"), so spend or save is a real choice. Medals still use time left; retune their thresholds. Keep crystal income within about 25% of 1.1.0 for a comparable clear.
7. Old gold effects keep their save ids and change meaning: camp talent `gold` = more seconds from monsters (keep modest); weapon/armor gold passives likewise; `goldPouch` boost = first two village purchases free. The second hero's old trait "village does not pause the clock" is now the rule for all: keep her +10 s and give her a small drawback that fits (for example prices +1 s). The third hero keeps no-village and kill growth.
8. Remove the crystal-paid revive. The rewarded-ad revive stays where the platform has ads.

## Difficulty
- Stage 1 for a new save: running straight to the boss and mashing must lose. Hunting a few monsters and buying at least one or two upgrades must win with seconds to spare. Raise the boss, not the fuss: monsters in stage 1 stay easy.
- Stages 1-5 must be reachable for an ordinary player with normal camp purchases.
- All 50 stages stay beatable with the gear and talents a player plausibly has there. Write a deterministic run simulator (walk, fights, pickups, stall, boss with dodging quality as a parameter) with at least these bots: `rusher` (straight to boss), `hunter` (fights only, never buys), `planner` (hunts then buys then boss), `hoarder` (hunts too long). Assert in tests: rusher loses stage 1, planner wins stages 1-5 with ordinary gear and every stage to 50 with plausible gear, planner beats hunter and hoarder on time left or win rate, no infinite farming.

## First three minutes (new save)
1. Title: PLAY is the one obvious action.
2. Stage 1, first 30 s: the goal and controls are clear without reading a paragraph. A small three-step tracker: hunt monsters for seconds, spend seconds at a village, beat the boss. Steps tick off as they happen. The clock waits until the first move, as today.
3. Victory: celebration of about 2 s (skippable), then the result screen. No credits after stage 1. Credits play only after stage 25 and stage 50.
4. One result screen in one visual style: what happened, seconds left to crystals, medal, crystals total, what is new (next world, gear unlocked, affordable camp talent) and one big main button: Next stage (or Retry after a loss). Camp and Home are small secondary buttons. No second "Game Over" column, no duplicate retry.
5. After the first clear the player can afford at least one camp talent, and Camp is visibly offered without forcing it.
6. From boss defeat to playing stage 2: possible in 4 s or less of waiting.
7. A loss says the one thing to try next and restarts in one press.

## Phone portrait and landscape
- `orientation` becomes `any`: a real portrait layout (720x1280 design size, as the other `any` games do), not a letterboxed strip. Every screen: title, stage, stall, boss arena, pause, cutscenes, credits, results, camp with all tabs, boss rush.
- Text at least 12 CSS px on a 390x844 phone; touch targets at least 44 CSS px; nothing important under thumbs or outside the canvas.
- Touch: joystick area, a DASH button and, in the boss arena, a JUMP button. Dragging up may stay as an extra.
- Rotating mid-run must not lose the run or stop the clock rules.
- Desktop 1280x720, 800x450 and phone 844x390 must look as good as before.

## Names
Replace names close to other games, in English and Chinese: TIME GODDESS, ALUCARDO / Alucard Jr., CHRONO QUEST and any "Hero 30"-like wording. Use short original names. Internal ids and save keys stay.

## Must keep
50 stages, boss rush, camp, skins, all existing saves (same keys; `sanitizeMeta` accepts every old save; nothing owned is lost), music and sounds. No new dependencies, no emoji added to the UI.
Do not touch the other games' behaviour. Small opt-in additions to `packages/game-kit` are fine when defaults stay identical.

## Not in this round
Full art pass of the arena, auto-pause on blur, daily challenge, new covers, submission package.
