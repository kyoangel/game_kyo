# Round 1-A: Market & competitor fun (2026-12-09)

Evidence tags: [V] seen in a fetched page or search snippet this session; [K] my background
knowledge, unverified here; [D] design opinion derived from the above.
Honest limits: WebSearch returned no live play counts and no D1/avg-time numbers for any
named game; CrazyGames' benchmark thresholds are not public. Retention claims below are
therefore mostly [K]/[D], not measured. Prior repo research (docs/specs/game-design/research-*.md)
already covers Vampire Survivors / Super Hexagon / boss stages in depth; not repeated here.

## Sources
1. https://www.crazygames.com/t/arcade (arcade page: FAQ "most popular", "underrated" lists) [V]
2. https://crazygames.com/c/arcade (same hub, search snippet: Space Waves = most popular arcade) [V]
3. https://www.crazygames.com/game/snow-rider-3d (dodge + collect gifts, unlock sleds, endless) [V]
4. https://docs.crazygames.com/resources/basic-launch-metrics/ (playtime, retention, conversion, CTR benchmarked vs other games; CTR counted from 2026-11-23) [V]
5. https://docs.crazygames.com/requirements/intro/ (requirements; get to gameplay in seconds) [V]
6. https://www.gameanalytics.com/blog/six-games-that-successfully-layer-in-meta-mechanics (Archero, Fish Eater.io etc: simple core + meta layer) [V]
7. https://www.blog.udonis.co/mobile-marketing/mobile-games/hybrid-casual-games (hybrid-casual = hyper core + meta) [V]
8. https://unity.com/glossary/core-game-loop (core loop quality drives retention) [V]
9. https://gdevelop.io/blog/casual-game-loops (explain the loop in one sentence) [V]
10. https://theconversation.com/vampire-survivors-how-developers-used-gambling-psychology-to-create-a-bafta-winning-game-203613 (near-miss feeling, small frequent rewards) [V]
11. https://jboger.substack.com/p/the-secret-sauce-of-vampire-survivors (auto-attack, build forms in minutes) [V]
12. https://videogames.si.com/news/vampire-survivors-success-reasons-unknown (even the creator is unsure why it works) [V]
13. https://gamedeveloper.com/design/finding-the-fun-archero-part-1---gameplay (Archero: move/stop-to-shoot, random-but-controllable picks) [V]
14. https://gamedeveloper.com/design/finding-the-fun-archero-part-2---progression (temporary abilities vs permanent talents) [V]
15. https://bloxodes.com/wiki/brotato (20s first wave, 4-choice level-ups, up to 90s waves) [V]
16. https://adrianhon.substack.com/p/brotato (short waves let one stat balloon in minutes) [V]
17. https://en.wikipedia.org/wiki/Hole.io (absorb-and-grow, timed round, quick respawn) [V]
18. https://dev.to/tanishpaul1106/the-combo-system-that-makes-neon-starfighter-addictive-a-devlog-jdl (dodge-shoot-destroy loop bounced players; combo system doubled sessions; single anecdote) [V, weak]
19. https://tap-road-game.pages.dev/blog/science-of-endless-runners (near-miss + inevitability; promotional, weak) [V, weak]
20. docs/specs/game-design/research-crazygames-new-category.md (repo; 70-game "New" snapshot: 70/70 save progress, 0 leaderboards, run->currency->upgrade loop nearly universal, destroy/collect/merge feedback themes, 3D tag 36/70) [V, internal]

## Competitor table (CrazyGames + hit mobile)
"Verb" = what the thumb does. "Hook" = why the first 30 s works. Progression rows marked [K] are from memory.

| # | Game | Core verb | 30-second hook | Progression / long hold |
|---|---|---|---|---|
| 1 | Space Waves [V listed #1 arcade; K detail] | tap to flip a wave up/down through obstacles, music-synced | one-input, instant death, rhythm feel, 33 levels | level list with % bests, skins [V levels, K rest] |
| 2 | Drift Boss | hold/release to switch drift direction | one-tap timing, tight risk | endless + car unlocks [V, mirror source] |
| 3 | Snow Rider 3D | steer sled, dodge, grab gifts | speed fantasy, 3D slope | gifts unlock sleds; no stat upgrades [V] |
| 4 | Count Masters [V listed; K detail] | drag crowd through gates (x2, +n), then crowd-vs-crowd fight | numbers go up visibly, gate choice is the "build" | levels + upgrades [K] |
| 5 | Ragdoll Archers [V listed trending/top] | aim and fire, physics ragdolls | goofy physics kills | stages + upgrades [K] |
| 6 | Rob a Garden / Steal Eggs [V listed most popular] | grab loot, avoid guard, carry out | stealth-greed tension, tiny map | cash -> upgrades/unlock [K] |
| 7 | Ultimate Plane Upgrade [V listed] | fly/shoot, spend on plane | upgrade-visible power | run -> upgrade loop [K] |
| 8 | Tiny Fishing [V listed] | cast, reel, sell | idle-ish, numbers climb | upgrades [K] |
| 9 | Slice Master [V listed] | swipe to slice objects | ASMR destruction | levels [K] |
| 10 | Helix Jump / Eggy Car [V listed] | tap to fall / tilt balance | one input, physics wobble | endless best score [K] |
| 11 | Smash Karts / Shell Shockers [V listed popular] | multiplayer arena | quick matchmaking | unlockables [K]; needs live players, out of scope |
| 12 | Hole.io style (absorb) [V wiki] | steer a hole, swallow things, grow | eat small to eat big, 2 min timed round, instant respawn | skins/leveling [K] |
| 13 | Vampire Survivors-likes / Brotato / Archero [V] | move only; auto attack; pick 1 of 3-4 upgrades | power spikes every few seconds | permanent gold, characters, evolutions [V] |
| 14 | Snowball Evolution / roll-and-grow (CG "Horde Survival", "Destroy") [V internal list] | roll/steer, grow by absorbing | size = power visible in seconds | run->currency->upgrade [V internal] |
| 15 | Merge/runner hybrids (Fish Eater.io) [V] | steer + merge in menu | simple core | menu merge makes next run stronger [V] |

## Why pure endless dodgers stall, and what survivors add
- [D, supported by 10,18,19] A dodger has one emotion: avoid loss. It never gives the player a
  moment of agency over the world (no "I did that"), so there is no power fantasy. Every run
  looks like the last; mastery is invisible to a new player. Near-misses are the one thing it has,
  and they are tension, not reward, unless something pays out on them.
- [V 20] On CrazyGames New, pure endless-score games are absent: nearly every title is
  run -> currency -> upgrade -> run. Neon Rush had that loop and still got rejected, which says
  upgrades on top of a flat core do not fix a flat core (consistent with [V 8]: "fix game feel
  before adding meta"). Our own neon-rush-stages result (adding stages/boss made it worse) matches:
  we layered structure, not new moment-to-moment verbs.
- What the successful ones add, in order of how often it appears in the table:
  1. The player's action changes the world: swallow, slice, smash, mow, collect (rows 4,9,12,13,14).
  2. Visible numeric/size growth inside a single run (crowd count, hole size, weapon count).
  3. Choice every 10-30 s (gate pick, level-up pick) so each run differs [V 13,15].
  4. Escalation that peaks into a near-win, then a fail "just short" [V 10].
  5. Meta that pays out even for failed runs [V 10, 14].

## Patterns tied to portal play time / D1 (honest confidence)
- Short runs (20-120 s per wave/round) with immediate retry [V 15,17]. Brotato's first wave is 20 s.
- Permanent upgrades after every run, even a failed one [V 10,14]. 70/70 New games save progress [V 20].
- Many small rewards instead of few big ones [V 10].
- Unlockable characters/skins as collection goal (Snow Rider sleds, hole skins) [V 3; K].
- Level list with stars/best % (Space Waves) gives a "one more level" target and a visible next step [V 1; K stars].
- Daily reward/streak: standard on mobile for D1-D7 [K]; weak on portals where D1 is driven by
  the game being quick to re-enter and having an obvious next unlock [D].
- CrazyGames tells devs to reach gameplay in seconds [V 5]; CTR now measured [V 4]: a bright
  character-forward thumbnail is part of the game, not marketing afterthought [V 20 thumbnails].
- Avg play time 10+ min needs ~8-15 runs of ~60 s, or one 10-min survivor run. Survivor-likes and
  wave games hit that naturally; endless dodgers need the player to survive 10 min, which they cannot [D].

## Top 8 fun ingredients: impact x feasibility (1-5 each)
| Rank | Ingredient | Impact | Feasible (procedural 2D, one AI) | Score | Evidence |
|---|---|---|---|---|---|
| 1 | Auto-attack, move-only control: the player steers, the game fires. Power comes from build, not reflexes | 5 | 5 | 25 | [V 11,13,15]; one-thumb, no UI, works on mobile + keyboard |
| 2 | Pick 1 of 3 every 20-40 s; a build forms within 3 minutes | 5 | 4 | 20 | [V 11,15]; just a list of data-driven modifiers; the AI can generate 30+ |
| 3 | Destruction/absorb juice: things pop, shatter, vacuum into you, with particles, hit-stop, shake, pitch-rising pickup sounds | 5 | 4 | 20 | [V 17,20 "Destroy/Collect" tags]; all procedural (Graphics + particles + WebAudio) |
| 4 | Visible growth within a run (bigger you, bigger numbers, more weapons on screen) | 5 | 4 | 20 | [V 17; K Count Masters]; scale tweens, cheap |
| 5 | Short runs (60-180 s) with 1-click retry and rewards even on loss | 4 | 5 | 20 | [V 10,15,17] |
| 6 | Run-end "just one more" meta: permanent talents + unlock next character/weapon, every run pays | 4 | 5 | 20 | [V 6,10,14,20] |
| 7 | Escalating crowds that peak at a dramatic last stand (swarm density, then a big single elimination event) | 4 | 3 | 12 | [V 10 "near miss"; K VS Reaper]; performance and balance risk; avoid separate "boss mode" (neon-rush-stages failed here) |
| 8 | Music + visual identity that reacts to play (beat-synced pickups, palette shifts per stage, chunky character on thumbnail) | 4 | 3 | 12 | [V 20 thumbnails; K Space Waves sync]; procedural chiptune loop is doable, a tuned one needs iteration |
Rejected: PvP/IO multiplayer (needs players), 3D (36/70 New games, but not feasible), licensed IP, leaderboards (0/70 New games have them).
Note on dodging: dodging stays as the SKILL layer (it is why the owner liked Neon Rush) but it is
the movement problem of ingredient 1, not the whole game.

## Three concept seeds (genre/mechanics only; none copies a named game)
**Seed 1: "Swarm Garden" (move-only survivor, 2-3 min rounds).** A chubby plane-like creature
(reuse the mascot idea as a thumbnail face) steers around a bright arena while autofiring
pulses; enemies are cute blobs that pop into coins and petals. Every ~25 s a pick-1-of-3 card
(spread shot, orbiting blades, magnet, ricochet) builds a weapon stack that visibly fills the screen.
Run ends at 3 minutes with a big final wave; a failed run still pays gold into a talent tree and
unlocks the next pilot with a different starting weapon. Dodging is the core skill (enemy
density rises) but the fantasy is becoming the storm. Retention engine: builds, unlocks, 3-min runs.
Risk: crowded genre; differentiation must come from art direction and juice.

**Seed 2: "Gulp City" (absorb/grow arcade, timed rounds).** Steer a swirling vortex (or hungry
critter) across a tiny diorama city; swallow crates, then cars, then buildings as you grow, with
satisfying vacuum swoops, rising-pitch chimes, crumbling collapse particles. 90-second rounds end
with a "final feast" of the biggest object; three-star goals per level (size reached, combo time,
no-hit). Between levels, merge/upgrade the creature and unlock new districts. Pure toy
satisfaction, thumbnail-friendly (big creature, huge building about to be eaten), very feasible as
geometric procedural art. Risk: single verb; needs the level-district escalation and a combo meter
to hit 10+ min avg play time.

**Seed 3: "Gate Rush Squad" (runner + crowd multiplier hybrid with auto-fight).** The player steers
a growing squad of little guys down a vertical lane through gates (+5, x2, convert to archers),
dodging hazards (the old Neon Rush skill reused), then the squad auto-fights a rival crowd in a
short arena burst; levels are 45-60 s with 3 stars (survivors, speed, no losses), 100+ hand-tuned
data levels, squad skins and a daily bonus gate. Wins by being instantly readable, level-based
(good for the "one more level" portal pattern [V 1]) and cheap to author as data. Risk: this
genre is saturated on mobile; novelty must come from gate choices that create real build decisions
and from a better-looking, better-sounding presentation.

Recommended for Round 2 to stress-test: Seed 1 (best score on ranks 1,2,5,6) with Seed 2's
destruction/growth juice borrowed. Biggest open unknown: whether procedural audio/visual polish
alone can make the first 30 seconds beat CrazyGames' CTR/conversion bar (unmeasurable from research).
