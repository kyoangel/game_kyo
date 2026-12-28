# PUFFBACK CrazyGames fixes: browser verification (verifier, not implementer)
Repo /Users/kyolai/Projects/Personal/game-factory. Codex changed games/puffback (uncommitted); what changed is in
docs/specs/puffback/cg-fix/codex-progress.md. Do NOT edit game code, tests or settings; no commits, no subagents,
no uploads, no sign-ins. Write only under docs/specs/puffback/cg-fix/ (build output goes to a temp directory or the
repo's normal ignored build folder).
1. Run the PUFFBACK Playwright spec (e2e/puffback.spec.ts) and report pass/fail counts.
2. Screenshots at 390x844 and 844x390, in en and zh-TW, saved to shots/: first frame; gameplay with the sky and
   enemies; upgrade bubbles with labels; the LAUNCH! callout with a prompt box visible; results card; skin picker;
   an equipped non-default skin in play.
3. Look at every screenshot yourself. Report real defects only (overlap, clipping, unreadable text, low contrast,
   untranslated strings, broken flow: unclear goal, missing feedback, sudden difficulty spike). Be blunt.
4. Check: does closing/reloading the page mid-run lose the run's Feathers? Do equip and wallet survive reload?
Write agy-verify.md (commands run, results, defects with screenshot names, and what you could NOT verify), then:
hc send t9n 'agy puffback verify done'
