# CrazyGames "New" category — competitor snapshot (2026-12-05)

Source: https://www.crazygames.com/new (70 games listed), per-game metadata read
from each game page's `__NEXT_DATA__` on 2026-12-05.
Legend: **[V]** read from the data. **[I]** my inference.

## What "New" actually is

- [V] 64/70 games have a `basicLaunchOn` date; `addedOn` (full listing) is
  13–48 days later, median **23 days**. All `addedOn` fall in 2026-11-27..12-04.
- [I] So "New" = games that already passed hand review **and** Basic Launch
  metrics (play time / D1 retention / conversion / CTR, see
  `docs/specs/dodge-drop/crazygames-gap-analysis.md` row 9). The bar to appear
  here is the Basic Launch bar, not just the review bar.
- [V] The 6 without Basic Launch include licensed IP from big publishers
  (Cut the Rope 2 via Famobi, Talking Angela) — not a path open to us.

## Aggregate profile (n=70) [V]

| Dimension | Result |
|---|---|
| Rating | 7.7–9.5, median ≈ 8.9; 45/70 ≥ 9.0 |
| Votes so far | 52–2158, median ≈ 300 |
| Category | Action 17, Arcade 13, Simulation 12, Clicker 5, Puzzle 4, Strategy 4, Shooting 4, other 11 |
| Tech | HTML5/iframe 56, Unity 14 |
| Visual tag | **3D 36**, 2D 14, Pixel 8 |
| Orientation | Both 31, Landscape 28, **Portrait-only 6**, unset 5 |
| Mobile | Android-friendly 64, iOS-friendly 52 |
| Progress save | 70/70 |
| Leaderboard | 0/70 |
| IAP | 3/70 |
| Top tags | Mobile 64, 3D 36, Collect 17, Incremental 12, Relaxing 12, Arena 11, Idle 10, Destroy 9, Horde Survival 8 |

## Patterns among Arcade / Clicker / Puzzle entries [V descriptions, I synthesis]

- Almost every game has a **run → currency → upgrade → run again** loop
  (Artemis Space Rocket, Timber Clicker RNG, Fleece Factory, Button Bounty,
  Waste to Wow!, Snowball Evolution). Pure endless-score games are absent.
- **Satisfying feedback themes** dominate: destroy/smash (Voxplode, Waste to
  Wow!), cleanup/wash (Scrub Shift, Power Wash), merge/collect.
- Descriptions open with a **character or story hook** in one line ("A big
  friendly yeti hurls your snowball…", "Pip the young wizard falls into…").
- Thumbnails: bright, saturated, a character or big object in the centre, the
  title as chunky logo text; no dark/abstract covers.
- Closest to Neon Rush: **Artemis Space Rocket** (Avoid/3D/Skill, 9.3, both
  orientations): dodge obstacles while flying up, collect coins, parachute
  down, spend on rocket/fuel/income upgrades, beat your last record.

## Quality bar (what to hit before submitting) [I]

1. Meta-progression that makes each run buy something (upgrades, unlocks).
2. Bright, readable, coherent art; 3D or high-polish 2D. Cover with a
   character/hero object and logo text.
3. Support landscape (or both). Portrait-only is 6/70.
4. Mobile-ready (touch) and SDK progress save.
5. Session length that supports the 10+ min average play-time benchmark.
6. Expect a ~3-week Basic Launch test before the game shows up in New.
