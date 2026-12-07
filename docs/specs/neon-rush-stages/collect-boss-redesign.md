# Neon Rush: Storm Bosses — Collect + Boss redesign

Date: 2026-12-07. Status: design approved by the owner in chat (flow, talents, supports, missions); this file is
the written spec for review. Supersedes the "ramp 55-60 s, then a timed 30-45 s boss" structure of
`stages-boss.md` §2-§4 and the 3-stage table. Everything not mentioned here (fairness pruner, free restart, Boss Aid,
assist, skins, Shop, save namespacing, kit opt-ins) stays as built.

## 1. Why

Owner playtest of stage 1 (Tasks 1-24b): the boss makes the game more fun, but the 55 s ramp felt like the old
endless game, and attacks read as "more blocks", not as the boss's moves. Goals:
- A short, greedy, mostly-positive **collect phase** whose loot pays off immediately in the **boss fight**.
- Every boss attack is a **named move** thrown by the boss from the top of the screen.
- Beating the boss = **surviving its moves**; each survived move costs it one HP segment.
- Fit the CrazyGames New-category loop (run -> collect -> get stronger) and the 10+ min session target
  (`docs/specs/game-design/research-crazygames-new-category.md`).

## 2. Stage flow

```
Title -> [Collect 20 s] -> "BOSS!" banner (1.5 s) -> [Boss: N moves, 1 HP each] -> Results
                                                     death anywhere -> Results -> free restart of the same stage
```

### 2.1 Collect phase (20 s, every stage)
- Spawns, on a fixed low speed (difficulty clock frozen at the stage's `collectClock`, default 20):
  - **Stars**: dense stream (target ~25-35 per phase at Luck 0). Banked to the Shop wallet at results.
  - **Shields**: `1 + shieldDrop level` pickups spread over the phase; held up to `shieldCapacity`.
  - **Supports** (max one of each held): Bomb, Slow. Each phase drops 1 support at Luck 0; Luck raises the chance of a
    second one.
  - **Traps**: small single thunder clouds only, one every ~4 s from t = 5 s, never more than one on screen;
    `firstDeadEnd` must stay null (one narrow block can never close the field).
- The boss sits at the top the whole time, idle animation, eyes following the plane ("it is watching you").
- HUD: collect timer bar "Boss in N s" + live loot counters (stars, shields, supports).

### 2.2 Boss fight
- The boss rests at the top edge. Its body covers the spawn line; blocks are drawn **under** the boss (lower depth)
  so they emerge from its belly. Spawn y, speed and hitboxes are unchanged from the current scheduler, so reaction
  time and fairness are unchanged.
- A boss fight is an ordered list of **moves**. One move = one existing wave pattern instance with a name:

| Pattern (code) | Move name (en / zh-TW) |
|---|---|
| `rain` | Drizzle / 雷雨 |
| `rainHeavy` | Downpour / 豪雨 |
| `wall` | Thunder Wall / 雷牆（單一出口） |
| `stairs` | Stair Storm / 階梯風暴 |
| `zigzag` | Zigzag Bolt / 之字閃電 |
| `pincer` | Double Wall / 雙重雷牆 |
| `fence` | Bolt Fence / 雷柱柵欄 |

- Each move: name banner (0.8 s) + mouth open + throw cue (Task 24b lean/trail, now pointing down) -> blocks -> the
  move is **survived** when its last block has passed the plane's line with the plane alive -> boss flinches, one HP
  segment breaks ("-1"), short rest (1.0 s), next move.
- Boss HP = number of moves. HP bar is drawn on/under the boss (segments), replacing the time bar.
- Win: HP 0 -> boss defeated animation, blocks dissolve, "STAGE CLEAR".
- Speed: each move carries its own clock value (difficulty speed) so later moves can be faster.

### 2.3 Results
- Headline: "Stage N clear!" or "Stage N — 3/5 moves".
- Lines: stars collected this run, moves survived (n/N), boss HP left, up to 2 hooks
  ("Survive 1 more move to win", "Shield Capacity Lv2 = one more life").
- Buttons: **Next stage** (clear) or **Play again** (fail) is always present, plus Home.
- Layout bug to fix first (owner screenshot 2026-12-07, landscape): the progress text uses the time score's huge font
  and overflows left; "Stage clear!" is shown twice (left headline + right panel); the Play again / Next stage
  button is missing. Fix: progress text uses a fitted font (max width = its column), one headline only, button always
  rendered; screenshot check at 1920x1080, 800x450 and 720x1280.

## 3. Stage table (8 stages; data, tunable)

| # | Sky | Boss | HP (moves) | Moves (in order) | Move clocks |
|---|---|---|---|---|---|
| 1 | Night Sky | Stormling | 5 | rain, wall, stairs, zigzag, wall | 20-40 |
| 2 | Night Sky | Stormling | 6 | rain, stairs, wall, zigzag, pincer, rainHeavy | 35-60 |
| 3 | Dusk Drift (+swaying) | Gloom Whale | 6 | rainHeavy, stairs, wall, zigzag, pincer, stairs | 55-80 |
| 4 | Dusk Drift (+swaying) | Gloom Whale | 7 | wall, pincer, stairs, rainHeavy, zigzag, pincer, wall | 75-105 |
| 5 | Thunder Fields (+fence) | Thunder Titan | 7 | fence, wall, stairs, fence, pincer, rainHeavy, fence | 100-130 |
| 6 | Thunder Fields (+fence) | Thunder Titan | 8 | fence, pincer, zigzag, fence, wall, stairs, pincer, fence | 120-150 |
| 7 | Frozen Gale | Sleet Serpent | 8 | zigzag, stairs, pincer, rainHeavy, fence, zigzag, wall, pincer | 140-170 |
| 8 | Eclipse Peak | Eclipse Colossus | 10 | best-of mix ending pincer, fence, pincer | 160-200 |

- One stage ≈ 20 s collect + 30-55 s boss ≈ 1 min; full first clear with retries targets 10-15 min.
- Stages 7-8 bosses (Sleet Serpent, Eclipse Colossus) reuse the procedural boss renderer with new looks.
- Medals per stage: Gold = no shield lost, Silver = one, Bronze = otherwise (as built).

## 4. Talents, boosts, supports, missions

### Workshop (Shop, permanent, stars)
| Upgrade | Change |
|---|---|
| Magnet | unchanged (collect phase) |
| Luck | also raises support drop chance |
| Shield Core -> **Shield Drop** | redefined: collect phase drops `1 + level` shields |
| Shield Capacity | unchanged (lives carried into the boss) |
| Start Shield | unchanged |
| Graze Charger | unchanged (boss fight) |

### Pre-run boosts (stars, one run)
- Shield, Mini: unchanged.
- Chomp -> **Counter Chomp**: once per boss fight, at the start of the next move the plane becomes Chomp for 3 s, eats
  that move's blocks and the move deals **2 HP** to the boss.

### Supports (collect-phase pickups, this stage only, max 1 each)
- **Bomb**: fires automatically the first time a boss-move block is about to hit the plane: every block of that move
  bursts; the move still counts as survived (1 HP). A held shield is not spent when the bomb fires.
- **Slow**: the next move runs at 0.6x speed.

### Missions
- Remove: survive N s, rush count, boss reach.
- Add: stars in one collect phase (10/20/30), boss moves survived total (10/30/60), defeat a boss without losing a
  shield (1/2/4).
- Keep: near miss, stars total, shield break, runs, boss clear. Chomp eat -> Counter Chomp uses (1/3/6).

## 5. Architecture impact

- `stages.ts`: `StageDef` becomes `{ n, look, boss, collectClock, collectSeconds, moves: MoveDef[] }`; `phaseAt`
  becomes `stagePhaseAt(stage, t) -> collect | intro | move(i) | rest(i) | won`.
- `bossScript.ts`: `MoveDef { pattern: PatternId; clock: number; name }`; planning a move = existing `planWave` /
  pincer / fence at that clock; scheduler stage mode plans collect spawns, then moves in order, each move's end time
  known from its last block.
- New pure modules: `collect.ts` (collect-phase spawn plan: stars, shields, supports, traps), `supports.ts`
  (bomb/slow state), `bossHp.ts` (move survived -> HP), all vitest-tested; fairness property test covers collect
  traps and every move at its clock for all seeds.
- `barState` -> boss HP segments; `almostThere` hooks use moves left; `settle.ts` banks collected stars.
- `workshop.ts` `shield` id kept (save-compatible), meaning changed to Shield Drop; strings renamed.
- `boosts.ts` `chomp` id kept, behaviour Counter Chomp.
- Results scene: fitted progress text, single headline, button always shown.
- Plans affected: existing plan Tasks 25-35 (stages 2-3 looks, stage select, hooks) are superseded by the new
  implementation plan; readiness plan P1 (stages 4-5) becomes "stages 1-8" here, P2 (`stagePower`) keeps its idea
  with power = capacity + drop + graze.

## 6. Testing

- Unit: `collect` (counts by level, trap spacing, determinism), `stagePhaseAt`, `bossHp`, `supports`, workshop
  Shield Drop, Counter Chomp, missions, strings en/zh-TW equal keys.
- Property (PROPERTY_SEEDS 100 CI / 300 nightly): `firstDeadEnd` null for collect phase and every move of all 8
  stages, with and without assist and Slow.
- E2E: stage 1 collect -> 5 moves -> clear -> Next stage; death mid-boss -> results shows n/5 + Play again; results
  layout at 1920x1080 / 800x450 / 720x1280.
- Owner playtest after stage 1-2 are in, before building 3-8.

## 7. Open tuning (defaults used unless the owner changes them)

- Collect 20 s; trap every ~4 s; stars ~30 per phase.
- HP per stage and move order as in §3.
- Counter Chomp 3 s / 2 HP; Slow 0.6x; Bomb triggers only when needed.
