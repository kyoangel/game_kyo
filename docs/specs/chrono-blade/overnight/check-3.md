# Check round 3 + 3b: Chrono Blade 1.3.0 (working tree, uncommitted). Claude, 2026-12-18
The working-tree build (bundle index-BTmuYKD7.js) was frozen into the scratchpad and served on 127.0.0.1:5288. Script: playtest/verify3.mjs (bots, drafts,
boss) plus `verify1.mjs oldsave v3`. Shots: playtest/v3-*/. Times are game s (`worldTime`).

| # | Check | Verdict |
|---|---|---|
| 1 | e2e: `build:local` + chrono-blade.spec.ts → **16 passed (42.2s)**. Under load with `--workers=4`, chrono-blade + smoke → **23 passed (51.0s)**, 0 flaky | **PASS** |
| 2 | Bots vs targets (4+ picks, a 15–25 s boss, a run of about 1–1.5 min) | **FAIL**: picks 3, boss 5–7 s |
| 3 | Drafts: queue, phase return, shrine, rank label, touch, held key | **PASS** |
| 4 | Boss armor ring, entry hint, the non-parrying bot | **PASS** (mechanics), but parry is not needed |
| 5 | Console, old save, card text fit | **PASS** |

**2. Bots** (random = random cards and keyboard dash; parry = takes Chrono Parry+, clicks a dash into closing fireballs; noparry = never takes Parry+, dashes only
at the boss). Every run was a victory.
| bot | gate open | boss start | boss fight | parries | armor breaks | active total | Lv / picks / max rank | clock min / max | min HP |
|---|---|---|---|---|---|---|---|---|---|
| random 1 | 48.6 | 49.7 | 6.9 s | 2 | 1 | 56.6 s | 7 / 3 / 1 | 30.4 / 45.0 | 88 |
| random 2 | 48.4 | 49.3 | 5.7 s | 0 | 1 | 55.0 s | 7 / 3 / 2 | 27.6 / 44.3 | 82 |
| random 3 | 48.3 | 49.5 | 5.8 s | 3 | 1 | 55.3 s | 7 / 3 / 1 | 24.6 / 41.1 | 93 |
| parry | 48.7 | 49.8 | 6.0 s | 3 | 1 | 55.8 s | 7 / 3 / 3 (Parry+ r3) | 27.7 / 44.0 | 82 |
| noparry | 48.2 | 49.2 | 6.8 s | 0 | 1 | 56.0 s | 7 / 3 / 2 | 27.6 / 44.5 | 93 |
- Picks are 3 because the bots reach Lv7 by the boss, so only the level 2, 4 and 6 drafts fire. Lv8 and Lv10 are never reached, and the bots skip the shrine.
  A player who also takes the shrine gets 4.
- Why the boss is still short: a noparry trace (v3trace) shows HP going from 960 to 503 in 3.2 s while armored (about 143 HP/s even at 35%). Then
  the first stagger, which dash and lightning stagger (+10 each) build within 3 s, finishes the boss in 1.6 s at x2. One armor break is enough. Parries are
  optional: the noparry bot is as fast as the parry bot. The parry bot's aimed click-dashes landed rarely (1 aimed dash, 3 parries), so I could
  not script a "skilled parry" line.
- Boss arena fps: about 44 (headless, 1280x720).

**3. Drafts.**
- XP burst Lv1 to Lv7 queued 3 picks (pending 2 after the first opened). Each pick opened the next hand, and the last one returned to the overworld.
- Holding Digit1 (3 keydowns, 2 of them repeats) took exactly 1 pick.
- Shrine: the draft opened, then returned to the overworld (+1 pick).
- Boss-arena burst (Lv11) queued 2 picks and returned to `boss`.
- With every other blessing at rank 3, the hand shows 1 centred card "Whirlwind 360° / Rank 2 / … 38% range"
  (v3-drafts/c-rank2-single-card.png).
- Touch 844x390: "Tap a card" / 「輕觸卡片選擇祝福」, 0 badges, and a real tap on a card picked it.
- nit: on desktop, the single-card hand still says "Click a card or press [1] [2] [3]".

**4. Boss.**
- The shield ring is visible while armored and hidden while staggered: 0 mismatches over 313 samples, and staggerTimer 2.9 → ring hidden
  (v3-boss/en-staggered.png).
- The entry hint shows "Reflect fireballs to break his armor!" / 「彈反火球擊破魔王護甲！」 under the HP bar (v3-boss/*-entry-hint.png).
- The non-parrying bot wins in 6.8 s, not on time-out.

**5.**
- Console: 0 errors in drafts, boss, parry/noparry and oldsave. The first random-bot batch logged one net::ERR_CONNECTION_RESET from Python's
  single-threaded http.server, not from game code.
- Old 1.0.2 save loads: Camp ranks are intact, t=33, maxHp 120, loop 2, quota 45.
- Card text fits: a bounds check of every card's name, rank and description, for all 6 blessings × ranks 1–3, en and zh-TW, at 1280x720 and 844x390,
  found no text outside its card. Only the title and subtitle, which sit above the cards, were flagged, and they are not on a card.
  At 844x390 the descriptions are small (about 8 px) but inside the card (v3-drafts/e-*-rank3.png).

**Tuning.**
- The run length is fine at about 55 s, but the boss is not a climax, and parry does not matter.
- Armor 35% is not enough against a Lv7 hero with Thunder Dash and fever. Dash and lightning stagger give a guaranteed break within about 3 s.
- Levers:
  - Make non-parry stagger small: dash 10 → 3, lightning 10 → 2, so parries become the main way to break armor.
  - Armor damage 35% → about 15–20%.
  - Stagger window 3 s → 2 s, or cap damage per stagger, for example at 25% of max HP.
  - Bump boss HP back up only if the fight is still under 15 s after those changes.
- To reach 4+ picks without the shrine, lower the Lv8 XP need or move the milestones to 2/3/5/7.

## Round 3c (working tree, bundle index-CG8b8oOt.js, frozen; verify3.mjs `bots v3c-*`; shots playtest/v3c-*-bots/)
e2e: chrono-blade.spec.ts **17 passed (43.7s)**. With smoke and `--workers=4`: **24 passed (51.6s)**, 0 flaky.
| bot | boss fight | parries | armor breaks | 1st break | active total | Lv / picks | min HP | result |
|---|---|---|---|---|---|---|---|---|
| random 1 | 19.6 s | 6 | 2 | 4.7 s | 68.9 s | 7 / 4 | 82 | victory, 32.0 left |
| random 2 | 24.8 s | 0 | 1 | 10.8 s | 73.9 s | 7 / 4 | 70 | victory, 24.4 left |
| parry (click-dash into fireballs, Parry+) | 14.2 s | 13 | 3 | 2.3 s | 63.6 s | 7 / 4 | 93 | victory, 44.4 left |
| noparry (dash only at the boss) | 12.9 s | 6 (accidental) | 2 | 3.3 s | 62.7 s | 7 / 4 | 82 | victory, 42.2 left |
| nodash 1 (auto-cleave only, no Parry+, so 0 parries) | 29.9 s | 0 | 2 | 12.9 s | 79.4 s | 7 / 4 | 93 | victory, 17.7 left |
| nodash 2 | 42.3 s | 0 | 1 | 21.2 s | 91.6 s | 7 / 4 | 15 | victory, **4.3 left** |
The gate opens at 48.1–48.8 s in every run. The shield ring matched the armor state in all 446 samples (random 1, parry, noparry). Console: 0 errors in the
sequential runs. The parallel batch logged net::ERR_CONNECTION_RESET from Python's single-threaded server again.
- **4+ picks: PASS.** Every run had 4 picks (levels 2/3/5/7), without the shrine.
- **Boss 15–25 s: PASS** for the random bots (19.6, 24.8). A good parrier is just under (14.2). Pure non-parry is longer (30–42 s) and close to a time-out.
- **Parry clearly faster than no parry: PASS.** With 13 parries the first break came at 2.3 s and the fight lasted 14.2 s. With 0 parries the first break
  came at 13–21 s and the fight lasted 30–42 s. Note: a dash aimed at the boss also reflects fireballs in its arc. The "noparry" dash bot got 6 accidental
  parries and finished in 12.9 s, so dashing into the boss works as a soft parry route.
Tuning: a run is now about 63–92 s of active play, inside the 1–1.5 min goal. The nodash 2 run shows that a cleave-only player wins with 4 s to spare
at 15 HP, which is a fair floor. Consider +3–5 s of boss-entry time if playtests show casual players timing out.
