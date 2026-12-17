# Chrono Blade Overnight — Round 1 (agy)

## A. Top 5 changes tonight (in order, ~30–40 min each)
1. **Combat-fed clock + Demon Gate kill quota**: Stop pausing the clock in the village (`PlayScene.ts:704`), add `+1.5s`/kill and `+2s`/parry (`PlayScene.ts:1627`) beside `+3s` crystals (`PlayScene.ts:1052`), lock the Demon Gate behind a visible kill quota (`12` on loop 1, scaling up; `PlayScene.ts:400`), and respawn cleared packs so 10s gate-rushing fails (`FACTS.md:4`). Files: `sim.ts`, `PlayScene.ts`, `strings.ts`.
2. **Deeper blessing cadence**: Draft at levels `2/4/6/8/10` (`sim.ts:337`), stack owned blessings (+rank) once the 6-card pool fills (`sim.ts:346-355`), and keep the Chrono Shrine (`PlayScene.ts:1185`) so hunt runs hit ≥4 picks (`BRIEF.md:9`). Files: `sim.ts`, `PlayScene.ts`, `strings.ts`.
3. **Custom results screen**: Enable `customResultsScreen: true` (`main.ts:24`) to remove the duplicate "Game Over" header and retry button (`FACTS.md:11`), and display next-unlock shard progress beside `CAMP` (`results.ts:62`). Files: `main.ts`, `results.ts`, `strings.ts`.
4. **Camp economy + loop curve**: Fix the 5-min max-out and loop-8 one-shot cliff (`FACTS.md:6`): extend upgrades to 8 ranks with steeper costs (`sim.ts:82-83`), soften boss scaling (`sim.ts:358-360`), and expose saved `selectedLoop` (`sim.ts:95,175`) as a loop picker in `CampScene.ts`. Files: `sim.ts`, `CampScene.ts`, `strings.ts`.
5. **Distinct biome boss attacks**: Add one signature attack for Tundra (frost slow ring) and Caldera (delayed eruption zones) beyond Meadow's fan/leap (`FACTS.md:8`), plus clearer parry telegraphs (`PlayScene.ts:1627`). Files: `PlayScene.ts`, `sim.ts`, `strings.ts`.

## B. Reaching ~10 min average play without padding (guess)
Kill-gated hunts, pack respawns, and staggered boss fights stretch runs from ~45s (`FACTS.md:5`) to ~2–2.5 min (guess). Four to five session-1 runs—unlocking Storm Daggers (120 shards), pushing Tundra/Caldera, chasing Crimson Blade (250, `sim.ts:44,58`)—hit ~10 min naturally (guess).

## C. D1 retention using existing systems (guess)
Show a next-unlock tracker on results/Camp (`shards` to next weapon or unbeat biome, `sim.ts:90-97`) plus persistent milestone bounties (parries, weapon clears, loop clears) saved in `MetaSave` via backward-compatible `sanitizeMeta` (`sim.ts:165`) (guess).

## D. Separating from Chrono Rush / Half-Minute Hero
Dropping the village pause (`PlayScene.ts:704`, `strings.ts:15`) breaks Half-Minute Hero's "town freezes 30s" trope (`FACTS.md:17-18`). Earning time via kills and Dash-Parries—not buying stats with seconds at Chrono Rush stalls (`FACTS.md:17`)—anchors Blade on kinetic parry-and-stagger combat (`sim.ts:270,373`).

## E. What NOT to do tonight
- **New art/audio or procedural maps**: too risky in 4 hours.
- **Portrait HUD rewrite**: desktop drives Basic Launch (`FACTS.md:21`, guess); keep mobile unbroken only.
- **Covers, video, CrazyGames submission**: last/out of scope (`BRIEF.md:12,16`).
