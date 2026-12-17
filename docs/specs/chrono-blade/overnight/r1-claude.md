# Claude, round 1

A. Five changes, in order:
1. **Seal the Demon Gate and stop the village pause.** The gate stays shut until a visible quota is met ("Seal 0/12" on the HUD). Kills add time. The clock keeps running in the village, and the pads still work there. The 10-second gate rush (FACTS.md:4) is the biggest hole. Files: sim.ts (gate state), PlayScene.ts (gate collision, clock pause), strings.ts.
2. **A blessing pick every 2 levels, with ranks.** Today there are only 3 picks per run, at levels 3 and 6 plus the shrine (sim.ts:337). Change to picks at levels 2/4/6/8/10…, and let each blessing stack 2–3 ranks so a build grows across the run, as in the survivor games on CrazyGames (FACTS.md:24). Files: sim.ts grantXpAndGold, rollBlessingChoices, PlayScene blessing UI, strings.ts.
3. **A real results screen.** Today a win shows "Game Over". Show win or loss, time, kills, shards earned, best time, and the camp upgrade you can now afford. Keep one retry button (customResultsScreen, main.ts:24). Files: results.ts, main.ts, strings.ts.
4. **Camp is maxed after about 5 minutes (FACTS.md:6).** Stretch it to about 10–15 runs: add ranks 6–8 at higher cost, or make the costs grow faster, and spend the unused shards on unlocking loops. Old saves must clamp cleanly in sanitizeMeta. Files: sim.ts (UPGRADE_COSTS, sanitizeMeta), CampScene.ts.
5. **Different runs and a reason to come back tomorrow.** Shuffle monster spawn spots with a run seed. Add a daily seed with one modifier and a "best today" record (guess: reuse game-kit if it already has a daily helper). Files: PlayScene.ts spawns, sim.ts.

B. **Ten minutes.** Change 1 makes loop 1 last about 1.5–2.5 min (guess). A session is then 3–5 runs plus camp visits, because loops scale and camp ranks pace the climb. More picks (change 2) make each run feel different, so replaying is not padding.

C. **D1.** Day one leaves camp unfinished on purpose (change 4), and the daily seed gives a new modifier each day (change 5). Both use the existing shards and loops.

D. **Not like Rush or Half-Minute Hero.** The clock is no longer a village-pause RPG timer; it becomes pressure inside a hack-and-slash run. The game's identity is the Dash-Cleave parry: reflecting boss fireballs, with a short slow-motion on a perfect parry (guess, cheap). Remove the "village stops time" line from the store text.

E. **Not tonight:**
- Removing the clock (too close to a new game).
- Portrait layout (CrazyGames can list it as landscape-only).
- New bosses or new art.
- Covers and video (need the final build).
- Any submission.
