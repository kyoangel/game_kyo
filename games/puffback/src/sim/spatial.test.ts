import { describe, expect, it } from 'vitest';
import { SpatialHash } from './spatial.ts';

describe('SpatialHash (64 px cells)', () => {
  it('finds every point within the radius and nothing far away', () => {
    const h = new SpatialHash(64);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 300; i++) pts.push([Math.sin(i * 12.9898) * 900, Math.cos(i * 78.233) * 900]);
    pts.forEach(([x, y], i) => h.insert(i, x, y));
    for (const [qx, qy, r] of [[0, 0, 100], [300, -200, 64], [-800, 500, 250]] as const) {
      const got = new Set<number>();
      h.query(qx, qy, r, (i) => got.add(i));
      pts.forEach(([x, y], i) => {
        if (Math.hypot(x - qx, y - qy) <= r) expect(got.has(i)).toBe(true);
      });
      for (const i of got) expect(Math.hypot(pts[i]![0] - qx, pts[i]![1] - qy)).toBeLessThanOrEqual((r + 64) * Math.SQRT2);
    }
  });
  it('clear() empties it and reuses buckets', () => {
    const h = new SpatialHash(64);
    h.insert(1, 10, 10);
    h.clear();
    let n = 0;
    h.query(10, 10, 50, () => n++);
    expect(n).toBe(0);
  });
});
