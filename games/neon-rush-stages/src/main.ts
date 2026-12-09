import { defineGame, getKit } from '@gf/game-kit';
import manifest from '../game.json';
import { preloadArt } from './art.ts';
import { AUDIO_MANIFEST } from './audioManifest.ts';
import { ddTitleBackdrop } from './backdrop.ts';
import { frameFor, parseLayoutOverride, pickMode } from './frame.ts';
import { PlayScene } from './PlayScene.ts';
import { ddResults } from './results.ts';
import { RUN_STATE_KEY, type RunState } from './runState.ts';
import { stageResultsText } from './stageProgress.ts';
import { ShopScene } from './ShopScene.ts';
import { strings } from './strings.ts';
import { ddTitleExtras } from './titleExtras.ts';

const override = typeof location === 'undefined' ? undefined : parseLayoutOverride(location.search);
const frameAt = (vw: number, vh: number) => frameFor(pickMode(vw, vh, override));

void defineGame({
  manifest,
  width: 720,
  height: 1280, // static fallback
  canvasSize: (vw, vh) => { const f = frameAt(vw, vh); return { width: f.width, height: f.height }; },
  onFrame: frameAt,
  strings,
  preload: preloadArt,
  audioManifest: AUDIO_MANIFEST,
  playScene: PlayScene,
  theme: {},
  scenes: [ShopScene],
  titleMenu: [{ labelKey: 'shop', scene: 'Shop' }],
  // Campaign progress is the result: stage * 100 + percent (a clear of stage n = n * 100); best = furthest progress.
  scoreFormat: 'progress',
  resultsOwnsRetryHint: true,
  resultsText: (scene, score, best) => {
    const kit = getKit(scene);
    const run = scene.registry.get(RUN_STATE_KEY) as RunState | undefined;
    return stageResultsText((k) => kit.t(k), score, best, run);
  },
  titleExtras: ddTitleExtras,
  titleBackdrop: ddTitleBackdrop,
  titleLogo: 'dd-logo',
  results: ddResults,
});
