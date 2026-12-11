import { ENEMY, HURT_R, POINTER_DEAD, POINTER_RANGE, POINTER_SPEED, SIM_DT } from '../tuning.ts';
import { pathClearance, type Threat } from './fairness.ts';
import { mulberry32, type Rng } from './rng.ts';
import type { Orientation } from './view.ts';
import { World, type Ent, type SimInput, type WorldStats } from './world.ts';

/**
 * Headless bots (audio off) for the G1 gate (spec §8): novice, good (puffs), no-puff (the same player, never puffs)
 * and escape (puff disabled, steers into the widest escape arc: the fairness check). They read only the World and
 * steer through the pointer joystick, like a mouse player.
 */
export interface BotProfile {
  name: string;
  /** Top speed (px/s) through the pointer joystick (<= 560). */
  speed: number;
  /** Seconds between re-plans (reaction time). */
  reaction: number;
  /** Heading noise (rad) per plan. */
  noise: number;
  /** Look-ahead (s). */
  horizon: number;
  /** Extra clearance wanted (px). */
  margin: number;
  puff: 'never' | 'smart' | 'mash';
  /** 0..1: chance a planned puff is actually pressed in time (human imprecision). */
  accuracy: number;
  /** Goes after batable enemies (keeps them near the puff radius). */
  hunt: boolean;
  escape?: boolean;
  /** Tunnel vision: only threats this close are seen (novice). */
  vision?: number;
  /** Attention: only the nearest N seen threats are tracked. */
  attention: number;
  /** Chance a plan ignores threats (looks at the target, not the horde). */
  lapse: number;
}

export const BOTS: Record<'novice' | 'good' | 'nopuff' | 'escape', BotProfile> = {
  novice: { name: 'novice', speed: 380, reaction: 0.36, noise: 0.6, horizon: 0.5, margin: 2, puff: 'mash', accuracy: 0.5, hunt: false, vision: 380, attention: 5, lapse: 0.12 },
  // good and nopuff are the same human-like player (0.2 s reaction, 520 px/s) except for the puff.
  good: { name: 'good', speed: 520, reaction: 0.2, noise: 0.18, horizon: 0.8, margin: 14, puff: 'smart', accuracy: 0.75, hunt: true, attention: 10, lapse: 0.1 },
  nopuff: { name: 'nopuff', speed: 520, reaction: 0.2, noise: 0.18, horizon: 0.8, margin: 14, puff: 'never', accuracy: 0.75, hunt: false, attention: 10, lapse: 0.1 },
  // Fairness probe (§3.11): the no-puff planner with perfect attention, no lapses, fast replans.
  escape: { name: 'escape', speed: 520, reaction: 0.1, noise: 0, horizon: 1.0, margin: 14, puff: 'never', accuracy: 1, hunt: false, attention: 999, lapse: 0 },
};

const HEADINGS = 16;

export class Bot {
  readonly profile: BotProfile;
  private readonly rng: Rng;
  private nextPlan = 0;
  private heading = 0;
  private go = 0;
  private puffAt = -1;
  /** After a missed press the bot cannot react again for a reaction time. */
  private blindUntil = 0;

  constructor(profile: BotProfile, seed: number) {
    this.profile = profile;
    this.rng = mulberry32(seed * 31 + 7);
  }

  private plan(w: World): void {
    const p = w.player;
    const pr = this.profile;
    if (pr.escape) {
      const esc = w.escape();
      this.heading = esc.bestAngle;
      this.go = esc.run === 16 ? 0 : 1;
      return;
    }
    // A human sees the view (plus a margin) and the edge chevrons of telegraphed threats, nothing else.
    const threats: Threat[] = [];
    const v = w.view;
    for (const t of w.threats()) {
      const seen = pr.vision
        ? Math.hypot(t.x - p.x, t.y - p.y) < pr.vision
        : Math.abs(t.x - w.camera.x) < v.w / 2 + 40 && Math.abs(t.y - w.camera.y) < v.h / 2 + 40;
      if (seen || (t.kind !== 'seek' && Math.hypot(t.x - p.x, t.y - p.y) < 900)) threats.push(t);
    }
    threats.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    if (threats.length > pr.attention) threats.length = pr.attention;
    if (this.rng() < pr.lapse) threats.length = 0;
    // Targets: gems, pods, and (hunting) the nearest batable group.
    let best = -Infinity;
    let bestH = this.heading;
    let bestGo = 1;
    const ready = p.cooldown <= 0.25 && pr.puff !== 'never';
    const huntT = pr.hunt && ready ? this.huntTarget(w) : undefined;
    for (let i = 0; i <= HEADINGS; i++) {
      const stay = i === HEADINGS;
      const a = stay ? 0 : (i / HEADINGS) * Math.PI * 2;
      const sp = stay ? 0 : pr.speed;
      const clr = pathClearance(p.x, p.y, a, sp, threats, pr.horizon, 12);
      let score = 0;
      if (clr < pr.margin) score -= 600 + (pr.margin - clr) * 8;
      else score -= 220 / (clr + 30);
      // Look where the heading ends.
      const ex = p.x + Math.cos(a) * sp * 0.5;
      const ey = p.y + Math.sin(a) * sp * 0.5;
      for (const e of w.ents) {
        if (e.dead) continue;
        if (e.type === 'gem') score += (Math.min(e.value, 20) * 3) / (60 + Math.hypot(e.x - ex, e.y - ey));
        else if (e.type === 'pod' && e.burstAt === 0) score += 900 / (60 + Math.hypot(e.x - ex, e.y - ey));
      }
      if (huntT) {
        const d = Math.hypot(huntT.x - ex, huntT.y - ey);
        score += 26 - Math.abs(d - w.puffRadius * 0.7) * 0.08;
      }
      if (stay) score += 2;
      if (score > best) {
        best = score;
        bestH = a;
        bestGo = stay ? 0 : 1;
      }
    }
    this.heading = bestH + (this.rng() - 0.5) * 2 * pr.noise;
    this.go = bestGo;
  }

  private huntTarget(w: World): Ent | undefined {
    const p = w.player;
    let best: Ent | undefined;
    let bs = -Infinity;
    for (const e of w.ents) {
      if (e.type !== 'enemy' || e.dead || ENEMY[e.kind].bat !== 'yes') continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > 520) continue;
      const s = e.mass * 40 - d * 0.4;
      if (s > bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }

  private wantsPuff(w: World): boolean {
    const p = w.player;
    const pr = this.profile;
    if (p.cooldown > 0 || p.puffT > 0 || pr.puff === 'never') return false;
    const R = w.puffRadius;
    let inRange = 0;
    let danger = false;
    for (const e of w.ents) {
      if (e.type !== 'enemy' || e.dead) continue;
      const spec = ENEMY[e.kind];
      if (spec.harmless && pr.puff !== 'mash') {
        if (Math.hypot(e.x - p.x, e.y - p.y) - e.r < R - 10) inRange++;
        continue;
      }
      // Anticipate: where the gap will be ~0.15 s from now (closing speed), like a player timing the tap.
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const closing = ((e.vx + e.kbx - p.vx) * dx + (e.vy + e.kby - p.vy) * dy) / d;
      const edge = Math.min(d - e.r, d - e.r + closing * 0.15);
      const batable = spec.bat === 'yes' || (spec.bat === 'dizzy' && e.state === 'dizzy');
      if (edge < R - 10 && batable) inRange++;
      if (edge < HURT_R + 26 && spec.knock) danger = true;
    }
    if (pr.puff === 'mash') {
      if (inRange > 0 || danger) return this.rng() < 0.08;
      return this.rng() < 0.004;
    }
    const wr = w.wrecker;
    if (wr && wr.ballState === 'orbit') {
      if (wr.orbitLeft < 0.7) return true;
      let ahead = 0;
      for (const e of w.ents) if (e.type === 'enemy' && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 520) ahead++;
      if (ahead >= 7) return true;
    }
    return inRange > 0 || danger;
  }

  input(w: World): SimInput {
    const pr = this.profile;
    if (w.t >= this.nextPlan) {
      this.plan(w);
      this.nextPlan = w.t + pr.reaction * (0.8 + this.rng() * 0.4);
    }
    let puff = false;
    if (this.puffAt >= 0 && w.t >= this.puffAt) {
      puff = true;
      this.puffAt = -1;
    } else if (this.puffAt < 0 && w.t >= this.blindUntil && this.wantsPuff(w)) {
      if (this.rng() >= pr.accuracy) this.blindUntil = w.t + pr.reaction;
      else {
        // A human presses a little late: 40-110 ms after seeing it (novice later).
        this.puffAt = w.t + (pr.puff === 'mash' ? 0.12 : 0.04) + this.rng() * 0.07;
      }
    }
    let sp = pr.speed;
    if (pr.hunt) {
      // Ease in near enemies: a player slows down to time the tap instead of ramming the target.
      let nd = Infinity;
      for (const e of w.ents) if (e.type === 'enemy' && !e.dead) nd = Math.min(nd, Math.hypot(e.x - w.player.x, e.y - w.player.y) - e.r);
      if (nd < 190) sp = Math.min(sp, 300);
    }
    const k = this.go ? sp / POINTER_SPEED : 0;
    const off = this.go ? POINTER_DEAD + k * POINTER_RANGE : 0;
    return { mx: Math.cos(this.heading) * off, my: Math.sin(this.heading) * off, puff };
  }
}

export interface BotRun {
  bot: string;
  seed: number;
  survival: number;
  puffs: number;
  puffsPerMin: number;
  stats: WorldStats;
  /** Kills in the first 300 s (identity comparison at equal time). */
  kills300: number;
  pickups300: number;
  /** Max enemies on screen by 4:00. */
  onScreen240: number;
  /** Chains of >= 10 kills by 3:00. */
  chains180: number;
  bloomShare: number[];
  firstPodT: number;
  podTimes: number[];
}

export function runBot(profile: BotProfile, seed: number, opts: { maxT?: number; mode?: Orientation; god?: boolean } = {}): BotRun {
  const maxT = opts.maxT ?? 600;
  const w = new World({ seed, mode: opts.mode ?? 'portrait', god: opts.god });
  const bot = new Bot(profile, seed);
  const steps = Math.round(maxT / SIM_DT);
  let kills300 = 0;
  let pickups300 = 0;
  let onScreen240 = 0;
  const bloomT = [0, 0, 0, 0, 0];
  const podTimes: number[] = [];
  for (let i = 0; i < steps && !w.dead; i++) {
    w.step(bot.input(w));
    for (const e of w.drainEvents()) if (e.type === 'podDrop') podTimes.push(e.t);
    bloomT[w.bloom]! += SIM_DT;
    if (w.t <= 300) {
      kills300 = w.stats.kills;
      pickups300 = w.stats.pickups;
    }
    if (w.t <= 240) onScreen240 = w.stats.maxOnScreen;
  }
  const survival = w.dead ? w.deathT : maxT;
  const total = bloomT.reduce((a, b) => a + b, 0) || 1;
  return {
    bot: profile.name, seed, survival, puffs: w.stats.puffs, puffsPerMin: w.stats.puffs / (survival / 60), stats: { ...w.stats },
    kills300, pickups300, onScreen240, chains180: w.stats.chain10.filter((t) => t <= 180).length,
    bloomShare: bloomT.map((b) => b / total), firstPodT: podTimes[0] ?? -1, podTimes,
  };
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
