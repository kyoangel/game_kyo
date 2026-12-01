# Neon Rush v3.11.1 - CrazyGames resubmission notes

Plan: `docs/plans/2026-11-23-dodge-drop-v3-crazygames-resubmit.md`. Previous submission: v2.8.4, rejected 2026-11-22
("The overall quality of the game does not yet meet the expectations of our platform"). The rejection record stays in
`games/dodge-drop/game.json` `releases.crazygames` for history; `publish:prep` accepts a `rejected` entry
(`scripts/publish-payload.ts:58`), so it was not reset.

## Changelog

v3.0.0 - adaptive landscape/portrait layout for the 16:9 player (full play field plus readable side-panel HUD), new
authored CC0 art, music and sound effects, a visual first-run control tutorial, a persistent next-medal goal bar, bigger
touch targets, and Shop cards that describe the next upgrade level.

v3.1.0 - in-run pause menu (pause button, Esc / P, auto-pause when the tab or app loses focus) with Resume and End run
(settles to the results, stars kept); title and results quick-buy boosts can be undone with a second tap for a full
refund; web favicon and apple-touch-icon.

v3.2.0 - faster medal pacing: Bronze at 15 s, Silver at 30 s, Gold at one minute (start tiers follow); start chips read
"Bronze / Silver / Gold start"; zh-TW medal names unified as 銅杯 / 銀杯 / 金杯 / 霓虹杯 / 鑽石杯 / 傳奇杯.

v3.3.0 - survival time is the only result (no score, no combo multiplier): the HUD headline is the run clock, results
show the time and best time, star coins = stars + 1 per 5 s survived. Near misses fill an 8-segment graze gauge; a full
gauge turns the player into Chomp mode (4 s, +0.5 s per "Longer Chomp" level, which replaces "Steady Combo"). Score and
combo missions replaced by "Chomp N times in one run" and "Eat N blocks in one run". Head-start points removed.

v3.4.0 - no more wall camping: standing still for 3 s drops one block aimed at the player's spot (red warning chevron,
only placed when a way through remains). The death flash covers the whole landscape screen, side panels included.

v3.5.0 - music with a sense of speed: runs open on the 120 BPM synthwave loop (the 80 BPM loop is gone), rushes and
Overdrive use the 160 BPM loop, and the music tempo rises with the run (x1.0 to x1.25 by Overdrive). Aimed block
narrowed to 90 px.

v3.6.0 - every block eaten in Chomp is a star; Chomp plays an original upbeat chiptune; a 3-2-1 countdown (banner
and ticks) before every rush, surge and Overdrive, and rushes ease in over 1 s instead of jumping; stronger upgrades:
graze window 34 px base (54 px at max), Longer Chomp +0.8 s per level (8 s at max), Shield Core interval x0.9 per level.

v3.7.0 - new original racing-style main loop (150 BPM); rushes and Overdrive play the Space Synth Wave loop at native
tempo; the run loop only speeds up slightly (x1.08 by Overdrive).
Late density capped (Legend: about 7 rain blocks/s instead of 17; row gap floor 0.24 s, rows up to 1.8 blocks, heavy
rain eases to 0.8x); an 8 s graze cooldown after every Chomp; graze window 30 px base (45 px at max).
Plan: `docs/plans/2026-11-25-dodge-drop-time-only-graze-chomp.md`.

v3.8.0 - graze gauge removed: near misses no longer charge or trigger Chomp (Chomp only comes from the bought boost);
the Daredevil and Longer Chomp upgrades are retired and their star coins refunded once; the "Chomp N times in one run"
mission is gone. New original synth-pop main loop (140 BPM, F minor, sidechain pump).

v3.9.0 - the graze gauge is back with a new reward: every 8 near misses grant one shield (the gauge holds full while
shields are maxed). The goal bar counts the seconds left to the next medal ("Neon in 60 s") instead of showing the
medal's clock time.

v3.10.0 - neon night-sky theme (phase 1): the falling blocks are storm clouds with lightning (art stays inside the
hit box), the player is an original little plane with an exhaust flame that grows with speed and banks into turns,
faint clouds drift down behind the field, Chomp turns storm clouds into fluffy edible clouds, title backdrop clouds.
Phase 2 (after the owner plays it): distinct planes per skin, Chomp look, store covers and videos.

v3.11.0 - wider storm clouds are thicker (40 px up to 140 px wide, growing to 80 px; the hit box grows with the art
and the fairness check uses it), clouds redrawn as one shaded shape with big overlapping puffs. New upgrade "Graze
Charger" (3 levels): a graze shield needs 8 / 7 / 6 / 5 near misses.

v3.11.1 - the results screen's "next upgrade" line showed the raw key "upgrade.grazeCharge"; the name is now
translated (a unit test checks every upgrade has it).

## What changed since v2.8.4 (paste into the portal notes)

Thank you for the feedback on v2.8.4. We treated "overall quality" as a call for a clearly better game, not a small
tweak, and rebuilt the parts a new player sees first:

- A new look: neon night sky. You fly a small original plane (its exhaust flame grows with speed and it banks into
  turns) through falling storm clouds with lightning; the cloud art stays inside its hit box, so every hit is fair.
  New logo, drifting background clouds and panel art in one consistent style.
- Landscape and portrait layouts. On a 16:9 desktop player the whole play field stays centred at full height and the
  run clock, goal bar, graze gauge, missions and shields move into large, readable side panels (checked from 800x450
  to 1920x1080). Phones in portrait keep the familiar thumb-friendly layout.
- New music and sound effects. Original synth-pop main loop, a faster loop for rushes and Overdrive, a chiptune for
  Chomp, and a full set of sound effects, levelled to a consistent volume. A 3-2-1 countdown warns before every rush.
  Licensed assets are CC0 and recorded in a license manifest.
- First-run tutorial. A short on-screen demonstration (ghost finger on touch, arrow keys on desktop) shows how to move,
  then disappears on the first input and is never shown again once the controls have been used.
- Next-medal goal bar. During every run a progress bar shows the next medal (Bronze, Silver, ...) and how close you are.
  Medals come quickly at first (Bronze 15 s, Silver 30 s, Gold 1 min) so a new player earns one in the first run.
- Bigger touch targets. Buttons and menu rows meet a minimum tap size on phones.
- Pause menu. A pause button next to the sound icon (or Esc / P) freezes the run; leaving the tab or app pauses it
  automatically. Resume continues, End run goes straight to the results and keeps the stars collected.
- Time is the score. No abstract points or combo multiplier: the big number is how long you survived, and the goal bar
  counts down the seconds to the next medal ("Neon in 60 s").
- Risk pays off. Flying close past a cloud is a near miss; every 8 near misses fill the graze gauge and grant a shield
  (a new "Graze Charger" upgrade lowers that to 7 / 6 / 5).
- Fairer, tighter pacing. Late-game density is capped so the screen never floods, rushes ease in over 1 s, wider
  clouds are thicker and their hit box matches the art, and standing still for 3 s drops one aimed cloud
  (with a warning, and only when a way through remains), so hiding in a corner is no longer a strategy.
- Undo for boosts. Tapping an equipped next-run boost again refunds it, so a mis-tap never costs stars.
- Clearer Shop. Upgrade cards show what the next level gives.

The build is about 4.8 MB (re-measure before submit), loads to an interactive canvas in about 2 s on simulated Fast 4G,
and uses no external URLs and no custom fullscreen button.

## Status

2026-11-28: v3.11.1 is live on the own site and the owner has played it. Nothing submitted.

Not ready to submit yet:
- The store covers and videos (`games/dodge-drop/store/*.png`, `dist/store/dodge-drop/*.mp4`, made 2026-11-25) still
  show the pre-v3.10 neon blocks, not the plane and storm clouds. They must be redone.
- Night-sky theme phase 2 is not done: the 8 skins are still geometric shapes (Lime, Orb, Triangle, Diamond, Hexagon,
  Star, Prism, Cyan), so a non-default skin mixes the old style into the new theme. CrazyGames asks for one coherent
  visual style. Phase 2 = one plane design per skin, a Chomp look that fits the sky theme, then the store media.
- The last full verification (Task 4.1, PROPERTY_SEEDS=300) was for v3.0.0; v3.1-v3.11 changed gameplay, so it must
  be re-run on the final build.
- Session length: Basic Launch benchmarks a 10+ min average play time, and a run lasts about 30-120 s. Decide whether
  a session-length feature (see the plan or STATUS) goes in before submitting.

## Resubmission checklist (the user does each step; Claude stops before Submit)

- [x] Owner played v3.11.1 (2026-11-28).
- [ ] Night-sky phase 2: a plane per skin, Chomp look; owner plays it again.
- [ ] Re-make covers (`games/dodge-drop/store/src`) and videos (`npm run store-video -- dodge-drop`) from the final build.
- [ ] Re-run full verification (all suites, PROPERTY_SEEDS=300) by an independent agent; re-measure build size.
- [ ] Update "What changed since v2.8.4" above if phase 2 or new features land.
- [ ] Listening check: `games/dodge-drop/assets/README.md` "Listening checklist (Task 3.9)" on
      https://kyoangel.github.io/game_kyo/dodge-drop/ (music seams, rush/overdrive switches, each SFX).
- [ ] Look at the new store media: `games/dodge-drop/store/*.png` and `dist/store/dodge-drop/*.mp4`.
- [ ] CrazyGames Preview tool (https://crazygames.com/preview): portrait and landscape, 800x450 and 1920x1080
      iframe sizes, ad blocker on, mobile via QR.
- [ ] Progress Save option ticked ("Yes, using the Data Module"), orientation BOTH.
- [ ] Upload `dist/portals/crazygames/dodge-drop/` (or the `dist/release/dodge-drop-crazygames-v<version>.zip` of the final build), assets/ path preserved.
- [ ] Covers and videos attached; "What changed since v2.8.4" pasted into the submission notes.
- [x] Old listing: per docs.crazygames.com/faq (checked 2026-12-01) a rejected game is resubmitted as a NEW submission via "Submit a game" with clear improvements; keep the rejected entry (Game ID 181836), do not click Remove game. No cooldown or resubmission limit is stated in the docs.
- [ ] Run `/publish-crazygames dodge-drop` (it fills the portal and stops before Submit); the USER clicks Submit.
- [ ] After submit: `npm run mark-released -- dodge-drop crazygames submitted`; on the result
      `npm run mark-released -- dodge-drop crazygames basic|full` or `rejected --reason "<text>"`.
- [ ] Optional (gap analysis): 3-5 unseen players for 5 minutes each; record findings here.

Known leftovers (not blocking): portrait goal label ~13.5 css px on a 375 px phone; unused shipped PNGs
(`star.png`, `shield.png`, `ui-*.png`) and `sfx-click.mp3` (synth click is used) could be removed to trim ~100 KB.
