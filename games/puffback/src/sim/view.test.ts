import { describe, expect, it } from 'vitest';
import { CAM_LOOKAHEAD_MAX, SPAWN_MARGIN, SPAWN_MIN_DIST } from '../tuning.ts';
import { Camera, edgePoint, inView, makeView, pickOrientation } from './view.ts';

describe('view', () => {
  it('picks landscape for wide viewports and portrait otherwise', () => {
    expect(pickOrientation(1920, 1080)).toBe('landscape');
    expect(pickOrientation(800, 450)).toBe('landscape');
    expect(pickOrientation(720, 1280)).toBe('portrait');
    expect(pickOrientation(0, 0)).toBe('portrait');
  });
  it('is 720 logical px on the short side in both orientations', () => {
    expect(makeView('portrait')).toMatchObject({ w: 720, h: 1280 });
    expect(makeView('landscape')).toMatchObject({ w: 1280, h: 720 });
  });
});

describe('camera', () => {
  it('locks to Puffo with a capped look-ahead and a 0.2 lerp', () => {
    const c = new Camera();
    c.snap(100, 200);
    expect(c.x).toBe(100);
    for (let i = 0; i < 200; i++) c.follow(100, 200, 2000, 0);
    expect(c.x - 100).toBeCloseTo(CAM_LOOKAHEAD_MAX, 3);
    c.snap(0, 0);
    c.follow(0, 0, 200, 0);
    // target look-ahead 0.25 * 200 = 50 px, first step covers 20 %
    expect(c.x).toBeCloseTo(10, 5);
  });
});

describe('edgePoint', () => {
  const v = makeView('portrait');
  it('lands outside the view (margin) and >= 400 px from Puffo for every heading and look-ahead', () => {
    for (const [cx, cy] of [[0, 0], [90, 0], [0, -90], [-64, 64]] as const) {
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        const p = edgePoint(v, cx, cy, 0, 0, a);
        expect(inView(v, cx, cy, p.x, p.y, SPAWN_MARGIN - 0.01)).toBe(false);
        expect(Math.hypot(p.x, p.y)).toBeGreaterThanOrEqual(SPAWN_MIN_DIST - 1e-6);
      }
    }
  });
  it('inView with a margin grows the rectangle', () => {
    expect(inView(v, 0, 0, 360, 0, 0)).toBe(true);
    expect(inView(v, 0, 0, 361, 0, 0)).toBe(false);
    expect(inView(v, 0, 0, 400, 0, 50)).toBe(true);
  });
});
