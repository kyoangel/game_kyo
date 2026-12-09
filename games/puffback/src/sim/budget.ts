import { MAX_PARTICLES } from '../tuning.ts';

/** Particles allowed for a burst given those alive (spec §6.1: live particles <= 250). */
export function particleGrant(alive: number, want: number, cap = MAX_PARTICLES): number {
  return Math.max(0, Math.min(want, cap - alive));
}

/** Pure live-particle ledger: the scene asks before each burst and emits only what is granted. */
export class ParticleBudget {
  private readonly batches: Array<{ n: number; until: number }> = [];
  peak = 0;
  private readonly cap: number;

  constructor(cap = MAX_PARTICLES) {
    this.cap = cap;
  }

  live(nowMs: number): number {
    let n = 0;
    for (let i = this.batches.length - 1; i >= 0; i--) {
      if (this.batches[i]!.until <= nowMs) this.batches.splice(i, 1);
      else n += this.batches[i]!.n;
    }
    return n;
  }

  request(want: number, lifespanMs: number, nowMs: number): number {
    const n = particleGrant(this.live(nowMs), want, this.cap);
    if (n > 0) this.batches.push({ n, until: nowMs + lifespanMs });
    this.peak = Math.max(this.peak, this.live(nowMs));
    return n;
  }
}
