import { defineGame } from '@gf/game-kit';
import manifest from '../game.json';
import { pickOrientation, type Orientation } from './sim/field.ts';
import { PAL } from './art/palette.ts';
import { PlayScene } from './scenes/PlayScene.ts';
import { strings } from './strings.ts';

function layoutOverride(): Orientation | undefined {
  if (typeof location === 'undefined') return undefined;
  const v = new URLSearchParams(location.search).get('layout');
  return v === 'portrait' || v === 'landscape' ? v : undefined;
}

const pick = (vw: number, vh: number): Orientation => layoutOverride() ?? pickOrientation(vw, vh);

// First visit has no title screen: the preloader hands straight to the live field (spec §4, R04).
void defineGame({
  manifest,
  width: 720,
  height: 1280,
  canvasSize: (vw, vh) => (pick(vw, vh) === 'landscape' ? { width: 1280, height: 720 } : { width: 720, height: 1280 }),
  onFrame: (vw, vh) => ({ mode: pick(vw, vh) }),
  strings,
  playScene: PlayScene,
  skipTitle: true,
  backgroundColor: '#5B6C8F',
  theme: { bgTop: PAL.skyB0Top, bgBottom: PAL.skyB0Bottom, accent: PAL.accent, primary: PAL.friendly, danger: PAL.danger, font: '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif' },
  scoreFormat: 'time',
});
