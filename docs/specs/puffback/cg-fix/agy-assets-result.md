# PUFFBACK CrazyGames Items 6 & 7 — Local Assets & Build Result

- **Date:** `2026-12-28`
- **Scope:** Local only (no portal access, no sign-in, no upload, no submit, no `mark-released`, no commits)

---

## 1. Files Edited / Created

- **Edited:**
  - `games/puffback/game.json` — bumped `version` to `0.2.0`, added `"crazygames"` to `targets`, added `store.controls.en` and `store.crazygames` (`category: "Arcade"`, `tags: ["Action", "Survival", "Avoid", "Cute", "2D"]`, `progressSave: "sdk"`).
  - `scripts/store-video.ts` — added `skipTitle`-safe readiness check (`activeScenes.length > 0 && state !== 'boot'`), plus optional `urlQuery` and `skipKeys` fields on `RecordConfig` so PUFFBACK's live-field attract mode and built-in `autopilot` can record real play cleanly.
- **Created:**
  - `games/puffback/store/record.json` (`?seed=5&god=1&autopilot=1`, `warmupMs: 700`, `skipKeys: true`)
  - `games/puffback/store/src/landscape.svg`, `portrait.svg`, `square.svg` (bright `#6EC6FF → #FFD6E8` blue-pink sky, Sunny/Mint/Berry/Lilac Puffo, glowing cyan Wrecker ball with panicked Mites, `PUFFBACK` title text only, no borders/badges)
  - Rendered covers: `games/puffback/store/{landscape-1920x1080,portrait-800x1200,square-800x800}.png`
  - Preview videos: `dist/store/puffback/video-{landscape-1920x1080,portrait-1080x1620}.mp4`
  - CrazyGames portal build & payload: `dist/portals/crazygames/puffback/`, `dist/release/puffback-crazygames-v0.2.0.zip`, `dist/publish/puffback-crazygames.json`
  - Live CG artifact screenshots: `docs/specs/puffback/cg-fix/shots/cg-landscape-1920x1080.png`, `cg-portrait-390x844.png`

---

## 2. Measured Sizes & Durations

| Asset | Dimensions / Codec | Measured Size | Duration | Visual Check |
| :--- | :--- | ---: | ---: | :--- |
| `games/puffback/store/landscape-1920x1080.png` | `1920 × 1080` PNG | `381 KB` | — | Clean: bright blue-pink sky, Sunny + Mint/Berry/Lilac Puffos, glowing Wrecker, `PUFFBACK` title only |
| `games/puffback/store/portrait-800x1200.png` | `800 × 1200` PNG | `240 KB` | — | Clean (minor note: bottom-right angry Mite slightly touches Berry Puffo's crest) |
| `games/puffback/store/square-800x800.png` | `800 × 800` PNG | `183 KB` | — | Clean: balanced Sunny Puffo + Wrecker + Mint Puffo, `PUFFBACK` title only |
| `dist/store/puffback/video-landscape-1920x1080.mp4` | `1920 × 1080` H.264 | `6.6 MB` (`6,887,237 B`) | `19.88 s` | Checked at `2 s` (batted Mite + cyan trail), `10 s` (swarm + gem trail), `18 s` (`x3`, `LAUNCH` ready, bubbles, Charger) |
| `dist/store/puffback/video-portrait-1080x1620.mp4` | `1080 × 1620` H.264 | `7.2 MB` (`7,573,325 B`) | `19.88 s` | Checked at `2 s` (batted Mite flying up), `10 s` (`x7`, glowing Wrecker orbiting, `LAUNCH` pulsing), `18 s` (Wrecker mid-throw smashing swarm) |
| `dist/release/puffback-crazygames-v0.2.0.zip` | Portal bundle | `3.8 MB` | — | Under 10 MB repo cap; `check-artifact` passed during `build:portals` |

---

## 3. Commands & Results

1. `npm run covers -- puffback` — **PASS** (`3` PNGs rendered at exact sizes).
2. `npm run store-video -- puffback` — **PASS** (`2` MP4s encoded & verified by `videoProblems`).
3. `npm run build:portals` — **PASS** (`puffback (crazygames)` built and zipped to `dist/release/puffback-crazygames-v0.2.0.zip`).
4. `npm run publish:prep -- puffback` — **PASS** (`dist/publish/puffback-crazygames.json` ready).
5. Live local test of `dist/portals/crazygames/puffback` on `127.0.0.1:5185` (stopped afterwards) — **PASS** (`0` console/page errors; `cg-landscape-1920x1080.png` and `cg-portrait-390x844.png` both reach a Wrecker by `0:03`, English-only UI, no external links).
6. `npm run typecheck` — **PASS**.
7. `npm test` — **`223 / 225` test files passed (`1992 / 1993` tests passed)**. Every `games/`, `packages/`, `scripts/`, and `site/` test passed (including `games/puffback`, `manifest`, `dictionaries`, `render-covers`, `store-video`, `publish-payload`). The 2 failures are pre-existing unrelated `prototypes/block-islet/test/{zoom-guard,no-abandon}.test.ts` which read relative paths (`src/client/style.css`, `index.html`) expecting `cwd = prototypes/block-islet`.

---

## 4. What Is Unverified

- CrazyGames Developer Portal upload, QA Preview tool (`sdkInit`/`gameplayStart`/`gameplayStop` log inspection, ad-blocker check, Basic Launch rewarded-ad behavior), and exact CrazyGames tag autocomplete matching.
- Real physical phone playtest via CrazyGames QR Code and real audio playback in the encoded videos (Playwright headless recording has no audio track, so videos are encoded with `-an`).
