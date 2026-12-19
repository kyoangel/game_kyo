# Lumi Blade 2.5D prototype

A small, static browser prototype for the Flash Step combat loop. The renderer, UI, effects, input, and audio are presentation code layered over the deterministic logic in `src/sim.js`.

## Run locally

From this folder, start a static server:

```sh
python3 -m http.server
```

Then open `http://localhost:8000/` in a WebGL-capable browser. The bot matrix can be run from the game-factory root with `node prototypes/lumi-blade-25d/scripts/bots.mjs`.

## Controls

- Move: A/D or left/right arrow keys
- Jump: W, up arrow, or Space
- Attack: J, Z, or click/tap Attack
- Flash Step: K, X, or Shift
- Pause/resume: P or Esc
- Mute: M

Touch devices also show on-screen movement, jump, attack, and dodge buttons. Portrait play remains available; rotate for the best view.

All sounds generated at runtime with the Web Audio API. Three.js r128 is included under its MIT license. This character construction is derived from the Lumi Motion Lab character construction.
