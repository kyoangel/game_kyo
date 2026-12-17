# Verify round 4 (1.4.0 custom results). You did not write it. Read-only on code. Notes: impl-4-report.md, spec IMPL-4.md.
1. e2e chrono-blade normally and with smoke --workers=4 (summaries).
2. Win, defeat (let the hero die), time-out: titles en + zh-TW (never "Game Over" on a win), rows (run time m:ss, kills, shards, best), one
   primary button + Camp, screenshots at 1280x720 and 844x390.
3. Input guard: hold Space across the final boss blow and mash Space/Enter/taps for 3 s after results appear -> results stay; R or the
   button restarts exactly once; Camp works; buttons arm after ~1 s.
4. Shards paid once (compare meta before/after; reload).
5. Save failure: make localStorage.setItem throw (both attempts) -> what does the player see, and can they still leave the results screen?
   (If they are stuck, mark FAIL: stuck screens are worse than a lost reward.)
6. Camp label neutral ("PLAY [R]") from title and from results. Console errors none. Old save loads.
Write check-4.md (max ~35 lines), PASS/FAIL per item. Do not use hc send. Do not start subagents.
