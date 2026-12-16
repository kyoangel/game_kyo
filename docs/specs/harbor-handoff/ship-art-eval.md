# Ferry look and departure horn: three-model art review (2026-12-16)

Evaluation only. Game code, live site and CrazyGames package are unchanged (0.5.1).
Reviewers: Claude (lead), Codex, agy. Their unedited texts: `ship-art-eval/opinions/` (r1 independent, r2 cross-examination,
r3 vote on a sheet without author names). Mocks were rendered by a throwaway copy of the real game code at one frozen moment.

## Decision: do part of it

Ship, in one round: variant **G** hull (X on `blind-vote.png`), the solid exit, the same hull on the covers, and a soft horn for full boats only.

| Image (`ship-art-eval/`) | Shows |
|---|---|
| `compare-thumb-320.png`, `compare-desktop-*.png`, `compare-portrait.png` | Round 1: A now, B top-down bow, C side profile, D raked, E everything |
| `compare-round2-*.png` | Round 2: now, F, G, E |
| `compare-cover-320.png`, `shots/mock-g-cover.png` | Store cover, now and G |
| `blind-vote.png` | X = G, Y = now, Z = F, W = E |

## Spec (canvas units, origin = boat centre, `hw = dockWidth / 2`)

- Hull: side profile in the existing 172x83 / 143x83 box. Deck flat from the stern to x = +36, then rising 9 units to the bow tip
  at x = +hw. Sides stay full width to y = +12, then tuck in 9 (stern) and 20 (bow) at y = +42. Ink rim 4, flat route fill.
  Bow points right on all three docks.
- Wheelhouse: one, at the stern, centre x = -53, 28 x 16, cream with ink rim; stub funnel 13 x 14 on top in the roof coral.
  Top edge no higher than y = -61. Nothing inside x = +-36 (two-lane gangway).
- Unchanged: badge r 19, clock card and ring, seat pips, status chip, gangway, colours, tap areas.
  Exception: move a 14-seat row 2 units toward the stern in portrait so its last pip clears the bow curve.
- Exit: solid for the first half of the existing 1000 ms, then fade. Hide badge, card and pips; the result stamp sits on the hull.
  Travel: portrait at most 12 right, 42 down; landscape 50 right, at most 14 down (the mock uses 42 and touches the bottom panel).
  A solid hull never touches a neighbour. Reduced motion keeps today's behaviour (no moving hull).
- Cover: same silhouette in all three covers; gangway and clocks keep their size.
- Horn: only when a FULL boat leaves, replacing that event's two piano notes. Other departures keep today's low note.
  One chord tone from `keys` in C3-F3 (MIDI 48-53), harmonics about [1, .6, .45, .3, .2], 0.6 s, attack 80 ms, low-pass 500 Hz,
  on the existing beat grid, 4 s cooldown (inside it, use the plain low note). Start at gain 0.18, range 0.14-0.25.

## Red lines

No mast, flag, portholes, extra windows, smoke, idle bobbing, docked or departing wake, new colours, or wider boats.
No horn on ordinary departures, countdown, rush or shift end; no double blast, pitch slide, or attack under 60 ms; never louder than
today's full-departure cue. Drop the hull change if the route, clock or seats become slower to read on a 390 px phone.

## Measurements

- 200 simulated Market shifts, base crew: 17.7 departures per 100 s, 16 % of gaps under 2 s. A 1.2 / 2 / 4 s cooldown on every
  departure still leaves 16.6 / 15.1 / 13.3 horns. Full boats: 7.5 (simple bot) to 10.1 (planner bot).
- Synthesised levels, loudest 100 ms, dBFS, full band / above 400 Hz (rough phone-speaker stand-in): plain departure F3 -28.3 / -40.2;
  full departure -21 / -18 to -20; horn F3 at gain 0.10 -34.3 / -38.3. Song mean -26.9 / -37.5. Reviewers' ceilings near -40 would
  bury the horn, so the spec starts at 0.18.

## Open disagreements

- Horn: agy and Claude ship it, Codex leaves the sound alone until somebody hears it on a phone. Nobody heard any candidate.
- Wake: agy wants two faint lines on exit; Codex and (after seeing G) Claude do not. Decision: none.
- "Most boat-like at 320 px": agy ranks E over G, Codex G over E. Both rank E last for phone reading.
- No player or click-through data exists. "Better cover" is a judgement by three models, not evidence of more clicks.
