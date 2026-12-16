import { describe, expect, it } from 'vitest';
import { departurePose, ferryGeometry, FUNNEL, resultOffset, WHEELHOUSE } from './ferryGeometry.ts';
import { dockLayoutMetrics } from './input.ts';
import { TUNING } from './tuning.ts';

const duration = TUNING.departureFeedbackMs;
const layouts = [dockLayoutMetrics(540, 840), dockLayoutMetrics(960, 540)];

describe('ferry geometry', () => {
  it('keeps the wheelhouse and funnel clear of the two-lane gangway', () => {
    for (const { dockWidth } of layouts) {
      expect(WHEELHOUSE).toEqual({ x: -67, y: -52, width: 28, height: 16 });
      expect(FUNNEL).toEqual({ x: -59.5, y: -61, width: 13, height: 14 });
      for (const part of [WHEELHOUSE, FUNNEL]) {
        expect(part.x).toBeGreaterThanOrEqual(-dockWidth / 2);
        expect(part.x + part.width).toBeLessThan(-36);
      }
    }
  });

  it('keeps the fading rim off the route colour, so the hull never turns muddy', () => {
    const area = (points: { x: number; y: number }[]) => Math.abs(points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length]!;
      return sum + p.x * q.y - q.x * p.y;
    }, 0)) / 2;
    for (const { dockWidth } of layouts) {
      const { rim, fill, ring } = ferryGeometry(dockWidth);
      expect(area(ring)).toBeCloseTo(area(rim) - area(fill), 5);
    }
  });

  it('clears every neighbouring hull and the panel throughout the solid exit', () => {
    for (const { portrait, dockWidth, docks, fleetY, tapBottom } of layouts) {
      const { rim } = ferryGeometry(dockWidth);
      const left = Math.min(...rim.map(({ x }) => x));
      const right = Math.max(...rim.map(({ x }) => x));
      const bottom = Math.max(...rim.map(({ y }) => y));
      for (const [dock, center] of docks.entries()) {
        // The path is linear, so its endpoints bound the entire solid phase.
        for (const age of [0, duration / 2]) {
          const pose = departurePose(age, portrait);
          expect(fleetY + pose.y + bottom).toBeLessThan(tapBottom - 1.5);
          for (const [neighbour, other] of docks.entries()) {
            if (neighbour > dock) expect(center + pose.x + right).toBeLessThan(other + left);
            if (neighbour < dock) expect(center + pose.x + left).toBeGreaterThan(other + right);
          }
        }
      }
    }
  });

  it('moves right on all docks and fades only in the second half', () => {
    for (const { portrait } of layouts) {
      const pose = (fraction: number) => departurePose(fraction * duration, portrait);
      expect(pose(0.5)).toEqual({ x: portrait ? 6 : 25, y: portrait ? 21 : 7, alpha: 1 });
      expect(pose(0.75).alpha).toBe(0.5);
      expect(pose(1)).toEqual({ x: portrait ? 12 : 50, y: portrait ? 42 : 14, alpha: 0 });
    }
  });

  it('keeps a wide result label off the neighbouring ferry while it follows the hull', () => {
    for (const { portrait, dockWidth, spacing } of layouts) {
      for (const labelWidth of [60, 170]) {
        for (const age of [0, duration / 2, duration]) {
          const { x } = departurePose(age, portrait);
          const offset = resultOffset(x, labelWidth, dockWidth, spacing);
          expect(offset).toBeLessThanOrEqual(x);
          expect(offset + labelWidth / 2).toBeLessThan(spacing - dockWidth / 2);
        }
      }
    }
  });
});
