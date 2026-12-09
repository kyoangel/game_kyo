import { HURT_R, PUFF_RADIUS, PUFF_WINDOW, SIM_DT } from '../tuning.ts';
import { mulberry32, type Rng } from './rng.ts';
import { World, type SimInput, type WorldStats } from './world.ts';
import type { Orientation } from './field.ts';

/**
 * Headless bots (audio off) for the G0 gate: novice, good-with-puff, no-puff. They read only the World,
 * pick the safest reachable x on Puffo's row, and (by profile) puff at junk inside the radius.
 */
export interface BotProfile {
  name: string;
  /** Max steering speed (px/s), like a thumb drag. */
  speed: number;
  /** Seconds between re-plans (reaction time). */
  reaction: number;
  /** Aim error (px) added to each plan. */
  noise: number;
  /** Look-ahead (s). */
  horizon: number;
  /** Extra clearance (px). */
  margin: number;
  puff: 'never' | 'smart' | 'mash';
}

export const BOTS: Record<'novice' | 'good' | 'nopuff', BotProfile> = {
  novice: { name: 'novice', speed: 420, reaction: 0.3, noise: 30, horizon: 0.75, margin: 2, puff: 'mash' },
  // good and nopuff are the same human-like player (180 ms reaction, 600 px/s thumb) except for the puff.
  good: { name: 'good', speed: 600, reaction: 0.18, noise: 16, horizon: 0.85, margin: 10, puff: 'smart' },
  nopuff: { name: 'nopuff', speed: 600, reaction: 0.18, noise: 16, horizon: 0.85, margin: 10, puff: 'never' },
};

const CANDIDATES = 25;

interface Threat {
  x: number;
  reach: number;
  ta: number;
  tb: number;
  handled: boolean;
}

export class Bot {
  readonly profile: BotProfile;
  private readonly rng: Rng;
  private nextPlan = 0;
  private target = 0;

  constructor(profile: BotProfile, seed: number) {
    this.profile = profile;
    this.rng = mulberry32(seed * 31 + 7);
  }

  private threats(w: World): Threat[] {
    const p = w.player;
    const out: Threat[] = [];
    for (const j of w.ents) {
      if (j.type !== 'junk' || j.vy <= 0) continue;
      const reachY = j.r + HURT_R;
      const ta = (p.y - reachY - j.y) / j.vy;
      const tb = (p.y + reachY - j.y) / j.vy;
      if (tb < 0 || ta > this.profile.horizon) continue;
      out.push({ x: j.x, reach: j.r + HURT_R + this.profile.margin, ta: Math.max(0, ta), tb, handled: false });
    }
    if (this.profile.puff === 'smart') {
      // Junk that will enter the puff radius while the puff is ready can be faced instead of dodged: the bot plans
      // one puff per cooldown window and marks the threats inside that window as handled.
      const enter = (th: Threat): number => Math.max(0, th.ta - (PUFF_RADIUS - HURT_R) / 500);
      const sorted = out.slice().sort((a, b) => enter(a) - enter(b));
      let ready = p.cooldown;
      let windowEnd = -1;
      for (const th of sorted) {
        const te = enter(th);
        if (te <= windowEnd) th.handled = true;
        else if (te >= ready) {
          windowEnd = te + PUFF_WINDOW * 0.6;
          ready = te + 1.2;
          th.handled = true;
        }
      }
    }
    return out;
  }

  private plan(w: World): void {
    const p = w.player;
    const span = w.field.playerSpan;
    const threats = this.threats(w).filter((t) => !t.handled);
    const s = this.profile.speed;
    let best = p.x;
    let bestCost = Infinity;
    for (let i = 0; i < CANDIDATES; i++) {
      const c = span.xMin + ((span.xMax - span.xMin) * i) / (CANDIDATES - 1);
      const dist = Math.abs(c - p.x);
      const dir = Math.sign(c - p.x);
      const xAt = (tau: number): number => p.x + dir * Math.min(dist, s * tau);
      let cost = dist * 0.002 + Math.abs(c - w.field.w / 2) * 0.0005;
      for (const th of threats) {
        const a = xAt(th.ta);
        const b = xAt(th.tb);
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        if (hi >= th.x - th.reach && lo <= th.x + th.reach) cost += 1000 / (th.ta + 0.2);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
    }
    this.target = best + (this.rng() - 0.5) * 2 * this.profile.noise;
  }

  private wantsPuff(w: World): boolean {
    const p = w.player;
    if (p.cooldown > 0 || this.profile.puff === 'never') return false;
    const wreck = w.wrecker;
    if (wreck && wreck.ballState === 'orbit') {
      if (this.profile.puff === 'smart') {
        const above = w.ents.filter((e) => e.type === 'junk' && Math.abs(e.x - p.x) < 160 && e.y < p.y).length;
        if (above >= 3 || wreck.orbitLeft < 0.6) return true;
      }
    }
    for (const j of w.ents) {
      if (j.type !== 'junk') continue;
      const d = Math.hypot(j.x - p.x, j.y - p.y) - j.r;
      if (d < PUFF_RADIUS - 6 && j.y < p.y + 20) {
        if (this.profile.puff === 'smart') return true;
        return this.rng() < 0.12;
      }
    }
    return false;
  }

  input(w: World): SimInput {
    if (w.t >= this.nextPlan) {
      this.plan(w);
      this.nextPlan = w.t + this.profile.reaction;
    }
    return { tx: this.target, ty: w.field.restY, maxSpeed: this.profile.speed, puff: this.wantsPuff(w) };
  }
}

export interface BotRun {
  bot: string;
  seed: number;
  survival: number;
  puffs: number;
  puffsPerMin: number;
  stats: WorldStats;
}

export function runBot(profile: BotProfile, seed: number, opts: { maxT?: number; mode?: Orientation } = {}): BotRun {
  const maxT = opts.maxT ?? 900;
  const w = new World({ seed, mode: opts.mode ?? 'portrait' });
  const bot = new Bot(profile, seed);
  const steps = Math.round(maxT / SIM_DT);
  for (let i = 0; i < steps && !w.dead; i++) {
    w.step(bot.input(w));
    w.drainEvents();
  }
  const survival = w.dead ? w.deathT : maxT;
  return { bot: profile.name, seed, survival, puffs: w.stats.puffs, puffsPerMin: w.stats.puffs / (survival / 60), stats: { ...w.stats } };
}

export function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
