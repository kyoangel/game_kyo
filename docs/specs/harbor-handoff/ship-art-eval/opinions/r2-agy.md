# Round 2 Cross-Examination: agy

Opened: `r1-claude.md`, `r1-codex.md`, `r1-agy.md`, `compare-thumb-320.png`, `compare-desktop-play.png`, `compare-desktop-depart.png`, `compare-portrait.png`.

## 1. Rankings (A–E)
- **(a) "Is it a boat?" at 320 px (`compare-thumb-320.png`):** **E > D > C ≈ B > A.** E reads immediately as a ferry—the wheelhouse and striped funnel carry the silhouette at 320 px. D reads half-boat, half-tub via its raked bow and cream deck strip. C reads as a bathtub/bucket; B reads as crayons/arrow tags; A is a pill button.
- **(b) Phone readability (`compare-portrait.png`):** **A = C = D > B > E.** A, C, and D keep badge, clock, seats, and the 25-unit gap clean. B's protruding bow cramps the gap and pokes Dock 02 on exit. E hurts reading: grey portholes stack above white seat dots (double-dot confusion), the cabin sits under the gangway, and docked wakes clutter gaps.

## 2. Attack & accept
- **Claude — wrong:** `"Departure: full opacity for the first 60 %, badge stays visible."` D in `compare-desktop-depart.png` and `compare-portrait.png` disproves both: `9 short` slices across the route badge, and the opaque coral hull crashes into Dock 02 in portrait. His two-note `F3+C4/lp900` horn also hits `-30.6 dBFS` (+6.9 dB above song). **Accept:** raked side profile + deck strip, and **full-boats-only** horn trigger.
- **Codex — wrong:** `"Skip cabin, mast, funnel and wake"` and `"1.2 s minimum between horn onsets."` C in `compare-thumb-320.png` still reads as a tub, and a 1.2 s cooldown fires `16.6` horns/shift at `-33.6 dBFS` (+3.9 dB over song). **Accept:** strict `143×83`/`172×83` footprint (zero width bloat) and single-note horn.

## 3. My own error
B failed: it looks like directional arrow tags (`>` `>` `<`) pointing Docks 1–2 nose-to-nose. My R1 claim that vertical elements clash with top-down perspective was wrong—houses and people are front/side-elevation, so E's superstructure fits the world and survives at 320 px. Adding `+6` portrait width crowded departure, and my 2 s all-departure cooldown still leaves `15.1` horns/shift.

## 4. Superstructure & E at 320 px
**Yes, E at 320 px proves our blanket cabin/funnel ban wrong.** One compact wheelhouse (`~24×10`) + stub funnel (`~9×8`, total height `≤20` inside the 26-unit landscape clearance) placed **right of `x+40`** (clearing the 2-lane gangway `±36`) on D's raked hull + deck strip beats C decisively—provided mast/flag, portholes, and docked wakes are removed.

## 5. Departure
**Solid for the first ~35%, then fade smoothly** before colliding with Dock 02 in portrait—avoiding A/C's instant muddy brown-grey and D's solid crash—and **hide badge/clock immediately** so `9 short`/`FULL!` stay clean. **Wake:** yes, departure-only (2 faint stern lines like B; zero docked streaks).

## 6. Horn (unverified by ear)
Simulated shifts kill all-departure horns (`13.3–16.6`/100 s even with 1.2–4 s cooldowns). Above 400 Hz, my `C3/lp500` register (`-37.3 dBFS`) sits right at the `-37.5` song average, unlike Codex (`-33.6`) or Claude (`-30.6`).
- **Final setting:** trigger `departFull` only (`7.5–10`/shift; short exits keep today's felt note); cooldown `3.0 s`; pitch single chord tone `C3–F3` (MIDI `48–53`); length `0.65 s`; attack `0.09 s`; low-pass `500 Hz` (+reverb); gain `0.10` (`~-38` to `-37.5 dBFS` >400 Hz; audition on phone).

## 7. Final vote
**Ship:** D's raked hull + deck strip inside `143×83`/`172×83` + one wheelhouse/stub funnel right of `x+40` + departure-only 2-line wake + early-solid/late-fade clean-stamp exit (mirrored on cover) + full-only `C3–F3/500 Hz` horn; **cut:** masts, flags, portholes, docked wakes, width bloat, all-departure/two-note horns. **Strongest reason to ship nothing:** unverified cover-CTR gain versus risking crisp phone readability or an annoying synth horn.
