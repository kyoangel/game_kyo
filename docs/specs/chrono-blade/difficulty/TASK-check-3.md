# Acceptance round 3: Chrono Blade 1.8.0 after round 4 (rulings 12, 13). Verifier: Claude t6n. Lead: t1v, 2026-12-18
Changes since check-1.8.0-r2: vampiricMult per tier (1/1/0.4/0.25/0.25), start grace (minion atk mult capped at 1.5 in the first 10 active
seconds), beginner armor 0.12, normal armor 0.08 and gate 90/+6/116, hard gate 112/+7/142. Read-only on source; no commit/push, no hc
send, no subagents. Freeze a fresh build of the working tree and serve it.
Run the FULL matrix (all 5 tiers; hunt, humanish 5 each; noparry 5 on easy/beginner/normal, 3 on hard/demon; nopad 4 on normal/hard/demon),
loop 1, fresh camp, step 0, PADSEEK=1 except nopad, sequential. Same per-cell table and verdict table (P1 with the ex-village metric),
plus the vampiric-edge split again and early deaths (< 10 s) per cell. Also 2 hunt runs on loop 3 per tier (expected camp ranks from
balance-table.ts) to show the tiers still order on a later loop.
Report docs/specs/chrono-blade/difficulty/check-1.8.0-r3.md. For any remaining fail: size and the constant to move. Then stop.
