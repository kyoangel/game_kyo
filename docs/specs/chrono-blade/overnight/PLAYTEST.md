# Playtest task: Chrono Blade 1.0.2 bug and experience audit (read-only on game code)

Repo: /Users/kyolai/Projects/Personal/game-factory. Game: games/chrono-blade. Do not edit game code, do not commit.
Build and serve locally: `npm run build --workspace @gf-game/chrono-blade` then serve games/chrono-blade/dist on a free
localhost port (e.g. `npx vite preview` in games/chrono-blade, or python3 -m http.server). Use Playwright from
/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs (chromium). games/chrono-blade/scripts/qa-capture.mjs
and e2e/chrono-blade.spec.ts show how the game is driven (keyboard, test hooks). Put scratch scripts and screenshots in
docs/specs/chrono-blade/overnight/playtest/ .

Play it as a first-time player would, desktop 1280x720 and phone landscape 844x390 and phone portrait 390x844, English and zh-TW
(?lang=zh-TW or however the game picks language; check src/main.ts / game-kit). Cover: title -> first run -> blessing picks ->
village pads -> gate -> boss -> results -> retry -> camp upgrades -> second run. Look for:
- bugs: errors in console, stuck states, overlapping UI, text overflow, missing/English-in-Chinese strings, input that does nothing,
  pause/resume, restart state leaks, save/load (localStorage) issues.
- experience: first 30 s clarity, pacing, difficulty curve, upgrade feedback, results screen, replay motivation, mobile readability.
Write findings to docs/specs/chrono-blade/overnight/playtest-1.0.2.md: numbered list, each with severity (bug-high / bug-low / ux),
repro steps, screenshot path, and file:line if you found the cause. At most ~60 lines. Do not use hc send. Do not start subagents.
Stop the local server when done.
