# Neon Rush: Storm Bosses (working title) - stages + boss design spec

Status: approved 2026-12-04. Name "Neon Rush: Storm Bosses", slug `neon-rush-stages` (final). All section 9 defaults accepted; stage 3 difficulty tuned after the owner's playtest.
Inputs: `docs/specs/game-design/research-boss-stages.md` (sections 2, 6, 8), the superseded Phase B-D of
`docs/plans/2026-11-28-dodge-drop-pre-resubmit-zones-hooks-planes.md`, and the dodge-drop source (file:line below).
Plan: `docs/plans/2026-12-02-neon-rush-stages-boss.md`.

## 1. Scope (owner decisions, binding)

- This is a SEPARATE NEW GAME. `games/dodge-drop` (Neon Rush, endless) is not changed by this work. The new game lives in
  `games/neon-rush-stages`, starts as a copy of the needed dodge-drop modules and shares only `packages/game-kit`.
- No save migration: the new game has its own save namespace. Medals, goals, missions, rank are designed from scratch.
- Boss win = survive a scripted 3-phase attack pattern while a visible bar runs down. Graze-damage / eat-the-attack: later.
- Stages only (no endless). 3 stages first, about 1.5 min each (ramp 55-60 s + boss 30-45 s). Stages 4-5 are added by data.
- After a death: restart free at the start of the failed stage. Bosses are original procedural Phaser Graphics (neon night
  sky / storm cloud theme). Existing audio only. Kept as is: hit box, drag control, 8 chubby planes, Chomp (cube face),
  graze gauge -> shields, shop / upgrades / boosts.
- Site-only until the owner has played it. Only this game is later submitted to CrazyGames (new submission, owner clicks Submit).
  Neon Rush stays site-only. Version starts at 0.1.0.

## 2. Research fun-elements -> design

| # | Research element | Design here |
|---|---|---|
| 1 | Boss = survive a scripted escalating pattern | Each stage ends in a boss that runs 3 authored phases; surviving to the end wins (`bossScript.ts`) |
| 2 | Phases tied to a visible bar | Boss bar drains over 3 notched sections; death reads "got to phase 3" |
| 3 | Boss = final exam of the stage | Boss patterns recombine that stage's ramp hazards (rain, stairs, walls, swaying clouds, thunder columns) |
| 4 | Pattern rhythm / music | Boss plays the existing Rush / Overdrive loop; attacks keep the 0.4 s chevron telegraph. No beat-sync (not required) |
| 5 | Section retry, not full restart | Free restart at the start of the failed stage; Boss Aid shield after 3 deaths in a row |
| 6 | Named tiers unlocked by a milestone | Stage select with unlock-by-boss-clear and a medal per stage |
| 7 | Biomes change the rules, not only the tint | Stage 2 adds swaying clouds, stage 3 adds thunder columns (old plan Phase C, now stage content) |
| 8 | Small cumulative goals | Missions stay, plus two boss missions; every try advances something |
| 9 | Short attempt, instant retry | A try is 85-100 s; boss 30-45 s; one tap on Play again |
| 10 | Collection | 8 chubby planes + Shop kept |
| 12 | First boss beatable by anyone; length scales | Stormling is 30 s at 0.85 speed, no walls in phase 1; last boss is the longest (45 s) |
| 11 | Daily seed | Out of scope |

## 3. Stage table

All speeds, wave kinds and rushes still read ONE difficulty clock (`spawnInterval`/`fallSpeed`/`speedBoost` `src/difficulty.ts:16,22,34`,
`waveKindAt` `src/waves.ts:32`). A stage is just a window on that clock, so the
fairness validator (`firstDeadEnd`, `src/fairness.ts:43`) keeps working unchanged. Windows were chosen so rush / Overdrive /
surge events fall where intended (guarded by a test).

| Stage | Name / look | Clock window | Ramp | Boss | Ramp content | Events in ramp | Music |
|---|---|---|---|---|---|---|---|
| 1 | Night Sky (current look) | 0-85 | 55 s | Stormling 30 s | rain, wall, stairs, zigzag (existing cycle) | rush at 45 s | normal loop, Rush loop in boss |
| 2 | Dusk Drift (purple-orange tint) | 76-172 | 60 s | Gloom Whale 36 s | as stage 1 clock 76-136 + 25 % swaying clouds | rush at 90 s, OVERDRIVE at 120 s | Overdrive loop from clock 120 |
| 3 | Thunder Fields (dark teal, lightning flashes) | 150-250 | 55 s | Thunder Titan 45 s | Overdrive speed + 25 % swaying + 12 % thunder columns | surge at 180 s | Overdrive loop throughout |

- Total about 85 / 96 / 100 s (research: ~1.5 min). A full clear is 4.5-5 min plus retries (research target 6-10 min incl. failures).
- Stage 3 runs at the old 150-250 s speed (Legend-level). It is for players who beat 1 and 2; the assist and Boss Aid exist
  for the others. Open question 5.
- Adding stage 4/5 = adding a `StageDef` row + a `BossDef` (data only). Surges repeat every 30 s from 180 s, so a stage after
  250 s must place its boss around the surges (the events test lists them).

## 4. Bosses (original, procedural)

Look: a big cute-angry storm cloud sits at the top of the field (behind blocks, below the HUD), built from Phaser Graphics
ellipses with two eyes that follow the plane, a mouth that opens 0.35 s before each attack wave, and a lightning crown that
flashes when a phase starts. Same chubby, outlined style as the planes. Win: it puffs into stars and the blocks dissolve.

| Boss | Stage | Length | Speed | Look | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|---|---|---|---|
| Stormling | 1 | 30 s (10/10/10) | x0.85 | small round grey-blue cloud, big eyes, cheeky grin | "Shower": rain + stairs (the ramp, slower) | "Curtains": walls with moving gap, zigzag | "Burst": pincer (two walls 0.9 s apart), heavy rain, wall |
| Gloom Whale | 2 | 36 s (12/12/12) | x0.90 | purple whale-shaped cloud, sleepy eyes, drifting body | heavy rain + stairs (swaying clouds) | walls, pincers, zigzag | pincer chains, stairs, heavy rain |
| Thunder Titan | 3 | 45 s (15/15/15) | x0.85 | tall dark cloud, lightning crown, glowing eyes | "Fence": picket fence of thunder columns + wall | pincer + fence + wall | pincer / fence / pincer / heavy rain; surges at 210 s (boss intro) and 240 s (phase 3) are authored beats |

- Phase 2 and 3 start with a 1.2 s calm (`rest`) so the phase banner and flash read before the first wave.
- Telegraphs: every block keeps its chevron (`TELEGRAPH` 0.4 s, `src/PlayScene.ts:48`, `acquireChev` `:885`); thunder columns get a
  yellow chevron; the boss opens its mouth on the first pending wave; a RUSH / surge keeps its 3-2-1 countdown (`WARN_LEAD` 3 s).
- Bar: while the ramp runs the HUD bar fills toward the boss ("Boss in 23 s"); at the boss it refills and DRAINS like a
  health bar with two notches (phase borders) and the boss name; empty = win. Open question 2.
- Win condition: boss time reaches the end of phase 3 while alive. No hit points; shields still absorb hits.
- Fairness: ramp AND boss spawns go through the same validator (`SpawnScheduler.prune`). Authored patterns are fair by
  construction (a lane is always >= 2.2 hit boxes wide) and need pruning for < 5 % of boss spawns (tested).

## 5. Flow: select, unlock, resume

- Title: three stage chips replace the Bronze/Silver/Gold start chips (`titleExtras.ts:14-19`). Locked chips show a padlock
  and the toast "Beat Stage N's boss to unlock". Each chip shows its medal. Tap anywhere else starts the selected stage.
- Save `stages` = `{ v:1, unlocked, selected, medals{n:0..3}, fails{n:count} }`.
- Die: `selected` stays on the same stage; Play again (button, Space/Enter, tap) restarts it from 0:00 of that stage, free.
- Clear: next stage unlocks (first time), `selected` moves to it, the main button reads "Next stage"; a small "Replay" button
  re-selects the cleared stage. Clearing stage 3 keeps `selected` on 3 ("All stages clear" line).
- Any unlocked stage can be replayed from the title chips (medal hunting, coin farming at the small replay rate).
- Revive: the kit's rewarded-ad revive (one per try) is offered on a death, never after a clear. It resumes inside the same boss.

## 6. Systems redesigned for stages (from scratch)

| System (endless assumption) | Redesign |
|---|---|
| Medals 15/30/60/120/180/240 s (`src/medals.ts:4`) | Removed. One medal per stage clear: Gold = no shield used up, Silver = one, Bronze = otherwise (`stageSave.ts`). Best tier kept per stage |
| Goal bar "N s to next medal" (`src/goalBar.ts:12`, `PlayScene.ts:1561`) | `barState()`: "Boss in N s" (ramp, fills) then boss name + draining bar with 2 notches |
| Start chips Bronze/Silver/Gold (`progression.ts:61-77`, `runSetup.ts:26`) | Stage select chips (section 5); `startT` = the stage's clock start, 2 s stage banner |
| Best time / kit score (`defineGame` `scoreFormat:'time'`, `session.ts`) | New kit format `progress`: score = cleared*100 + percent (a clear of stage n = n*100, a death 1..99 inside the stage); best key `neon-rush-stages:bestProgress`; text "Stage 2 - 63%" / "Stage 2 cleared" via an opt-in kit `resultsText` hook |
| Loss threshold = Bronze 15 s (`progression.ts:6`) | Constant `LOSS_SECONDS = 15`; assist retires when stage 1 is first cleared (was: Bronze owned) |
| Coins `stars + floor(s/5)` (`economy.ts:22`) | Kept per try (rank multiplier applies) + stage clear coins: first clear 30/60/100 (+10 per medal tier above Bronze), replay 8/12/16 (+10 per medal improved) |
| Missions (`missions.ts:6`) | Pool grows 8 -> 10: add "Reach a boss {t} times" (2/4/8) and "Defeat {t} boss(es)" (1/2/4). "Survive {t} rush(es)" keeps working (rushes exist in every stage ramp). "Survive {t}s in one run" keeps working per try |
| Rank (`missions.ts:48-53`) | Unchanged: mission stars -> rank -> up to x2 try coins. It never depended on time. First-clear rank stars: open question 4 |
| Results "N s more for Gold" (`results.ts:66`) | Headline = stage result; up to 3 "almost there" lines (Phase-B idea re-targeted): "5 s to beat Stormling", "Stage 2 unlocked!", upgrade close, mission close; big Play again / Next stage button |
| Boss Aid | 3 deaths in a row on one stage -> next try starts with 1 free shield (resets on clear). "Beatable by anyone trying" |
| Revive / rewarded x2 | Kept (kit); x2 doubles try coins only, not stage clear coins |
| CrazyGames SDK | `kit.start()`/retry call `gameplayStart`; death, clear, pause and ads call `gameplayStop` (`session.ts:41,49,66`). A clear goes through `kit.gameOver` so results are a non-gameplay screen. Progress (`stages`, coins, skins...) saves through the kit `SaveData` -> platform storage (`progressSave: "sdk"` at release). `happytime` is not in the kit: skipped (open question) |
| `__dd` test hooks (`PlayScene.ts:303`) | `stats()` loses `startTier`/`medals`, gains `stage`, `phase`, `bossPhase`, `won`; new `stageBar()`; `warp(s)` kept (jump to boss = warp to `stage.rampLen`); `results` gains `stage`, `outcome`, `stages`, `stageCoins`, `hooks` |

## 7. Registration and save isolation

- `games/*` is an npm workspace glob; `loadGames()` (`scripts/lib/games.ts:8`) discovers `game.json`; build-games, build-site
  (lobby card, `<site>/neon-rush-stages/`), build-portals, `e2e/smoke.spec.ts:12` and the CI paths-filter (`games/**`,
  `deploy.yml:56`) pick the game up with no edits. Explicit edits: `package.json` `test:smoke` list, `check-assets` (hard-coded
  to dodge-drop), `e2e/fixtures/onboarding.ts` (hard-coded slug), release metadata at the end.
- Same GitHub Pages origin as dodge-drop, so save keys must not collide: the platform prefixes `gk:` (`packages/platform/src/adapters/site.ts:21`)
  and `SaveData` adds `<slug>:` (`packages/game-kit/src/save.ts:12`), so the new game uses `gk:neon-rush-stages:*` and a
  slug test guards it. Memory note: new games go into the same repo as `games/<slug>`.

## 8. Test and `__dd` / e2e coverage

Pure logic is vitest-tested (stages, bossScript, stageClouds, scheduler stage mode with 300-seed property tests, stageSave,
stageProgress, almostThere, banners, runSetup, settle, missions). Rendering (boss art, bar, banners, title chips, results layout)
is screenshot-reviewed by the owner; e2e covers the flows (boot, warp to boss, clear, death -> retry same stage, locked chip).

## 9. Open questions for the owner (recommended default in brackets)

1. Final name and slug. [Working: "Neon Rush: Storm Bosses", `neon-rush-stages`; rename is one `git mv` + `game.json` before release.]
2. Boss bar shows remaining boss health draining, not "progress filling". [Draining, with 2 phase notches.]
3. Stage 3 boss 45 s (longest) vs 30 s everywhere. [45 s, so the final exam is longest.]
4. Do first clears also give rank stars (+stage number)? [No; rank unchanged.]
5. Stage 3 difficulty (old Legend speed) too hard for a "3rd stage"? [Keep; playtest; Boss Aid + assist exist; tune `clockStart` data.]
6. Boss Aid after 3 deaths in a row. [On.]
7. Checkpoint at the boss (restart at boss, not stage start). [No: owner said stage start.]
8. Medal rule (Gold = no shield used up). [As written.]
9. A skin / trail as a stage-3 first-clear reward (research suggests). [No; coins only, no new art.]
10. Lobby card best value: `progress` best is not shown on the site lobby. [Hidden; no lobby change.]
11. Interstitial on Play again / Next stage follows the platform adapter as today. [Unchanged; revisit if retries feel slow.]
12. Copy the 1.9 MB of audio/art into the new game vs share. [Copy now; extract a shared package later only if divergence stays small.]
13. Keep the `__dd` hook namespace and `dd-` texture prefixes in the copy. [Yes, to reuse specs; rename later if desired.]
14. CrazyGames `happytime` on first clears. [Skip for now.]
15. Version 0.1.0 until the owner has played it; 1.0.0 at the first CrazyGames submission. [As written.]
16. Landscape + portrait both kept (copied frame code). [Yes.]
