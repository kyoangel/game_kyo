# Round 2 — Challenge & Synthesis

**A. Weakest claims**
- **Claude**: Dropping the clock to build a 3–5 min wave survivor (`r1-claude.md:9-10`) breaks `"Chrono Blade"` (`cover-1280.png`, `game.json:5`) and time crystals (`PlayScene.ts:1022-1024`, `ROUND2`), pushing Blade into CrazyGames' crowded 9.0+ survivor shelf (`FACTS:24`) as almost a new game (`r1-claude.md:14`). Claude also says two blessings per run (`r1-claude.md:4`), missing the shrine (`PlayScene.ts:1156`, `ROUND2`).
- **Codex**: Polishing onboarding/mobile in Round 1 before fixing the 5-min core wall (`r1-codex.md:19`, `FACTS:6`) risks wasted work if the loop fails, and gating Rounds 1–2 on 20–30 fresh human testers (`r1-codex.md:19-20`) is impractical for a solo developer (`FACTS:25`, guess).

**B. What changed my view**
- **Rush verdict first** (`r1-claude.md:13`, `r1-codex.md:3`): Rush 1.2.1 already has 50 stages, time-as-currency, and 0/15 boss-rush wins (`ROUND2`), so I dismissed it too quickly in Round 1.
- **Core loop before entry/mobile** (`r1-claude.md:10`): proving run depth first beats polishing entry/portrait on an unproven loop (guess).

**C. Blade or Rush, and the Rush deciding bar**
- Decide via the owner's Rush 1.2.1 play-test first (`FACTS:17,25`). **Choose Rush** only if the owner voluntarily plays ≥10 min past stage 5 and judges its feel/visuals clearly above the prior `"quality does not meet expectations"` rejection (`FACTS:23`, guess). Otherwise retire Rush to the site and **choose Blade**, which has a clean CrazyGames record (`FACTS:15`) and stronger visual hook (`cover-1280.png`, guess).

**D. Cheapest single Blade experiment**
- **1-day core-loop slice (guess)**: keep `"Chrono"` intact (`ROUND2`) by removing the village pause (`PlayScene.ts:675`), extending time via kills/crystals/parries, locking the Demon Gate behind a 12-kill quota (`FACTS:4`), drafting blessings at levels 2/4/6/8 (`sim.ts:337`), and setting `customResultsScreen: true` (`main.ts:24`). **Pass**: gate bot loses; hunt runs take ≥2 min with ≥4 picks; owner voluntarily replays ≥3 runs. **Fail**: park on site.

**E. Final**
- **Do not invest now** (after Harbor + Rush verdict); **confidence: 78%**; **3 rounds** if the 1-day test passes (core loop → bosses/mobile → meta/store, guess); **stop-loss**: park if the 1-day test fails owner replay or Basic Launch (`FACTS:21`) misses 7 min avg play or 8% D1 (guess).
