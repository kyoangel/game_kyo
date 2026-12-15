# Harbor Handoff — prototype brief (2026-12-15)

Source concept: `docs/specs/game-design/new-concepts-2026-12-15.md` §1 and its fact-check
`docs/specs/game-design/new-concepts-2026-12-15-factcheck.md`. Goal: validate the core loop, not content volume.

## Must have
- New game `games/harbor-handoff` scaffolded with `npm run new-game harbor-handoff` (Phaser 3 + `packages/game-kit`).
- ONE draggable gangway snapping between 3 docks. Ferries arrive with a symbol+colour and a visible departure
  countdown; crowds with matching symbol+colour board in a visible stream only while the gangway is at their dock.
  Missed ferry → crowd waits for the next matching arrival.
- First 3 seconds: single ferry + matching crowd, highlighted gangway handle, "Drag to board" hint (one-time,
  persisted). First boarding gives immediate feedback: ticket stamp + bell.
- One shift = 90–120 s, ending with a departure rush and a results card: passengers delivered, stamps earned,
  next-shift preview, one-tap "Next shift".
- Meta: stamps currency. At least one between-run upgrade implemented (pick one: gangway slide speed, two-lane
  boarding, or shelter capacity); the other two exist as data/interface entries marked "coming soon".
  Stamps unlock at least one new dock layout (e.g. express ferry with limited capacity, or two docks on one route).
- Readability: the cover/title and first screen must sell "only one gangway" + "departure countdown" so it does not
  read as a Bus/Ferry Jam clone (no turn-based queue picking).
- English UI (zh-TW optional via existing i18n), relative paths, total build as small as possible (target < 20 MB,
  ideally < 3 MB; synth/procedural audio preferred), first screen < 3 s.
- Art: layered paper-cut harbour, teal water, coral roofs, thick bold symbols; procedural/vector drawing is fine.
- Standard flows from the 2026-12-14 quality pass: pause / restart / back-to-lobby, sound toggle persisted,
  touch + portrait/landscape, versioned save via game-kit.

## Out of scope
Full content set, SDK monetisation, CrazyGames submission, lobby redesign.

## Gates
Unit tests for queue/boarding/departure/upgrade logic (failing first), a Playwright smoke test (boot, drag gangway,
board, finish a shift with time accelerated or a test hook), `npm run typecheck && npm test && npm run test:smoke`.
