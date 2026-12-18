# Chrono Blade 1.9.0: timed parry and a read-and-punish core loop

Owner: lead t6n (Muse task 20261218-221800).
Implementer: t6p (Codex).
Verifier: t6q (agy).

The user's playtest ruling: "Parry is too easy. Any slash reflects anything. Hold Space and catch the timing as the attack arrives."

The core loop is being redesigned. **The card pick stays a pause** (do not change it to slow motion).

## 0. Scope and priority (ship P0–P2 this round; P3 only if time allows)

| Priority | Item |
|---|---|
| P0 | Timed parry input (sections 1–2), three-state feedback, per-tier windows, touch GUARD button, zh-TW and English strings, danger readability (section 5) |
| P1 | Parry rewards: punish stun, Chrono Break chain (section 3); fireball-parry blessing reworked |
| P2 | Wave rhythm build → peak → harvest, waves continue after the quota is met (section 4) |
| P3 | Village safety limited to 8 s per visit (section 4.4) |

## 1. Input model (final: "guard + timed deflect")

There is one action key, **Guard**: `Space` on the keyboard, a new **GUARD** touch button on mobile.

**Dash moves off Space.** Dash becomes `Shift`, a mouse click, or the existing DASH button. Update every text that says Space dashes.

**Holding Guard is a stance.**
- Hero speed ×0.6.
- **No auto-cleave while guarding.**
- An incoming hit is **blocked**: damage ×0.35, no reflect, no reward.

**The deflect window.**
- The **key-down edge** opens a deflect window of `W` ms (per-tier table below).
- A hit that lands inside the window is a **PARRY**.
- Holding the key never reopens the window. A long hold is block only.

**Mash lockout.**
- If key-down happens within `PARRY_LOCKOUT_MS = 450` ms of the previous key-down, **no window opens**: it is guard only.
- So mashing every 150–400 ms never parries.

**Alternative for the user's A/B test.** The URL param `?parry=release` (also readable from `localStorage gk:cb:parryModel`) switches to the **hold–release** model. Same windows and lockout, but the window opens on **key-up** after a hold of at least 200 ms. A permanent hold never releases, so it never parries.

**Per-tier deflect window `W` (ms):**

| easy | beginner | normal | hard | demon |
|---|---|---|---|---|
| 260 | 220 | 160 | 120 | 90 |

The **parryMastery** blessing ranks 1, 2 and 3 add +30, +55 and +80 ms.

Put the windows and timings in `difficulty.ts` / `sim.ts` as exported constants.

**Pure classification function** in `sim.ts`:
`classifyIncomingHit({ impactMs, lastWindowOpenMs, windowMs, guardHeld }) → 'parry' | 'block' | 'hit'`.
Also record `earlyByMs` when the result is block and a press happened within 700 ms before impact, so the UI can say "too early".

**Too late:** a guard key-down within 250 ms **after** a hit was taken shows the TOO LATE label. This is cosmetic only.

## 2. What can be parried, and the three-state feedback

**All damage to the hero goes through one gate:** `resolveIncomingHit(source, rawDmg)` in PlayScene. Sources:
- boss fireball (on contact);
- boss slam (on impact);
- boss melee, if any;
- knight lunge contact;
- minion contact (slime, goblin).

| Result | Effect | Feedback (must be distinguishable) |
|---|---|---|
| **PARRY** | No damage. Fireball: reflected toward the boss (existing `parryProjectile`). Boss slam or melee: +40 stagger. Minion or knight: knockback, **stunned 1.2 s**, and the next hit on it does ×3 damage ("punish"). Parry chain +1. | Cyan ring flash on the hero, `PARRY!` (zh: 彈反！) large cyan text, hit-stop 0.08 s, `shield` sfx |
| **BLOCK** | Damage ×0.35, chain reset to 0 | Grey-blue small shield icon or text `BLOCK` (zh: 格擋). If `earlyByMs` is set, append the sub-line `Too early` (zh: 太早) |
| **HIT** | Full damage, chain reset to 0 | Existing hit feedback plus section 5. If guard is pressed within 250 ms after the hit, show orange `TOO LATE` (zh: 太晚) |

While Guard is held, draw a thin shield ring around the hero. While the window is open, draw the ring bright cyan.

**Telegraphs (the "read" part):**
- Keep the knight's 0.45 s lunge line. Increase it on easy and beginner to 0.65 s.
- Fireballs and boss slam keep their existing telegraphs.

## 3. Parry rewards (discontinuous)

**Chrono Break.**
- **Trigger:** 3 parries, each within 6 s of the previous one.
- **For 2.5 s:**
  - enemies, enemy projectiles and boss timers run at 0.35× speed (multiply their dt);
  - hero cleave damage ×2;
  - gold drops ×2.
- **Feedback:** banner `CHRONO BREAK!` (zh: 時光破綻！), blue-tint overlay at alpha 0.12, and a HUD chain pip display `◆◆◇`.
- **Results:** add `parries`, `blocks`, `chronoBreaks` and `perfectRate = parries / (parries + blocks + parryableHitsTaken)` to the results summary and screen. This is the competence metric.

**Dash no longer reflects fireballs.** The **fireball-parry** blessing becomes **Parry Mastery**:
- window +30, +55 or +80 ms by rank;
- a reflected fireball gets the existing extra stagger values.

Rename the strings and the icon text, but keep the id `fireball-parry` for save compatibility.

The boss-prep `parryFocus` widens the window by +60 ms instead of padding.

**Easy and beginner:** a parry chain of **2** triggers Chrono Break.

## 4. Rhythm: build → peak → harvest

### 4.1 The cycle
Replace the kill-rate-adaptive spawning in `nextWaveDueAt` (`PlayScene.ts` ~1278–1290) with a fixed cycle:

| Phase | Length | Spawning |
|---|---|---|
| **Build** | 7 s | Waves on the existing composition, at 0.8 s spacing scaled by tier |
| **Peak** | 4 s | One **elite pack**: 2 knights (on normal and up, one is a 1.6× HP "elite" with a red outline) plus a ring of 6–8 slimes encircling at 300 px. Banner `PEAK` (zh: 高潮), plus the edge-arrow markers |
| **Harvest** | 4 s | **No spawns.** All orbs on screen magnetize to the hero. The player re-positions, buys or picks cards |

### 4.2 After the quota
After `kills >= gateQuota`, **keep cycling; do not stop the waves.**
- Each completed peak after the gate opens grants `+15 % gold` and `+2 s time` (cap the existing 45 s).
- The player decides when to enter the gate.

### 4.3 Learning loop
Every ~15 s, the player has to:
- read a telegraph and decide between parry and dash;
- in the harvest window, choose between buying, picking and repositioning.

### 4.4 Village (P3)
- Village safety lasts **8 s per visit**: a ring timer on the village edge.
- After 8 s, the push-out stops until the hero leaves. Monsters may enter.
- The timer resets after 6 s outside.
- Pads and the fountain still work.

## 5. Danger readability (required)

**Below 30 % HP:**
- red screen-edge vignette, pulsing between alpha 0.12 and 0.28 at about 1.2 Hz;
- the HP bar fill blinks between `0xff3b5c` and `0xffffff` at 2 Hz;
- the HP text turns red.

**Heavy hit (≥ 15 % of max HP in one hit):**
- hit-stop 0.06 s;
- red flash at alpha 0.24 for 220 ms (use `subtleFlash`; raise its cap only for this call);
- a larger damage number.

Never exceed alpha 0.3. Readability over drama.

## 6. Strings (zh-TW and English, both complete)

Add every new string to `strings.ts`:
- PARRY, BLOCK, Too early, TOO LATE, CHRONO BREAK, PEAK, GUARD (button), the guard hint;
- the Parry Mastery name and description;
- the results labels;
- the village safety timer.

Update:
- `game.json` instructions and description in both languages (the dash key change; parry is now Space timing);
- the in-game controls hint.

**First-run hint**, shown at the start of the first 3 runs:
- en: "Hold Space to guard · press it right as a hit lands to PARRY"
- zh-TW: "按住空白鍵格擋．攻擊即將命中時按下即可彈反"

On touch:
- en: "Hold GUARD to block · tap it right as a hit lands to PARRY"
- zh-TW: "按住格擋鍵防禦．攻擊即將命中時點按即可彈反"

There is an existing dictionary completeness test or check; extend it so that every key exists in both languages.

## 7. Test hooks for bots (no gameplay effect)

On the Play scene:
- `parryDebug`: `{ windowMs, lastPressMs, guardHeld, chain, counts: {parry, block, hit, tooLate} }`
- `predictNextImpactMs(): number | null`: the earliest predicted contact time with the hero, in ms from now, among:
  - fireballs (distance ÷ speed along their velocity, if their path passes within hero radius + 20 px);
  - a knight in lunge (distance ÷ 420);
  - the boss slam (`bossAiTimer`).
- `guardDown()` and `guardUp()`: the same code path as the keyboard, so in-page bots can drive the input frame-accurately.

## 8. Version, tests and gates

- **Version:** `game.json` 1.9.0.
- **Unit tests** (`sim.test.ts` / `difficulty.test.ts`):
  - `classifyIncomingHit` boundaries: press exactly at impact − W gives parry, at impact − W − 1 gives block, held without a fresh press gives block, and the lockout gives no window.
  - Hold–release mode gives the same boundaries.
  - **Monte Carlo** in a test, with seeded RNG, 2000 parryable events per profile, for windows normal (160) and demon (90):
    - perfect (σ = 25 ms around impact − W/2);
    - skilled (σ = 60 ms);
    - casual (σ = 110 ms, mean early by 80 ms);
    - mash (presses every 180 ms);
    - hold (pressed once, never released).
  - Assertions: mash ≤ 10 %, hold = 0 %, and perfect ≥ 90 % on normal. Print the rate table to a JSON file `docs/specs/chrono-blade/1.9.0/parry-mc.json`.
- **Update** `e2e/chrono-blade.spec.ts` for the key change (Space is guard, Shift is dash).
- **Gates:** `npm run typecheck && npm test && npm run test:smoke` must pass.
- **bot.mjs:** copy `docs/specs/chrono-blade/difficulty/bot.mjs` to `docs/specs/chrono-blade/1.9.0/bot.mjs` and add `BOT_PARRY=perfect|skilled|casual|mash|hold|none`. The parry driver runs **in-page**, on a `postupdate` hook using `predictNextImpactMs` and `guardDown/guardUp`. Dash moves to Shift. Add metrics `parry.{parry, block, hit, tooLate, rate}` and `chronoBreaks`.

**Do not:**
- commit or push;
- run the bot matrix (the verifier does that);
- edit files outside `games/chrono-blade/`, `e2e/chrono-blade.spec.ts` and `docs/specs/chrono-blade/1.9.0/`;
- touch the repo-root `CLAUDE.md` or `docs/verification-budget.md`.
