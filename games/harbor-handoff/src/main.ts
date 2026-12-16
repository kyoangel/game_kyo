import { defineGame } from '@gf/game-kit';
import manifest from '../game.json';
import { PlayScene } from './PlayScene.ts';
import { harborSize } from './harborView.ts';
import { strings } from './strings.ts';
import './style.css';

void defineGame({
  manifest,
  width: 540,
  height: 840,
  canvasSize: harborSize,
  skipTitle: true,
  playScene: PlayScene,
  strings,
  backgroundColor: '#137b7a',
  theme: {
    bgTop: 0xfff1d2,
    bgBottom: 0x137b7a,
    accent: 0xffcc54,
    primary: 0x177d77,
    font: '"Trebuchet MS", system-ui, sans-serif',
  },
});
