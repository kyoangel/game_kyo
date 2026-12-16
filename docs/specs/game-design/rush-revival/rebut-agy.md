# Round 2 Rebuttal (agy)

## A. Where Codex is wrong or overstated
- **Shared SDK bug pinned only on Neon:** Codex flags missing `gameplayStop()` during revive (`packages/game-kit/src/kit.ts:128–163`, `session.ts:56–61`) under Neon (`eval-codex.md:20`), yet Chrono calls the same `kit.gameOver(score, { revive })` (`games/chrono-rush/src/PlayScene.ts:3560`) and also leaves gameplay running during 9.2 s credits (`PlayScene.ts:2804–3030`).
- **Neon D1 (`3/5`) is overstated:** Replacement missions (`games/dodge-drop/src/missions.ts:104–125`) and 6 passive upgrades (`workshop.ts:60–74`) are in-session loops; daily fields were retired (`missions.ts:161`), leaving no next-day hook (guess).
- **Hidden cost contradiction:** Codex's Round 3 adds a 3-pattern `"storm route"` with completion reward (`eval-codex.md:31`), implicitly conceding endless Neon needs a stage spine despite calling it `"shorter"` (`eval-codex.md:25`).
- **Chrono Stage 1 balance:** Fact 2 proves naive play fails Stage 1 twice and stalls on Stage 2; the real QA blockers are the `"THE END"` credits halt (`PlayScene.ts:2833,2909`) and broke-shop popup (`PlayScene.ts:1163–1179`).

## B. Points that changed my view
- **Revive `gameplayStop` bug:** Codex's catch in `kit.ts:128–163` is a real CrazyGames QA gate I missed; fixing it in `game-kit` protects both games.
- **Clone risk is mechanical:** Codex (`eval-codex.md:8,21`) convinced me that renaming `"TIME GODDESS"`/`"ALUCARDO"` alone leaves *Half-Minute Hero*'s 30 s + village-pause + rewind loop exposed (`balance.ts:30–41`, `FACTS.md:12`, guess).
- **Neon opening & Chomp:** Fact 1 (10/10 desktop deaths at 6.9–10.4 s) drops Neon's First 30 s to `2/5`; `docs/STATUS.md:23` confirms cube Chomp (`playArt.ts:138–169`) was an intentional owner revert.

## C. Solving Chrono's clone risk
Renaming `"TIME GODDESS"`/`"ALUCARDO"` (`strings.ts:28–58`) clears IP flags but **does not** remove clone risk (guess). Before resubmitting as a new submission (Fact 5):
1. **Replace village time-freeze with a live time-budget:** Start at 20 s (`balance.ts:31`); kills/dashes siphon `+0.5 s`, while village forging/healing **spends seconds** on a live clock (building on `PlayScene.ts:1068`), turning villages into speedrun risk wagers instead of *Half-Minute Hero* pauses.
2. **Replace paid rewind with "Chrono Overclock":** Revive grants HP + brief invulnerable frenzy, not a goddess clock-rewind (`PlayScene.ts:3563`).
- **Cost:** **2 rounds** (1 mechanic + `balance.test.ts` + renames; 1 QA/mobile/SDK/media), fitting inside **4 rounds total** (guess).

## D. Neon without stages & Fact 4
Endless Neon **cannot reliably hit 10 min/play** (guess): 6.9–10.4 s naive deaths (Fact 1), 30–120 s runs (`v3-resubmit-notes.md:109`), cosmetic skins (`strings.ts:113`). Fact 4 (`docs/STATUS.md:23,27`) **decisively hurts** Neon Rush: the owner already parked endless `dodge-drop` as site-only and forked `games/neon-rush-stages` for CrazyGames, so polishing `dodge-drop` either ships a low-ceiling build or duplicates `neon-rush-stages`.

## E. Final Pick & Confidence
- **Pick: Chrono Rush** — **72% confidence** (guess). Fact 4 removes Neon Rush's upside, Fact 2 validates Chrono's difficulty curve, and a 2-round time-budget rework solves clone risk within 4 rounds; merge Neon's `BLUR` pause (`dodge-drop/src/PlayScene.ts:273–278`) and layout discipline (`frame.ts:29–41`) into Chrono and `neon-rush-stages`.
