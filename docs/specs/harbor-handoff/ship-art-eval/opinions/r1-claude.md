# Independent opinion: Claude (written before opening the other two)

Opened: now-desktop-play, now-desktop-depart, now-portrait-depart, now-thumb-320, now-cover-320, full landscape cover.

**Verdict: do part.** Change the silhouette and the departure. Do not decorate.

## What I see
- now-desktop-play: the boat is a pill with a badge, a clock card and a row of dots. It reads as a toggle switch or a UI
  card. The same corner radius is used by the DOCK labels and the bottom panel, so nothing says "this one is an object".
  The houses, people and piers each have a distinct outline; the boat is the only world object without one.
- now-desktop-depart / now-portrait-depart: this is the weakest frame in the game. The whole boat fades while mixing with
  teal, so coral becomes brown-grey, the route badge vanishes at once, and in portrait it drifts into the neighbour.
  It reads as "card disabled", not "ferry leaves".
- now-cover-320: the cover boats also read as pills or switches. The cover is where the missing boat costs most, since it
  has no DOCK label to explain it.
- now-thumb-320: at 320 px a mast or window would be 1 px. Only the outer outline survives.

## Answers
1. An asymmetric outline (pointed bow one side, flat stern) helps: it costs no interior space. Cabin: the cream clock card
   already sits where a cabin would; shape it as one (a small roof edge), add nothing new. Mast, flag, portholes, rigging:
   no. Funnel: at most one short stub, only if it does not touch the gangway; I lean no in gameplay, yes on the cover.
   Wake: only while leaving.
2. Horn: yes, but rare. 14 departures in 100 s is one every 7 s; a horn each time becomes wallpaper, then irritation.
   Full boats only; a boat that leaves short keeps today's soft low note. Reward, never scolding.
3. Spec: outline inside the same 172x83 / 143x83 box; bow at most 26 units long; badge, ring, seats and chip do not move;
   same ink outline width (3-4 units); no new colours. Departure: full opacity for the first 60 %, badge stays visible,
   moves bow-first, at most 2 wake lines. Horn: F3-C4 region, two chord tones, about 0.7 s, slow attack (>= 60 ms),
   low-pass under 900 Hz, quieter than the boarding note, at most one per 4 s, on the beat.
   Red lines: no idle bobbing of the numbers, no smoke, no flashing, no pitch bend, no horn at countdown or rush.
4. Doing nothing: the game still plays well; gameplay is not harmed. The cost is the first second: cover and first screen
   do not say "ferry", leaving "coloured pills collect coloured people", which is the Bus Jam reading.

## Biggest risk of my own advice
A pointed bow steals width where the badge sits; in portrait the badge is only 17 units from the edge. If the bow squeezes
it, we trade recognition of "boat" for recognition of "route", which is a bad trade.

## What would change my mind
Side-by-side at 320 px in which the hull version does not read as more boat-like, or the route symbol is harder to see.

Unverified: click-through effect (no data); horn (I cannot hear audio).
