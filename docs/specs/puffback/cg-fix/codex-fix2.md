# Fix round 2 (same rules as codex-brief.md; read codex-progress.md and agy-verify.md, look at shots/ named there)
1. zh-TW e2e: ?lang= is not honoured. Check how the game/kit really picks language; fix the TEST (browser locale)
   unless a ?lang override is an existing convention in this repo.
2. 844x390: all three first-offer labels must appear; no overlap with the instruction box, combo "x4" or each other;
   the LAUNCH! callout must not sit on Puffo and needs a dark outline for contrast (all layouts).
3. 844x390 results card must not cover the HUD timer; card time and HUD time must agree.
4. "+1 Feather" singular; progress text when wallet exceeds the price reads cleanly ("Ready to unlock" style).
5. Feathers earned in a run must not be lost when the page is closed/reloaded mid-run (settle on pagehide /
   visibility hidden, without paying twice).
Then typecheck + npm test -- games/puffback, append "## Fix round 2" to codex-progress.md. Browser runs are not
possible for you; do not try to send hc messages (your sandbox blocks it).
