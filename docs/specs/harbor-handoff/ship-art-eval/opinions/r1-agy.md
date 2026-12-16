# Art & Audio Opinion: Harbor Handoff Ferries & Departure Horn

**Verdict: Do part.** Reshape the hull into a clean top-down boat silhouette with a departure-only wake (mirrored on the store cover), and add a soft, distant, chord-quantized harbor horn. Do **not** add cabins, masts, or funnels.

## What the images show
In `now-desktop-play.png`, `now-landscape-play.png`, and `now-portrait-play.png`, ferries are pure rounded pills (`fillRoundedRect`, radius 36). Even in `landscape-1920x1080.png` and `now-cover-320.png`, the tilted coral boat reads as a floating UI capsule rather than a vessel. In `now-desktop-depart.png` and `now-portrait-depart.png`, Dock 01’s departing boat fades diagonally with no wake or bow direction. Meanwhile, `now-portrait-play.png` and `now-thumb-320.png` prove the interior is full: inside the `143×83` portrait hull, the badge (`x-57.5`), clock card (`x+60`), and 14-seat row (`±56`) leave only `7–14` units of margin, with just `25` units (`~18 CSS px` on a 390 px phone) between boats.

## Answers to questions 1–4

**1. Hull / cabin / mast / funnel / wake vs. readability:**
A tapered hull and departing wake **improve recognition and thumbnail appeal without hurting clarity**, upgrading an existing outline instead of adding clutter. Cabins, masts, and funnels **hurt readability**: vertical shapes clash with the top-down pier/gangway grammar, risk overlapping the gangway (`fleetY - 37`, up to `72` units wide at 2 lanes) and `TICKET STAMPED`, and muddy `now-thumb-320.png` at 320 px.

**2. Departure horn (unverified by ear — I cannot hear audio):**
Per `score.ts` and `voices.ts`, `depart` reuses the song’s `felt` piano (`vol 0.14`, `1100 Hz`), so departures vanish into the music. **Yes, add a distant, warm horn**, never an alarm: chord-quantized to `chordAt(step)` in MIDI `48–57` (phone-speaker audible without booming), slow attack (`0.10–0.13 s`), soft release (`0.75–0.90 s`), heavily low-passed (`450–550 Hz`), routed to reverb (`send = true`), quiet gain (`0.10–0.13`), single tone on `depart` and a soft fifth on `departFull`. Enforce a **2.0 s cooldown** so paired departures never stack.

**3. Spec and red lines:**
- **Include:** Replace `drawFerry`'s symmetric pill with a flat-midship, chamfered-stern, softly pointed-bow hull facing departure (`+x` Docks 0–1, `-x` Dock 2). Max width: `dockWidth + 8` landscape (`180`, `≥78` gap) and `dockWidth + 6` portrait (`149`, `≥19` gap / `~14 CSS px`); height stays `83`. Add a `3`-unit inset gunwale rim (`PAPER`, `0.25–0.30` alpha) and optional `4×3` fenders outside `x ± 38`. Add a `2`-unit V-wake (`≤34` units, `≤0.45 * alpha`) **only while `alpha < 1`** (off under `prefers-reduced-motion`). Mirror hull + wake on `landscape-1920x1080.png` and `now-cover-320.png`.
- **Red lines:** No masts, cabins, funnels, steam, portholes, idle bobbing, or docked wakes. Keep badge (`r=19`), clock (`69×57`), seats, and `CAN FILL / TOO LATE` chips untouched. No horn with `attack < 0.08 s`, cutoff `> 700 Hz`, or un-throttled double blasts.

**4. Risk of doing nothing:**
Core legibility stays intact, so risk is **moderate, centered on store CTR and feel**: at `320 px` (`now-cover-320.png`), pill-boats dilute maritime identity and invite "Bus Jam" comparisons, while departures remain flat.

## Biggest risk & what would change my mind
- **Biggest risk:** `19`-unit portrait gaps feeling tight around pointed bows, or a WebAudio horn sounding buzzy/fatiguing over 14 departures once heard on phones.
- **Change my mind:** Toward **do nothing**—portrait mock showing `<16`-unit gaps or cramped HUD, zero cover-CTR lift, or ear-testing finding any horn intrusive. Toward **tiny deckhouse/funnel**—if testers still miss "boats" at `320 px` after hull + wake.

## Verification
- **Opened images:** `now-desktop-play.png`, `now-desktop-depart.png`, `now-portrait-play.png`, `now-portrait-depart.png`, `now-landscape-play.png`, `now-thumb-320.png`, `now-cover-320.png`, `landscape-1920x1080.png`.
- **Code checked:** `harborView.ts`, `input.ts`, `score.ts`, `voices.ts`.
- **Unverified:** Live animation feel, actual rendered audio/timbre on phone speakers, store CTR.
