# PUFFBACK CrazyGames pre-submission fixes (implementation)
Repo game-factory. You are the ONLY writer. Edit only games/puffback/**, e2e/puffback.spec.ts, PUFFBACK docs
under docs/specs/puffback/ (and manifest/target files item 7 needs, later). Do not touch packages/game-kit
unless unavoidable (other games use it: say why first). No commits (lead commits), no subagents, no dist.
Baseline facts: docs/specs/game-design/cg-benchmark/codex-puffback-state.md. Design: docs/specs/puffback/game-design.md
(add a dated note in §10 for every number you change; §3.0 identity rules stay). TDD where there is logic.
Player-facing text: English and zh-TW. Both portrait and landscape. No ads, no rewarded buttons, no leaderboard.
Do the items IN ORDER, one at a time:
1. Colour from the first frame: the opening (attract + first run at Bloom 0) must be the bright blue-pink of
   the cover, not dusk grey-blue; parallax background less sparse. Bloom still has a visible payoff.
   Enemies/gems/hero must keep contrast on the new sky.
2. Cross-run progression, minimal: ONE currency (use design §5 "Feathers" naming), paid every run; 3-4 colour
   skins for Puffo unlockable with it (cosmetic only; user approved skins on 2026-12-28 although §5 had cut
   them); minimal results card shows earned amount, a bar to the next unlock, and lets the player equip;
   the existing daily goal pays a one-time reward per day. Persist with the existing save path (site + crazygames).
3. First-minute survival and earlier first success for a novice: tune numbers (not the core rules). Target:
   lesson-novice median first Wrecker/throw far below 73 s / 81.6 s (aim <= 30 s median, 24 seeds, both layouts)
   without making a still Puffo survive longer than now. Report before/after table.
4. Upgrade bubbles show name + effect (at least the 3 first-offer ones; all if cheap), en + zh-TW, readable
   at 390x844 and 844x390.
5. The big "LAUNCH!" text must not overlap the instruction prompt box.
After EACH item: run typecheck + relevant tests, append to docs/specs/puffback/cg-fix/codex-progress.md
(item, files, evidence, test output summary, minutes spent), then `hc send t9n "codex item N done"` and
continue with the next item without waiting. Stop and report if something needs a direction change.
