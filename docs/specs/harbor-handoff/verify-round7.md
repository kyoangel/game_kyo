# Independent verification: Harbor Handoff 0.5.2 (Round 7)

Verified independently against `docs/specs/harbor-handoff/round7-ships.md`, `docs/specs/harbor-handoff/ship-art-eval.md`, and the 0.5.1 baseline (`submission/harbor-handoff/archive/harbor-handoff-v0.5.1.zip` and `git archive HEAD`). All scripts and artifacts live under `dist/verify7/`. No source files were modified.

## Summary

| # | Area | Verdict | Key evidence |
|---|---|---|---|
| 1 | Docked ferry, 14 seats, gangways, Express wharf | **PASS** | 0.00% pixel diff on badge, seats row (7-seat), chip, next label vs 0.5.1 across all 4 viewports; 14-seat portrait pips clear fill (+0.29 u right, +4.45 u left); wheelhouse clears 2-lane gangway by 3.0 u |
| 2 | Route colour & symbol readability at 390 px | **PASS** | Did not get worse: badge identical (443 vs 443 mint px), visible route-coloured hull area increased +26.7% at 390x844 (1,773 → 2,246 px) |
| 3 | Exit animation, `resultOffset`, shift end, reduced motion | **PASS** | Solid 0–500 ms (`estAlpha = 1.00`), linear fade 500–1000 ms; solid hull clears neighbours (≥19.14 u portrait / ≥61.14 u landscape) and panel (69 u / 11 u); `FULL! +5 · ×13` (171 u wide) clamped by `resultOffset` to 4.0 u gap off Dock 3; reduced motion shows pure `#137b7a` water |
| 4 | Departure horn & song schedule | **PASS** | 0/24 bar pitch errors (MIDI 50–53, in chord); 200 shifts min gap 4.342 s (≥4 s), 0 non-full horns, 850 clean fallbacks; horn is 3.93–5.12 dB lower peak and 2.47–2.65 dB lower 100 ms RMS than 0.5.1 cue; live mute + reload = 0.000000 peak at destination; song identical (0/768 step diffs, 0.000000 audio probe diff). *Cannot judge beauty.* |
| 5 | 0.5.1 save survival & rules/balance parity | **PASS** | Stamps (412), upgrades (2/1/3), Express unlock, records (158 Gold / 172 Platinum), history, and mute (`1`) survive from 0.5.1 into 0.5.2; 400/400 shifts identical (`0` timetable or score mismatches) |
| 6 | 3-min FPS (4x CPU throttle) & memory vs 0.5.1 | **PASS** | 0.5.2 mean 21.41 fps vs 0.5.1 21.89 fps (−0.48 fps), identical median 20.00 fps & p95/p99 66.7 ms; 0.5.2 heap 15.17 → 26.22 MB (peak 35.91 vs 0.5.1 34.84 MB), no leak |
| 7 | Submission package, cross-origin iframe, covers, videos | **PASS** | `build/` matches `harbor-handoff-v0.5.2.zip` (3/3 files, identical SHA-256); 0 outside requests; cross-origin subpath iframe runs cleanly; covers exact sizes & new hull; videos 17.2 s, 60 fps, new hull, 0 audio, 0 black frames, 1.00x real speed |
| 8 | Diff & test code review | **PASS** | No blockers; 137/137 unit tests pass (136 full suite + updated 5/5 `ferryGeometry.test.ts`); minor test-coverage and edge-case notes listed below |

---

## 1. Docked ferry at 1280x720, 390x844, 844x390, 800x450 — **PASS**

- **Alignment vs 0.5.1** (exact pixel diff on production builds `:5301` vs `:5302`, Dock 0 with 1-lane gangway connected):
  - `1280x720`: badge `0.00%` diff, seats row `0.00%`, chip `0.00%`, next label `0.00%`, clock card `0.99%` (~20 ms real-time arc delta).
  - `390x844`: badge `0.00%`, seats row `0.00%`, chip `0.00%`, next label `0.00%`, clock card `0.39%`.
  - `844x390`: badge `0.00%`, seats row `0.00%`, chip `0.00%`, next label `0.00%`, clock card `1.18%`.
  - `800x450`: badge `0.00%`, seats row `0.00%`, chip `0.00%`, next label `0.00%`, clock card `0.00%`.
- **14-seat ferry geometry & visual check**:
  - Portrait (`540x840`, `dockWidth = 143`, `rowX = -2`): pip span `[-56.5, +52.5]` at `y = +26..+31`; hull `fill` x-span at `y = +31` is `[-60.95, +52.79]` (`+4.45` u left margin, `+0.29` u right margin to fill, `+5.23` u to outer ink rim; `0` pip corners outside `fill`). Visually confirmed clear of the bow curve at `390x844` on both Market and Express.
  - Landscape (`960x540`, `dockWidth = 172`, `rowX = 0`): pip span `[-54.5, +54.5]`; `fill` x-span at `y = +31` is `[-75.45, +67.29]` (`+20.95` u left, `+12.79` u right).
- **Wheelhouse & funnel clearance**:
  - `WHEELHOUSE = { x: -67, y: -52, width: 28, height: 16 }` (`right = -39`), `FUNNEL = { x: -59.5, y: -61, width: 13, height: 14 }` (`top = -61`).
  - Clear of 2-lane gangway (`halfWidth = 36`) by `3.0` canvas units and 1-lane gangway (`halfWidth = 26`) by `13.0` units. Funnel top clears pier bottom by `37` u (portrait) and `6` u (landscape). Verified visually with level-3 two-lane gangway connected at all 4 viewports.
- **Express wharf & tap areas**:
  - Verified Express Wharf (`SHARED ▲` pill, `EXPRESS` dock label, 4-seat express + 14-seat ferry, 2-lane gangway) at `1280x720`, `390x844`, `844x390`, `800x450` with no clipping or overlap.
  - Tap areas verified at `390x844` and `1280x720`: clicking dock columns `[2, 0, 1]` targets `[2, 0, 1]`; clicking below `tapBottom` (bottom HUD) is ignored.

## 2. Route colour and symbol readability at 390 px — **PASS**

Honest visual judgement from side-by-side `390x844` captures (`docked-v051-390x844.png`, `docked-v052-390x844.png`, `all3routes-390x844.png`, `true-14seat-2lane-express-390x844.png`): readability **did not get worse**—it is slightly better than 0.5.1.

- **Badge & symbol**: Identical size (`r = 19`), position (`x - 35, y - 5`), and contrast (`443` vs `443` mint pixels on Dock 0 at `390x844`, `0` pixel diff).
- **Route colour area**: Because Hull G's flatter deck and raised bow replace the heavily rounded upper corners of the old capsule, visible route-coloured hull area **increased**:
  - `390x844`: `1,773 → 2,246 px` (**+26.7%**)
  - `1280x720`: `9,908 → 11,447 px` (**+15.5%**)
  - `844x390`: `2,872 → 3,344 px` (**+16.4%**)
  - `800x450`: `3,856 → 4,487 px` (**+16.4%**)
- All three routes (`triangle` mint `#83dfb1`, `circle` coral `#ff9878`, `square` blue `#94c9ff`) read cleanly side-by-side at 390 px.

## 3. Exit animation & `resultOffset` — **PASS**

- **~100 ms frame sampling across all three docks (portrait `390x844` & landscape `1280x720`)**:
  - First half (`0–500 ms`): Measured route-fill pixels match pure route RGB (`distToRoute = 0.0`, `estAlpha = 1.00`, e.g. Dock 1 coral `[255, 152, 120]` at `330 ms`, Dock 2 blue `[148, 201, 255]` at `370 ms`).
  - Second half (`500–1000 ms`): Linear fade toward water `#137b7a` tracks `2 * (1 - progress)` (Dock 1: `estAlpha` `0.92` at `520 ms` → `0.52` at `700 ms` → `0.19` at `890 ms`; Dock 0: `0.04` at `960 ms`). The `ring` keyhole rim keeps the fading route fill clean without dark ink bleeding through.
  - Badge, clock card, and seat pips are hidden on exit; result stamp stays 100% opaque and readable for the full 1,000 ms.
- **Clearance during solid phase (`0–500 ms`) and fade end (`1000 ms`)**:
  - Portrait (`540x840`): neighbour gap `19.14 u` solid (`13.14 u` fade end); bottom panel gap `69 u` rim / `60 u` shadow solid (`48 u` / `39 u` fade end); Dock 3 right canvas margin `24.64 u` solid (`18.64 u` fade end).
  - Landscape (`960x540`): neighbour gap `61.14 u` solid (`36.14 u` fade end); bottom panel gap `11 u` rim / `2 u` shadow solid (`4 u` rim / `−5 u` faint shadow at `alpha → 0`); Dock 3 right canvas margin `111.14 u` solid (`86.14 u` fade end).
- **`resultOffset` with widest label (`FULL! +5 · ×13`) in portrait**:
  - Measured width in Chromium (`bold 22px "Trebuchet MS"` + `9px` horizontal padding): `FULL! +5` = `111 u`, `FULL! +5 · ×9` = `158 u`, `FULL! +5 · ×13` / `×17` / `×20` = `171 u`.
  - In portrait (`spacing = 168`, `dockWidth = 143`, neighbour left rim at `+96.5 u`), an unclamped `hullX = 12` would put the right edge at `12 + 85.5 = 97.5 u` (`1.0 u` overlap). `resultOffset` clamps horizontal offset to `7.0 u`, keeping a **4.0 u gap** off the right neighbour (`18.0 u` off the left neighbour).
  - Confirmed live in portrait on Market seed 1 (`FULL! +5 · ×13` exiting Dock 2 while Dock 3 has a docked 12-seat coral ferry): visible teal gap between the yellow label and Dock 3's rim at `age = 340 ms` and `age = 660 ms`.
- **New ferry arriving during an exit**:
  - Normal timetables enforce `at - leave >= 1000 ms` (`validateStructure`; `drawTimetable` uses `+1020 ms`), so the next ferry arrives after `departureFeedbackMs` (1000 ms).
  - Under a synthetic 300 ms turnaround test (`exit-overlap-before-arrival.png`), `!dock.ferry` cleanly suppresses the departing hull (no double hull), **but** `departureStamps` snaps back to `(x, fleetY)` behind `boatClocks` (`8s`), causing the `Missed` stamp and `8s` clock text to collide (pre-existing z-order from 0.5.1; logged as Minor below).
- **Exit at shift end**: Verified at `t = 100,000 ms` in portrait and landscape—Dock 0's hull and `Missed` stamp animate for the full 1000 ms `finishing` beat before `Shift complete` opens.
- **Reduced motion**: Under `prefers-reduced-motion: reduce` (portrait and landscape), the departing-hull spot measures exact teal water `[19, 123, 122]` (`#137b7a`), no moving hull is drawn, and `FULL! +5` stays centered at `(x, fleetY)`.

## 4. Departure horn & song schedule — **PASS**

*Note: I cannot judge musical beauty or subjective phone-speaker pleasantness; a human should listen to the horn on a real phone.*

- **Song schedule identical to 0.5.1**: `768 / 768` steps (2 full passes) produce identical `notesAt(step)` output (`0` diffs); `BPM = 76`, `BARS = 24`, `STEP_SECONDS` unchanged; 20 s rendered `OfflineAudioContext` audio matches 0.5.1 with `maxProbeDiff = 0.000000`.
- **Pitch 48–53 & chord membership**: `0 / 24` bar errors (`Fmaj9`, `Dm9`, `Bbmaj7`, `Gm9` → MIDI `53` F3; `Am7` → `52` E3; `C9sus` → `50` D3), all in `chord.keys` and nearest F3.
- **200 simulated lv3 shifts (Market + Express, planner bot)**:
  - `3,374` full departures → `2,524` horns + `850` plain `depart` fallbacks; `0` non-full horns; `0` fallback errors.
  - Minimum horn-to-horn onset gap: `4.342105 s` (never `< 4 s`).
  - Boundary checks: two simultaneous `departFull` events on the same tick → 1st `departFull`, 2nd `depart`; 20 steps (`3.9474 s`) → `depart`; 22 steps (`4.3421 s`) → `departFull`.
- **Peak & loudness vs 0.5.1 full-departure cue** (48 kHz stereo `OfflineAudioContext`, through `SFX_BUS = 0.42` and `eventOutput` WaveShaper):

| Chord | 0.5.1 pitches | 0.5.2 pitch | Peak (0.5.1 → 0.5.2 dBFS) | Loudest 100 ms RMS (dBFS) | >400 Hz 100 ms RMS (dBFS) |
|---|---|---|---|---|---|
| `Fmaj9` | 65, 67 | 53 | −18.49 → −23.58 (−5.09) | −26.48 → −29.13 (−2.65) | −25.76 → −33.38 (−7.62) |
| `Dm9` | 65, 69 | 53 | −18.46 → −23.58 (−5.12) | −26.50 → −29.13 (−2.63) | −25.05 → −33.38 (−8.33) |
| `Bbmaj7` | 65, 69 | 53 | −18.46 → −23.58 (−5.12) | −26.50 → −29.13 (−2.63) | −25.05 → −33.38 (−8.33) |
| `C9sus` | 67, 70 | 50 | −19.00 → −22.93 (−3.93) | −26.46 → −28.93 (−2.47) | −24.76 → −34.07 (−9.31) |
| `Am7` | 67, 69 | 52 | −18.27 → −23.33 (−5.06) | −26.42 → −29.05 (−2.63) | −24.90 → −33.59 (−8.69) |
| `Gm9` | 65, 67 | 53 | −18.49 → −23.58 (−5.09) | −26.48 → −29.13 (−2.65) | −25.76 → −33.38 (−7.62) |

  Peak and loudness are strictly lower than 0.5.1 in every chord (full-band and >400 Hz).
- **Live browser triggers & mute**:
  - `0` horns on ferry fill, ordinary departure, pause, rush warning / rush start, or shift end without a full departure. `1` horn (`174.614 Hz`, duration `0.600 s`) on full departure. (Note: if a full ferry's own departure clock lands on `t = 100.0 s`, `shift.advance` departs it as a full ferry and fires 1 horn, matching `round7-ships.md` "shift end as such".)
  - Live `AnalyserNode` tapped right before `ctx.destination` on GameAudio's `AudioContext`:
    - Unmuted during play + full departure: `masterGain = 1`, `maxPeak = 0.352209`.
    - Mute toggled during play: button becomes `Unmute sound`, `gk:harbor-handoff:muted = "1"`, `masterGain = 0`, `maxPeak = 0.000000`.
    - After page reload while muted + gesture + full departure: button stays `Unmute sound`, `masterGain = 0`, `maxPeak = 0.000000`.
    - After unmuting again: `masterGain = 1`, `maxPeak = 0.199633`.

## 5. 0.5.1 save survival & rules/balance parity — **PASS**

- **Save survival**: Seeded a full 0.5.1 save on `:5301` (`stamps: 412`, `shifts: 7`, `levels: { gangway: 2, boarding: 1, shelter: 3 }`, `expressWharf: true`, `records: market 158 gold / express 172 platinum`, `allTimeBest: 172`, `2026-12-16` daily record + missions), toggled mute in 0.5.1's UI, and imported the exact `localStorage` snapshot into 0.5.2 (`:5302` and `:5303`). Every field—stamps, all 3 upgrade levels (`lanes: 2`), Express unlock, wharf records, best medal, daily history, and mute (`"1"` / `Unmute sound`)—survived intact.
- **Rules, scores & balance**: `TUNING` is deep-equal to 0.5.1. Across `400` shifts (`50` seeds × `2` wharves × `4` upgrade levels), `generateTimetable` and `Shift` replay of identical planner move sequences yielded `0` timetable mismatches and `0` score/delivered/fullFerries/streak/medal mismatches (e.g. Market seed 1 lv0–3: `123 / 156 / 172 / 194`; Express seed 1 lv0–3: `131 / 146 / 174 / 190`).

## 6. Frame rate (4x CPU throttle) & memory over 3 minutes vs 0.5.1 — **PASS**

Measured sequentially (zero contention) on production builds (`:5301` vs `:5302`) at `1280x720`, 180 s active gameplay each (cycling docks every 2.5 s and starting next shift on finish) under CDP `Emulation.setCPUThrottlingRate(4)`:

| Metric | 0.5.1 | 0.5.2 | Delta |
|---|---|---|---|
| Mean FPS | 21.89 | 21.41 | −0.48 (−2.2%) |
| Median FPS | 20.00 | 20.00 | 0.00 |
| p10 / p5 1-s FPS | 18.00 / 16.88 | 17.71 / 17.42 | −0.29 / +0.54 |
| Min 1-s FPS | 16.45 | 15.94 | −0.51 |
| Mean / p50 / p95 / p99 frame ms | 45.69 / 50.0 / 66.7 / 66.7 | 46.71 / 50.0 / 66.7 / 66.7 | +1.02 / 0 / 0 / 0 |
| JS Heap start → final (MB) | 9.27 → 34.49 | 15.17 → 26.22 | −8.27 final |
| JS Heap peak over 180 s (MB) | 34.84 | 35.91 | +1.07 |
| Final DOM nodes | 193 | 193 | 0 |

Both builds show normal sawtooth GC without upward leak (0.5.2 peaked at 35.91 MB at 92 s and settled at 26.78 → 22.66 → 26.22 MB through 180 s).

## 7. Submission package, covers & videos — **PASS**

- **Build vs zip parity**: `submission/harbor-handoff/build` equals unpacked `submission/harbor-handoff/harbor-handoff-v0.5.2.zip` (`3/3` files, identical SHA-256 hashes):
  - `index.html` (`648 B`, `e3d83855...`)
  - `assets/index-C1IgqckW.css` (`7,670 B`, `8a203e3d...`)
  - `assets/index-D0hmegX7.js` (`1,594,082 B`, `4fbcdd4a...`)
- **No outside requests**: Direct load on `:5302` made `3` local requests (`0` external, `0` errors).
- **Cross-origin subpath iframe**: Hosted parent on `http://localhost:5304/` embedding `http://127.0.0.1:5305/nested/harbor/`—`4` local requests, `0` outside requests, `0` 4xx/5xx, `0` console/page errors; canvas rendered at `1280x720` and responded to dock clicks (`cross-origin-iframe.png`).
- **Covers**: Exact dimensions and byte-identical to `games/harbor-handoff/store/*.png`:
  - `landscape-1920x1080.png`: `1920x1080` (`233,524 B`), new Hull G silhouette verified visually.
  - `portrait-800x1200.png`: `800x1200` (`150,977 B`), new Hull G silhouette verified visually.
  - `square-800x800.png`: `800x800` (`116,223 B`), new Hull G silhouette verified visually.
  - All 4 SVG sources (`public/cover.svg`, `store/src/{landscape,portrait,square}.svg`) use the new hull path, cream wheelhouse, and coral funnel.
- **Videos**:
  - `video-landscape-1920x1080.mp4`: `1920x1080`, h264, `60 fps`, `17.200 s`, `0` audio streams, `0` black frames (`blackdetect=d=0.04`).
  - `video-portrait-1080x1620.mp4`: `1080x1620`, h264, `60 fps`, `17.200 s`, `0` audio streams, `0` black frames.
  - Visual frame checks at `0.5 s`, `5.5 s`, `10.5 s`, `15.5 s`: cover opens with new hull, gameplay shows new Hull G and solid exit, and in-game clock counts down `0:18 → 0:13 → 0:08` across `5.5 s → 10.5 s → 15.5 s` (**exact 1.00x real speed**).

## 8. Code review of the diff — **PASS**

Reviewed `git diff HEAD`, `ferryGeometry.ts`, `ferryGeometry.test.ts`, `voices.test.ts`, `score.ts`, `score.test.ts`, `voices.ts`, `harborAudio.ts`, `harborAudio.test.ts`, and `harborView.ts`. Full vitest run passes (`10` files, `137` tests after the `resultOffset` test landed). No dead code or release-blocking bugs found; test and edge-case weaknesses are listed below.

---

## Screenshots (`dist/verify7/shots/`)

- Docked 0.5.1 vs 0.5.2 (4 viewports):
  - `dist/verify7/shots/docked-v051-1280x720.png`, `dist/verify7/shots/docked-v052-1280x720.png`
  - `dist/verify7/shots/docked-v051-390x844.png`, `dist/verify7/shots/docked-v052-390x844.png`
  - `dist/verify7/shots/docked-v051-844x390.png`, `dist/verify7/shots/docked-v052-844x390.png`
  - `dist/verify7/shots/docked-v051-800x450.png`, `dist/verify7/shots/docked-v052-800x450.png`
- 14-seat ferries, 2-lane gangway, Express wharf, all 3 routes at 390 px:
  - `dist/verify7/shots/true-14seat-2lane-express-390x844.png`, `dist/verify7/shots/true-14seat-2lane-express-1280x720.png`
  - `dist/verify7/shots/true-14seat-2lane-express-844x390.png`, `dist/verify7/shots/true-14seat-2lane-express-800x450.png`
  - `dist/verify7/shots/all3routes-390x844.png`
- Exit frames (all 3 docks, portrait & landscape, `resultOffset` wide streak, shift end, reduced motion, arrival overlap):
  - `dist/verify7/shots/exit-portrait-dock0-k1-age480.png`, `dist/verify7/shots/exit-portrait-dock0-k3-age800.png`
  - `dist/verify7/shots/exit-portrait-dock1-k1-age460.png`, `dist/verify7/shots/exit-portrait-dock1-k3-age780.png`
  - `dist/verify7/shots/exit-portrait-dock2-k1-age420.png`, `dist/verify7/shots/exit-portrait-dock2-k3-age700.png`, `dist/verify7/shots/exit-portrait-dock2-k5-age980.png`
  - `dist/verify7/shots/exit-landscape-dock0-k1-age480.png`, `dist/verify7/shots/exit-landscape-dock0-k3-age800.png`
  - `dist/verify7/shots/exit-landscape-dock1-k1-age440.png`, `dist/verify7/shots/exit-landscape-dock1-k3-age760.png`
  - `dist/verify7/shots/exit-landscape-dock2-k1-age400.png`, `dist/verify7/shots/exit-landscape-dock2-k3-age700.png`, `dist/verify7/shots/exit-landscape-dock2-k5-age960.png`
  - `dist/verify7/shots/result-offset-portrait-streak13-solid-age340.png`, `dist/verify7/shots/result-offset-portrait-streak13-mid-age660.png`, `dist/verify7/shots/result-offset-portrait-streak13-fade-age980.png`
  - `dist/verify7/shots/exit-shiftend-landscape-k2.png`, `dist/verify7/shots/exit-shiftend-landscape-k5.png`, `dist/verify7/shots/exit-shiftend-portrait-k2.png`, `dist/verify7/shots/exit-shiftend-portrait-k5.png`
  - `dist/verify7/shots/exit-reduced-portrait.png`, `dist/verify7/shots/exit-reduced-landscape.png`
  - `dist/verify7/shots/exit-overlap-before-arrival.png`, `dist/verify7/shots/exit-overlap-after-arrival.png`
- Cross-origin subpath iframe & video frames:
  - `dist/verify7/shots/cross-origin-iframe.png`
  - `dist/verify7/shots/video-landscape-t0.5s.png`, `dist/verify7/shots/video-landscape-t5.5s.png`, `dist/verify7/shots/video-landscape-t10.5s.png`, `dist/verify7/shots/video-landscape-t15.5s.png`
  - `dist/verify7/shots/video-portrait-t0.5s.png`, `dist/verify7/shots/video-portrait-t5.5s.png`, `dist/verify7/shots/video-portrait-t10.5s.png`, `dist/verify7/shots/video-portrait-t15.5s.png`

---

## Problems by severity

### Critical / High / Medium
None found.

### Low / Minor
1. **Untested `scheduled.event` cooldown-fallback wiring in `harborAudio.ts`**: `harborAudio.test.ts` never calls `audio.event(...)`, and `voices.test.ts` passes hardcoded `'departFull'` to `voices.event` instead of `note.event`. Reverting `games/harbor-handoff/src/audio/harborAudio.ts:127` back to `voices.event(event, ...)` would silently disable the 4 s fallback in live gameplay while all unit tests still pass.
2. **Unit mute test relies on a mocked `AudioContext`**: `voices.test.ts` checks `master.gain.value === 0` on the real `createGameAudio` bus graph (not a flag), but uses `AudioNodeProbe` rather than rendered `OfflineAudioContext` samples. Live Chromium `AnalyserNode` testing confirmed real silence (`0.000000`), so this is a test-strength gap only.
3. **Arrival-during-exit stamp z-order overlap (synthetic / pre-existing)**: If a new ferry ever arrives while `age < 1000 ms`, `!dock.ferry` hides the departing hull cleanly, but `departureStamps` is created before `boatClocks` (`harborView.ts:135–137`), so the snapped-back stamp collides with the new ferry's clock text. Prevented in shipped timetables by `validateStructure` (`at - leave >= 1000 ms`).
4. **Cosmetic polish (non-blocking)**:
   - During the fade phase (`alpha < 1`), `FUNNEL` (`y: -61..-47`) and `WHEELHOUSE` (`y: -52..-36`) overlap each other and the hull deck (`y: -41`), creating slight double-compositing at the stern seam while the main hull body fades cleanly via `ring`.
   - At the very end of landscape exit (`alpha → 0`), the hull rim stays `4 u` above the bottom panel while the faint drop shadow (`+9` y offset, `alpha * 0.18`) extends `5 u` onto the panel border (solid phase clears by `11 u` rim / `2 u` shadow).
   - In `square-800x800.png`, the coral funnel slightly touches the pier border and feet of two coral passengers.
   - `ferryGeometry.test.ts` tests `labelWidth = 170` (actual `FULL! +5 · ×13` measures `171 u` in Chromium, still clearing by `4.0 u`) and does not assert 14-seat pip inclusion inside `fill` or Dock 3's right canvas boundary.
