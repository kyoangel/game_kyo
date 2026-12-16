# Shared facts (measured by the lead, 2026-12-16). No recommendation is given here on purpose.
Repo: /Users/kyolai/Projects/Personal/game-factory. Games: `games/dodge-drop` (public name Neon Rush, 3.11.3) and `games/chrono-rush` (1.1.0).
- Neon Rush v2.8.4 was rejected by CrazyGames on 2026-11-22/23: "The overall quality of the game does not yet meet the expectations of our platform". Much changed since (docs/specs/dodge-drop/v3-resubmit-notes.md, crazygames-gap-analysis.md).
- The owner says Chrono Rush was rejected too. The repo has NO record of that submission or its reason (`releases` is empty).
- Screens: `realsheet-*.png` are real time, one browser at a time. `sheet-*.png` ran 8 browsers at once, so their clocks run slow: use them for looks only.
- Real-time first run with naive input (not a human): Neon, steady left-right: dead at 6 s (desktop) and 12 s (phone), before the first medal at 15 s. Chrono phone, dragging right only: boss dead at about 12 s, then "THE END / THANKS FOR PLAYING" credits that wait for a tap. Chrono desktop: the path touched a village after 1.5 s and a shop opened with 10 gold while the cheapest item costs 13.
- Chrono in portrait is a small 16:9 strip. Neon fills portrait. Local build size: Neon 3.5 MB, Chrono 5.1 MB.
- "Support the developer", fullscreen and lobby buttons are off in the CrazyGames adapter (packages/platform/src/adapters/crazygames.ts:116).
- Store covers: covers.png. Neon's covers date from 2026-11-25 and predate the plane and storm-cloud look.
- Neither game has a daily reward or daily challenge, as far as a grep shows. Check it.
- CrazyGames FAQ rejection reasons include "Unoriginal content (e.g. clones or asset flips)". Resubmitting needs "clear improvements"; small tweaks "will most likely" get the same result. Basic Launch signals: 10+ min average play, 80%+ conversion to one minute, D1 10-15%, CTR in the category's top 20%.
- Half-Minute Hero (2009, PSP; later Steam): 30-second RPG, level up and kill the evil lord in time, Time Goddess rewinds the clock for money, villages. Compare with Chrono's strings.ts, balance.ts and chapters.ts and judge the risk yourself.
- Competitors read on 2026-12-16: Space Waves 8.6 (6.1M votes; 3 worlds, endless, race, practice, skins); Ultimate Plane Upgrade 9.2 (20K votes; 6 parts x 12 levels, 9 biomes, quests); Pixel Survivor 9.5 (1.3K; worlds, bosses, upgrades); Thornwake 9.2 (236; 4 heroes, 20+ skills, 2 maps, 19 challenges); Hell Forge 8.5 (475; chapters, gear, meta).
