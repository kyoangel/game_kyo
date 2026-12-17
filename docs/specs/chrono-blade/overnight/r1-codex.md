## A. Five rounds, in order

1. **Gate by hunting.** Require 12 distinct enemy defeats (guess), show progress from spawn and at the gate, and exclude respawns from the quota. Verify the gate-rush bot times out and a hunt route reaches the boss. `PlayScene.ts:449,1020,1193,1841`, `strings.ts:20,96`.
2. **Earn time in combat.** Start the clock on first input and keep it running in the village. Try +7s per first defeat and +2s per reflected fireball that hits (guess), keeping crystals at +3s. Show refunds at impact. Check idle timeout, a full hunt, and respawn farming. `PlayScene.ts:698,1020,1045,1581,1852`, `strings.ts:15,91`.
3. **Draft at levels 2/4/6/8 (guess).** Reuse the shrine and cards. Queue crossed milestones so clustered XP still yields every earned pick. Verify keyboard and touch. `sim.ts:317,346`, `PlayScene.ts:1099,1288,1384`.
4. **Use custom results.** Enable the flag and wait for the shard/loop save before Camp, Retry, or Next Loop accepts input. Verify each outcome, immediate retry, and legacy saves. `main.ts:24`, `results.ts:14,34,62`.
5. **Soften late-loop damage.** Reduce enemy and boss attack growth after loop 5 (guess). Replay loops 6–8 on an upgraded save and check loop 1 on a fresh save. `PlayScene.ts:501`, `sim.ts:357`.

Each round gets 30–40 minutes including testing and deployment. Smoke-test English default and zh-TW whenever copy changes.

## B. Ten minutes

Four voluntary runs averaging 2½ minutes reach ten minutes (guess). Route to the quota, draft a build, and convert parries into boss time. Count active play only. The probe passes if gate rush loses and hunts reach the boss before timeout with ≥2 active minutes and ≥4 picks. Observe fresh players for objective comprehension by 30s and play through 60s.

## C. D1

Bank shards on losses. Return to afford Storm Daggers, try a faster build, and clear the next saved loop (guess). `CampScene.ts:250`, `results.ts:18`.

## D. Identity

Open with “Defeat 12 to unlock the gate” (guess). Show seconds flying into the clock on kills and reflected hits. The village stays physically safe while time drains.

## E. Defer

Defer maps, daily quests, and economy changes until replay is observed. Defer covers and video until gameplay settles.
