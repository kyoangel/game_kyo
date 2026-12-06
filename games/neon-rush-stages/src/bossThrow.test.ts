import { describe, expect, it } from 'vitest';
import { entranceY, leanOffset, lurkAlpha, lurkPeek, lurkScale, nextCue, releasePulse, trailProgress, type CueOut } from './bossThrow.ts';

describe('leanOffset', () => {
  it('leans toward the target, never past maxLean', () => {
    expect(leanOffset(360, 360, 70)).toBe(0);
    expect(leanOffset(360, 460, 70)).toBeGreaterThan(0);
    expect(leanOffset(360, 460, 70)).toBeLessThanOrEqual(70);
    expect(leanOffset(360, 0, 70)).toBe(-70);
    expect(leanOffset(360, 720, 70)).toBe(70);
  });
  it('keeps the whole body on screen when bounds are given', () => {
    const b = { halfW: 210, fieldW: 720 };
    expect(leanOffset(360, 720, 200, b)).toBe(150);
    expect(leanOffset(360, 0, 200, b)).toBe(-150);
  });
});

describe('trailProgress', () => {
  it('is 0 before launch, 1 at spawn, and stays in [0,1]', () => {
    expect(trailProgress(0, 2, 0.35)).toBe(0);
    expect(trailProgress(2 - 0.35, 2, 0.35)).toBe(0);
    expect(trailProgress(2 - 0.175, 2, 0.35)).toBeCloseTo(0.5, 5);
    expect(trailProgress(2, 2, 0.35)).toBe(1);
    expect(trailProgress(9, 2, 0.35)).toBe(1);
  });
  it('is monotonic', () => {
    let prev = -1;
    for (let t = 1; t <= 3; t += 0.01) {
      const v = trailProgress(t, 2, 0.35);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});

describe('lurk', () => {
  it('is invisible in the first 3 s of a stage', () => {
    for (const p of [0, 0.5, 1]) {
      expect(lurkAlpha(p, 0)).toBe(0);
      expect(lurkAlpha(p, 2.99)).toBe(0);
      expect(lurkScale(p, 2.99)).toBe(0);
      expect(lurkPeek(p, 2.99)).toBe(0);
    }
  });
  it('grows monotonically with the ramp fill and with time', () => {
    for (const fn of [lurkAlpha, lurkScale, lurkPeek]) {
      let prev = -1;
      for (let p = 0; p <= 1.0001; p += 0.05) {
        const v = fn(p, 30);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
      expect(fn(0.5, 3.5)).toBeLessThanOrEqual(fn(0.5, 10));
      expect(fn(1, 30)).toBeGreaterThan(0);
    }
  });
  it('stays dim and modest', () => {
    expect(lurkAlpha(1, 60)).toBeLessThanOrEqual(0.7);
    expect(lurkPeek(1, 60)).toBeLessThanOrEqual(90);
  });
});

describe('nextCue', () => {
  const out: CueOut = { at: 0, x: 0 };
  it('finds nothing when no spawn is within the lead', () => {
    expect(nextCue([{ at: 5, x: 100, w: 50 }], 1, 0.35, out)).toBe(false);
    expect(nextCue([], 1, 0.35, out)).toBe(false);
  });
  it('picks the soonest wave and its block nearest the wave centre (one cue per wave)', () => {
    const wall = [
      { at: 2, x: 100, w: 120 },
      { at: 2, x: 300, w: 120 },
      { at: 2.01, x: 620, w: 120 },
      { at: 4, x: 360, w: 80 },
    ];
    expect(nextCue(wall, 1.8, 0.35, out)).toBe(true);
    expect(out.at).toBe(2);
    // extent 40..680 -> centre 360; nearest block centre is x=300
    expect(out.x).toBe(300);
  });
  it('ignores spawns that already happened', () => {
    expect(nextCue([{ at: 1, x: 100, w: 50 }], 1.5, 0.35, out)).toBe(false);
  });
});

describe('releasePulse', () => {
  it('is identity at rest and settles', () => {
    const a = releasePulse(5);
    expect(a.sx).toBe(1);
    expect(a.sy).toBe(1);
    expect(a.dy).toBe(0);
  });
  it('squashes (sy<1, sx>1) shortly after release', () => {
    const a = releasePulse(0.06);
    expect(a.sy).toBeLessThan(1);
    expect(a.sx).toBeGreaterThan(1);
  });
});

describe('entranceY', () => {
  it('goes from the start to the rest height and stays there', () => {
    expect(entranceY(0, 0.9, -200, 150)).toBe(-200);
    expect(entranceY(0.9, 0.9, -200, 150)).toBe(150);
    expect(entranceY(5, 0.9, -200, 150)).toBe(150);
  });
});
