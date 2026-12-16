# Harbor Handoff round 6: one calm song (0.5.1)

Owner feedback on 0.5.0: the music sounds like the other games; it turns frantic near the end although the player can do little about it; a casual game should keep one song from start to finish (reference: Mini Metro, method only, no melodies copied).

## What was wrong (inventory)

- Harbor had no music of its own. `kit.audio.music` played track 0 of the shared synth, `neon-pulse`: A minor, 124 BPM, sawtooth bass, square arpeggio, electronic drums. Other games on the kit use the same engine, tones and fallback tracks.
- At 80 s, `setMode('rush')` raised the tempo to 146 BPM, swapped in double-time drums and opened all four layers (normal play opened only the bass).
- Music stopped on pause and at the end of a shift, and was silent on the board and results.
- SFX: square-wave click, a pentatonic tick in C for every passenger, two WAV files in unrelated keys.

## Architecture

- The kit gets ONE addition: `GameAudio.output: { ctx: AudioContext; music: GainNode; sfx: GainNode } | null` (readonly getter, the existing buses). Kit still owns the context, unlock, mute and its saved preference, ad pause. No other kit behavior changes. Kit unit test for it.
- New in `games/harbor-handoff/src/audio/`:
  - `score.ts`: pure data and functions, no Web Audio. Deterministic.
  - `voices.ts`: Web Audio instruments. Work on any `BaseAudioContext` so an `OfflineAudioContext` can render the same sound.
  - `harborAudio.ts`: the live scheduler and the event API used by PlayScene.
- Harbor never calls `kit.audio.music.*` or `kit.audio.sfx` any more. Remove `audioManifest` from `main.ts`. Do not delete the two old WAV files: `git mv` them from `public/audio/` to `games/harbor-handoff/store/retired-audio/` so they no longer ship.

## Song

- **76 BPM constant, 4/4, F major, 24 bars = 75.79 s**, seamless: scheduling is an endless step counter (16 sixteenths per bar), so there is no loop seam. Never any tempo, key, layer or bus change from game state.
- Chords, one per bar (write as chord-tone pitch classes):
  - A: Fmaj9 | Dm9 | Bbmaj7 | C9sus | Fmaj9 | Am7 | Bbmaj7 | C9sus
  - B: Dm9 | Am7 | Bbmaj7 | Fmaj9 | Gm9 | C9sus | Fmaj9 | Fmaj9
  - C: Bbmaj7 | Am7 | Gm9 | Fmaj9 | Bbmaj7 | Am7 | Gm9 | C9sus
- Each chord also has `keys`: its tones without semitone neighbours. Pad, piano, melody and event notes never ring a semitone or minor ninth apart (a test enforces it). The bell is a fifth from that set; the low departure note is its lowest tone from F3.
- Parts:
  - **Pad**: 3 or 4 chord tones between about A3 and E5, minimal movement between chords, attack about 1.2 s, release about 2 s overlapping the next bar, two slightly detuned triangles through a low-pass near 900 Hz. Very quiet, gives air.
  - **Bass**: root (F2 to E3 register so phone speakers get some of it; add a quiet octave harmonic), soft 40 ms attack. Beat 1 long, and on some bars a fifth or root on beat 3. No pumping.
  - **Felt piano**: gentle broken chord, 3 to 5 notes a bar in eighths with rests, register C4 to C5, sine plus quiet 2nd and 3rd harmonics, low-pass around 1800 Hz, 8 to 12 ms attack, decay 1.5 to 2.5 s. No constant sixteenth arpeggio.
  - **Marimba melody**: an original sparse tune, about 2 to 5 notes in two bars, then space. F major pentatonic (F G A C D), register F4 to D5. Section A states a short motif, its second half answers it, B contrasts with longer notes, C recalls the motif and leaves the last bar mostly empty.
  - **Sea**: filtered noise swelling over 9 to 13 s, barely audible. No gulls (synthetic gulls tend to sound bad).
- **Variation between passes**: a seeded function of the pass number drops or adds a few piano notes, moves an occasional melody note to another chord tone, and rests the melody for one 8-bar section on some passes. Same tempo, chords and loudness. At least 4 different passes; pass 0 is the plain tune.
- Humanize timing by at most 12 ms and velocity by about 10%, deterministically by step.
- A light shared reverb (generated impulse, about 1.8 s, low-passed) or feedback delay. Keep the node count low: it must run on a slow Chromebook. Disconnect finished nodes. No new sound files, libraries or downloads.

## Game events as notes (SFX bus)

`harborAudio` event API; all pitches are tones of the chord sounding at the moment the note plays.

| Event | Sound | Timing |
|---|---|---|
| Passenger boards | Soft marimba note, C5 to C6, walks up and down chord tones with the number boarded | Next sixteenth; at most one per eighth note in total, extra ones dropped, never queued up |
| First passenger ever | Three rising chord tones | Next sixteenth |
| Gangway latches | Short wooden knock, low-passed, quiet | Immediately (control feedback) |
| Ferry becomes full | Warm bell: root and fifth or third, 1.8 s decay, soft attack | Next eighth |
| Full ferry departs | Two soft rising chord tones | Next eighth |
| Ferry departs not full | One low neutral chord root around F3 to C4, soft, no falling slide, not louder than a boarding note | Next eighth |
| UI click (buttons that clicked before) | Small soft wood tick | Immediately |

Nothing plays for the rush, the countdown or the end of a shift. Activity makes notes denser up to the cap; never louder, higher in key or faster. Simultaneous events must not clip.

## Mix

- Song integrated loudness about -27 to -23 LUFS at the destination. Event notes are clearly above it (a boarding note about 3 to 6 dB above the song's short-term level, the bell slightly above that). True peak of the busiest shift under -3 dBTP.
- No sudden level changes. The song fades in over about 1.5 s on first start.

## Lifecycle

- The song starts after the first user gesture on whatever screen is showing and keeps running through board, play, rush, last 20 s, pause, finishing, results, restart and next shift without a restart or a second scheduler. Calling start twice does nothing.
- `kit.audio.unlock()` runs once on `pointerdown`, which is not a user activation for touch in some browsers. So Harbor also retries `ctx.resume()` on pointerup, touchend, click and keydown whenever the context is not running and the page is in front.
- Tab hidden or window blurred: fade the song out in about 0.3 s, then suspend the context. Return (visible, focus, or a gesture): resume and fade in, continuing from the same place. The game still pauses on blur as before. Quick hide/show sequences must not leave it silent or stacked.
- If the timer was throttled, skip missed steps on the same grid. Never play a burst of late notes.
- Mute uses the kit's mute and its saved preference, unchanged.
- Scene shutdown stops the scheduler, removes listeners and releases nodes.

## Tests (write them first and see them fail)

- Score: 76 BPM and 24 bars fixed, 64 to 96 s; every part note in F major; melody pentatonic; event pitches always chord tones for every bar, event and count; passes differ but are deterministic; loop boundary continues the step grid; boarding cap.
- Scheduler with a fake context: start twice gives one scheduler; late timer skips without a burst; hide/show resumes without stacking; dispose clears.
- Kit: `output` getter; null without Web Audio.
- e2e in `harbor-handoff.spec.ts`, replacing `musicMode`: test hook `music` with bpm, step, pass, running, schedulers, level (target song gain). Through board or play, 75 s, 80 s, 95 s and results: bpm 76, schedulers 1, level the same, steps advance and never restart. Also pause, restart, next shift. Mute survives reload. The rush label still appears.
- No WAV files requested.

## Not in scope

Gameplay, balance, saves, art and the store videos (they have no audio track). Other games' behavior.

## Preview

`scripts/render-harbor-audio.ts`: renders offline in Playwright Chromium, through the real `score.ts` and `voices.ts` with the real bus gains, (1) two passes of the song alone, (2) a 100 s shift with a realistic event stream from a bot run. Writes WAVs to a path given on the command line. Nothing from it ships in the game.
