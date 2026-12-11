import { ESCAPE_HEADINGS, ESCAPE_HORIZON, ESCAPE_MIN_RUN, ESCAPE_PAD, ESCAPE_SPEED, HURT_R } from '../tuning.ts';

/**
 * Escape-arc validator (spec §3.11): project every threat ESCAPE_HORIZON s ahead, dilated by the hurtbox + 8 px;
 * of 16 headings, >= 3 consecutive must allow a straight run at 520 px/s for 1.0 s with no contact.
 * Puff is never assumed (R09). Pure: the World builds the threat list, the director and the escape bot call this.
 */
export type Threat =
  /** Walker: pursues the runner at `speed` after `delay` (stunned) seconds. */
  | { kind: 'seek'; x: number; y: number; r: number; speed: number; delay?: number }
  /** Straight mover (buzzer, brick, spiker, rolling shell, a Charger dash): still for `delay`, then moves for `dur`. */
  | { kind: 'line'; x: number; y: number; vx: number; vy: number; r: number; delay?: number; dur?: number }
  /** A zone that hurts between `from` and `to` seconds (landing ring, bomb blast). */
  | { kind: 'zone'; x: number; y: number; r: number; from: number; to: number };

export interface EscapeResult {
  clear: boolean[];
  /** Longest circular run of clear headings. */
  run: number;
  ok: boolean;
  /** Heading (rad) in the middle of the longest clear run (Puffo's facing if none). */
  bestAngle: number;
}

const STEPS = 30;
const STEP_DT = ESCAPE_HORIZON / STEPS;

function headingClear(px: number, py: number, a: number, threats: readonly Threat[], speed: number): boolean {
  const hx = Math.cos(a) * speed;
  const hy = Math.sin(a) * speed;
  // Seekers carry state along the run.
  const sx: number[] = [];
  const sy: number[] = [];
  for (const t of threats) {
    sx.push(t.x);
    sy.push(t.y);
  }
  for (let s = 1; s <= STEPS; s++) {
    const tau = s * STEP_DT;
    const rx = px + hx * tau;
    const ry = py + hy * tau;
    for (let i = 0; i < threats.length; i++) {
      const t = threats[i]!;
      let x: number;
      let y: number;
      if (t.kind === 'seek') {
        if (tau > (t.delay ?? 0)) {
          const dx = rx - sx[i]!;
          const dy = ry - sy[i]!;
          const d = Math.hypot(dx, dy);
          const stepLen = t.speed * STEP_DT;
          if (d > 1e-6) {
            const k = Math.min(1, stepLen / d);
            sx[i] = sx[i]! + dx * k;
            sy[i] = sy[i]! + dy * k;
          }
        }
        x = sx[i]!;
        y = sy[i]!;
      } else if (t.kind === 'line') {
        const d0 = t.delay ?? 0;
        const mv = Math.max(0, Math.min(tau - d0, t.dur ?? Infinity));
        x = t.x + t.vx * mv;
        y = t.y + t.vy * mv;
      } else {
        if (tau < t.from || tau > t.to) continue;
        x = t.x;
        y = t.y;
      }
      const rr = t.r + HURT_R + ESCAPE_PAD;
      const dx = rx - x;
      const dy = ry - y;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
  }
  return true;
}

/** Only threats that could matter within the horizon are tested. */
function relevant(px: number, py: number, threats: readonly Threat[], speed: number): Threat[] {
  const out: Threat[] = [];
  for (const t of threats) {
    const sp = t.kind === 'seek' ? t.speed : t.kind === 'line' ? Math.hypot(t.vx, t.vy) : 0;
    const reach = (speed + sp) * ESCAPE_HORIZON + t.r + HURT_R + ESCAPE_PAD;
    if (Math.hypot(t.x - px, t.y - py) <= reach) out.push(t);
  }
  return out;
}

export function escapeArc(px: number, py: number, threats: readonly Threat[], speed = ESCAPE_SPEED, facing = 0): EscapeResult {
  const n = ESCAPE_HEADINGS;
  const near = relevant(px, py, threats, speed);
  const clear: boolean[] = [];
  for (let i = 0; i < n; i++) clear.push(near.length === 0 || headingClear(px, py, (i / n) * Math.PI * 2, near, speed));
  let run = 0;
  let bestStart = -1;
  if (clear.every(Boolean)) {
    run = n;
  } else {
    for (let i = 0; i < n; i++) {
      if (!clear[i] || clear[(i + n - 1) % n]) continue;
      let k = 0;
      while (k < n && clear[(i + k) % n]) k++;
      if (k > run) {
        run = k;
        bestStart = i;
      }
    }
  }
  let bestAngle = facing;
  if (run === n) bestAngle = facing;
  else if (run > 0) bestAngle = ((bestStart + (run - 1) / 2) / n) * Math.PI * 2;
  return { clear, run, ok: run >= ESCAPE_MIN_RUN, bestAngle };
}

/**
 * Smallest clearance (px between hurtbox and threat edges) along a straight run at `speed` for `horizon` s (speed 0 =
 * stay). Bots use it to steer; negative means contact.
 */
export function pathClearance(px: number, py: number, a: number, speed: number, threats: readonly Threat[], horizon: number, steps = 16): number {
  const hx = Math.cos(a) * speed;
  const hy = Math.sin(a) * speed;
  const dt = horizon / steps;
  const sx = threats.map((t) => t.x);
  const sy = threats.map((t) => t.y);
  let min = Infinity;
  for (let s = 1; s <= steps; s++) {
    const tau = s * dt;
    const rx = px + hx * tau;
    const ry = py + hy * tau;
    for (let i = 0; i < threats.length; i++) {
      const t = threats[i]!;
      let x: number;
      let y: number;
      if (t.kind === 'seek') {
        if (tau > (t.delay ?? 0)) {
          const dx = rx - sx[i]!;
          const dy = ry - sy[i]!;
          const d = Math.hypot(dx, dy);
          if (d > 1e-6) {
            const k = Math.min(1, (t.speed * dt) / d);
            sx[i] = sx[i]! + dx * k;
            sy[i] = sy[i]! + dy * k;
          }
        }
        x = sx[i]!;
        y = sy[i]!;
      } else if (t.kind === 'line') {
        const mv = Math.max(0, Math.min(tau - (t.delay ?? 0), t.dur ?? Infinity));
        x = t.x + t.vx * mv;
        y = t.y + t.vy * mv;
      } else {
        if (tau < t.from || tau > t.to) continue;
        x = t.x;
        y = t.y;
      }
      const c = Math.hypot(rx - x, ry - y) - t.r - HURT_R;
      if (c < min) min = c;
    }
  }
  return min;
}
