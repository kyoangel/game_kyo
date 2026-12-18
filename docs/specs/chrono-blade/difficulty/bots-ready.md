# Bots ready for the 1.8.0 difficulty check (t6n prep, 2026-12-18)

The bot is `docs/specs/chrono-blade/difficulty/bot.mjs`, copied from `1.7.0/bot.mjs`; the header documents every mode and field.
- I did not touch `games/` or `e2e/`, and did not commit.
- I dry-ran it on the frozen 1.7.1 build (`cb171`, bundle `index-CtKrLi6r.js`), copied to my scratchpad and served on 127.0.0.1:5293.
- The logs are in `difficulty/dry171-logs/`.

## What was added
- **`BOT_MODE=nopad`**: plays like `hunt`.
  - Every frame, a forge or anvil pad within 90 px of the hero has its cooldown set to 1 s. The game's own `canUse` check then fails, so no purchase can complete. The fountain is untouched.
  - `padBuys` is the weaponTier/armorTier gained during the run, and `padNearSec` is the time spent standing in the 56 px pad radius.
  - `NOPAD_VISIT=1` walks onto both pads for 1.5 s each, for proof runs only.
- **`BOT_MODE=humanish`**: plays like `hunt`.
  - A wrapper on `fireBossFan` tags each fan's projectiles and marks 40 % of fans as ignored (`HUMANISH_P` changes the rate).
  - For an ignored fan, there is no dash, and `executeCleave` is dropped if it could reach that fan with no attempted fan in reach.
- **Reflects are counted at the source**, with a wrapper on `parryProjectile`. A reflected fireball can hit the boss and be removed within the same frame, so the first postupdate-sampling version undercounted.
- **`TIER` / `DDA_STEP`**: write `difficulty`, `ddaSteps` (all five tiers at 0, TIER at DDA_STEP) and `clearedTiers` (all five) into the seed save. Loop 1 builds a fresh-camp seed equal to `defaultMeta()`.
  - `seedTier` is the value read back from localStorage before the game loads.
  - `savedTierAfterRun` is the value in the save after the run.
- **`PADSEEK=1`** (opt-in, any mode except nopad): when the cheaper affordable forge/anvil rank fits the gold, the bot walks to that pad.
  - This needs a decision, explained in caveat 1 below.
- **New per-run metrics**:
  - `shards`: `RunSummary.shardsEarned`, captured by wrapping `registry.set`, because `results.ts` reads the key and clears it.
  - `gateOpenAt`, `hpAtBossPct`, `hpEndPct`
  - `padBuys`, `padNearSec`, `goldEnd`
  - `fans {seen, inReach, ignored, reflected, attemptedInReach, ignoredButReflected, reflectRate}`
  - `tierDebug`: min/max per numeric field plus string fields, if `playScene.tierDebug` exists.
  - All 1.7.0 metrics are kept.
- **A `SUMMARY` line per cell**: win %, the result list, medians, maximum gap, total pad purchases, fan reflect rate, and expected shards per minute = mean shards / (mean activeSec / 60).

## Dry run on 1.7.1 (loop 1, fresh camp)
| Cell | Runs | Result | Proof |
|---|---|---|---|
| `hunt PADSEEK=1 TIER=hard DDA_STEP=1` | 1 | win, 176 shards, gate 18.0 s, 39.8 s, 266 shards/min | seedTier `hard` (written); savedTierAfterRun null (1.7.1 sanitize drops it, as expected); 7 pad buys |
| `nopad NOPAD_VISIT=1` | 1 | win, 191 shards | **0 pad buys** after 3.9 s on the pads with 547 gold |
| `humanish` | 4 | 4/4 wins, median 187.5 shards | 5 of 17 fans ignored, **0 of the ignored fans reflected**, 12/12 attempted fans reflected; reflectRate 0.71 |
| `noparry` | 1 | win | 0 reflects (the existing mode still works with the new wrappers) |

Console errors were 0, apart from one `ERR_CONNECTION_RESET` resource load in the humanish cell. That comes from Python `http.server`, not the game.

## Caveats for the verifier
1. **The hunt bot buys pads only by accident.** Without `PADSEEK` it never aims for a pad, so the "nopad ≤ hunt − 15" band would compare two bots that both skip pads. Recommendation: run every Normal+ hunt and humanish cell with `PADSEEK=1`, or the lead rules otherwise.
2. **The 60 % reflect target is relative to hunt.** The bot reflects whatever fans its 420 ms dash timing happens to catch. In one PADSEEK run, `hunt` reflected 1 of 7 fans, because the forge damage ended the fight first.
   - humanish ≈ 0.6 × hunt's own rate, and `ignoredButReflected` must stay 0.
   - Compare `attemptedInReach` against `reflectedInReach` per tier.
3. **Small fan samples.** A boss fight here lasts 15–20 s, which is only 4–7 fans per run, so per-run `reflectRate` is noisy. Use the pooled `fanReflectRate` in SUMMARY.
4. **The wrappers depend on 1.8.0 scene member names**: `fireBossFan`, `parryProjectile`, `executeCleave`, `damageHero`, `tryAutoCleave`, `pads[].cooldown`, `run.weaponTier`/`armorTier`, and registry key `chronoBlade:lastRun`.
   - If Codex renames any of them, the matching metric silently reads 0 or null.
   - On the first 1.8.0 run, check that `fans.seen > 0`, that `shards` is not null, that `savedTierAfterRun === TIER`, and that `tierDebug` is present.
5. **Unchanged from before**: paired seeds are not available, and cells must run sequentially (parallel runs break `http.server`).
