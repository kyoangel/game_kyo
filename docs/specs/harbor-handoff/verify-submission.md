# Harbor Handoff v0.5.0 — Independent CrazyGames Basic Launch Verification

- **Date:** 2026-12-16
- **Package:** `submission/harbor-handoff` (`harbor-handoff-v0.5.0.zip`, `build/`, `covers/`, `video/`, `LISTING.md`)
- **Reference docs checked:** CrazyGames `requirements_intro`, `requirements_technical`, `requirements_gameplay`, `requirements_quality`, `requirements_game-covers`, `requirements_ads`, `requirements_account-integration`, and `aps` (Automatic Progress Save)
- **Overall Verdict:** **PASS — Ready for CrazyGames Basic Launch submission** (11/11 checks PASS; 0 blockers, 0 medium/high issues; 4 low/informational notes)

---

## Summary Table

| # | Check | Result | Severity | Key Evidence |
|---|---|---|---|---|
| 1 | Zip structure, build parity, cross-origin subpath isolation & static scan | **PASS** | None | 5 files (1.552 MB unzipped, 408 KB zip), `diff` vs `build/` clean, 0 external/unexpected requests, 0 forbidden strings |
| 2 | Offline real-time 100 s shift, upgrade, next shift & time to first boarding | **PASS** | Low note | 101.22 s wall shift offline (110 pts, Silver), bought Faster gangway (90 stamps), ran shift 2 offline; first boarding 1.34 s after click (2.31 s from nav) |
| 3 | Locales (`zh-TW`, `en-US`, `fr-FR`) & forbidden UI audit | **PASS** | None | English-only DOM/labels across all 3 locales; 0 links, 0 lobby/fullscreen/sponsor buttons |
| 4 | Inputs, reload persistence & 0.3.1 / 0.4.0 save migrations | **PASS** | Low note | Click, drag, touch tap, keys 1–3, Pause, Esc, Resume, Restart, Mute all verified; 0.3.1 & 0.4.0 saves preserve stamps, upgrades, medals, best |
| 5 | Layout across 11 CrazyGames viewports (DPR=1) | **PASS** | None | All 11 viewports checked visually on Start, Board, Play, and Results (3-card & 4-card); 0 scroll, 0 clipping, 0 overlap, min font 12 px |
| 6 | Covers (landscape, portrait, square) | **PASS** | None | Exact sizes (`1920×1080`, `800×1200`, `800×800`), title only, no borders/logos/icons, readable at 200 px wide, honest art |
| 7 | Preview videos (landscape & portrait MP4) | **PASS** | Info note | Both 17.20 s, 1.82 MB, 0 audio streams, 0 black frames, opens on cover, 1.0× game clock speed, shows gangway moves, full ferries & clock choice |
| 8 | `LISTING.md` accuracy & English quality | **PASS** | Info note | Every gameplay, control, form, and PEGI 12 claim verified true against source and build; clear, natural English |
| 9 | Refresh rate invariance (60 / 144 / 165 Hz) | **PASS** | Info note | Fixed 20 ms accumulator in `Shift.advance` produces identical scores/deliveries/full ferries across 60, 144, and 165 Hz |
| 10 | Cold load performance & 4× CPU throttling | **PASS** | None | 598 ms cold playable (1× CPU), 947 ms under 4× CPU throttling (30.2 avg fps, 0 errors); 5 files, 1.552 MB total |
| 11 | Live site (`games.kymistudio.tw/harbor-handoff/`) unchanged at `v=0.5.0` | **PASS** | None | Live wrapper embeds `./game/index.html?v=0.5.0`; all 4 game assets match `../kymistudio-games/public` SHA-256 byte-for-byte |

---

## Detailed Findings

### 1. Zip Package, Build Parity, Subpath Isolation & Static Scan — **PASS** (Severity: None)
- Unzipped `submission/harbor-handoff/harbor-handoff-v0.5.0.zip` (408,376 bytes) to scratch dir `/private/tmp/claude-501/s/522677991282/scratchpad/v6/game`.
- `index.html` is at the archive root; archive contains 5 files totaling **1,627,299 bytes (1.552 MB)**:
  - `index.html` (648 B)
  - `assets/index-BlAixoHz.js` (1,584,053 B)
  - `assets/index-C1IgqckW.css` (7,670 B)
  - `audio/full-bell.wav` (22,976 B)
  - `audio/short-whistle.wav` (11,952 B)
- `diff -ruN submission/harbor-handoff/build <unzipped>` exited 0 with zero differences.
- All asset references use relative `./` paths (`./assets/index-BlAixoHz.js`, `./assets/index-C1IgqckW.css`, `./audio/full-bell.wav`, `./audio/short-whistle.wav`).
- **Cross-origin deep-subpath iframe test:** Served the game exclusively under `http://127.0.0.1:18421/deep/nested/subpath/harbor-handoff/` inside an `<iframe>` hosted on `http://127.0.0.1:18422/` (`topSameOrigin: false`). Every browser request stayed strictly inside the game folder (`Unexpected requests: []`); all 5 files returned HTTP 200 when online, with 0 console/page errors.
- **Static content scan (`index.html`, JS, CSS):**
  - External URLs: 0 runtime/network URLs. The 10 unique `http(s)://` strings in the bundled JS are Phaser 3 MIT license comments (`opensource.org/licenses/MIT`, `github.com/photonstorm/...`, `steffe.se`, `prunegames.com`, `niklasvh/base64-arraybuffer`), SVG/XHTML XML namespaces (`www.w3.org/2000/svg`, `www.w3.org/1999/xhtml`), and Phaser's console banner string (`https://phaser.io`).
  - Trackers/analytics/SDK (`gtag`, `google-analytics`, `crazygames`, `poki`, `sentry`, `bytebrew`, etc.): 0 matches.
  - Chinese/CJK characters: 0 matches.
  - Names (`kyoangel`, `kyolai`, `KYMI`, `ecpay`, case-insensitive): 0 matches.
  - Absolute asset paths: 0 matches.

### 2. Offline Real-Time 100 s Shift, Upgrade & Time to First Boarding — **PASS** (Severity: Low note)
- Loaded the game in the cross-origin deep-subpath iframe (`1280×720`), waited for `harbor-first-screen` (430.7 ms; 706 ms wall time from navigation), then set `context.setOffline(true)`.
- **Time to first boarding (new player doing the obvious thing):** Clicked Dock 1 (highlighted by the yellow `"Tap a dock or drag"` callout and pulsing anchor ring) immediately after load. `introSeen: true` (written on the first passenger boarded) triggered **1,344 ms after click** (**2,313 ms from navigation start**).
- **Full 100 s real-time shift offline:** Played Market Pier shift 1 in real time using 12 realistic pointer clicks across Docks 1–3. The Results modal appeared naturally at **101.22 s** wall elapsed time (100 s shift + 1 s departure feedback beat).
  - Final score: **110 points** (**Silver medal**, `80 passengers + 6 full ferries × 5 = 110 points`, `+110 stamps`).
- **Offline upgrade & next shift:** Purchased **Faster gangway** (90 stamps) on the Results screen; `localStorage` updated `levels.gangway: 0 → 1` and `stamps: 110 → 20` (`20 to spend` reflected in UI). Clicked **Next shift**; dialog closed, shift 2 started and responded to dock clicks cleanly offline with **0 page errors**.
- **Low note:** Because `audio/full-bell.wav` and `audio/short-whistle.wav` are fetched on first pointer unlock, switching offline *before* the first click logs two `net::ERR_INTERNET_DISCONNECTED` resource errors in the console. The game catches them gracefully without interrupting gameplay or throwing page errors.

### 3. Browser Locales (`zh-TW`, `en-US`, `fr-FR`) & Forbidden UI — **PASS** (Severity: None)
- Tested `zh-TW`, `en-US`, and `fr-FR` browser locales across fresh gameplay, Pause modal, and returning-player Harbor Board (`Today at the harbor`), plus Results modal.
- Every visible text node, `aria-label`, and `title` remained 100% English (`hasCJK: false`, `hasFrench: false`).
- Forbidden UI audit across all screens:
  - `<a>` links: **0**
  - Lobby buttons: **0** (confirmed `Back to lobby` is hidden when `lobbyUrl` is absent)
  - Fullscreen buttons: **0**
  - Sponsor / cross-promotion / external store buttons: **0**
  - Only in-game tools present: sound mute (`♪`/`♪×`) and pause (`Ⅱ`).

### 4. Inputs, Persistence & 0.3.1 / 0.4.0 Save Migrations — **PASS** (Severity: Low advisory)
- **Inputs verified against compositor screenshots (`input_*.png`) and DOM/localStorage state:**
  - **Click:** Clicking Dock 1 moved gangway from `parked` (1,229 yellow pixels at parked slot) to `dock1` (3,291 yellow pixels at Dock 1).
  - **Drag:** Pointer drag on the rail handle from Dock 1 to Dock 3 moved and snapped gangway to `dock3` (3,913 yellow pixels at Dock 3).
  - **Touch tap:** In a mobile touch context (`390×844`, `hasTouch: true`), `touchscreen.tap` on Dock 1 moved the gangway and boarded passengers (`introSeen: true`).
  - **Keyboard `1` / `2` / `3`:** Moved gangway to Dock 2 (3,913 px), Dock 1 (3,049 px), and Dock 3 (3,951 px).
  - **Pause & Resume:** Clicking `Ⅱ` opened `"Shift paused"`; clicking `Resume` closed it (`open dialogs: 0`).
  - **Esc:** Pressing `Escape` during play opened `"Shift paused"`; pressing `Escape` while paused closed it and resumed.
  - **Restart:** Clicking `Restart shift` closed the modal and reset the gangway back to `parked` (1,229 yellow pixels at parked slot, 0 at docks).
  - **Mute:** Toggled `Mute sound` (`♪`) → `Unmute sound` (`♪×`), stored `gk:harbor-handoff:v1:muted = "1"`, persisted muted state after page reload, and unmuted back to `Mute sound`.
- **Save migrations (`gk:harbor-handoff:v1:harbor-progress` & `gk:harbor-handoff:v1:best`), seeded cleanly before game boot and re-verified after reload:**
  - **0.3.1 market-only** (`{stamps:76, shifts:3, fastSlide:true, introSeen:true}`, `best:"140"`): preserved `stamps: 76`, `shifts: 3`, migrated `fastSlide → levels.gangway: 2`, preserved legacy gold threshold `records.market: {score: 140, medal: "gold"}`, `best: "140"`, `best-medal: {score: 140, label: "Gold"}`; idempotent on reload.
  - **0.3.1 express-unlocked** (`{stamps:120, shifts:5, fastSlide:true, expressWharf:true, introSeen:true}`, `best:"155"`): preserved `stamps: 120`, `shifts: 5`, `levels.gangway: 2`, `expressWharf: true`, `allTimeBest: 155`, `best: "155"`; idempotent on reload.
  - **0.4.0 full save** (`{stamps:230, shifts:4, levels:{gangway:2, boarding:1, shelter:2}, expressWharf:true, introSeen:true, records:{market:{score:145, medal:"gold"}, express:{score:105, medal:"silver"}}, allTimeBest:145}`, `best:"145"`): preserved all fields identically across load and reload (`best-medal: {score: 145, label: "Gold"}`).
- **Low advisory:** CrazyGames Quality Guidelines (Restricted Keys) note that `Escape` exits browser fullscreen. Because the game always provides the clickable `Ⅱ` Pause button, gameplay is unaffected; optionally adding `P` as a secondary pause key in a future update would avoid fullscreen exits on desktop.

### 5. Responsive Layout Across All 11 Viewports (DPR=1) — **PASS** (Severity: None)
- Tested all 11 viewports at `deviceScaleFactor: 1`: `821×462`, `907×510`, `1077×606`, `1216×684`, `1280×720`, `1366×768`, `1536×864`, `1920×1080`, `800×450`, `1080×607`, and `390×844`.
- Visually inspected full-resolution screenshots at tightest viewports (`800×450`, `821×462`, `907×510`, `390×844`, `1080×607`, `1920×1080`) plus contact sheets covering all 11 viewports across **Start (new player)**, **Board (returning start)**, **Play**, and **Results** (both 3-card Express-unlocked and worst-case 4-card pre-Express).
- **Measured DOM & visual results across all 11 viewports:**
  - Page scroll overflow: `0 px` horizontal, `0 px` vertical on every screen.
  - Dialog internal scroll overflow: `0 px` horizontal, `0 px` vertical on Board and Results (including 4-card Results at `800×450` height 292 px, `821×462` height 292 px, `907×510` height 414 px, and `390×844` height 686 px).
  - Out-of-viewport modals or clipped buttons: **0**.
  - Minimum computed DOM font size: **12 px** (`0.75rem`) across all dialogs and viewports.
  - No text overlap, truncation, or unreadable labels on canvas or DOM at DPR=1.
  - *Minor visual note:* At `390×844` portrait, the `540×840` canvas fits cleanly with tinted top/bottom margins and the `"Next"` pill slightly overlaps the peak of the decorative red roof behind it; all text stays sharp and unobstructed.

### 6. Game Covers — **PASS** (Severity: None)
- Inspected all three PNGs at full resolution and downscaled to 200 px wide:
  - `covers/landscape-1920x1080.png`: **1920×1080** (16:9), 232,502 B
  - `covers/portrait-800x1200.png`: **800×1200** (2:3), 152,926 B
  - `covers/square-800x800.png`: **800×800** (1:1), 117,018 B
- Visual compliance against CrazyGames `requirements_game-covers`:
  - Custom vector art (not a raw screenshot), consistent visual identity across all 3 aspect ratios.
  - Only text present is the title `"Harbor Handoff"` — no `"Play"`, `"New"`, or promotional tags.
  - No borders, logos, social/app icons, or store marks; sharp vector edges with zero blur or pixelation.
  - Title remains bold and immediately readable at **200 px wide** on all three covers.
  - Honest to gameplay: matches exact in-game palette, yellow sliding gangway, route-symbol ferries (`▲`, `●`), passengers, and radial departure clocks.

### 7. Preview Videos — **PASS** (Severity: Info note)
- `ffprobe` measurements:
  - `video/video-landscape-1920x1080.mp4`: **1920×1080** (16:9), **17.20 s** (within 15–20 s), **1,910,791 B (1.82 MB < 50 MB)**, H.264 High `yuv420p` 60 fps, **1 stream (0 audio streams)**.
  - `video/video-portrait-1080x1620.mp4`: **1080×1620** (2:3), **17.20 s** (within 15–20 s), **1,906,936 B (1.82 MB < 50 MB)**, H.264 High `yuv420p` 60 fps, **1 stream (0 audio streams)**.
- `ffmpeg blackdetect` (`d=0.01:pix_th=0.10`): **0 black frames** in both videos.
- Visual inspection of 1-second extracted frames (`f_00`–`f_16`) plus first and last frames:
  - Both videos open seamlessly on their static cover artwork (`f_00` / frame 1).
  - No mouse cursor, no black bars, no black screens, no promotional overlays or icons.
  - **Normal 1.0× speed verified:** game countdown clock ticks from `0:22` (`f_01`) to `0:07` (`f_16`), exactly 15 s of game time per 15 s of video time.
  - Clearly demonstrates moving the yellow gangway across docks (`EXPRESS → DOCK 03 → DOCK 01 → EXPRESS`), multiple full-ferry bonuses (`FULL! +5 · ×11` through `×14`, unlocking `◆ PLATINUM MEDAL`), and a clear clock-priority decision (passing on an already-missed boat at `0:22`, then jumping to the urgent 3 s 4-seat `▲` boat at `0:15` ahead of the 7 s 6-seat `■` boat before filling both).
- *Info note:* Because the portrait canvas is `540×840` (aspect 0.643) inside the `1080×1620` (2:3 = 0.667) frame, ~19 px muted sand-to-teal gradient margins appear on the left and right edges (not black bars).

### 8. `LISTING.md` — **PASS** (Severity: Info note)
- Verified every factual claim in `submission/harbor-handoff/LISTING.md` against source (`PlayScene.ts`, `shift.ts`, `daily.ts`, `progress.ts`, `tuning.ts`, `timetable.ts`, `game.json`) and live build:
  - Name (`Harbor Handoff`), 100-second shifts with Departure Rush (last 20 s), procedural timetables, Daily Shift (shared deterministic UTC timetable + Lv 1 standard crew), 3 daily missions paying stamps, 3 upgrade lines (`Faster gangway`, `Two-lane boarding`, `Bigger shelter`), Express Wharf shared `▲` queue across Docks 1–2, Bronze/Silver/Gold/Platinum medals on each wharf — all true.
  - Controls (click/tap dock, drag yellow gangway, keys 1–3, automatic symbol-matched boarding, `Esc` or pause button) — all true.
  - Form values (HTML5, Phaser, Simulation, LocalStorage APS, Mobile supported, Both orientations, No online multiplayer, Mutes audio through SDK: No) and PEGI 12 self-assessment — all true and consistent with Basic Launch.
  - English quality is clear, concise, idiomatic, and free of grammatical or spelling errors.
- *Info note:* "Three ferries are waiting" is slight shorthand (up to three ferries can be docked simultaneously, though shifts open with one).

### 9. Refresh Rate Invariance (60 / 144 / 165 Hz) — **PASS** (Severity: Info note)
- Drove `Shift.advance` directly from `games/harbor-handoff/src/shift.ts` using `1000/60`, `1000/144`, and `1000/165` ms frame deltas across 3 scenarios (`market` base Lv 0, `market` max Lv 3, `express` Lv 1) for a full 100,000 ms shift with identical input sequences.
- Because `Shift.advance` steps simulation strictly in fixed `TUNING.tickMs = 20` ms ticks, results were **100% identical** across 60, 144, and 165 Hz:
  - Market base: `score=110, delivered=80, fullFerries=6, bestStreak=4` (60 / 144 / 165 Hz)
  - Market max Lv 3: `score=148, delivered=88, fullFerries=12, bestStreak=12` (60 / 144 / 165 Hz)
  - Express Lv 1: `score=60, delivered=50, fullFerries=2, bestStreak=1` (60 / 144 / 165 Hz)
- *Info note:* If an external input timestamp lands on an exact integer multiple of 20 ms, IEEE-754 summation of `1000/60` vs `1000/144` can fall 1 ULP on either side of `20.0`, shifting that single input by at most one 20 ms tick; physics speed and timing themselves are completely refresh-rate independent.

### 10. Cold Load & 4× CPU Throttling — **PASS** (Severity: None)
- **Bundle footprint:** 5 files (limit ≤ 1,500), **1,627,299 B (1.552 MB)** transferred / **408,376 B (0.389 MB)** zipped — far below CrazyGames' 50 MB Basic Launch limit and 20 MB mobile homepage eligibility limit.
- **Cold load (1× CPU, `1280×720` cross-origin iframe):**
  - First playable wall time: **598 ms** (`harbor-first-screen` mark: **446.1 ms**).
  - 3 s active play sample: **50.8 avg fps**, max frame delta **33.4 ms**, `introSeen: true`, **0 errors**.
- **Cold load (4× CPU throttling via CDP, `1280×720` cross-origin iframe):**
  - First playable wall time: **947 ms** (`harbor-first-screen` mark: **653.4 ms**).
  - 3 s active play sample: **30.2 avg fps**, max frame delta **50.1 ms**, click + boarding succeeded (`introSeen: true`), **0 errors**.

### 11. Live Site Still Serves Harbor `v=0.5.0`, Unchanged — **PASS** (Severity: None)
- Fetched `https://games.kymistudio.tw/harbor-handoff/` and `https://games.kymistudio.tw/harbor-handoff/game/index.html?v=0.5.0` (following Cloudflare Pages' 308 redirect to `/game/`).
- Wrapper still embeds `<iframe src="./game/index.html?v=0.5.0" ...>`.
- Both wrapper `index.html` and `game/index.html` match `../kymistudio-games/public/harbor-handoff/` byte-for-byte apart from Cloudflare Pages' injected `beacon.min.js` analytics tag before `</body>`.
- SHA-256 verification of all 4 live game assets vs `../kymistudio-games/public/harbor-handoff/game/`:
  - `assets/index-CI2BQrTE.css`: match (`719ae6c09acc`)
  - `assets/index-XsSueRpC.js`: match (`866594d4d265`)
  - `audio/full-bell.wav`: match (`cb17282f39eb`)
  - `audio/short-whistle.wav`: match (`279fe3028a28`)
- `git -C ../kymistudio-games status --short` is clean (no uncommitted modifications).
