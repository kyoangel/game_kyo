# Harbor Handoff: CrazyGames Basic Launch checklist

Package version 0.5.7 (2026-12-17). Nothing has been registered, uploaded or submitted.

0.5.7 extends the first-shift tutorial to four steps: it now reads out the seats and departure time of the ferry in port, shows where the next ferry is announced, and says what to do when two arrive together. 0.5.6 added that tutorial, calls the daily mode "Daily Challenge", and lists the last seven days from oldest to today. Covers and videos still match: they show normal play, which did not change. The Traditional Chinese text of our own site stays out of this package. Old zips are in `archive/`; do not upload them.

Platform rules come from docs.crazygames.com (intro, technical, gameplay, game-covers, automatic progress save, Basic Launch metrics), read on 2026-12-16. "Form note" means this repo's own notes from the developer portal on 2026-11-22; check those again in the form.
Evidence: `docs/specs/harbor-handoff/verify-submission.md` (independent check of the 0.5.0 zip), `verify-round6.md` (0.5.1 sound, inputs, saves and layout) and `verify-round7.md` (0.5.2 ferries, exit, horn, package, covers and videos) and `verify-round8.md` (0.5.3 scores, arrivals, saves) and `verify-round9-3.md` (0.5.4 boarding count and scores) and `verify-round11.md` (0.5.6 tutorial, wording, history order) and `verify-round12.md` (0.5.7 tutorial) in the same folder. Checks not marked with a version were made on earlier packages and not all repeated.

## Package

| Requirement | Result | Status |
|---|---|---|
| Total size at most 50 MB without the SDK, 20 MB for the mobile home page | 1.6 MB unpacked, 386 KB zip | Verified |
| At most 1,500 files | 4 files | Verified |
| Relative paths only | Runs from a deep subpath in a cross-origin iframe | Verified |
| SDK optional in Basic Launch | No SDK included | Verified |
| No external ads, trackers or requests | Only its own files requested; a full shift played offline (0.5.1 build) | Verified |
| No cross-promotion, store links or fullscreen button | None present | Verified |
| English; other languages optional | English only with zh-TW, en-US and fr-FR browsers; no Chinese text in the files (0.5.7: files checked, and opened in a zh-TW browser with the site language set to Chinese) | Verified |
| `user-select: none` on the body | Present | Verified |
| Progress in local storage is backed up by the platform automatically | Uses `localStorage`; survives reload | Local part verified; platform sync not tested |

## Gameplay

| Requirement | Result | Status |
|---|---|---|
| Readable at the listed iframe sizes, pixel ratio 1 | All ten listed sizes plus 390x844: no scroll, clipping or overlap | Verified |
| Same speed at 60, 144 and 165 Hz | Identical results in the simulation | Verified in simulation, not on such monitors |
| Mouse, keyboard and touch | Click, drag, touch tap, keys 1-3 | Verified in a browser; not on a physical phone |
| Chrome and Edge; Safari recommended | Chromium tested | Edge and Safari NOT tested |
| Smooth on a 4 GB Chromebook | 60 fps with the CPU slowed 4 times on a Mac GPU (0.5.2: 51) | Real device NOT tested |
| PEGI 12 | Self-assessment in LISTING.md | Submitter confirms |
| Fast start | Playable in about 0.6 s locally, 0.95 s with slow CPU | Verified locally; platform load time NOT measured |
| First 30 seconds are clear | 0.5.7: four short steps with the clock stopped, each skippable, first visit only | Verified with a scripted player; NOT with people |
| Avoid Esc, which closes fullscreen | Esc also pauses. A pause button exists | Known, harmless |

## Store assets

| Requirement | Result | Status |
|---|---|---|
| Covers 1920x1080, 800x1200, 800x800 | Exact sizes | Verified |
| Only the title as text; no border, icon or logo | Title only. The studio name was left out for this reason | Verified |
| Landscape 16:9 and portrait 2:3 videos, 15-20 s, at most 50 MB | 17.2 s, 1920x1080 and 1080x1620, 1.9 and 2.0 MB; recorded again for 0.5.4 | Verified |
| No sound, mouse cursor, promotional text or fast-forward | None; real game speed | Verified |
| Opens on the cover | Yes, 0.7 s then a short fade | Verified |
| No black bars | None. Portrait has 19 px tinted margins from the game's own background | Verified |

## For the submitter to confirm in the form

- **Upload the contents of `build/`, not the zip.** Form note: the upload zone refused archives. Keep the `assets/` folder.
- Category and tag names offered by the form. The suggestions in LISTING.md were not checked there.
- "Does your game save progress?": choose the LocalStorage option.
- Mobile support on, both orientations.
- Terms and Conditions and PEGI 12 boxes: only the account owner can accept these.

## Before submitting

- Play it on a real phone, one iPhone and one Android if possible.
- Listen on a phone for the new horn when a full ferry leaves. The owner approved the music in 0.5.1; nobody has judged the horn by ear. The store videos have no audio track.
- Open it once in Safari and Edge.

## Rebuild

`node scripts/build-submission.ts harbor-handoff` writes `build/` and the zip, and fails on external URLs, trackers, Chinese text or personal names.
`npm run covers -- harbor-handoff` renders the covers into `games/harbor-handoff/store/`.
