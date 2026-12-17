import { defineGame, KIT_KEY, type Kit } from '@gf/game-kit';
import manifest from '../game.json';
import { AUDIO_MANIFEST } from './audioManifest.ts';
import { chronoBladeTitleBackdrop } from './backdrop.ts';
import { CampScene } from './CampScene.ts';
import { PlayScene } from './PlayScene.ts';
import { installRotatePrompt } from './rotate.ts';
import { chronoBladeResults } from './results.ts';
import { strings } from './strings.ts';
import { chronoBladeTitleExtras } from './titleExtras.ts';

void defineGame({
  manifest,
  width: 1280,
  height: 720,
  backgroundColor: '#120926',
  strings,
  audioManifest: AUDIO_MANIFEST,
  playScene: PlayScene,
  scenes: [CampScene],
  titleMenu: [],
  titleBackdrop: chronoBladeTitleBackdrop,
  titleLogo: 'cb-logo',
  titleExtras: chronoBladeTitleExtras,
  results: chronoBladeResults,
  customResultsScreen: true,
  theme: {
    bgTop: 0x120926,
    bgBottom: 0x2b1e4a,
    primary: 0xf08c18,
    accent: 0xffd95a,
    danger: 0xff2e4c,
    text: 0xfff6cf,
  },
}).then((game) => {
  const kit = game.registry.get(KIT_KEY) as Kit;
  installRotatePrompt(game, kit.t('rotatePrompt'));
});
