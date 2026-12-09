import { SLOW_FACTOR_DEFAULT } from './moves.ts';

export const SLOW_FACTOR = SLOW_FACTOR_DEFAULT;
/** The Slow window opens this long before the move's first throw (so the cue and the chevrons are slowed too). */
export const SLOW_LEAD = 0.5;

export interface Supports { bomb: boolean; slow: boolean }
export const noSupports = (): Supports => ({ bomb: false, slow: false });
/** Max one of each held. */
export function addSupport(s: Supports, kind: 'bomb' | 'slow'): Supports {
  return { ...s, [kind]: true };
}

/** Bomb fires the first time a boss-move block (move >= 0) is about to hit the plane. */
export const bombFires = (held: boolean, blockMove: number): boolean => held && blockMove >= 0;

export interface SlowMove { throwAt: number; clearAt: number }
export function slowWindow(m: SlowMove): { from: number; to: number } {
  return { from: m.throwAt - SLOW_LEAD, to: m.clearAt };
}

/**
 * One step of the Slow state: `active` is the index of the move running slowed (-1 none). Slow is spent when the window of
 * the next move opens; the returned `rate` (1 or 0.6) multiplies the sim-time step for blocks, spawns and the boss.
 */
export function slowStep(
  held: boolean, active: number, moves: ReadonlyArray<SlowMove & { index: number }>, t: number,
): { held: boolean; active: number; rate: number } {
  if (active >= 0) {
    const m = moves.find((x) => x.index === active);
    if (m && t < slowWindow(m).to) return { held, active, rate: SLOW_FACTOR };
    return { held, active: -1, rate: 1 };
  }
  if (held) {
    const m = moves.find((x) => { const w = slowWindow(x); return t >= w.from && t < w.to; });
    if (m) return { held: false, active: m.index, rate: SLOW_FACTOR };
  }
  return { held, active: -1, rate: 1 };
}
