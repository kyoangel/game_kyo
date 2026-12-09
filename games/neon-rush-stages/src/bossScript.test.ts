import { describe, expect, it } from 'vitest';
import {
  BOSSES, FENCE_DT, FENCE_ROWS, FENCE_STEP, FENCE_W, PINCER_DT, planPattern,
} from './bossScript.ts';
import { PLAYER_HITBOX_W } from './waves.ts';
import { mulberry32 } from './rng.ts';

const W = 720;

describe('bosses', () => {
  it('every boss id maps to its own definition', () => {
    for (const [id, b] of Object.entries(BOSSES)) expect(b.id).toBe(id);
    expect(Object.keys(BOSSES).sort()).toEqual(['gloomWhale', 'stormling', 'thunderTitan']);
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
