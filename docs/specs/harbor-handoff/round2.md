# Harbor Handoff — round 2 brief (2026-12-15, from owner playtest)

Scope: `games/harbor-handoff` + `e2e/harbor-handoff.spec.ts` only. Cover/thumbnail stays as is.

## 1. Tap to move
- Tapping/clicking a dock, its ferry or its waiting crowd sends the gangway there. Mouse and touch. Drag and keys 1–3 stay.
- A tap during a slide retargets it; a drag start cancels a tap-slide. A tap must not fire at the end of a drag.
  HUD buttons and dialogs must not trigger moves. Tap zones cover the whole dock column (≥ 44 CSS px on phones).
- Slide has a sense of speed (ease-in/out or motion streak; total time still = TUNING slide time so balance holds) and
  clear arrival feedback (snap/bounce, dock highlight, short sound).
- Rule "no boarding while moving" is visible: gangway looks retracted/raised in motion, target dock marked,
  crowd visibly waits; boarding resumes only after docking.
- First-run hint covers both ways, e.g. "Tap a dock or drag". AFK still earns 0.

## 2. Readable upgrades and next challenge (results card)
- Each upgrade card: name, one-line plain benefit, concrete before → after numbers read from TUNING (e.g. slide
  0.56 s → 0.30 s), cost, and state (affordable / need N more / installed / coming soon).
  Express Wharf card says what changes (shared ▲ queue, 4-seat express ferries).
- Next-shift preview names the challenge: target passengers, number of ferries, when the rush starts, special rules
  (limited-seat express, mixed routes). Numbers derive from the real timetable/TUNING, never hard-coded copy.
- Shift target: per-wharf passenger goal with bronze/silver/gold thresholds tuned with the greedy bot (bronze easy,
  gold hard without Faster gangway). Show progress during the shift and the medal on results. Medals do not change stamps.
- Must fit 1280×720, 390×844 and 844×390 without clipping; primary "Next shift" reachable without scrolling.
  Fix the known 29 px scroll on 844×390.

## Gates
Failing tests first (tap targeting, retarget mid-slide, no boarding while moving, no tap after drag, preview/target
numbers derived from data, medal thresholds). `npm run typecheck && npm test && npm run test:smoke`.
Bump `game.json` version to 0.2.0. Old saves must keep stamps, unlocks and best score.
