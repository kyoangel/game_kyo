# Chrono Blade backlog (after the 2026-12-18 overnight pass)

Context: docs/specs/chrono-blade/overnight/ (BRIEF, CONSENSUS, r1–r4 debate, verify/check reports, final-1.5.0.md).

## Before a CrazyGames submission (owner decides)
- [ ] Real people play it: a new player on a real phone (iOS Safari and Android Chrome) and on a desktop. Check 30-s comprehension, whether they parry, and whether they replay.
- [ ] Listen to the audio: music, sounds, and that mute persists.
- [ ] Store videos (landscape 1920x1080, portrait 1080x1620). There is no games/chrono-blade/store/record.json yet; write one for `npm run store-video`.
- [ ] Re-check the covers (store/*.png were made for 1.0.2 from game art). They still match the art, but nothing shows waves or the armored boss.
- [ ] `npm run publish:prep -- chrono-blade`, then the publish-crazygames skill (stops before Submit).

## Game
- [ ] Results: when a purchase is already affordable, say so ("You can buy: Storm Daggers"), and not only the next unaffordable goal (final-1.5.0.md, Live 1.5.1 nit).
- [ ] Gold piles up unspent mid-run (382 G at 30 s); nothing points the player back to the village pads.
- [ ] Losing on loops 1–2 is very hard: auto-cleave reflects fireballs. Fine for casual play; revisit after human tests.
- [ ] A loss pays a lot on high loops, because the loop multiplier also applies to losses.
- [ ] Tundra boss signature attack (slow ring), deferred from the consensus. Caldera attack deferred too.
- [ ] Daily seed, and a loop picker in Camp, both deferred by 2:1.
- [ ] Rotate overlay: a phone held upright with a hardware keyboard can still press keys behind it (review-5-agy.md). Rare.
- [ ] The shard balance only lives in memory when localStorage throws. The player is not told (check-4.md item 5).
