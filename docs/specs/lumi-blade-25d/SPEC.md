# Lumi Blade 2.5D — technical prototype spec (v0.1.0-proto)

Muse task 20261219-181600. Lead: t6n. This is a **technical prototype** to test feel, not a new game. It is not in the lobby and has no formal project status; formal go-ahead belongs to the user.

- **Location:** `game-factory/prototypes/lumi-blade-25d/` (static, no build step; plain ES modules + vendored Three.js r128, MIT).
- **Live path:** `https://games.kymistudio.tw/prototype/lumi-blade-25d/` (noindex, not in the lobby, not in the sitemap or the search index).
- **Reference (read-only):** `/Users/kyolai/Documents/kyomistudio/lumi/` (`app.js` `initThree`: procedural primitive character, shoulder and hip pivot Groups). Copy the character construction and `vendor/three.min.js` + `LICENSE.txt`; never write to that directory.

## 1. Core skill (one only): perfect dodge ("Flash Step")

The player reads an enemy telegraph and steps through the hit at the right moment. Spacing (stepping out of range) is a natural secondary read but is not scored.

### Dodge classification (the heart of the design)
Dodge: pressed → `i-frames` for `DODGE_IFRAME = 0.20 s` starting at `s`; travel 3.2 m over 0.20 s; cooldown 0.45 s from press; a dodge that avoided nothing adds `WHIFF_RECOVER = 0.15 s` during which attacks are not accepted (so mashing costs damage output).
An enemy hit that would land at time `t` (end of its telegraph) is classified by `d = t - s`:

| Case | Condition | Result | Label (en / zh-TW) |
|---|---|---|---|
| PERFECT | `0 <= d <= W` | no damage; **Flash**: enemies at 0.30× speed for 1.5 s; the attacker is staggered 1.2 s; next attack ×2.5; +1 chain | PERFECT! / 完美閃避！ |
| DODGE | `W < d <= 0.20` | no damage, no reward | DODGE / 閃避 |
| TOO EARLY | `d > 0.20` (i-frames already over) | damage; label shown | TOO EARLY / 太早 |
| TOO LATE | `d < 0` (dodge pressed after the hit landed) | damage; label shown | TOO LATE / 太晚 |

- `W` = `PERFECT_W = 0.11 s` by default (hidden DDA moves it, see §5).
- **Chain:** 3 perfect dodges within 8 s → **Time Break**: all enemies stunned 2.0 s, ×2 gold, the screen desaturates. (This is the discontinuous reward.)
- Mashing and holding must not reliably PERFECT: the cooldown (0.45 s), the whiff recovery and the narrow `W` give a mash bot about `W / 0.45 ≈ 25 %` of attacks at best, while paying the whiff penalty. The report measures it.

## 2. Player ("Lumi")
HP 80. Gravity 30 m/s². Move 6 m/s with 0.08 s accel. Jump v0 = 11 m/s (variable height: release early cuts velocity ×0.5), coyote 0.10 s, jump buffer 0.12 s.
Attack: 3-step combo, input-buffered 0.15 s, cancellable into dodge during recovery:

| Step | Windup | Active | Recover | Dmg | Lunge | Hitstop | Knockback |
|---|---|---|---|---|---|---|---|
| 1 | 0.08 | 0.08 | 0.16 | 10 | 0.35 m | 55 ms | 3.0 m/s |
| 2 | 0.08 | 0.08 | 0.20 | 10 | 0.35 m | 55 ms | 3.0 m/s |
| 3 (finisher) | 0.14 | 0.10 | 0.30 | 18 | 0.60 m | 100 ms | 6.5 m/s |

Hit range 1.7 m in front (finisher 2.0 m), vertical tolerance 1.2 m. Being hit: 0.35 s i-frames, knockback 4 m/s, 120 ms hit flash on the player.

## 3. Enemies
- **Gloom** (melee grunt): HP 45, walk 2.2 m/s toward the player at distance > 1.5, attack at distance ≤ 1.6. States: patrol/approach → **telegraph 0.55 s** (raise arm, body flashes orange, red ground cone fills over the telegraph, "!" icon, warning tick) → active 0.12 s (hits if the player is in range at the end of the telegraph and not i-framed) → recover 0.45 s (punish window). Damage 24, knockback.
- **Brute** (elite/mini-boss, arena E): HP 380, poise 3 hits → stagger. Moves, chosen by distance with no immediate repeat:
  1. Slam: telegraph 0.80 s, AoE radius 2.2 m, damage 34, jump or dodge.
  2. Lunge: telegraph 0.60 s, dash 5 m in 0.25 s, damage 28, dodge through.
  3. Double swing: telegraph 0.50 s then a second swing 0.35 s later (two separate classified hits), damage 20 each.
  Phase 2 at 50 % HP: all telegraphs ×0.85, adds a 4th move: short-range backhand telegraph 0.45. Always recovers 0.8 s after a move (punish window). A PERFECT staggers it 1.2 s.
- Telegraph durations are multiplied by the DDA factor (§5) and floor at 0.35 s.

## 4. Level (one 75–90 s playthrough for a skilled player)
World in metres, lane z = 0, level length 96 m. Ground y = 0; pits are gaps in the ground (fall → 20 damage, respawn at the last safe ground, no death).

| Seg | X range | Content | Role |
|---|---|---|---|
| A | 0–14 | wide ground, one low platform (y 2.0), **1 Gloom**, on-screen hints | learn + low pressure |
| B | 14–32 | a 3 m pit, platforms y 2.0 and 3.5, **3 Gloom** staggered | **peak 1** |
| T | 32–38 | transition: floating orbs (gold), no enemies, scenery shift | **empty gap** (neutral, rewarded by orbs) |
| C | 38–46 | lit safe pool: heal crystal (+30 % HP), **upgrade pick** (3 cards), checkpoint, calm audio | **rest** |
| D | 46–66 | high/low platforms, **4 Gloom** in two waves then 2 more | **peak 2** |
| E | 66–96 | lock-in arena (camera fixed), checkpoint at the entry, **Brute** | climax |

The rest segment C is visibly and audibly different from the empty gap T: C has no enemies **and** a different palette, a heal and a pick; T has orbs and ambient motion only.
Upgrade cards (pick 1): Blade (+25 % damage), Flash Window (+30 ms to `W`), Vital (+25 HP). Quote the effect on each card in both languages.
Death → respawn at the last checkpoint with full HP after 5 s; the run's timer keeps running. **Near-miss on death:** show the nearest enemy HP, for example "Brute 17 % left" / 「首領剩 17%」, and "Gloom ×2 left".

## 5. Hidden DDA (not shown in the UI)
`tension ∈ [-2, +2]`, integer.
- Death: `tension = max(-2, tension - 1)`.
- A segment cleared with 0 damage taken: `tension = min(+2, tension + 1)`.
- Effects per step: telegraph ×(1 + 0.08 × -tension) (easier = longer telegraph), enemy damage ×(1 + 0.08 × tension), `W` += 0.015 × -tension.
- The report measures novice vs expert bot ends (tension reached, deaths, time).

## 6. Game feel
- **Hitstop** (freeze enemy and player in the exchange only, not the whole world): light 55 ms, finisher 100 ms, perfect dodge 120 ms, Brute hit 70 ms.
- **Camera:** trauma shake, `shake = trauma²`, rotational (≤ 1.2°) + small positional; decays 2.2/s. Light hit 0.18, finisher 0.45, taking damage 0.55, PERFECT 0.35, Brute slam landing 0.7. **Lookahead:** target = player.x + facing × 2.5 m, critically-damped follow (~0.25 s); vertical follow with a dead-zone.
- **Hit flash:** enemy material emissive white 80 ms; player flash on damage.
- **Knockback:** velocity impulse that decays over ~250 ms.
- **Particles:** pooled small meshes (shards/sparks) on hit (8–14), on perfect (ring + 20), on death, dodge afterimage (3 ghost copies).
- **Slash arc:** a curved mesh (partial torus) per attack step, 90 ms.
- **Audio:** WebAudio, fully procedural (no asset files): swing whoosh (filtered noise), hit thud + click, finisher heavier, perfect chime (two rising sines), hurt, telegraph warning tick, heal, low-HP heartbeat, pick card, simple calm pad in C. Master volume + mute button (`gk:muted` in localStorage). Credit in README: "all sounds generated at runtime with the Web Audio API".
- **Low HP (< 30 %):** pulsing red vignette (CSS overlay), HP bar blink, heartbeat sound. Must be visible in a screenshot.
- **Danger readability:** every telegraph has (1) body flash, (2) a red ground decal that fills over the telegraph so the player sees the remaining time, (3) a "!" icon, (4) a sound tick; the active frame has a bright white flash. Shapes differ per move (cone for swing, circle for slam, line for lunge), not only colours.

## 7. UI, i18n, touch
- **HUD:** HP bar, Flash/chain pips, segment label, run timer. Results screen (win and after a respawn summary): time, hit rate (hits landed / swings), no-damage time %, perfect dodges (count and rate = perfect / total dodge attempts), best chain, near-miss line when applicable, one line comparing to the player's own previous best (`localStorage`, key prefix `lumi25:`).
- **i18n:** `src/i18n.js` with `en` and `zh-TW`. Resolution order: `localStorage['gk:lang']` if it is `en` or `zh-TW`; else `navigator.languages` (first entry that starts with `zh` → `zh-TW`); else `en`. `?lang=en|zh-TW` overrides for tests. **All visible text** (HUD, hints, labels, cards, results, touch buttons, pause, title) goes through `t(key)`. A vitest test asserts: both languages have the same key set, no empty strings, and every `t('…')` literal in `src/*.js` and `index.html` exists in the dictionary.
- **Touch:** on-screen buttons via Pointer Events (multi-touch): ◀ ▶ (hold), Jump, Attack, Dodge; ≥ 56 px, safe-area aware, shown when `matchMedia('(pointer: coarse)')` or after the first touch. Keyboard: A/D or ←/→ move, W/↑/Space jump, J/Z/click attack, K/X/Shift dodge, P/Esc pause, M mute. Layout must work at 390 × 844 (portrait: show a one-line "rotate for the best view" hint, still playable) and 844 × 390.

## 8. Code layout and testability
- `index.html` (meta robots noindex, canvas, DOM HUD/touch overlay), `src/sim.js` (**pure logic, no THREE/DOM**: fixed 1/60 step, deterministic with a seeded RNG, all numbers above in an exported `TUNING` object), `src/level.js`, `src/dda.js`, `src/i18n.js`, `src/render.js` (THREE), `src/fx.js`, `src/audio.js`, `src/input.js`, `src/main.js`, `src/bots.js` (pure, drives the sim), `scripts/bots.mjs` (CLI: runs the matrix and writes `docs/specs/lumi-blade-25d/bots.json`), `vendor/three.min.js` + `vendor/LICENSE.txt`, `README.md`, `test/*.test.ts`.
- Add `'prototypes/*/test/**/*.test.ts'` to `vitest.config.ts` `include`.
- Test hooks on `window.__lumi` (always present, tiny): `state()`, `sim`, `setTension(n)`, `teleport(x)`, `spawn(kind, dx)`, `setHp(n)`, `step(ms)`; URL params `?lang=`, `?start=A|B|C|D|E`, `?debug=1` (FPS and sim state text).
- Rendering is time-locked to the sim: pose tables keyed by phase (windup / active / recover, telegraph progress), not free-running clips, so that animation frames match gameplay frames. Lumi's procedural primitive rig is reused; add squash/stretch and anticipation on attacks, lean on dodge, a flash tint on hits.

## 9. Bot measurement (node, sim level, no browser)
Profiles: `perfect` (dodge error σ 20 ms), `skilled` (σ 60 ms), `casual` (σ 110 ms, mean 40 ms early), `mash` (dodge every 0.5 s), `none` (never dodges). All attack when enemies are in range and move toward them.

## Tuning history (batch 1b)

Two tuning rounds were run. Gloom/Brute damage and HP, player HP/i-frames, Gloom recovery, B/D enemy counts, and respawn delay changed as shown in the implementation report. The bot now holds its pit jump longer and jumps again from the exit platform so it does not walk off the raised platform and fall indefinitely. This is a bot correction; combat rules, dodge classification, and segment structure were not changed.

| Matrix cell | Before | After round 1 | After round 2 |
|---|---:|---:|---:|
| none / no upgrade win rate; winning time | 100.0%; 31.2 s | 100.0%; 49.4 s | 100.0%; 68.2 s |
| skilled / Blade win rate; winning time | 74.5%; 30.8 s | 86.5%; 40.9 s | 91.0%; 46.6 s |
| perfect / no upgrade win rate; winning time | 90.5%; 33.2 s | 85.0%; 42.8 s | 90.0%; 49.0 s |

The target shape was not reached after the two allowed rounds. The final bots still clear too quickly, `none` wins all seeds, and `mash` times out all seeds. In this simulation, death respawns indefinitely with full HP, so the no-dodge profile can eventually attrit its way through without a death limit; adding a failure/lives rule would change the specified combat/run rules and was not done. The finite mash rate combined with whiff recovery suppresses its attack output enough to time out, while none attacks continuously. Further level/damage increases within the allowed caps did not make skilled runs reach 70 s, and the round limit was reached.
- **Gap matrix (n = 200 each, seeds fixed), tension frozen at 0:** (1) `none` without upgrade, (2) `skilled` with the best upgrade pick, (3) `perfect` without upgrade (pure skill). Report win rate and clear time for each. The wanted shape: `none` loses most runs, `skilled+upgrade` wins most, `perfect/no upgrade` wins clearly more than `none`.
- **Dodge outcome table** per profile: perfect / dodge / too early / too late counts.
- **DDA ends:** run the `casual` and `perfect` bots with the DDA on, report final tension, deaths, time.
- Budget: this is milliseconds per run; the whole matrix must finish in under 2 minutes of wall time.

## 10. Acceptance (for the report)
Playable 60–90 s level on desktop and touch; the 8 flow checks in the task; screenshots at 390 px: gameplay, telegraph, each of PERFECT / DODGE / TOO EARLY / TOO LATE, Time Break, low-HP, rest segment, boss, results.
