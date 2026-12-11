import {
  CAM_LERP, CAM_LOOKAHEAD_MAX, CAM_LOOKAHEAD_S, LONG_SIDE, SHORT_SIDE, SPAWN_MARGIN, SPAWN_MIN_DIST,
} from '../tuning.ts';

/** The arena view (spec §3): 720 logical px on the short side; the world itself is unbounded and orientation-free. */
export type Orientation = 'portrait' | 'landscape';

export interface View {
  mode: Orientation;
  w: number;
  h: number;
}

/** Wider than 1.15 : 1 gets the landscape view. */
export function pickOrientation(viewW: number, viewH: number): Orientation {
  if (!(viewW > 0 && viewH > 0)) return 'portrait';
  return viewW / viewH >= 1.15 ? 'landscape' : 'portrait';
}

export function makeView(mode: Orientation): View {
  return mode === 'portrait' ? { mode, w: SHORT_SIDE, h: LONG_SIDE } : { mode, w: LONG_SIDE, h: SHORT_SIDE };
}

/** True when (x, y) lies inside the view centred at (cx, cy), grown by `margin` on every side. */
export function inView(v: View, cx: number, cy: number, x: number, y: number, margin = 0): boolean {
  return Math.abs(x - cx) <= v.w / 2 + margin && Math.abs(y - cy) <= v.h / 2 + margin;
}

/**
 * Spawn point along heading `a` from Puffo (px, py): on the view rectangle grown by SPAWN_MARGIN, pushed out to at
 * least SPAWN_MIN_DIST from Puffo (spec §3.5, §3.11). Always outside the view.
 */
export function edgePoint(v: View, cx: number, cy: number, px: number, py: number, a: number, extra = 0): { x: number; y: number } {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const hw = v.w / 2 + SPAWN_MARGIN + extra;
  const hh = v.h / 2 + SPAWN_MARGIN + extra;
  // Ray from Puffo to the (camera-centred) rectangle boundary: Puffo is always inside it.
  const ox = px - cx;
  const oy = py - cy;
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (hw - ox) / dx);
  if (dx < -1e-9) t = Math.min(t, (-hw - ox) / dx);
  if (dy > 1e-9) t = Math.min(t, (hh - oy) / dy);
  if (dy < -1e-9) t = Math.min(t, (-hh - oy) / dy);
  t = Math.max(t, SPAWN_MIN_DIST + extra);
  return { x: px + dx * t, y: py + dy * t };
}

/** Follow camera: locked to Puffo with a velocity look-ahead (0.25 s, max 90 px) and a 0.2/frame lerp (spec §3). */
export class Camera {
  x = 0;
  y = 0;

  snap(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  follow(px: number, py: number, vx: number, vy: number): void {
    let lx = vx * CAM_LOOKAHEAD_S;
    let ly = vy * CAM_LOOKAHEAD_S;
    const l = Math.hypot(lx, ly);
    if (l > CAM_LOOKAHEAD_MAX) {
      lx *= CAM_LOOKAHEAD_MAX / l;
      ly *= CAM_LOOKAHEAD_MAX / l;
    }
    this.x += (px + lx - this.x) * CAM_LERP;
    this.y += (py + ly - this.y) * CAM_LERP;
  }
}
