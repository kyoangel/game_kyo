# Chrono Blade for CrazyGames

**Hold Blade as a portfolio game.** It has a better case as a dash-parry action game than as another countdown RPG. I would spend on it only after Harbor ships and the owner judges Rush 1.2.1. Confidence 83% (guess). `FACTS.md:17–19,25`

### What players get

- **First 30 seconds and conversion.** PLAY is obvious on desktop. The next screen asks players to parse the paused clock, two hints, and three forge pads before they have hit anything. The bot found a blessing in 2–4 seconds, yet another bot beat the first boss in 10.1 seconds at level 1. My guess is that some players stall at the start while others finish before learning what makes the combat interesting. I would put a guided cleave and a readable dash-parry in the first encounter and collapse the win screen into one clear retry action. `shots/desk-title.png`, `shots/desk-start.png`, `shots/gate-result1.png`, `FACTS.md:4,7,11,22`
- **Ten minutes and D1.** The upgraded bot's 43–64 second wins imply roughly 10–14 runs to fill ten minutes at that pace, excluding menus. Camp caps around minute five, then the same 17 spawn points and two boss attacks recur until a steep difficulty wall. Saving, weapon unlocks, localized drafts, and results make a complete game loop. My guess is that the limited build choices and escalating numbers make repeat play feel like a demo of a larger campaign. The bot runs tell us little about human average play or D1. My D1 concern is the lack of a reason to return after Camp caps, given competitors with longer in-run build growth (guess). `FACTS.md:3–9,14,21,24`, `games/chrono-blade/src/results.ts:16`
- **Mobile, language, and CTR.** English and Traditional Chinese are ready in the current build. On a portrait phone the 390×219 strip makes the HUD and prompts hard to scan. Landscape has more room and a clear dash control. The new 246 px cover reads as a hero slashing through enemies toward a boss. Its daylight and chibi art separate it from the neighboring dark pixel card. My guess is that the art can earn clicks, but only a launch can establish top-quintile CTR. `FACTS.md:12–14,21`, `shots/port-start.png`, `shots/land-start.png`, `cover-246.png`, `lobby-before.png`

### Keep one portal project in this family

Rush already owns the seconds-as-currency route. Blade's exact 30-second start, safe village clock pause, and demon gate make the Half-Minute Hero resemblance a product-originality risk (guess). Crystals add time while village gold buys equipment, so the comparison has limits. My guess is that Blade earns its own place only by replacing the timer-and-village loop with short combat routes, draft choices that change each route, and bosses won by reading attacks and parrying. Keep both on the site if desired. Take at most one to the portal until the distinction is visible in the first run. `FACTS.md:17–18,22–24`, `games/chrono-rush/game.json:9`, `games/chrono-blade/src/PlayScene.ts:698,1045,1627`

### Conditional investment

Each round includes implementation, verification, and deployment. These targets and effort estimates are guesses.

1. **First encounter and mobile UX, 2–3 days.** Deploy to the site with direct first play, one retry action, and readable touch controls. Pass if 16 of 20 new testers start playing within 10 seconds and 8 of 10 phone testers execute a dash-parry by 30 seconds without coaching. Check both locales across the required frame sizes. `FACTS.md:11–14,21–22`
2. **Combat routes, 5–8 days.** Deploy three materially different routes with distinct draft choices and a boss that rewards parry timing. Pass if a new 20-player cohort averages ten minutes of play and at least half voluntarily replay with a different build. Stop here if either gate fails. `FACTS.md:4–9,21,24`
3. **Basic Launch, 1–2 days plus sampling.** Package, verify, and submit only after round two passes. At seven days and 500 plays or more, require 10-minute average play, 80% conversion, 10% D1 minimum, and top-quintile CTR. If any miss, keep Blade on the site and avoid a resubmission cycle (guess). `FACTS.md:15,21–25`

**Priority (guess).** Harbor first, then the owner's review of Rush 1.2.1, then reconsider Blade. The strongest counterargument is that the cover already sells the dash-cleave and bots cannot tell us whether humans will replay for its feel. A fast onboarding trial could justify moving Blade up. `FACTS.md:3,17,19,25`, `cover-246.png`
