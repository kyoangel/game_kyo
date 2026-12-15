# Harbor Handoff 0.3.0 — Live Production Verification (Round 3)

Date: 2026-12-15 (post-16:07 UTC deploy; iframe confirmed `./game/index.html?v=0.3.0` on every run)  
Target: `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/`  
Tooling: Independent Playwright Chromium headless check (no source edits, commits, or pushes). Scratch artifacts & screenshots: `/private/tmp/claude-501/s/522677991282/scratchpad/v3live/`.

## Summary Verdict

**PASS (6/6 checks PASS — Harbor Handoff `v=0.3.0` verified live; 0 console errors; 0 page errors; 0 HTTP/game network errors; 8/8 other lobby games boot cleanly; cold-load median 733.3 ms wall-clock / 424.7 ms iframe mark)**

| # | Check | Verdict | Key Evidence |
| --- | --- | --- | --- |
| 1 | Lobby HTTP 200, Harbor card under `Casual Simulation`, thumbnail loads, opens game (`v=0.3.0`) | **PASS** | `GET /?lang=en` returned `200`. Harbor Handoff is the card under `Casual Simulation` (`休閒模擬`), cover `./harbor-handoff/game/cover.svg` loaded (`complete: true`, `960×540`), clicking navigated to `/harbor-handoff/?lang=en` with iframe `./game/index.html?v=0.3.0` and booted in `1177 ms` wall (`1060.9 ms` mark). |
| 2 | Desktop `1280×720`: full real-time 100 s shift with clicks; cues, departure stamps, rush warning; breakdown & stamps = points; lobby best record | **PASS** | Real `101,649 ms` shift played solely with mouse clicks. Visually verified `✓ CAN FILL`, `× TOO LATE`, countdown ring, `Next` dock forecasts, departure stamps (`FULL! +5`, `5 short`, `Missed`), and rush (`Rush in 5`, `Rush in 3`, `DEPARTURE RUSH`). Results: `87 passengers + 11 full ferries × 5 = 142 points` (Gold medal), `+142 stamps · 142 to spend · Best 142`. `Back to lobby` landed on `https://games.kymistudio.tw/` showing **`Best · 142`**. |
| 3 | Phone `390×844` and `844×390` with touch: tap moves & boards, results fit without scroll (screenshots inspected) | **PASS** | Touch taps moved gangway and boarded passengers in both `390×844` (`3/7`, `introSeen: true`) and `844×390` (`2/7`, `introSeen: true`). After real `101,574 ms` shift (`25 passengers + 2 full ferries × 5 = 35 points`), results fit without scrolling in both `390×844` (`scrollHeight 646 === clientHeight 646`, `minTextSize 12 px`) and `844×390` (`scrollHeight 305 === clientHeight 305`, `minTextSize 12 px`). |
| 4 | Seeded `0.2.0` save in `localStorage` survives | **PASS** | Seeded `{ stamps: 76, shifts: 3, fastSlide: true, expressWharf: true, introSeen: true }` and `best: 98`. Game booted `v=0.3.0` directly into **`EXPRESS WHARF`** (`SHARED ▲`, `76 stamps`, tutorial hint hidden), lobby displayed **`Best · 98`**, and all storage keys survived boot and full reload unchanged. |
| 5 | Every other game linked from the lobby boots without page errors | **PASS** | All 8 other lobby games returned HTTP `200`, rendered their iframe canvas / direct canvas / menu DOM cleanly, and had `0` console errors, `0` page errors, and `0` network errors. |
| 6 | Zero console/page/network errors; cold first-screen median of 3; total transfer size | **PASS** | `0` console errors, `0` page errors, `0` HTTP `>=400` errors across all runs (1 expected unload abort on third-party `cloudflareinsights.com/cdn-cgi/rum` during lobby click navigation; `0` failed requests across all cold loads and play runs). Cold median of 3: **`733.3 ms`** wall-clock / **`424.7 ms`** iframe mark. Transfer size (median of 3): **`928,640 B` (~906.9 KB)** total wire (CDP incl. Google Fonts & analytics) / **`390,837 B` (~381.7 KB)** own-origin (`1,594,262 B` decoded). |

---

## Detailed Evidence

### 1. Lobby (`https://games.kymistudio.tw/?lang=en`)
- HTTP status: `200`.
- Section order verified: `Action` (5 cards), **`Casual Simulation`** (1 card: `Harbor Handoff`), `Puzzle` (2 cards), `Strategy` (1 card).
- Harbor Handoff card thumbnail: `https://games.kymistudio.tw/harbor-handoff/game/cover.svg` (`imgComplete: true`, `naturalWidth: 960`, `naturalHeight: 540`).
- Clicking the Harbor Handoff card navigated to `https://games.kymistudio.tw/harbor-handoff/?lang=en`, loaded iframe `./game/index.html?v=0.3.0` (`canvas 900×506.25`), and fired `harbor-first-screen` in `1177 ms` wall-clock (`1060.9 ms` iframe mark).
- Screenshots inspected: `01-lobby-desktop.png`, `02-harbor-opened-from-lobby.png`.

### 2. Desktop `1280×720` — Full Real-Time 100 s Shift With Mouse Clicks
- Entered Harbor Handoff (`v=0.3.0`) from the lobby and played a complete shift in real wall-clock time (`101,649 ms` from `harbor-first-screen` to `Shift complete` dialog) using only `page.mouse.click(...)` on dock regions.
- **Visual cues & feedback confirmed in screenshots:**
  - Opening (`desktop-01-opening.png`): `✓ CAN FILL 0/7`, circular countdown ring around `15s`, per-dock forecasts `Next ▲ · 12 seats · 20s`, `Next ● · 8 seats · 8s`, `Next ■ · 8 seats · 20s`, HUD `0 / 85 pts`.
  - Decoy vs. fillable comparison (`desktop-04-too-late-and-can-fill.png`): Dock 01 shows `× TOO LATE 0/12` with red ring (`3s`) while Dock 03 shows `✓ CAN FILL 0/8` with green ring (`8s`).
  - Departure stamps (all 3 variants verified live):
    - `FULL! +5` on Dock 01 (`desktop-07-rush-warning.png`, `0:25` remaining).
    - `5 short` on Dock 01 (`stamp-short-15.9.png`, 2/7 boarded, does not cover Dock 02's `3s` countdown).
    - `Missed` on Dock 02 (`stamp-missed-18.9.png`, 0/8 boarded).
  - Rush warning & rush mode: `Rush in 5` at `0:25` (`desktop-07-rush-warning.png`), `Rush in 3` at `0:23` (`desktop-08-rush-countdown.png`), and gold-bordered `DEPARTURE RUSH` at `0:20` (`desktop-09-departure-rush.png`, with Dock 02 forecast blank when no sailings remain).
- **Results math & stamps (`desktop-10-results.png`):**
  - Breakdown text: `87 passengers + 11 full ferries × 5 = 142 points` (`87 + 11 × 5 = 142` — exact match).
  - Meta line: `+142 stamps · 142 to spend · Best 142` (`stamps earned === score === 142`), badge: `Gold medal`.
  - Results dialog fit: `scrollHeight 400 === clientHeight 400`, `scrollWidth 716 === clientWidth 716`, `minTextSize: 12 px`.
  - `localStorage` persisted: `gk:harbor-handoff:v1:best = "142"`, `gk:harbor-handoff:best = "142"`, `gk:harbor-handoff:v1:harbor-progress = {"stamps":142,"shifts":1,"fastSlide":false,"expressWharf":false,"introSeen":true}`.
- **Lobby return (`desktop-11-lobby-best.png`):**
  - Clicking `Back to lobby` navigated top-level page to `https://games.kymistudio.tw/`; the Harbor Handoff card displayed **`Best · 142`**.
- Errors during entire 100 s shift + lobby return: `0` console errors, `0` page errors, `0` failed requests, `0` HTTP `>=400` responses.

### 3. Phone Touch (`390×844` Portrait & `844×390` Landscape)
- Both viewports tested with `hasTouch: true, isMobile: true` on `v=0.3.0`:
  - **Portrait `390×844`:** Tapped Dock 01 ferry at `(74, 529)` → gangway slid to Dock 01 and boarded passengers (`mobile-01-portrait-before-tap.png` → `mobile-02-portrait-after-tap-boarded.png`: `✓ CAN FILL 3/7`, `+1 BOARDED`, `6 waiting`, `introSeen: true`). Completed real `101,574 ms` shift (`25 passengers + 2 full ferries × 5 = 35 points`, `+35 stamps · 35 to spend · Best 35`).
  - **Landscape `844×390`:** In a fresh touch context, tapped Dock 01 ferry at `(235, 286)` → gangway slid to Dock 01 and boarded passengers (`mobile-03-landscape-before-tap.png` → `mobile-04-landscape-after-tap-boarded.png`: `✓ CAN FILL 2/7`, `TICKET STAMPED`, `7 waiting`, `introSeen: true`).
- **Results fit without scroll (DOM metrics + visual inspection of `mobile-05-portrait-results.png` & `mobile-06-landscape-results.png`):**
  - `390×844`: dialog `top 96.9`, `bottom 747.1 <= 844`, `scrollHeight 646 === clientHeight 646`, `scrollWidth 348 === clientWidth 348`, `Next shift` button `bottom 414.9`, `minTextSize 12 px`, outer page `390×844` (no scroll).
  - `844×390`: dialog `top 40.4`, `bottom 349.6 <= 390`, `scrollHeight 305 === clientHeight 305`, `scrollWidth 716 === clientWidth 716`, `Next shift` button `bottom 268.4`, `minTextSize 12 px`, outer page `844×390` (no scroll).
- Errors: `0` console, `0` page, `0` network errors.

### 4. `0.2.0` Save Migration Compatibility
- Seeded `localStorage` on `https://games.kymistudio.tw` with `0.2.0` keys:
  - `gk:harbor-handoff:v1:harbor-progress` & `gk:harbor-handoff:harbor-progress`: `{"stamps":76,"shifts":3,"fastSlide":true,"expressWharf":true,"introSeen":true}`
  - `gk:harbor-handoff:v1:best` & `gk:harbor-handoff:best`: `"98"`
- Lobby reloaded and displayed **`Best · 98`** on the Harbor Handoff card.
- Opened `/harbor-handoff/?lang=en` (`v=0.3.0`): booted directly into **`EXPRESS WHARF`** with **`SHARED ▲`** queue, **`76 stamps`**, 4-seat express ferry (`✓ CAN FILL 0/4`), and tutorial hint suppressed (`04-save-020-loaded.png`).
- Both after initial boot and after a full page reload, all four `localStorage` keys retained the exact `0.2.0` values (`stamps: 76`, `shifts: 3`, `fastSlide: true`, `expressWharf: true`, `introSeen: true`, `best: 98`) with `0` errors.

### 5. All Other Lobby Games Boot Check (8/8)
Every non-Harbor link on `https://games.kymistudio.tw/?lang=en` was opened in a fresh `1280×720` context:

| Game | URL | HTTP | Boot Evidence | Console / Page / Net Errors |
| --- | --- | ---: | --- | ---: |
| Neon Rush | `https://games.kymistudio.tw/neon-rush/?lang=en` | `200` | iframe `./game/index.html?v=3.11.3`, canvas `900×506` | `0 / 0 / 0` |
| Chrono Blade | `https://games.kymistudio.tw/chrono-blade/?lang=en` | `200` | iframe `./game/index.html?v=1.0.0`, canvas `1100×619` | `0 / 0 / 0` |
| Chrono Rush | `https://games.kymistudio.tw/chrono-rush/?lang=en` | `200` | iframe `./game/index.html?v=1.1.0`, canvas `1100×619` | `0 / 0 / 0` |
| Neon Rush: Storm Bosses | `https://games.kymistudio.tw/neon-rush-stages/?lang=en` | `200` | iframe `./game/index.html?v=0.1.0`, canvas `900×506` | `0 / 0 / 0` |
| PUFFBACK | `https://games.kymistudio.tw/puffback/?lang=en` | `200` | iframe `./game/index.html?v=0.1.1`, canvas `900×506` | `0 / 0 / 0` |
| Math Merge 10 | `https://games.kymistudio.tw/merge10/` | `200` | DOM mode menu rendered cleanly (`05-other-merge10.png`) | `0 / 0 / 0` |
| Math Merge 10X | `https://games.kymistudio.tw/merge10x/` | `200` | direct canvas `480×480` | `0 / 0 / 0` |
| Pixel Squad | `https://games.kymistudio.tw/pixel-squad/` | `200` | direct canvas `405×720` | `0 / 0 / 0` |

### 6. Cold-Load Performance, Transfer Size & Errors (`https://games.kymistudio.tw/harbor-handoff/`)
Measured across 3 fresh browser contexts with CDP HTTP cache disabled (`1280×720`, `v=0.3.0`):

| Run | HTTP | Outer DCL | Wall-Clock (Nav → `harbor-first-screen`) | Inner Iframe `harbor-first-screen` | Total Wire Transfer (CDP, incl. 3rd-party) | Own-Origin Transfer (`games.kymistudio.tw`) | Own-Origin Decoded | Errors (Console / Page / Net) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `200` | `514.9 ms` | `813.8 ms` | `516.8 ms` | `938,941 B` | `390,837 B` | `1,594,262 B` | `0 / 0 / 0` |
| 2 | `200` | `380.3 ms` | `733.3 ms` | `413.5 ms` | `928,640 B` | `390,837 B` | `1,594,262 B` | `0 / 0 / 0` |
| 3 | `200` | `381.7 ms` | `730.9 ms` | `424.7 ms` | `928,615 B` | `390,837 B` | `1,594,262 B` | `0 / 0 / 0` |
| **Median** | `200` | **`381.7 ms`** | **`733.3 ms`** | **`424.7 ms`** | **`928,640 B` (~906.9 KB)** | **`390,837 B` (~381.7 KB)** | **`1,594,262 B` (~1.52 MB)** | **`0 / 0 / 0`** |

- Main game JS bundle (`harbor-handoff/game/assets/index-v-s9fFm-.js`): `380,746 B` transferred / `1,568,724 B` decoded.
- Third-party overhead in total wire transfer is Google Fonts CSS/fonts (`208,141 B` CSS + font payloads), GA4 `gtag.js`, and Cloudflare Web Analytics `beacon.min.js`.
- Across all checks, `0` console errors, `0` page errors, and `0` HTTP `>=400` responses occurred. (During check 1's click navigation from lobby to `/harbor-handoff/`, one in-flight `cloudflareinsights.com/cdn-cgi/rum` ping reported `net::ERR_ABORTED` on page unload, which is expected beacon teardown behavior.)

---

## 0.3.1 re-check

Date: 2026-12-16 (live check against `https://games.kymistudio.tw/` and `https://games.kymistudio.tw/harbor-handoff/?lang=en`; iframe confirmed `./game/index.html?v=0.3.1` / `https://games.kymistudio.tw/harbor-handoff/game/?v=0.3.1` on every run)  
Scope: Independent Playwright Chromium headless re-check after results dialog CSS-only update (coming-soon card details hidden on phones, columns shrink cleanly). Scratch scripts, JSON outputs, and screenshots: `/private/tmp/claude-501/s/522677991282/scratchpad/v31/`.

### 1. Results Dialog Matrix (`1280×720`, `390×844`, `844×390` × Without/With Express Wharf × Default/Verdana) — **PASS**
Every combination was tested live on `v=0.3.1` after completing real-time shifts, with both the default font stack and forced `Verdana, sans-serif` on `.harbor-dialog` and all descendants. All screenshots were visually inspected.

| Viewport | Express Wharf | Font | Dialog `scrollW×scrollH` (`clientW×clientH`) | H/V Scroll | Min Text | Coming-Soon Details | Screenshot |
| --- | --- | --- | --- | --- | ---: | --- | --- |
| `1280×720` (desktop `900×675` iframe) | Locked | Default | `716×400` (`716×400`) | None | `12 px` | Visible (`block`) | `desktop-no-express-1280x720-default.png` |
| `1280×720` (desktop `900×675` iframe) | Locked | Verdana | `716×453` (`716×453`) | None | `12 px` | Visible (`block`) | `desktop-no-express-1280x720-verdana.png` |
| `390×844` (touch phone) | Locked | Default | `348×560` (`348×560`) | None | `12 px` | Hidden (`none`) | `no-express-390x844-default.png` |
| `390×844` (touch phone) | Locked | Verdana | `348×620` (`348×620`) | None | `12 px` | Hidden (`none`) | `no-express-390x844-verdana.png` |
| `844×390` (touch phone) | Locked | Default | `776×281` (`776×281`) | None | `12 px` | Hidden (`none`) | `no-express-844x390-default.png` |
| `844×390` (touch phone) | Locked | Verdana | `776×283` (`776×283`) | None | `12 px` | Hidden (`none`) | `no-express-844x390-verdana.png` |
| `1280×720` (desktop `900×675` iframe) | Unlocked | Default | `716×404` (`716×404`) | None | `12 px` | Visible (`block`) | `with-express-1280x720-default.png` |
| `1280×720` (desktop `900×675` iframe) | Unlocked | Verdana | `716×458` (`716×458`) | None | `12 px` | Visible (`block`) | `with-express-1280x720-verdana.png` |
| `390×844` (touch phone) | Unlocked | Default | `348×646` (`348×646`) | None | `12 px` | Hidden (`none`) | `with-express-390x844-default.png` |
| `390×844` (touch phone) | Unlocked | Verdana | `348×658` (`348×658`) | None | `12 px` | Hidden (`none`) | `with-express-390x844-verdana.png` |
| `844×390` (touch phone) | Unlocked | Default | `776×315` (`776×315`) | None | `12 px` | Hidden (`none`) | `mobile-with-express-844x390-default.png` |
| `844×390` (touch phone) | Unlocked | Verdana | `776×320` (`776×320`) | None | `12 px` | Hidden (`none`) | `mobile-with-express-844x390-verdana.png` |

- Also checked switching the wharf selector to `Market Pier` while Express Wharf is unlocked under forced Verdana: `390×844` (`348×622`, no scroll, `12 px`) and `844×390` (`776×286`, no scroll, `12 px`, `mobile-with-express-market-844x390-verdana.png`).
- **Actions verified:** `Next shift` closed the dialog and launched a new shift cleanly both with Express Wharf unlocked (`with-express-after-next-shift.png`) and locked; `Back to lobby` navigated top-level to `https://games.kymistudio.tw/` (`phone-03-lobby-best.png`).
- Zero console errors and zero page errors across all runs.

### 2. Full Real-Time Shift on `390×844` Touch Phone — **PASS**
- Clean `390×844` touch context (`hasTouch: true, isMobile: true`) on `v=0.3.1`; played a full real-time shift (`102,194 ms`) using 12 touch taps (`phone-01-before-tap.png` → `phone-02-after-tap.png` confirmed `TICKET STAMPED`, `✓ CAN FILL 1/7`).
- **Points breakdown:** `83 passengers + 9 full ferries × 5 = 128 points` (`83 + 9 × 5 = 128`, `Silver medal`); meta line `+128 stamps · 128 to spend · Best 128`.
- **Stamps awarded once:** `localStorage` checked immediately on results open and re-checked 2.5 s later; both reads identically returned `{"stamps":128,"shifts":1,"fastSlide":false,"expressWharf":false,"introSeen":true}` and `best = "128"`.
- **Lobby best:** Tapping `Back to lobby` returned to `https://games.kymistudio.tw/` where the Harbor Handoff card displayed `Best · 128`.
- `0` console errors, `0` page errors.

### 3. Lobby & 8 Other Games Boot — **PASS**
- Lobby `https://games.kymistudio.tw/?lang=en` returned HTTP `200` with `0` console/page errors (`lobby-1280x720.png`); clicking Harbor Handoff opened `./game/index.html?v=0.3.1` with `0` errors.
- All 8 other lobby games returned HTTP `200`, booted cleanly, and produced `0` console errors and `0` page errors:
  - `neon-rush` (`v=3.11.3`, iframe canvas `900×506`), `chrono-blade` (`v=1.0.0`, iframe canvas `1100×619`), `chrono-rush` (`v=1.1.0`, iframe canvas `1100×619`), `neon-rush-stages` (`v=0.1.0`, iframe canvas `900×506`), `puffback` (`v=0.1.1`, iframe canvas `900×506`), `merge10` (DOM menu rendered cleanly), `merge10x` (canvas `480×480`), `pixel-squad` (canvas `405×720`).
