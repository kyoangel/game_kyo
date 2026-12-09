/**
 * Tap-vs-regrip classifier (pure, no Phaser). A touch is a tap only when it is released quickly AND has barely moved,
 * so a player re-gripping or dragging their thumb never fires the tap verb by accident.
 */
export interface TapOptions {
  /** A touch held this long or longer is a re-grip (ms). */
  maxMs: number;
  /** A touch that wandered this far or further from its press point is a drag (px). */
  maxTravel: number;
}

export const DEFAULT_TAP: TapOptions = { maxMs: 150, maxTravel: 10 };

export function classifyTap(durationMs: number, travelPx: number, opts: TapOptions = DEFAULT_TAP): boolean {
  return durationMs < opts.maxMs && travelPx < opts.maxTravel;
}

interface Touch {
  x0: number;
  y0: number;
  t0: number;
  travel: number;
  /** A second-touch press already fired its tap on down: its release must not fire again. */
  spent: boolean;
}

/**
 * Tracks pointers by id. `down` returns 'second' when another pointer is already held (the caller fires the tap at
 * once, a second finger is an instant tap); `up` returns true when the release completes a tap.
 */
export class TapTracker {
  private readonly touches = new Map<number, Touch>();
  private readonly opts: TapOptions;

  constructor(opts: Partial<TapOptions> = {}) {
    this.opts = { ...DEFAULT_TAP, ...opts };
  }

  /** Pointers currently held. */
  get held(): number {
    return this.touches.size;
  }

  down(id: number, x: number, y: number, tMs: number): 'primary' | 'second' {
    const second = this.touches.size > 0;
    this.touches.set(id, { x0: x, y0: y, t0: tMs, travel: 0, spent: second });
    return second ? 'second' : 'primary';
  }

  move(id: number, x: number, y: number): void {
    const t = this.touches.get(id);
    if (!t) return;
    t.travel = Math.max(t.travel, Math.hypot(x - t.x0, y - t.y0));
  }

  up(id: number, x: number, y: number, tMs: number): boolean {
    const t = this.touches.get(id);
    if (!t) return false;
    this.move(id, x, y);
    this.touches.delete(id);
    if (t.spent) return false;
    return classifyTap(tMs - t.t0, t.travel, this.opts);
  }

  cancel(id: number): void {
    this.touches.delete(id);
  }

  reset(): void {
    this.touches.clear();
  }
}
