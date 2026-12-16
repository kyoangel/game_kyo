import { TUNING } from './tuning.ts';

interface Point { x: number; y: number }
type Corner = [x: number, y: number, radius: number];

export const WHEELHOUSE = { x: -67, y: -52, width: 28, height: 16 };
export const FUNNEL = { x: -59.5, y: -61, width: 13, height: 14 };

function roundedPolygon(corners: Corner[]): Point[] {
  const points: Point[] = [];
  for (const [i, [x, y, radius]] of corners.entries()) {
    if (!radius) {
      points.push({ x, y });
      continue;
    }
    const [ax, ay] = corners[(i + corners.length - 1) % corners.length]!;
    const [bx, by] = corners[(i + 1) % corners.length]!;
    const before = Math.hypot(ax - x, ay - y);
    const after = Math.hypot(bx - x, by - y);
    const start = Math.min(radius / before, 0.5);
    const end = Math.min(radius / after, 0.5);
    for (let sample = 0; sample <= 8; sample++) {
      const t = sample / 8;
      points.push({
        x: x + (1 - t) ** 2 * (ax - x) * start + t ** 2 * (bx - x) * end,
        y: y + (1 - t) ** 2 * (ay - y) * start + t ** 2 * (by - y) * end,
      });
    }
  }
  return points;
}

interface Hull { rim: Point[]; fill: Point[]; ring: Point[] }

const hulls = new Map<number, Hull>();

export function ferryGeometry(width: number): Hull {
  const cached = hulls.get(width);
  if (cached) return cached;
  const hw = width / 2;
  const rim = roundedPolygon([
    [-hw, -41, 6], [36, -41, 30], [hw, -50, 3], [hw - 3, 12, 16],
    [hw - 20, 42, 12], [-hw + 9, 42, 12], [-hw, 12, 14],
  ]);
  const fill = roundedPolygon([
    [-hw + 4, -37, 4], [36, -37, 30], [hw - 4.5, -44, 2], [hw - 7, 12, 15],
    [hw - 22, 37, 10], [-hw + 12, 37, 10], [-hw + 4, 12, 13],
  ]);
  // The rim alone, as one keyhole outline: while fading, ink must not show through the route colour.
  const ring = [...rim, rim[0]!, fill[0]!, ...fill.slice(1).reverse(), fill[0]!];
  const hull = { rim, fill, ring };
  hulls.set(width, hull);
  return hull;
}

export function departurePose(age: number, portrait: boolean) {
  const progress = age / TUNING.departureFeedbackMs;
  return {
    x: progress * (portrait ? 12 : 50),
    y: progress * (portrait ? 42 : 14),
    alpha: Math.min(1, 2 * (1 - progress)),
  };
}

/** How far the result label may follow the hull before it would cover the ferry on the right. */
export function resultOffset(hullX: number, labelWidth: number, dockWidth: number, spacing: number): number {
  return Math.max(0, Math.min(hullX, spacing - dockWidth / 2 - labelWidth / 2 - 4));
}
