import { describe, expect, it } from 'vitest';
import {
  BOSSES, FENCE_DT, FENCE_ROWS, FENCE_STEP, FENCE_W, PINCER_DT, bossLength, patternFor, phaseIndexAt, planPattern,
} from './bossScript.ts';
import { PLAYER_HITBOX_W } from './waves.ts';
import { mulberry32 } from './rng.ts';

const W = 720;

describe('boss definitions', () => {
  it('every boss has exactly 3 phases with positive lengths and at least one pattern', () => {
    for (const b of Object.values(BOSSES)) {
      expect(b.phases).toHaveLength(3);
      for (const p of b.phases) {
        expect(p.len).toBeGreaterThan(0);
        expect(p.patterns.length).toBeGreaterThan(0);
        expect(p.rest).toBeLessThan(p.len / 2);
      }
    }
  });
  it('lengths: Stormling 30 s, Gloom Whale 36 s, Thunder Titan 45 s', () => {
    expect([BOSSES.stormling, BOSSES.gloomWhale, BOSSES.thunderTitan].map(bossLength)).toEqual([30, 36, 45]);
  });
  it('the first boss is the gentlest', () => {
    expect(BOSSES.stormling.speedMul).toBeLessThanOrEqual(BOSSES.gloomWhale.speedMul);
  });
  it('phase 1 of the first boss has no rest and no walls (it recombines the ramp: rain and stairs)', () => {
    const p = BOSSES.stormling.phases[0];
    expect(p.rest).toBe(0);
    expect(p.patterns.every((id) => id === 'rain' || id === 'stairs')).toBe(true);
  });
});

describe('phaseIndexAt / patternFor', () => {
  const b = BOSSES.stormling;
  it('maps boss time to the phase and stays on the last phase past the end', () => {
    expect([0, 9.99, 10, 19.99, 20, 29.99, 30, 99].map((t) => phaseIndexAt(b, t))).toEqual([0, 0, 1, 1, 2, 2, 2, 2]);
  });
  it('cycles the pattern list by step', () => {
    expect([0, 1, 2, 3].map((i) => patternFor(b, 0, i))).toEqual(['rain', 'stairs', 'rain', 'rain']);
  });
});

describe('planPattern', () => {
  it('pincer: two walls PINCER_DT apart, flagged wall, gap carried to the next pattern', () => {
    const p = planPattern('pincer', 100, mulberry32(5), W, undefined, 1);
    expect(p.wall).toBe(true);
    const times = [...new Set(p.spawns.map((s) => s.at))].sort((a, c) => a - c);
    expect(times).toEqual([0, PINCER_DT]);
    expect(p.gapX).toBeDefined();
    expect(p.duration).toBeCloseTo(PINCER_DT + 1.6, 9);
  });
  it('fence: FENCE_ROWS rows of narrow bolts, every lane stays at least 2.2 hit boxes wide', () => {
    const p = planPattern('fence', 100, mulberry32(1), W, undefined, 1);
    expect(p.wall).toBe(false);
    expect(p.spawns.every((s) => s.bolt === true && s.w === FENCE_W)).toBe(true);
    const rows = new Map<number, number[]>();
    for (const s of p.spawns) rows.set(s.at, [...(rows.get(s.at) ?? []), s.x].sort((a, c) => a - c));
    expect([...rows.keys()].sort((a, c) => a - c)).toEqual(Array.from({ length: FENCE_ROWS }, (_, i) => i * FENCE_DT));
    for (const xs of rows.values()) {
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]! - FENCE_W).toBeGreaterThanOrEqual(2.2 * PLAYER_HITBOX_W);
      expect(xs[0]! - FENCE_W / 2).toBeGreaterThan(0);
      expect(xs[xs.length - 1]! + FENCE_W / 2).toBeLessThan(W);
    }
    expect(FENCE_STEP - FENCE_W).toBeGreaterThanOrEqual(2.2 * PLAYER_HITBOX_W);
  });
  it('wall and the wave kinds delegate to the existing generators', () => {
    expect(planPattern('wall', 100, mulberry32(2), W, undefined, 1).wall).toBe(true);
    for (const id of ['rain', 'rainHeavy', 'stairs', 'zigzag'] as const) {
      const p = planPattern(id, 100, mulberry32(2), W, undefined, 1);
      expect(p.wall, id).toBe(false);
      expect(p.spawns.length, id).toBeGreaterThan(0);
    }
  });
  it('is deterministic for the same seed', () => {
    expect(planPattern('pincer', 100, mulberry32(9), W, 300, 1)).toEqual(planPattern('pincer', 100, mulberry32(9), W, 300, 1));
  });
});
