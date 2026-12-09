# Round 1 / C - Production quality ceiling (visuals + music + tech)

Date 2026-12-09. Claude-only pipeline, no paid assets, no human artist. [V] = read in repo or on a cited page, [I] = my inference.

## 1. Inventory of current capability

### Stack and tooling [V]
- Root `package.json`: npm workspaces `packages/*`, `games/*`; dev deps only vite 6, vitest 3, playwright, typescript 5.8, jsdom. Every game depends on `phaser ^3.88.0`; installed `node_modules/phaser` = 3.90.0.
- Store tooling already exists: `scripts/render-covers.ts` (SVG to PNG 1920x1080 / 800x1200 / 800x800, per-shape `store/src/<variant>.svg`), `scripts/store-video.ts` (ffmpeg, 1080x1620 and 1920x1080 previews under 20 s, blurred-fit letterbox), `publish-payload.ts`, `check-artifact.ts` (size gate), `check-assets.ts`, `build-portals.ts`, skill `publish-crazygames`. So covers and video are NOT the bottleneck; in-game art and music are.

### Audio (packages/game-kit/src/audio) [V]
- `music.ts` (248 lines): step-sequencer data (16/64-step patterns, bass/drums/arp/lead layers, 3-4 tracks, modes normal/rush/overdrive/chomp). `audio.ts` (441 lines): AudioContext master/sfx/music buses, per-layer GainNodes (`layers` count raised with intensity = the adaptive-layer mechanism already exists), tempo `rate`, bass low-pass, ad-pause, mute, fallback to synthesis. `sfx.ts` (83 lines): oscillator/noise one-shots, pentatonic combo pitch (`notes.ts`). `samples.ts`: `SampleBank` loads mp3 buffers, synth is the fallback.
- Shipped audio is pre-rendered mp3: dodge-drop music 160-670 KB per loop (total ~1.4 MB audio), chrono-rush ~12 loops 130-220 KB each (per-chapter themes, normal+overdrive) + 8 sfx of 3-7 KB. Chrono-rush pairs each chapter with a normal/overdrive loop = the right adaptive structure (crossfade between 2 stems).
- Quality: functional chiptune/synthwave, repetitive 4-chord loops, single-oscillator voices, no reverb/delay bus, no sidechain, no melodic development [I, from code structure]. Reads "arcade prototype", not "produced track".

### Juice (packages/game-kit/src/juice) [V]
- `fx.ts` (216 lines): burst particles, trauma shake, hit-stop, flash, pop text, trail, `glow()` via Phaser 3 `preFX.addGlow` (WebGL only), time scale. `textures.ts`: radial dot/spark canvas textures + gradient background. This is a good baseline, small. No bloom, no vignette, no colour grading, no lights, no custom shaders anywhere (grep for postFX/lights/shaders: none).

### Game art [V]
- `games/neon-rush-stages/src/bossArt.ts` + `bossLooks.ts`: bosses are Phaser Graphics (overlapping ellipse "cloud" lobes, white 5 px outline, shade offset, triangle crown/fin), baked once to textures. `skyArt.ts` (152 lines) procedural sky; `skinFxRender.ts` (195) skin effects; `planeDesigns.ts` player planes. Style = flat vector blobs with a thick outline (cute, but 2 tones, no gradient/highlight/rim light, no secondary animation) [I].
- `games/dodge-drop/public/assets/art`: bg-far/bg-mid PNG (19 KB), logo.png (372 KB), ring/shield/star, ui-button/panel 9-slice; `ART_FILES` pattern = "loaded PNG wins, else procedural fallback" (`art.ts`), a robust pattern to keep. Neon-rush-stages ships the same set (1.9 MB public).
- `games/chrono-rush/src/pixelArt.ts`: `drawPixelTexture` from string grids + palette (16-bit pixel art for heroes/gear/chapters), `art.ts` has `ART_FILES = []` (no authored PNGs), 3.1 MB public mostly audio. Pixel grids are hand-typed ASCII; quality limited by sprite size and animation frames (no multi-frame walk cycles seen) [I].
- Overall level: competent prototype; the CrazyGames rejection "overall quality" fits: flat shapes, neon-on-dark (their listed winners are bright/saturated with character + chunky logo, see `docs/specs/game-design/research-crazygames-new-category.md`), little lighting/depth, audio loops that are obviously loops.

## 2. Research findings

### Phaser version [V]
- Repo = Phaser 3.90 (the last 3.x line). Phaser 4.0.0 stable released April 2026, 4.1.0 30 Apr, 4.2.0 changelog 19 Jun 2026: new RenderNode WebGL renderer, unified Filter system on any object or camera (glow, bloom, ImageLight, GradientMap, Quantize, Blend), `SpriteGPULayer` (many sprites, 1 draw call), `TilemapGPULayer`, compact texture atlases ~90-95% smaller; Canvas renderer deprecated. Official line: standard-API games need "a few hours" of migration; custom pipelines/shaders become render nodes; Mesh and Plane removed. https://phaser.io/news/2026/05/phaser-3-vs-phaser-4 , https://phaser.io/news/2026/05/phaser-4-filter-system , https://raw.githubusercontent.com/phaserjs/phaser/HEAD/changelog/v4/4.0/CHANGELOG-v4.0.0.md
- Impact here: our only FX dependency is `fx.glow()` (preFX) + particles; trivial to port. Phaser 3.60+ emitter (v3 `ParticleEmitter`) is already used by `fx.ts`. Phaser 3.90 gives preFX/postFX (glow, bloom, vignette, gradient, shine, bokeh) and 2D `Light2D` normal-map lights, all usable now.
- 3D-ish: Three.js (MIT, https://threejs.org) gives real 3D (36/70 New-category games are 3D) but costs: ~150-250 KB gz core, no Claude-authorable modelling pipeline except procedural primitives or CC0 glTF (Quaternius/Kenney), lighting/toon-shading tuning is hard to QA without eyes. Phaser 4 + 2.5D tricks (layered parallax, pseudo-3D scale, ImageLight, bloom) gets 80% of the depth at 20% of the risk [I].

### CrazyGames technical limits [V] https://docs.crazygames.com/requirements/technical/
- Initial download <= 50 MB (<= 20 MB to be eligible for the mobile homepage); total 250 MB, 1500 files; QA measures time to reach gameplay <= 20 s (our internal target 10 s); must run on Chrome/Edge, Safari fallback, smooth on 4 GB RAM Chromebook; landscape for desktop, portrait allowed; orientation set in the submission. No numeric fps rule; target 60 fps on mid Android [I].

### Assets and licences
- Kenney.nl: all game assets CC0 (commercial ok, attribution optional, logo not reusable). https://kenney.nl/support . Caveat: re-packs in others' listings may carry other licences; take only from kenney.nl. Contains 2D sprite packs (e.g. platformer/animal/UI/particle/emotes), UI sound and music jingle packs, 3D kits.
- Quaternius: CC0 low-poly 3D models/characters (licence not re-verified this session, check each pack page before use; https://quaternius.com).
- OpenGameArt: mixed licences per item; CC0 filter needed. CC0 chiptune collections: https://opengameart.org/content/cc0-chiptune-music , https://opengameart.org/content/cc0-retro-music , MatiasVME "Chiptune Loops" CC0 16 loops https://opengameart.org/node/88716 . Juhani Junkala packs: licence not confirmed here, verify per page. Avoid CC-BY-SA/NC.
- SFX: jsfxr/sfxr public domain https://github.com/chr15m/jsfxr ; ZzFX MIT https://github.com/KilledByAPixel/ZzFX ; ZzFXM (Keith Clark, <500 B player, tracker + MOD converter) https://keithclark.co.uk/articles/zzfxm/ ; Tone.js MIT, heavy (~hundreds of KB) https://github.com/Tonejs/Tone.js .
- No hit this session for Claude-usable AI music/image generation APIs; assume none.

## 3. Options table

| Area | Option | Quality ceiling | Effort (Claude-only) | Licence | Size |
|---|---|---|---|---|---|
| Visual engine | Phaser 3.90 + postFX | medium-high | low (exists) | MIT | ~1 MB |
| Visual engine | Phaser 4 (filters, GPU layers) | high | low-med (port few hours, shader rewrite none for us) | MIT | ~1 MB |
| Visual engine | Three.js 3D | high but risky | high, no eyes to tune | MIT | +200 KB gz + models |
| Characters | Pure procedural Graphics blobs (now) | medium (flat) | low | own | 0 |
| Characters | Procedural SVG with gradients/highlights/rim-light, rasterised to texture at boot, multi-part rigs animated by tweens | high ("vector cute") | medium | own | ~0 (code) |
| Characters | Kenney CC0 sprites + procedural recolour/outline/glow | medium-high, but "Kenney look" is generic; reviewers may spot it | lowest | CC0 | 0.1-1 MB |
| Characters | Quaternius CC0 3D | needs Three.js | high | CC0 | 1-5 MB |
| UI/logo | SVG chunky logo with stroke+gradient+shine, 9-slice buttons from SVG | high | low | own | tiny |
| Music | Current step sequencer, rendered to mp3 | medium-low | exists | own | 150-700 KB each |
| Music | Live WebAudio generative with upgraded voices (detuned saws, FM, convolution reverb from generated impulse, delay, sidechain, chord progression/section generator), layers per intensity | medium-high, endless variation | medium-high | own | ~0 + code |
| Music | OfflineAudioContext render of the above into 90-120 s per-stem loops (bass/drums/pad/lead/arp as separate ogg/mp3), crossfade stems live | high (looks and sounds produced, adaptive) | medium | own | 1-3 MB |
| Music | CC0 OpenGameArt/Kenney loops | medium, generic, no stems | lowest | CC0 | 1-3 MB |
| Music | ZzFXM tracker songs | lo-fi charm, retro only | medium | MIT | ~0 |
| Music | Tone.js | no better than raw WebAudio for us | - | MIT | big |
| SFX | ZzFX/jsfxr presets + layered synth (pitch-up combo, sub thump) | medium-high | low | PD/MIT | ~0 |

## 4. Recommended stack (ONE)

1. Engine: Phaser 4.x (latest 4.2+, pin exact), WebGL with Canvas fallback not required. Port `fx.glow` to the new filter API; if the port risk is judged too high for round 3, stay on 3.90 postFX, the art direction below does not depend on 4. Spike first: build `packages/game-kit` bloom + vignette + ImageLight demo scene on the chosen version before committing (1 task).
2. Art: procedural "vector cute" generated at boot from SVG strings / canvas gradients, rasterised to atlas textures (once, cached by key, DPR-aware 2x). Characters = 5-8 layered parts (body, belly, cheeks, eyes with highlights, limbs) as separate textures animated by tweens (squash and stretch, breathing, blink, tail follow-through). Add soft shading (2-stop gradient + rim highlight + contact shadow) which our current flat Graphics lacks. CC0 used only where procedural is weak: Kenney particle/UI/emote and icon sprites, nothing characters-central, each file recoloured/outlined to match. Fonts: a free OFL display font (Google Fonts, bundled woff2) for the chunky logo.
3. Post: bloom (low strength) + vignette + subtle colour grade (GradientMap) on the main camera, quality-gated by an FPS probe (drop to no-post under 50 fps).
4. Music: upgrade the existing generator (kit already has layer gains + sample bank) with richer voices and an FX bus (generated-impulse reverb, ping-pong delay, sidechain duck), a chord-progression + section generator (A-A-B-A with fills), and RENDER offline (OfflineAudioContext in a node/Playwright script, ffmpeg to ogg/mp3) into 5 time-aligned stems per level theme (drums, bass, pad, arp, lead, 8-16 bars at fixed BPM). Runtime: all stems play in sync, gains follow intensity (combo/boss/hp) with 1-2 bar quantised fades; stinger sfx on beat grid. Total target 2-4 MB audio. Fallback to live synth already exists.
5. SFX: ZzFX-style parameterised presets rendered to tiny files, combo pitch ladder, layered "juicy" events (sub thump + noise + chime), plus ducking of music on big hits.
6. Budget/perf: initial load < 8 MB (CrazyGames 20 MB mobile-home cap); lazy-load later-level stems after first frame; textures baked at 1x on low-end (DPR cap 2); particle caps; avoid per-frame Graphics redraw (bake to textures); test portrait + landscape via existing playwright viewport specs.

## 5. Art bible suggestion (3 points)

1. Bright, saturated "candy" palette on light-to-mid backgrounds (sky blues, mint, sunny yellow, coral); neon only as accent/glow, not the base. One hero colour per character, outlines in a darker shade of the fill (not white), 6-8 px chunky at 1080p.
2. Character-first: one big friendly mascot with a face and personality (large eyes with highlights, cheeks, 3-frame idle, squash and stretch on every action), enemies as readable silhouettes with the same face language; the title/logo is a chunky 3D-bevel text with stroke, gradient and shine sweep.
3. Soft depth everywhere: 3-layer parallax, gradient shading + rim light on every sprite, drop shadows, bloom on pickups only, screen-shake + hit-stop reserved for impacts; UI = rounded glossy 9-slice panels with consistent 3 sizes of text.

## 6. Risks

- Claude cannot see the result: need screenshot-driven loop (Playwright screenshots, claude reads PNGs) per asset; budget extra iterations. Biggest risk to "polished".
- Procedural characters can look generic/amateur if rig details are skimped; mitigation: build one character as a reference sheet, review at 3 sizes, then reuse the part library.
- Phaser 4 is young (4.2 months old): plugin/ecosystem docs lag, filter API differences; mitigation: spike, pin, fall back to 3.90.
- Offline music render pipeline is new work (script + ffmpeg); live synth remains fallback. Generative music can sound "samey" after 3 min: need 3+ sections and key/progression variety.
- CC0 mixing: style mismatch with procedural art; verify licences per file; keep a CREDITS/licence manifest (the `check-assets.ts` can host it). OpenGameArt items are not all CC0.
- Mobile: bloom/filters cost fill-rate on mid Android; need the FPS-gated fallback; Safari WebAudio quirks (unlock on gesture, already handled in `audio.ts`).
- Chrono-rush is being modified by another session; do not touch it, copy patterns only.
- Licence facts for Quaternius and Juhani Junkala were NOT re-verified here; do before using.
