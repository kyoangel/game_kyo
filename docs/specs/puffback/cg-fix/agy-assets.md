# PUFFBACK CrazyGames items 6 and 7 (you are the only writer now)
Repo game-factory. Follow .claude/skills/publish-crazygames/SKILL.md steps that are LOCAL ONLY (no portal, no
browser sign-in, no upload, no submit, no mark-released) and docs/specs/game-platform/checklists/crazygames.md.
Use games/harbor-handoff (store/, game.json) as the working example.
- games/puffback/game.json: add the crazygames target and the store / store.crazygames fields (category, 1-5 tags,
  progressSave, controls). Bump version to 0.2.0.
- games/puffback/store/: cover art and record.json. Covers 1920x1080, 800x1200, 800x800 that look like the real
  game now (bright blue-pink sky, the skins' Puffo, a Wrecker ball), title text only. Preview videos landscape
  1920x1080 and portrait 1080x1620, at most 20 s, showing real play that reaches a Wrecker and a throw early.
- Run: npm run covers -- puffback ; npm run store-video -- puffback ; npm run build:portals ; npm run publish:prep -- puffback
- Look at every cover and at frames at 2 s, 10 s, 18 s of each video.
- Load the BUILT CrazyGames artifact locally (the adapter runs in local mode on 127.0.0.1) and screenshot it in
  gameplay at 1920x1080 landscape and 390x844: docs/specs/puffback/cg-fix/shots/cg-*.png.
Run npm test afterwards. No commits, no subagents, no sandbox or settings changes. Write agy-assets-result.md
(files, sizes and durations as measured, commands and results, what is unverified), then:
hc send t9n 'agy puffback assets done'
