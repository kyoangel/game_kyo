import { defineGame } from '@gf/game-kit';
import manifest from '../game.json';
import { preloadArt } from './art.ts';
import { AUDIO_MANIFEST } from './audioManifest.ts';
import { heroTitleBackdrop } from './backdrop.ts';
import { CampScene } from './CampScene.ts';
import { PlayScene } from './PlayScene.ts';
import { heroResults } from './results.ts';
import { strings } from './strings.ts';
import { heroTitleExtras } from './titleExtras.ts';

import { isTouchMobileViewport } from './mobile.ts';
import { chronoSize } from './layout.ts';

void defineGame({
  manifest,
  width: 1280,
  height: 720,
  canvasSize: chronoSize,
  onFrame: chronoSize,
  liveFrameResize: true,
  backgroundColor: '#13092b',
  strings,
  preload: preloadArt,
  audioManifest: AUDIO_MANIFEST,
  playScene: PlayScene,
  scenes: [CampScene],
  titleMenu: [],
  titleBackdrop: heroTitleBackdrop,
  titleLogo: 'cr-logo',
  titleExtras: heroTitleExtras,
  titleSupportLayout: ({ width, height, landscape }) => {
    if (landscape && !isTouchMobileViewport()) return undefined;
    return { x: landscape ? width - 175 : width / 2, y: height - 52, width: 304, height: 84, fontSize: 23 };
  },
  results: heroResults,
  customResultsScreen: true,
  theme: {
    bgTop: 0x13092b,
    bgBottom: 0x26124d,
    primary: 0xd97706,
    accent: 0xfacc15,
    danger: 0xf43f5e,
    text: 0xfef9c3,
  },
});
