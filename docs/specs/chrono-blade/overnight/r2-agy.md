# Chrono Blade Overnight — Round 2 (agy)

## A. Weakest claims
- **Claude:** Adding a daily seed/modifier in Round 5 (`r1-claude.md:8,12`) assumes a `game-kit` helper (guess) while all 3 biome bosses stay identical palette swaps (`FACTS.md:8`). Charging shards to unlock loops (`r1-claude.md:7`) conflicts with `results.ts:24-25` auto-advancing `selectedLoop`.
- **Codex:** `+7s` per first defeat (`r1-codex.md:4`) gives `+84s` for 12 kills (`+119s` for 17 monsters, `FACTS.md:8`) plus `30s` start and `+3s` crystals—erasing clock tension on a 34–55s hunt (`FACTS.md:5`). Deferring Camp economy (`r1-codex.md:25`) leaves the 5-minute max-out wall (`FACTS.md:6`) unfixed.

## B. Disagreement 1 (time per kill & respawns)
`+2.5s` per first-spawn kill, `+3s` per crystal (`PlayScene.ts:1052`), `+3s` per reflected fireball hit (`PlayScene.ts:1627`), `45s` clock cap (guess). **Exclude respawns** from both the 12-kill quota and time bonus so players must roam the 17-monster map rather than camp spawn.

## C. Rounds 4 and 5
- **Round 4:** Stretch Camp to 8 ranks (`sim.ts:82-83`), soften post-loop-5 damage (`sim.ts:358-360`, `FACTS.md:6`), expose `selectedLoop` (`sim.ts:95,175`) in `CampScene.ts`.
- **Round 5:** One unique attack each for Tundra and Caldera bosses (`FACTS.md:8`) plus brief parry slow-mo (`PlayScene.ts:1627`).
