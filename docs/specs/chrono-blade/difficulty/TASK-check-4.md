# Acceptance round 4 (final): Chrono Blade 1.8.0 after ruling 14. Verifier: Claude t6n. Lead: t1v, 2026-12-18
Changes since r3 (constants only, CONSENSUS "Lead addendum 3"): vampiricMult normal 0.09 / hard 0.075 / demon 0.065; beginner bossAtk 1.2;
START_GRACE_MINION_ATK_CAP 1.0; normal gate 92/+6/118. Read-only on source; no commit/push, no hc send, no subagents. Fresh build.
Same full matrix and tables as check-1.8.0-r3 (loop 1, fresh camp, step 0), EXCEPT: run the nopad cells with NOPAD_VISIT=1 so they
also use the village like PADSEEK (isolates pad power). Keep the vampiric split, early deaths, and the loop-3 hunt x2 per tier.
Report docs/specs/chrono-blade/difficulty/check-1.8.0-r4.md with the final verdict table; for each remaining fail, the size. Then stop.
