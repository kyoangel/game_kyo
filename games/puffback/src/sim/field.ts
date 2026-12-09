import { BAND_FRAC, LANES_LANDSCAPE, LANES_PORTRAIT, LONG_SIDE, PUFFO_VISUAL, SHORT_SIDE, SPAWN_MARGIN } from '../tuning.ts';

export type Orientation = 'portrait' | 'landscape';

export interface Field {
  mode: Orientation;
  w: number;
  h: number;
  lanes: number;
  laneW: number;
  /** Top edge of the player band (where an arrival is timed). */
  bandTop: number;
  /** Junk spawns here (above the top edge). */
  spawnY: number;
  /** Puffo's resting y and its clamp range. */
  restY: number;
  minY: number;
  maxY: number;
  /** Horizontal range of Puffo's centre. */
  playerSpan: { xMin: number; xMax: number };
  laneX(i: number): number;
}

/** Wider than 1.15 : 1 gets the landscape field. */
export function pickOrientation(viewW: number, viewH: number): Orientation {
  if (!(viewW > 0 && viewH > 0)) return 'portrait';
  return viewW / viewH >= 1.15 ? 'landscape' : 'portrait';
}

export function makeField(mode: Orientation): Field {
  const w = mode === 'portrait' ? SHORT_SIDE : LONG_SIDE;
  const h = mode === 'portrait' ? LONG_SIDE : SHORT_SIDE;
  const lanes = mode === 'portrait' ? LANES_PORTRAIT : LANES_LANDSCAPE;
  const laneW = w / lanes;
  const bandTop = h * (1 - BAND_FRAC);
  const half = PUFFO_VISUAL / 2;
  return {
    mode, w, h, lanes, laneW, bandTop,
    spawnY: -SPAWN_MARGIN,
    restY: bandTop + (h - bandTop) * 0.55,
    minY: bandTop + half,
    maxY: h - half - 8,
    playerSpan: { xMin: half, xMax: w - half },
    laneX: (i: number) => (i + 0.5) * laneW,
  };
}

/** Fall speed (px/s) for a fall time from spawn to the band top (same seconds in both orientations). */
export function fallSpeed(f: Field, fallTime: number): number {
  return (f.bandTop - f.spawnY) / fallTime;
}
