import { describe, expect, it } from 'vitest';
import { firstDeadEnd, type Block } from './fairness.ts';

const span = { xMin: 48, xMax: 672 };

describe('firstDeadEnd', () => {
  it('no blocks -> no dead end', () => {
    expect(firstDeadEnd([], span, 0, 5)).toBeNull();
  });
  it('a wall over the whole span is a dead end at its start', () => {
    const blocks: Block[] = [{ x0: 0, x1: 720, t0: 1, t1: 1.5 }];
    expect(firstDeadEnd(blocks, span, 0, 5)).toBeCloseTo(1, 1);
  });
  it('a gap the player can reach in time is fair', () => {
    const blocks: Block[] = [
      { x0: 0, x1: 300, t0: 1, t1: 1.5 },
      { x0: 420, x1: 720, t0: 1, t1: 1.5 },
    ];
    expect(firstDeadEnd(blocks, span, 0, 5)).toBeNull();
  });
  it('a gap that closes faster than the player can travel is a dead end', () => {
    // Left half blocked, then right half blocked 0.1 s later and the left stays blocked: no way through.
    const blocks: Block[] = [
      { x0: 0, x1: 400, t0: 1, t1: 2 },
      { x0: 380, x1: 720, t0: 1.1, t1: 2 },
    ];
    expect(firstDeadEnd(blocks, span, 0, 5)).not.toBeNull();
  });
  it('a gap reachable only with enough travel time depends on speed', () => {
    // At t=1 everything except [600,672] is blocked; at t=0.5 everything except [48,100] was blocked.
    const blocks: Block[] = [
      { x0: 100, x1: 720, t0: 0.4, t1: 0.5 },
      { x0: 0, x1: 600, t0: 0.55, t1: 1.2 },
    ];
    expect(firstDeadEnd(blocks, span, 0, 3, 520)).not.toBeNull();
    expect(firstDeadEnd(blocks, span, 0, 3, 20000)).toBeNull();
  });
});
