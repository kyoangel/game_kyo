# Implementation round 5: polish (version 1.5.0). You are the implementer this round (Codex is out of quota). Do NOT commit or push.
Repo /Users/kyolai/Projects/Personal/game-factory, games/chrono-blade only (no game-kit changes, no other games). Start ONLY after the lead
says the working tree is yours. Sources: playtest-1.0.2.md (your own audit) items 3, 5, 10, 12 (12 may already be done in 1.4.0 - check), 7.
1. zh-TW leftovers (item 5): every player-visible English literal in PlayScene/sim floating texts and HUD ("+N ATK!", "+N HP & DEF!",
   "FULL HP!", "LEVEL N!", "LV N! +2s", "FEVER", "LOOP N" if still literal, "+1s"-style floats may stay numeric) goes through strings.ts with
   en + zh-TW keys (same keys in both; scripts/dictionaries.test.ts must pass). grep the src for remaining quoted English shown to players.
2. Shrine label hidden under the top-right HUD at spawn (item 10): move the label (or the HUD offset) so it is visible on the first screen.
3. Portrait phones (item 3): when a touch device is in portrait (innerHeight > innerWidth), show a clear full-screen "Rotate your phone to
   play" / 「請將手機轉為橫向遊玩」 overlay (game scene paused or input ignored while shown), gone in landscape. Desktop never shows it.
4. Shards (item 7, first win buys rank 1 of every camp upgrade): in calculateRunShards change kills * 1.5 -> kills * 0.75 and
   timeLeft * 1.5 -> timeLeft * 1.0. Report first-win shards before/after from a bot run. MetaSave unchanged.
5. game.json version 1.5.0.
Tests: sim.test.ts for the shard formula (red then green); dictionaries test; e2e/chrono-blade.spec.ts for the portrait overlay on a
390x844 touch context and none at 1280x720 (game-state waits, generous timeouts; pre-push runs in parallel). Run vitest (chrono-blade +
dictionaries), typecheck, build, e2e chrono-blade normally and with smoke --workers=4.
Report docs/specs/chrono-blade/overnight/impl-5-report.md (files:lines, before/after shards, test output, screenshots of zh-TW floats,
shrine label, portrait overlay). Do not use hc send. Do not start subagents.
