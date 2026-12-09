import { describe, expect, it } from 'vitest';
import { fallSpeed, makeField, pickOrientation } from './field.ts';

describe('field', () => {
  it('portrait is 720x1280 with 7 lanes and the band in the bottom 40 %', () => {
    const f = makeField('portrait');
    expect([f.w, f.h, f.lanes]).toEqual([720, 1280, 7]);
    expect(f.bandTop).toBeCloseTo(768);
    expect(f.laneX(0)).toBeCloseTo(720 / 14);
    expect(f.laneX(6)).toBeCloseTo(720 - 720 / 14);
  });
  it('landscape is 1280x720 with 11 lanes', () => {
    const f = makeField('landscape');
    expect([f.w, f.h, f.lanes]).toEqual([1280, 720, 11]);
    expect(f.bandTop).toBeCloseTo(432);
  });
  it('fall time in seconds is the same in both orientations', () => {
    for (const mode of ['portrait', 'landscape'] as const) {
      const f = makeField(mode);
      const v = fallSpeed(f, 1.9);
      expect((f.bandTop - f.spawnY) / v).toBeCloseTo(1.9);
    }
  });
  it('picks landscape for wide viewports', () => {
    expect(pickOrientation(1920, 1080)).toBe('landscape');
    expect(pickOrientation(360, 640)).toBe('portrait');
    expect(pickOrientation(800, 800)).toBe('portrait');
  });
});
