# Round 7: ferries that look like ferries (0.5.2)

Approved by the owner on 2026-12-16 from `ship-art-eval.md`. That file holds the full spec and red lines; this one adds what the
implementation needs. Where they differ, `ship-art-eval.md` wins.

## Scope

1. **Hull G** in `drawFerry` for every docked ferry: raised bow on the right, one wheelhouse and stub funnel at the stern.
   Same 172x83 / 143x83 box (only the bow tip, wheelhouse and funnel rise above it). Badge, clock, seats, chip, gangway,
   layout metrics and tap areas unchanged. Portrait 14-seat row moves 2 units toward the stern.
2. **Exit**: solid for the first half of `departureFeedbackMs`, then fades to 0. Badge, clock card and pips hidden; the stamp sits
   on the hull. Portrait 12 right, 42 down; landscape 50 right, 14 down, all docks to the right. While solid, the hull outline
   never touches a neighbouring hull or the bottom panel. Reduced motion unchanged (no moving hull).
3. **Covers**: the three `store/src/*.svg` and `public/cover.svg` use the same silhouette. Gangway, clocks, title, people unchanged.
   Cover PNGs are rendered with `npm run covers -- harbor-handoff`.
4. **Horn**: the `departFull` sound becomes one chord tone from `keys` within MIDI 48-53 (the one nearest F3), harmonics
   [1, .6, .45, .3, .2], 0.6 s, attack 80 ms, low-pass 500 Hz, gain 0.18, on the existing beat grid. At least 4 s between horn
   onsets; inside that window a full departure plays the plain `depart` note. Every other departure keeps the `depart` note.
   No horn on fill, countdown, rush, pause or shift end as such. Silent when muted, like every other effect.

## Out of scope

Mast, flag, portholes, smoke, wake, idle motion, new colours, gameplay, balance, saves, the song, other games.

## Tests

Failing first: only a full departure yields the horn; pitch range and chord membership in every bar; the 4 s gap with fallback to the
plain note, including just inside and at the limit; a muted player hears nothing (asserted on the real bus or rendered
output, not on a flag); hull geometry: wheelhouse clear of the two-lane gangway, exit never overlaps a neighbour or the panel.
Pure geometry that needs testing lives in its own small module, used by the drawing code.
