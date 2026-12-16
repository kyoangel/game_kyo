# Harbor Handoff Round 6 Music — Independent Verification Report

- **Spec:** `docs/specs/harbor-handoff/round6-music.md`
- **Baseline commit:** `3931b72` (v0.5.0)
- **Target under test:** working tree (v0.5.1), built locally with `PLATFORM=local` and served independently; offline audio rendered via `scripts/render-harbor-audio.ts` and measured with `ffmpeg 9.0.2` (`ebur128`).
- **Methodology:** All browser audio measurements used direct `AudioContext` / `OscillatorNode` / `AudioBufferSourceNode` / `GainNode` / `setInterval` instrumentation injected via `addInitScript` before page load, classifying sources strictly by live Web Audio graph reachability (`songGain` -> `musicBus` vs `eventOutput` -> `sfxBus`) without relying on the game's own test hooks. No subjective audio quality claims are made.

## Summary Table

| # | Check | Status | Severity | Key Evidence Numbers |
|---|---|---|---|---|
| 1 | Constancy (100 s real-time shift + results) | **PASS** | — | 115.7 s real-time play (116 passengers, 15 full ferries); fitted BPM: `10–30 s` **75.99**, `60–80 s` **76.01**, `80–100 s` **76.01**, `results` **76.00** (16th = **197.35–197.40 ms**, max grid residual **11.96 ms** ≤ 12 ms); avg logical song notes/bar: **10.60 / 10.80 / 11.20 / 9.33**; non-F-major notes: **0 / 539** oscs; `songGain` ramps once (`0 → 1.2` over 1.5 s) then **0** changes across rush/last 20 s/results; hands-off SFX delta across 75 s (`Rush in 5`): **0**, across 80 s (`DEPARTURE RUSH`): **0**, across 98.2–101.4 s (shift end): **0**; `.wav` requests: **0**. |
| 2 | No stacking (lifecycle, rapid hide/show, blur/focus) | **PASS** | — | Start (board), pause, resume, restart, results → next shift, 5× rapid hide/show (35–40 ms), 5× suspend-boundary races (295–310 ms), tab switches, blur/focus: live 25 ms scheduler intervals = **1** throughout; duplicate onsets = **0**; max grid residual = **11.55 ms**; max distinct steps scheduled in any 50 ms window = **1** (no late-note burst); `blur` & `hidden` ramp `songGain` to `0` over **0.300 s** and suspend `AudioContext`; `focus` & `visible` resume (`ctx.state = 'running'`), ramp back to `1.2`, and continue scheduling notes (`41 → 45` sources after races). |
| 3 | Autoplay policy & gesture unlock | **PASS** | — | Under `--autoplay-policy=document-user-activation-required` (genuine Chromium suspension; see note below): before any gesture all AudioContexts are `suspended`, **0** sources started; first gesture starts song (`ctx.state = 'running'`, **13** song sources within 0.9 s) for **mouse click**, **mobile touch tap** (`390×844`, `hasTouch: true, isMobile: true`), **key press** (`1`, `Space`), and **board DOM button** (`shifts = 2`, both desktop click and mobile touch tap). |
| 4 | Mute & 0.5.0 preference compatibility | **PASS** | — | Mute sets `master.gain.value = 0` (silences both `musicBus` and `sfxBus`), writes `gk:harbor-handoff:v1:muted = "1"` (identical key to `3931b72`); survives reload (`masterGain = 0`, label `Unmute sound`); unmute mid-shift restores `masterGain = 1` with `ctx.state = 'running'` and ongoing song sources; seeding a 0.5.0 save with `gk:harbor-handoff:v1:muted = "1"` stays muted after boot + gesture (`masterGain = 0`). |
| 5 | Event notes (chord tones, cap, bell, depart, delay) | **PASS** | — | Full 100 s busy shift (**207** SFX oscs) + 38 s level-3 2-lane busy shift (**65** SFX oscs, 5 multi-boarding ticks): off-chord notes = **0 / 207** and **0 / 65**; max boarding notes per eighth = **1** (**0** violations); full-ferry bell = **15** chimes for **15** full ferries (**30** oscs, all exact fifths = **7** semitones); not-full departure = **5** (100 s) + **3** (38 s) notes, MIDI **53–55** (F3–G3), **0** frequency ramps (no downward slide), peak gain **0.14** vs boarding **0.61**; boarding-to-note delay (n = 33): min **12.98 ms**, median **56.53 ms**, mean **83.74 ms**, p95 **168.46 ms**, max **188.91 ms** (≤ 197.4 ms). |
| 6 | Loudness (`render-harbor-audio.ts` + `ffmpeg ebur128`) | **PASS** | — | `harbor-song.wav` (151.58 s, 2 passes): integrated **-25.1 LUFS** (pass 1 **-25.0**, pass 2 **-25.1**; spec -27 to -23 LUFS), LRA **1.3 LU**, true peak **-12.9 dBTP**; post-fade short-term range **-26.4 to -23.8 LUFS** (mean **-25.12**); max jump between any neighbouring 3 s windows after fade-in = **2.1 LU** (at 32.9 → 35.9 s; limit ≤ 6 LU); seam at 75.79 s = **-25.2 → -24.6 LUFS** (**+0.6 LU**). `harbor-shift.wav` (market seed 25, 115 passengers, 17 full, 176 events): integrated **-21.1 LUFS**, true peak **-5.4 dBTP** (spec < -3 dBTP), max momentary **-14.8 LUFS**, max short-term **-19.1 LUFS**; last 20 s (`80–100 s`: **-20.7 LUFS**, **-6.3 dBTP**) vs middle (`40–60 s`: **-21.6 LUFS**, **-5.4 dBTP**, delta **+0.9 LU**; `20–80 s`: **-21.3 LUFS**, delta **+0.6 LU**). |
| 7 | CPU (4× throttle at 390×844) & 3-min live audio nodes | **PASS** | — | Isolated ABBA 20 s rush benchmark (`390×844`, 4× CPU throttle, seed 25, lvl-3 loadout): current `0.5.1` mean **18.11 fps** (`18.05 / 18.16`, p50 **50.0 ms**, p95 **66.7 ms**, max **66.8 ms**) vs baseline `3931b72` mean **18.09 fps** (`18.13 / 18.06`, p50 **50.0 ms**, p95 **66.7 ms**, max **83.4 ms**), delta **+0.01 fps**. Over **183.1 s** active play (**2,550** nodes created, **999** sources started): live nodes start **46** (15 s), end **46** (183 s), range **43–74**, **0** leak/growth. |
| 8 | 0.5.0 save compatibility & gameplay logic untouched | **PASS** | — | Full 0.5.0 save (`stamps: 245, shifts: 7, levels: {2,1,3}, expressWharf: true`, market 132 gold / express 118 silver, `allTimeBest: 132`, daily records & missions) loads identically to `3931b72` (`sameStored: true, sameStateOnBoard: true, sameBoardText: true`). `git diff 3931b72` outside `src/audio/` touches only `game.json`, `PlayScene.ts` (audio wiring + `music` hook), `main.ts` (`audioManifest` removed), `packages/game-kit/src/audio/audio.ts` (+4-line readonly `output` getter) + `audio.test.ts`, `e2e/harbor-handoff.spec.ts`, and `submission/`. Zero gameplay/sim/view/panel files modified. |
| 9 | Layout unchanged (`390×844` & `1280×720`) | **PASS** | — | All **8 / 8** screenshots (`board`, `play`, `rush`, `results` × both viewports) are **bit-for-bit identical** (`cmp -s`) to commit `3931b72` and visually verified; `DEPARTURE RUSH` label renders in both viewports. |
| 10 | Isolation from kit music & other games | **PASS** | — | `window.__gk.audio` remains `{ musicSource: "none", musicSample: null, musicRate: 1, loaded: [] }` across board, play, rush, pause, results, and next shift (vs `3931b72`: `musicSource: "synth"`, `loaded: ["shield", "pickup"]`); `kitMusicSourcesCount = 0`, `kitSfxSourcesCount = 0`. Zero calls to `kit.audio.music.*` or `kit.audio.sfx` in `games/harbor-handoff/src/`. Shares no track, BPM, key, or timbre with `packages/game-kit/src/audio/music.ts`. |
| 11 | Full unit test suite (`npm test`) | **FAIL** | **Medium** | `npm run typecheck` passes, but `npm test` fails (`1 failed | 166 passed (167)`): `games/harbor-handoff/src/audio/score.test.ts` > `never rings two notes a semitone or a minor ninth apart` **timed out at 5000 ms** under full-suite concurrency, and takes **3,042 ms** even in complete isolation. |

---

## Detailed Findings

### Failure Detail — Check 11: `score.test.ts` Unit Test Timeout (Medium)

- **Location:** `games/harbor-handoff/src/audio/score.test.ts:77-86`
- **Observed:**
  - Running `npm test` across the repository fails with exit code 1:
    `FAIL games/harbor-handoff/src/audio/score.test.ts > harbor score > never rings two notes a semitone or a minor ninth apart` — `Error: Test timed out in 5000ms.`
  - Running `npx vitest run games/harbor-handoff/src/audio/` alone passes, but that single test takes **3,042 ms** (out of Vitest's 5,000 ms default timeout).
- **Root Cause:** The test collects all note pitches for a bar (with many repeated pitches across 16 steps and 7 events × 5 counts ≈ ~60 items) without deduplicating, then runs `for (const a of notes) for (const b of notes) expect([1, 13], ...).not.toContain(b - a);` across 96 bars (~345,000 Vitest `expect()` calls). Under parallel `npm test` execution or on slower 2-vCPU CI runners, this exceeds 5,000 ms. Deduplicating `notes` per bar (`const unique = [...new Set(notes)]`) would check the exact same property in a few milliseconds.

### Evidence Breakdown for Checks 1–10

#### 1. Constancy (Real-Time 100 s Shift + Results)
- Total real-time duration: **115.7 s** (`seed = 25`, level-3 loadout, real mouse clicks, `116` delivered, `15` full ferries, `score = 191`).
- `songGain` events: initial value `0`, then single `linearRampToValueAtTime(1.2, 1.5053)` at `t = 0.0053 s`. `musicBus` stayed at `0.58`; `master` stayed at `1`.
- Window comparison (measured solely from instrumented `harbor-song` oscillators):

| Window | Raw Oscs | Logical Song Notes | Avg Notes / Full Bar | Effective BPM | Fitted 16th (ms) | Max Grid Residual (ms) | Non-F-Major Notes | `songGain` Changes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `10–30 s` | 92 | 68 | 10.60 (`[11,11,11,10,10]`) | 75.989 | 197.40 | 11.81 | 0 | 0 |
| `60–80 s` | 92 | 68 | 10.80 (`[10,12,12,9,11]`) | 76.009 | 197.35 | 11.77 | 0 | 0 |
| `80–100 s` (Rush) | 92 | 68 | 11.20 (`[11,12,10,11,12]`) | 76.008 | 197.35 | 11.96 | 0 | 0 |
| `Results` (`101.4–114.4 s`) | 53 | 37 | 9.33 (`[9,10,9]`) | 75.998 | 197.37 | 11.29 | 0 | 0 |

- Hands-off boundary check (gangway parked, zero clicks):
  - Across `75 s` (`Rush in 5`): `0` SFX oscillators created.
  - Across `80 s` (`Rush in 1 → DEPARTURE RUSH`): `0` SFX oscillators created.
  - Across `98.2–101.4 s` (closing seconds + shift end + results open): `0` SFX oscillators created.

#### 2. No Stacking
- Lifecycle sequence (board → Regular shift → Pause → Resume → Pause → Restart shift → Results → Next shift → 5× rapid synthetic `visibilitychange` at 40 ms → real tab switches → 5× `blur`/`focus` cycles): `1` live 25 ms interval throughout, `0` duplicate onsets, max grid residual `11.55 ms`, `maxStepsIn50ms = 1`.
- Dedicated suspend/race test (`blur` 450 ms → `focus` 700 ms → `hidden` 450 ms → `visible` 700 ms → 5× 35 ms rapid hide/show → 5× suspend-edge races at `[295, 300, 305, 310, 298]` ms):
  - `afterBlur`: `ctx.state = "suspended"`, `songGain` ramped to `0` in `0.300 s`.
  - `afterFocus`: `ctx.state = "running"`, `songGain` ramped to `1.2` in `0.300 s`.
  - `afterHide`: `ctx.state = "suspended"`; `afterShow`: `ctx.state = "running"`, sources grew `16 → 27`.
  - After all rapid & boundary races: `ctx.state = "running"`, `songGain → 1.2`, `live25msIntervals = 1`, `duplicateOnsets = 0`, `maxStepsIn50ms = 1`, `maxGridResidualMs = 11.55`, sources continued advancing `41 → 45`.

#### 3. Autoplay
- Note on Chromium flags: desktop Chromium ignores `--autoplay-policy=user-gesture-required` (creating a `running` `AudioContext` on load), whereas `--autoplay-policy=document-user-activation-required` genuinely enforces user-gesture blocking (`new AudioContext().state === "suspended"`). Both flags were tested; strict enforcement results under `--autoplay-policy=document-user-activation-required`:
  - Before gesture (all 6 scenarios): both contexts `["suspended", "suspended"]`, `sourcesCount = 0`, `hookRunning = false`.
  - After first gesture (all 6 scenarios): `["running", "running"]`, `songSourcesCount = 13`, `hookRunning = true`:
    - `mouse_canvas` (desktop `1280×720`)
    - `touch_mobile_canvas` (mobile `390×844`, `hasTouch: true, isMobile: true`)
    - `key_1` and `key_Space`
    - `board_button_click` (`shifts: 2`, "Regular shift" DOM button, desktop click)
    - `board_button_mobile_tap` (`shifts: 2`, "Regular shift" DOM button, mobile touch tap)

#### 4. Mute
- Baseline `3931b72` muted storage keys: `gk:harbor-handoff:v1:muted = "1"` (and legacy mirror `gk:harbor-handoff:muted = "1"`).
- Current `0.5.1`:
  - Before mute: `masterGain = 1`.
  - After clicking `Mute sound`: `masterGain = 0` (silences both `musicBus` and `sfxBus`), `gk:harbor-handoff:v1:muted = "1"`.
  - After `page.reload()` + gesture: button shows `Unmute sound`, `masterGain = 0`.
  - After clicking `Unmute sound` mid-shift: `masterGain = 1`, `ctx.state = "running"`, song sources active.
  - Seeding `gk:harbor-handoff:v1:muted = "1"` (0.5.0 save) in a fresh context: after boot + gesture, `masterGain = 0` and button shows `Unmute sound`.

#### 5. Event Notes
- 100 s real-time busy shift (`116` delivered, `15` full ferries): **207** SFX oscillators (`24` latch, `3` first, `115` board, `30` full bell, `30` departFull, `5` depart not-full); **0** off-chord notes; **15** bell chimes (**7**-semitone fifths); **5** not-full departures in MIDI `53–55` with **0** frequency ramps and peak gain `0.14`.
- 38 s level-3 two-lane busy shift (`5` multi-boarding ticks): **65** SFX oscillators (`8` latch, `3` first, `33` board, `10` full, `8` departFull, `3` depart); **0** off-chord notes; `maxBoardPerEighth = 1` (**0** violations); boarding-to-note delay (n = 33): min **12.98 ms**, p50 **56.53 ms**, mean **83.74 ms**, p95 **168.46 ms**, max **188.91 ms**.

#### 6. Loudness
- `harbor-song.wav` (2 passes, 151.58 s):
  - Integrated: **-25.1 LUFS** (post-fade `3–151 s`: **-25.0 LUFS**; pass 1: **-25.0 LUFS**; pass 2: **-25.1 LUFS**)
  - LRA: **1.3 LU**; True Peak: **-12.9 dBTP**
  - Short-term (`S:`) after fade-in (`t ≥ 4.5 s`): min **-26.4 LUFS**, max **-23.8 LUFS**, mean **-25.12 LUFS** (spread 2.6 LU)
  - Max jump between neighbouring 3 s windows (`t ≥ 3.5 s` and `t ≥ 4.5 s`): **2.1 LU** (`32.9 s: -24.0 → 35.9 s: -26.1 LUFS`)
  - Seam at `75.79 s`: `[72.79, 75.79]` = **-25.2 LUFS** → `[75.79, 78.79]` = **-24.6 LUFS** (delta **+0.6 LU**)
- `harbor-shift.wav` (100 s, market seed 25, 115 passengers, 17 full ferries, 176 events):
  - Integrated: **-21.1 LUFS**; LRA: **4.9 LU**; True Peak: **-5.4 dBTP**
  - Max momentary: **-14.8 LUFS**; Short-term range post-fade: **-26.1 to -19.1 LUFS**
  - Windows: `3–20 s` **-21.0 LUFS** (`-6.3 dBTP`), `20–80 s` **-21.3 LUFS** (`-5.4 dBTP`), `40–60 s` **-21.6 LUFS** (`-5.4 dBTP`), `80–100 s` **-20.7 LUFS** (`-6.3 dBTP`). Last 20 s vs middle 40–60 s = **+0.9 LU** (vs 20–80 s = **+0.6 LU**).

#### 7. CPU & Live Audio Nodes
- Isolated ABBA 20 s rush (`390×844`, 4× CPU throttle, seed 25, level-3 loadout):
  - `current_1`: **18.05 fps** (382 frames / 21,163 ms, p50 50.0 ms, p95 66.7 ms, max 66.8 ms)
  - `baseline_1`: **18.13 fps** (385 frames / 21,239 ms, p50 50.0 ms, p95 66.7 ms, max 83.4 ms)
  - `baseline_2`: **18.06 fps** (383 frames / 21,209 ms, p50 50.0 ms, p95 66.7 ms, max 66.8 ms)
  - `current_2`: **18.16 fps** (387 frames / 21,307 ms, p50 50.0 ms, p95 66.7 ms, max 66.8 ms)
  - Means: **18.11 fps** (0.5.1) vs **18.09 fps** (3931b72), delta **+0.01 fps**.
- Live audio nodes over 183.1 s (`15 s` cadence): `46, 65, 65, 74, 65, 43, 46, 46, 71, 74, 65, 46` (min **43**, max **74**, **2,550** nodes created, **999** sources started, **1** live 25 ms interval at every sample).

#### 8–10. Saves, Layout, Kit Isolation
- 0.5.0 save round-trip matched baseline `3931b72` field-for-field; `submission/harbor-handoff/harbor-handoff-v0.5.1.zip` contains 3 files (`index.html`, `assets/index-w32oYUkM.js`, `assets/index-C1IgqckW.css`) with zero `.wav` files; retired WAVs reside in `games/harbor-handoff/store/retired-audio/`.
- All 8 screenshots (`390×844` and `1280×720` × `board`, `play`, `rush`, `results`) are byte-for-byte identical to `3931b72`.
- `kit.audio.state.musicSource` stayed `'none'` across every screen and shift state; Harbor uses custom `PeriodicWave` timbres (`felt`, `bass`, `mallet`, `bell`, `wood`), detuned triangle pad, filtered noise sea swell, and convolver reverb at 76 BPM in F major — sharing no track, tempo, key, or synth timbre with `packages/game-kit/src/audio/music.ts` (124–160 BPM sawtooth/square/triangle + electronic drums).
