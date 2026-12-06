import { describe, expect, it } from 'vitest';
import { BOLT_H, BOLT_W, DRIFT_AMP, applyStageClouds, hashRoll } from './stageClouds.ts';
import type { Spawn } from './waves.ts';

const mk = (n: number, t0: number): Spawn[] =>
  Array.from({ length: n }, (_, i) => ({ at: t0 + i * 0.37, x: 200 + (i % 5) * 80, w: 100, h: 40, speedMul: 1 }));

describe('hashRoll', () => {
  it('is deterministic, in [0, 1) and well spread', () => {
    expect(hashRoll(12345, 1)).toBe(hashRoll(12345, 1));
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const r = hashRoll(i * 37, 1);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      sum += r;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });
});

describe('applyStageClouds', () => {
  it('does nothing with zero shares or on a wall', () => {
    const src = mk(100, 5);
    expect(applyStageClouds(src, false, { drift: 0, bolt: 0 })).toEqual(src);
    expect(applyStageClouds(src, true, { drift: 0.5, bolt: 0.5 })).toEqual(src);
  });
  it('never adds or removes spawns and keeps their times', () => {
    const src = mk(300, 60);
    const out = applyStageClouds(src, false, { drift: 0.25, bolt: 0.12 });
    expect(out).toHaveLength(src.length);
    expect(out.map((s) => s.at)).toEqual(src.map((s) => s.at));
  });
  it('drift share is bounded and every drift is within the fixed amplitude and phase range', () => {
    const out = applyStageClouds(mk(400, 60), false, { drift: 0.25, bolt: 0 });
    const d = out.filter((s) => s.drift);
    expect(d.length).toBeGreaterThan(60);
    expect(d.length).toBeLessThan(140);
    expect(out.some((s) => s.bolt)).toBe(false);
    for (const s of d) {
      expect(s.drift!.amp).toBe(DRIFT_AMP);
      expect(s.drift!.phase).toBeGreaterThanOrEqual(0);
      expect(s.drift!.phase).toBeLessThan(Math.PI * 2);
    }
  });
  it('bolts are narrow tall columns, never wider than the cloud they replace, and never drift', () => {
    const src = mk(400, 150);
    const out = applyStageClouds(src, false, { drift: 0.25, bolt: 0.12 });
    const bolts = out.filter((s) => s.bolt);
    expect(bolts.length).toBeGreaterThan(20);
    out.forEach((s, i) => { if (s.bolt) { expect(s.w).toBe(BOLT_W); expect(s.h).toBe(BOLT_H); expect(s.w).toBeLessThanOrEqual(src[i]!.w); expect(s.drift).toBeUndefined(); } });
  });
  it('does not mutate its input and is deterministic', () => {
    const src = mk(50, 70);
    const copy = JSON.parse(JSON.stringify(src));
    const a = applyStageClouds(src, false, { drift: 0.3, bolt: 0.1 });
    expect(src).toEqual(copy);
    expect(applyStageClouds(src, false, { drift: 0.3, bolt: 0.1 })).toEqual(a);
  });
});
