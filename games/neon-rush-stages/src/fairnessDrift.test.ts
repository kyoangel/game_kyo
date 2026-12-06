import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { DRIFT_AMP } from './stageClouds.ts';
import type { Spawn } from './waves.ts';

const W = 720;
/** Two clouds leave one 137 px lane for the player centre; a drifting neighbour can sweep into it. */
const wallWithLane = (drift: boolean): Spawn[] => {
  const mk = (x: number, w: number): Spawn => ({
    at: 10, x, w, h: 40, speedMul: 1, ...(drift ? { drift: { amp: DRIFT_AMP, hz: 0.35, phase: 0 } } : {}),
  });
  return [mk(180, 360 - 20), mk(590, 140)];
};

describe('fairness validator with drifting clouds', () => {
  it('a lane that is open for still clouds can be closed by their sway (conservative envelope)', () => {
    const still = firstDeadEnd(wallWithLane(false), W, 8, 14);
    const swaying = firstDeadEnd(wallWithLane(true), W, 8, 14);
    expect(still).toBeNull();
    expect(swaying).not.toBeNull();
  });
  it('an unconverted spawn list behaves exactly as before', () => {
    expect(firstDeadEnd([{ at: 10, x: 360, w: 100, h: 40, speedMul: 1 }], W, 8, 14)).toBeNull();
  });
});
