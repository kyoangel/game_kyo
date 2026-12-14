# Games quality pass (lobby + every game)

Owner flow: Codex implements (herdr t1w) → agy verifies locally (t1x) → commander pushes master →
agy verifies live at https://games.kymistudio.tw/ → report.

## Scope
Lobby = `site/` (render.ts, site.css, static/, legacy-games.json; built by `scripts/build-site.ts`).
Games = `games/chrono-blade`, `games/chrono-rush`, `games/dodge-drop`, `games/neon-rush-stages`,
`games/puffback` (Phaser 3 + `packages/game-kit`), plus legacy entries in `site/legacy-games.json`
(merge10, merge10x, pixel-squad) — legacy games: fix only if their source is in this repo and the change is
small; otherwise list them as "not touched" with the reason.

## Lobby requirements
1. Group cards by category: 動作 Action / 益智 Puzzle / 策略 Strategy. Variants of the same game
   (e.g. merge10 + merge10x, dodge-drop + neon-rush-stages if they are variants, chrono-blade + chrono-rush if so)
   merge into ONE card with a version switch, or a clear "進階版 / Advanced" tag. Decide per pair and justify.
2. Every card: uniform copy length — one-sentence selling point in zh-TW and en, plus play tags such as
   「3分鐘一局 / 3-min runs」「支援觸控 / Touch」. Tags must be true for that game.
3. A 「新手先玩這款 / Start here」 badge on exactly one recommended game.
4. Every card shows best score / best time from that game's localStorage (keep existing style if present;
   make it uniform across cards; show nothing or "—" when no record).
5. Keep existing GA4 / sponsor events and their parameters working (see recent commits dae2a6e, fd33f3c).
6. Bilingual switching, mobile layout (site-mobile / rwd e2e) must still pass.

## Per-game checklist (each game, one by one)
- First-time tutorial: a first-run hint that explains controls within 3 seconds; shown once (localStorage flag),
  re-openable or skippable. Touch wording on touch devices, keys on desktop.
- Flow: start / pause / restart / back-to-lobby all reachable (in-game and on game-over). Back-to-lobby links to the
  lobby root, not a 404.
- Sound on/off toggle, persisted.
- Mobile touch works; portrait and landscape both usable (no cut-off UI, scales on rotate).
- Load: first screen < 3 s on a normal connection — check bundle size, defer heavy audio/assets, no blocking fetches.
- localStorage saves never lost: versioned keys, no wipe on version bump, migrations for old keys, try/catch around
  JSON.parse with fallback that does NOT overwrite good data.

## Gates
- Failing test first for behaviour changes where practical (vitest unit / playwright e2e).
- `npm run typecheck && npm test && npm run test:smoke && npm run test:site` must pass before handing over.
- Commit per game + one for lobby (English messages). Do NOT push.

## Report format (Codex → commander)
Write `docs/specs/games-quality-pass/report.md`: per game what changed (file refs), lobby changes,
anything skipped and why, test command outputs (pass counts).
