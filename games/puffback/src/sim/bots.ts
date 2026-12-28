import { ENEMY, POINTER_DEAD, POINTER_RANGE, POINTER_SPEED, SIM_DT } from '../tuning.ts';
import { pathClearance, type Threat } from './fairness.ts';
import { mulberry32, type Rng } from './rng.ts';
import type { Orientation } from './view.ts';
import { World, type Ent, type SimInput, type WorldStats } from './world.ts';

/**
 * Headless bots (audio off) for the gates (spec §8). G1.5: Puffo auto-puffs, so a bot only moves (and may press the
 * optional LAUNCH). novice (slow, tunnel vision, never launches), good (hunts batables into its front arc, launches
 * into crowds), still (never moves: the identity check) and escape (auto-puff off, steers into the widest escape arc:
 * the R09 fairness probe). They read only the World and steer through the pointer joystick, like a mouse player.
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
  /** The optional LAUNCH button: never (orbit-end auto-throw only) or into crowds. */
  launch: 'never' | 'smart';
  /** Goes after batable enemies (steers them into the front arc). */
  hunt: boolean;
  escape?: boolean;
  /** Never moves (identity check: standing still kills nothing and dies fast). */
  still?: boolean;
  /** Tunnel vision: only threats this close are seen (novice). */
  vision?: number;
  /** Attention: only the nearest N seen threats are tracked. */
  attention: number;
  /** Chance a plan ignores threats (looks at the target, not the horde). */
  lapse: number;
}

export const BOTS: Record<'novice' | 'good' | 'still' | 'escape', BotProfile> = {
  novice: { name: 'novice', speed: 380, reaction: 0.36, noise: 0.6, horizon: 0.5, margin: 2, launch: 'never', hunt: false, vision: 380, attention: 5, lapse: 0.12 },
  good: { name: 'good', speed: 520, reaction: 0.2, noise: 0.18, horizon: 0.8, margin: 14, launch: 'smart', hunt: true, attention: 10, lapse: 0.1 },
  still: { name: 'still', speed: 0, reaction: 1, noise: 0, horizon: 0, margin: 0, launch: 'never', hunt: false, attention: 0, lapse: 0, still: true },
  // Fairness probe (§3.11): perfect attention, no lapses, fast replans, auto-puff off (puff is never required).
  escape: { name: 'escape', speed: 520, reaction: 0.1, noise: 0, horizon: 1.0, margin: 14, launch: 'never', hunt: false, attention: 999, lapse: 0, escape: true },
};

const HEADINGS = 16;

export class Bot {
  readonly profile: BotProfile;
  private readonly rng: Rng;
  private nextPlan = 0;
  private heading = 0;
  private go = 0;
  private goSpeed = 0;
  /** Fairness scripts set this during a god-mode warm-up (cheap planner). */
  warmup = false;
  private launchAt = -1;

  constructor(profile: BotProfile, seed: number) {
    this.profile = profile;
    this.rng = mulberry32(seed * 31 + 7);
  }

  private plan(w: World): void {
    const p = w.player;
    const pr = this.profile;
    if (pr.escape) {
      if (this.warmup) {
        // God-mode warm-up (late fairness windows): the cheap arc-steering is enough to shape the horde.
        const esc = w.escape();
        this.heading = esc.bestAngle;
        this.go = esc.run === 16 ? 0 : 1;
        this.goSpeed = this.profile.speed;
        return;
      }
      this.planEscape(w);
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
    const ready = p.cooldown <= 0.25;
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
        const boss = w.boss && !w.boss.done && w.boss.state !== 'enter' ? w.boss.ent : undefined;
        if (boss && ENEMY[huntT.kind].harmless) {
          // Boss ammo (G2): come at the crate from the far side so the bat sends it at the boss.
          const ux = huntT.x - boss.x;
          const uy = huntT.y - boss.y;
          const ul = Math.hypot(ux, uy) || 1;
          const behind = Math.acos(Math.max(-1, Math.min(1, ((p.x - huntT.x) * ux + (p.y - huntT.y) * uy) / (ul * (Math.hypot(p.x - huntT.x, p.y - huntT.y) || 1)))));
          const ax = behind < 0.8 ? huntT.x : huntT.x + (ux / ul) * w.puffRadius * 1.1;
          const ay = behind < 0.8 ? huntT.y : huntT.y + (uy / ul) * w.puffRadius * 1.1;
          score += 34 - Math.hypot(ax - ex, ay - ey) * 0.09;
        } else {
          const d = Math.hypot(huntT.x - ex, huntT.y - ey);
          score += 26 - Math.abs(d - w.puffRadius * 0.7) * 0.08;
        }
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

  /**
   * Fairness probe (§3.11): a perfect dodger that never puffs. Every 0.1 s it tries 32 headings at full and half speed
   * (and staying put) and takes the path with the most clearance from every projected threat over the next 1.0 s,
   * preferring headings that lead away from the crowd. Dying means no straight path stayed clear: an unfair moment.
   */
  private planEscape(w: World): void {
    const p = w.player;
    const threats = w.threats();
    let cx = 0;
    let cy = 0;
    let n = 0;
    for (const t of threats) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d > 900) continue;
      const k = 1 / (1 + d / 200);
      cx += (t.x - p.x) * k;
      cy += (t.y - p.y) * k;
      n += k;
    }
    const away = n > 0 ? Math.atan2(-cy, -cx) : this.heading;
    let best = -Infinity;
    let bestH = this.heading;
    let bestGo = 0;
    for (let i = 0; i <= 64; i++) {
      const stay = i === 64;
      const a = ((i % 32) / 32) * Math.PI * 2;
      const sp = stay ? 0 : i < 32 ? this.profile.speed : this.profile.speed * 0.5;
      const clr = pathClearance(p.x, p.y, a, sp, threats, 1.0, 20);
      const score = Math.min(clr, 160) + (stay ? 0 : Math.cos(a - away) * 12 + Math.cos(a - this.heading) * 4);
      if (score > best) {
        best = score;
        bestH = a;
        bestGo = stay ? 0 : sp;
      }
    }
    this.heading = bestH;
    this.go = bestGo > 0 ? 1 : 0;
    this.goSpeed = bestGo;
  }

  private huntTarget(w: World): Ent | undefined {
    const p = w.player;
    let best: Ent | undefined;
    let bs = -Infinity;
    const bossOn = !!w.boss && !w.boss.done;
    for (const e of w.ents) {
      if (e.type !== 'enemy' || e.dead || ENEMY[e.kind].bat !== 'yes') continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > 520) continue;
      const s = e.mass * 40 - d * 0.4 + (bossOn && ENEMY[e.kind].harmless ? 120 : 0);
      if (s > bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }

  /** LAUNCH into a crowd ahead (the orbit-end auto-throw covers the rest). */
  private wantsLaunch(w: World): boolean {
    const wr = w.wrecker;
    if (this.profile.launch === 'never' || !wr || wr.ballState !== 'orbit') return false;
    const p = w.player;
    const b = w.boss;
    if (b && !b.done && b.state !== 'enter') {
      // A boss: launch when heading at it (the belly-lid window most of all).
      const toB = Math.atan2(b.ent.y - p.y, b.ent.x - p.x);
      let da = Math.abs(toB - Math.atan2(p.vy, p.vx));
      if (da > Math.PI) da = Math.PI * 2 - da;
      const d = Math.hypot(b.ent.x - p.x, b.ent.y - p.y);
      if (Math.hypot(p.vx, p.vy) > 150 && da < 0.35 && d < 800) return true;
      return false;
    }
    let ahead = 0;
    for (const e of w.ents) if (e.type === 'enemy' && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 520) ahead++;
    return ahead >= 7;
  }

  input(w: World): SimInput {
    const pr = this.profile;
    if (pr.still) return {};
    if (w.t >= this.nextPlan) {
      this.plan(w);
      this.nextPlan = w.t + pr.reaction * (0.8 + this.rng() * 0.4);
      // A human presses LAUNCH a beat after seeing the crowd.
      if (this.launchAt < 0 && this.wantsLaunch(w)) this.launchAt = w.t + 0.1 + this.rng() * 0.15;
    }
    let launch = false;
    if (this.launchAt >= 0 && w.t >= this.launchAt) {
      launch = true;
      this.launchAt = -1;
    }
    let sp = pr.escape ? this.goSpeed : pr.speed;
    if (pr.hunt) {
      // Ease in near enemies: a player slows down near the horde instead of ramming it (still fast enough to bat).
      let nd = Infinity;
      for (const e of w.ents) if (e.type === 'enemy' && !e.dead) nd = Math.min(nd, Math.hypot(e.x - w.player.x, e.y - w.player.y) - e.r);
      if (nd < 190) sp = Math.min(sp, 300);
    }
    const k = this.go ? sp / POINTER_SPEED : 0;
    const off = this.go ? POINTER_DEAD + k * POINTER_RANGE : 0;
    return { mx: Math.cos(this.heading) * off, my: Math.sin(this.heading) * off, launch };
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
  firstWreckerT: number | undefined;
  firstThrowT: number | undefined;
  hits60: number;
  podTimes: number[];
  /** What hit Puffo (enemy kind, or 'blast'). */
  hitKinds: Record<string, number>;
  /** G2 boss: entered? result, time to kill (s, -1), alive 15 s after its entry (entry survival). */
  boss: { entered: boolean; result: 'killed' | 'fled' | 'none' | 'died'; ttk: number; survivedEntry: boolean };
}

export function runBot(profile: BotProfile, seed: number, opts: { maxT?: number; mode?: Orientation; god?: boolean; lesson?: boolean } = {}): BotRun {
  const maxT = opts.maxT ?? 600;
  const w = new World({ seed, mode: opts.mode ?? 'portrait', god: opts.god, lesson: opts.lesson, autoPuff: !profile.escape });
  const bot = new Bot(profile, seed);
  const steps = Math.round(maxT / SIM_DT);
  let kills300 = 0;
  let pickups300 = 0;
  let onScreen240 = 0;
  const bloomT = [0, 0, 0, 0, 0];
  const podTimes: number[] = [];
  const hitKinds: Record<string, number> = {};
  let firstWreckerT: number | undefined;
  let firstThrowT: number | undefined;
  let hits60 = 0;
  for (let i = 0; i < steps && !w.dead; i++) {
    w.step(bot.input(w));
    for (const e of w.drainEvents()) {
      if (e.type === 'podDrop') podTimes.push(e.t);
      else if (e.type === 'wrecker') firstWreckerT ??= e.t;
      else if (e.type === 'launch') firstThrowT ??= e.t;
      else if (e.type === 'hit') {
        hitKinds[e.kind ?? 'blast'] = (hitKinds[e.kind ?? 'blast'] ?? 0) + 1;
        if (e.t < 60) hits60++;
      }
    }
    bloomT[w.bloom]! += SIM_DT;
    if (w.t <= 300) {
      kills300 = w.stats.kills;
      pickups300 = w.stats.pickups;
    }
    if (w.t <= 240) onScreen240 = w.stats.maxOnScreen;
  }
  const survival = w.dead ? w.deathT : maxT;
  const total = bloomT.reduce((a, b) => a + b, 0) || 1;
  const b = w.boss;
  const boss: BotRun['boss'] = {
    entered: !!b,
    result: !b ? 'none' : b.result === 'killed' ? 'killed' : b.result === 'fled' ? 'fled' : w.dead ? 'died' : 'none',
    ttk: w.stats.bossTTK,
    survivedEntry: !!b && survival >= b.t0 + 15,
  };
  return {
    bot: profile.name, seed, survival, puffs: w.stats.puffs, puffsPerMin: w.stats.puffs / (survival / 60), stats: { ...w.stats },
    kills300, pickups300, onScreen240, chains180: w.stats.chain10.filter((t) => t <= 180).length,
    bloomShare: bloomT.map((x) => x / total), firstPodT: podTimes[0] ?? -1, firstWreckerT, firstThrowT, hits60, podTimes, hitKinds, boss,
  };
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
