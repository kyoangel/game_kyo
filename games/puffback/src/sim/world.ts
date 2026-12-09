import {
  BALL_R_PER_SQRT_MASS, BAT_AIM_CLAMP_DEG, BAT_AIM_DEG_PER_VX, BAT_CONTACT_DEG, BAT_SPEED, BAT_SPEED_PER_MASS,
  BLOOM_THRESHOLDS, COMBO_DECAY, GEM_GRAVITY, GEM_MAGNET_R, GEM_MAGNET_SPEED, GEM_MAX_FALL, GEM_PICKUP_R, GEM_SIZE,
  GEM_SPRINKLE, HEARTS, HITSTOP_BASE_MS, HITSTOP_MAX_MS, HITSTOP_PER_MASS_MS, HURT_R, IFRAMES, JUNK, JUNK_HIT_SCALE,
  KEY_ACCEL_TIME, KEY_STOP_TIME, KEY_TOP_SPEED, LAUNCH_SPEED, MASS_CAP, MAX_CHUNKS, MAX_ENTITIES, ORBIT_BASE_S,
  ORBIT_MAX_S, ORBIT_PER_MASS_S, ORBIT_R, ORBIT_RAD_S, PROJECTILE_MIN_SPEED, PUFF_COOLDOWN, PUFF_RADIUS, PUFF_WINDOW,
  SHAKE_BASE, SHAKE_PER_MASS, SIM_DT, STICK_MASS_SLACK, STICK_SLOWDOWN, STUN_TIME, WRECKER_MIN_MASS,
  WRECKER_RETURN_SPEED, GRAZE_PX, type JunkKind,
} from '../tuning.ts';
import { barLength } from './beat.ts';
import { Director, piecesOf, type Arrival } from './director.ts';
import { makeField, type Field, type Orientation } from './field.ts';
import { mulberry32, type Rng } from './rng.ts';

/**
 * PUFFBACK pure simulation: fixed dt, seeded RNG, no Phaser. Scenes feed SimInput and render `ents`;
 * bots and vitest drive the same class headless.
 */
export interface WorldOptions {
  seed: number;
  mode?: Orientation;
  /** Beat-quantised rain from the Director (default true). */
  rain?: boolean;
  /** Hits are ignored (attract mode, stress mode, tests). */
  god?: boolean;
  /** Keeps the field topped up to MAX_ENTITIES junk (perf probe). Implies god. */
  stress?: boolean;
}

export interface SimInput {
  /** Absolute target for mouse-follow / relative drag; moved toward at most maxSpeed px/s (default: instant). */
  tx?: number;
  ty?: number;
  maxSpeed?: number;
  /** Keyboard axes in [-1, 1]; take priority over the target. */
  kx?: number;
  ky?: number;
  /** Edge-triggered: a tap happened since the last step. */
  puff?: boolean;
}

export type EntType = 'junk' | 'gem' | 'ball';
export type BallState = 'fly' | 'return' | 'orbit';

export interface Chunk {
  kind: JunkKind;
  ang: number;
}

export interface Ent {
  id: number;
  type: EntType;
  kind: JunkKind | 'gem';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Hit radius. */
  r: number;
  mass: number;
  stun: number;
  /** Closest hurtbox-edge distance seen while approaching (graze). */
  nearMin: number;
  grazed: boolean;
  /** Beat-grid arrival time (scheduled junk only). */
  arriveAt?: number;
  /** Shadow lead time (s). */
  shadow: number;
  /** Gems: true = falls with the rain (no gravity). */
  rain: boolean;
  ballState: BallState;
  launched: boolean;
  orbitLeft: number;
  orbitAng: number;
  chunks: Chunk[];
  /** Spin for rendering. */
  spin: number;
  dead: boolean;
}

export type SimEventType =
  | 'puff' | 'whiff' | 'bat' | 'stick' | 'bounce' | 'shatter' | 'wrecker' | 'launch' | 'burst' | 'gem' | 'graze'
  | 'hit' | 'death' | 'bloomUp' | 'bloomDown';

export interface SimEvent {
  type: SimEventType;
  t: number;
  x: number;
  y: number;
  mass?: number;
  kind?: JunkKind | 'gem';
  n?: number;
  level?: number;
  /** 0..1, 1 = closest graze. */
  close?: number;
  hitstopMs?: number;
  shake?: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kvx: number;
  kvy: number;
  hearts: number;
  iframes: number;
  /** Puff window left (s). */
  puffT: number;
  cooldown: number;
  /** A ball was batted during the current window. */
  puffHit: boolean;
}

export interface WorldStats {
  puffs: number;
  bats: number;
  sticks: number;
  wreckers: number;
  launches: number;
  gems: number;
  grazes: number;
  hits: number;
  maxCombo: number;
}

export function bloomLevel(combo: number): number {
  let lvl = 0;
  for (let i = 0; i < BLOOM_THRESHOLDS.length; i++) if (combo >= BLOOM_THRESHOLDS[i]!) lvl = i;
  return lvl;
}

const DEG = Math.PI / 180;

export class World {
  readonly field: Field;
  readonly opts: WorldOptions;
  readonly director: Director;
  readonly player: Player;
  readonly ents: Ent[] = [];
  readonly stats: WorldStats = { puffs: 0, bats: 0, sticks: 0, wreckers: 0, launches: 0, gems: 0, grazes: 0, hits: 0, maxCombo: 0 };
  t = 0;
  combo = 0;
  comboIdle = 0;
  bloom = 0;
  bloomVis = 0;
  dead = false;
  deathT = 0;
  private readonly rng: Rng;
  private events: SimEvent[] = [];
  private pending: Arrival[] = [];
  private nextId = 1;
  /** Hits are ignored (attract, stress, tests). */
  god: boolean;

  constructor(opts: WorldOptions) {
    this.opts = opts;
    this.field = makeField(opts.mode ?? 'portrait');
    this.director = new Director(opts.seed, this.field);
    this.rng = mulberry32(opts.seed * 7919 + 13);
    this.god = !!(opts.god || opts.stress);
    this.player = {
      x: this.field.w / 2, y: this.field.restY, vx: 0, vy: 0, kvx: 0, kvy: 0,
      hearts: HEARTS, iframes: 0, puffT: 0, cooldown: 0, puffHit: false,
    };
  }

  // ---------------------------------------------------------------- spawning

  private alloc(type: EntType, kind: JunkKind | 'gem', x: number, y: number, vx: number, vy: number, r: number): Ent | undefined {
    if (this.ents.length >= MAX_ENTITIES) return undefined;
    const e: Ent = {
      id: this.nextId++, type, kind, x, y, vx, vy, r, mass: 0, stun: 0, nearMin: Infinity, grazed: false,
      shadow: 0, rain: false, ballState: 'fly', launched: false, orbitLeft: 0, orbitAng: 0, chunks: [], spin: 0, dead: false,
    };
    this.ents.push(e);
    return e;
  }

  spawnJunk(kind: JunkKind, x: number, y: number, vy: number, arriveAt?: number): Ent | undefined {
    const spec = JUNK[kind];
    const e = this.alloc('junk', kind, x, y, 0, vy, (spec.size * JUNK_HIT_SCALE) / 2);
    if (!e) return undefined;
    e.mass = spec.mass;
    e.shadow = spec.shadow;
    e.arriveAt = arriveAt;
    e.spin = (this.rng() - 0.5) * 2;
    return e;
  }

  spawnGem(x: number, y: number, vx: number, vy: number, rain = false): Ent | undefined {
    const e = this.alloc('gem', 'gem', x, y, vx, vy, GEM_SIZE / 2);
    if (e) e.rain = rain;
    return e;
  }

  /** Turns junk into a friendly projectile (bat, tests). */
  makeBall(e: Ent, vx: number, vy: number): void {
    e.type = 'ball';
    e.vx = vx;
    e.vy = vy;
    e.ballState = 'fly';
    e.launched = false;
    e.stun = 0;
    if (e.chunks.length === 0) e.chunks.push({ kind: e.kind as JunkKind, ang: 0 });
    e.r = Math.max(e.r, BALL_R_PER_SQRT_MASS * Math.sqrt(e.mass));
  }

  /** Spawned before this step's move, so the position is set for t - dt: the move lands it exactly on schedule. */
  private spawnArrival(a: Arrival, dt: number): void {
    const y = this.field.bandTop - a.speed * (a.t - (this.t - dt));
    if (a.kind === 'gems') {
      for (let i = 0; i < GEM_SPRINKLE; i++) this.spawnGem(a.x, y - i * 44, 0, a.speed, true);
      return;
    }
    for (const p of piecesOf(a)) this.spawnJunk(p.kind, a.x + p.dx, y, a.speed, a.t);
  }

  private burstGems(x: number, y: number, n: number): void {
    const cx = Math.min(this.field.w - 20, Math.max(20, x));
    const cy = Math.max(30, Math.min(this.field.h - 30, y));
    for (let i = 0; i < n; i++) {
      this.spawnGem(cx, cy, (this.rng() - 0.5) * 440, -100 - this.rng() * 260);
    }
  }

  // ---------------------------------------------------------------- events / state

  private emit(e: Omit<SimEvent, 't'>): void {
    this.events.push({ ...e, t: this.t });
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private bumpCombo(): void {
    this.combo++;
    this.comboIdle = 0;
    if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
  }

  get wrecker(): Ent | undefined {
    return this.ents.find((e) => e.type === 'ball' && !e.launched && (e.ballState === 'orbit' || e.ballState === 'return'));
  }

  /** Compact state for determinism checks and the e2e hook. */
  snapshot(): Record<string, unknown> {
    return {
      t: Math.round(this.t * 1000) / 1000,
      px: Math.round(this.player.x * 100) / 100,
      py: Math.round(this.player.y * 100) / 100,
      hearts: this.player.hearts,
      combo: this.combo,
      bloom: this.bloom,
      ents: this.ents.length,
      stats: { ...this.stats },
      dead: this.dead,
    };
  }

  // ---------------------------------------------------------------- step

  step(input: SimInput, dt = SIM_DT): void {
    if (this.dead) {
      this.t += dt;
      return;
    }
    this.t += dt;
    if (this.opts.rain !== false) {
      const added = this.director.scheduleUntil(this.t + 4);
      if (added.length > 0) {
        this.pending.push(...added);
        this.pending.sort((a, b) => a.spawnT - b.spawnT);
      }
      while (this.pending.length > 0 && this.pending[0]!.spawnT <= this.t) this.spawnArrival(this.pending.shift()!, dt);
    }
    if (this.opts.stress) this.topUpStress();

    this.movePlayer(input, dt);
    this.handlePuff(input);
    this.moveEnts(dt);
    this.ballCollisions();
    this.batInWindow();
    this.playerCollisions();
    this.cleanup();
    this.updateCombo(dt);
  }

  private topUpStress(): void {
    const f = this.field;
    while (this.ents.length < MAX_ENTITIES) {
      const kind: JunkKind = this.rng() < 0.15 ? 'crate' : 'pebble';
      this.spawnJunk(kind, 30 + this.rng() * (f.w - 60), -60 + this.rng() * f.h * 0.7, 180 + this.rng() * 260);
    }
  }

  private movePlayer(inp: SimInput, dt: number): void {
    const p = this.player;
    const f = this.field;
    const x0 = p.x;
    const y0 = p.y;
    const kx = inp.kx ?? 0;
    const ky = inp.ky ?? 0;
    const keyMode = kx !== 0 || ky !== 0 || (inp.tx === undefined && (p.kvx !== 0 || p.kvy !== 0));
    if (keyMode) {
      const axis = (v: number, k: number): number => {
        if (k !== 0) {
          const want = k * KEY_TOP_SPEED;
          const a = (KEY_TOP_SPEED / KEY_ACCEL_TIME) * dt;
          return Math.abs(want - v) <= a ? want : v + Math.sign(want - v) * a;
        }
        const d = (KEY_TOP_SPEED / KEY_STOP_TIME) * dt;
        return Math.abs(v) <= d ? 0 : v - Math.sign(v) * d;
      };
      p.kvx = axis(p.kvx, kx);
      p.kvy = axis(p.kvy, ky);
      p.x += p.kvx * dt;
      p.y += p.kvy * dt;
    } else if (inp.tx !== undefined || inp.ty !== undefined) {
      p.kvx = 0;
      p.kvy = 0;
      const dx = (inp.tx ?? p.x) - p.x;
      const dy = (inp.ty ?? p.y) - p.y;
      const d = Math.hypot(dx, dy);
      const max = (inp.maxSpeed ?? Infinity) * dt;
      const k = d <= max || d === 0 ? 1 : max / d;
      p.x += dx * k;
      p.y += dy * k;
    }
    p.x = Math.min(f.playerSpan.xMax, Math.max(f.playerSpan.xMin, p.x));
    p.y = Math.min(f.maxY, Math.max(f.minY, p.y));
    if (keyMode) {
      if (p.x !== x0 + p.kvx * dt) p.kvx = 0;
      if (p.y !== y0 + p.kvy * dt) p.kvy = 0;
    }
    p.vx = (p.x - x0) / dt;
    p.vy = (p.y - y0) / dt;
    if (p.iframes > 0) p.iframes = Math.max(0, p.iframes - dt);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.puffT > 0) {
      p.puffT = Math.max(0, p.puffT - dt);
      if (p.puffT === 0 && !p.puffHit) this.emit({ type: 'whiff', x: p.x, y: p.y });
    }
  }

  /** Aim rule (spec §3.2): straight up + vx x 0.02 deg (clamped +/-25) + contact offset (+/-10). */
  private aim(contactDx: number): number {
    const p = this.player;
    const tilt = Math.max(-BAT_AIM_CLAMP_DEG, Math.min(BAT_AIM_CLAMP_DEG, p.vx * BAT_AIM_DEG_PER_VX));
    const contact = Math.max(-1, Math.min(1, contactDx / PUFF_RADIUS)) * BAT_CONTACT_DEG;
    return -Math.PI / 2 + (tilt + contact) * DEG;
  }

  private handlePuff(inp: SimInput): void {
    const p = this.player;
    if (!inp.puff || p.cooldown > 0) return;
    p.puffT = PUFF_WINDOW;
    p.cooldown = PUFF_COOLDOWN;
    p.puffHit = false;
    this.stats.puffs++;
    this.emit({ type: 'puff', x: p.x, y: p.y });
    const w = this.wrecker;
    if (w) {
      const a = this.aim(0);
      w.ballState = 'fly';
      w.launched = true;
      w.vx = Math.cos(a) * LAUNCH_SPEED;
      w.vy = Math.sin(a) * LAUNCH_SPEED;
      p.puffHit = true;
      this.stats.launches++;
      this.emit({ type: 'launch', x: w.x, y: w.y, mass: w.mass, shake: 0.35, hitstopMs: 40 });
    }
  }

  private moveEnts(dt: number): void {
    const p = this.player;
    for (const e of this.ents) {
      if (e.type === 'junk') {
        if (e.stun > 0) {
          e.stun = Math.max(0, e.stun - dt);
          e.vx *= 0.9;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else if (e.type === 'gem') {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < GEM_MAGNET_R && d > 0) {
          e.x += (dx / d) * Math.min(d, GEM_MAGNET_SPEED * dt);
          e.y += (dy / d) * Math.min(d, GEM_MAGNET_SPEED * dt);
          continue;
        }
        if (!e.rain) {
          e.vy = Math.min(GEM_MAX_FALL, e.vy + GEM_GRAVITY * dt);
          e.vx *= 0.98;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else {
        this.moveBall(e, dt);
      }
    }
  }

  private moveBall(b: Ent, dt: number): void {
    const p = this.player;
    const f = this.field;
    b.spin += dt * 6;
    if (b.ballState === 'fly') {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const out = b.y < -b.r || b.x < -b.r || b.x > f.w + b.r || b.y > f.h + b.r;
      const slow = Math.hypot(b.vx, b.vy) < PROJECTILE_MIN_SPEED;
      if (!out && !slow) return;
      if (!b.launched && b.mass >= WRECKER_MIN_MASS && !this.wrecker) {
        b.ballState = 'return';
        b.x = Math.min(f.w - b.r, Math.max(b.r, b.x));
        b.y = Math.max(-b.r, b.y);
        this.stats.wreckers++;
        this.emit({ type: 'wrecker', x: b.x, y: b.y, mass: b.mass });
        return;
      }
      this.burst(b);
    } else if (b.ballState === 'return') {
      const tx = p.x + Math.cos(b.orbitAng) * ORBIT_R;
      const ty = p.y + Math.sin(b.orbitAng) * ORBIT_R;
      const dx = tx - b.x;
      const dy = ty - b.y;
      const d = Math.hypot(dx, dy);
      const step = WRECKER_RETURN_SPEED * dt;
      if (d <= step) {
        b.ballState = 'orbit';
        b.orbitLeft = Math.min(ORBIT_MAX_S, ORBIT_BASE_S + ORBIT_PER_MASS_S * b.mass);
        b.x = tx;
        b.y = ty;
      } else {
        b.vx = (dx / d) * WRECKER_RETURN_SPEED;
        b.vy = (dy / d) * WRECKER_RETURN_SPEED;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        // Arrive from above: aim at the top of the circle.
        b.orbitAng = -Math.PI / 2;
      }
    } else {
      b.orbitAng += ORBIT_RAD_S * dt;
      b.orbitLeft -= dt;
      const nx = p.x + Math.cos(b.orbitAng) * ORBIT_R;
      const ny = p.y + Math.sin(b.orbitAng) * ORBIT_R;
      b.vx = (nx - b.x) / dt;
      b.vy = (ny - b.y) / dt;
      b.x = nx;
      b.y = ny;
      if (b.orbitLeft <= 0) this.burst(b);
    }
  }

  private burst(b: Ent): void {
    b.dead = true;
    const n = b.mass * 2;
    this.emit({ type: 'burst', x: b.x, y: b.y, mass: b.mass, n });
    this.burstGems(b.x, b.y, n);
  }

  private shatter(j: Ent, gems: boolean): void {
    j.dead = true;
    this.emit({ type: 'shatter', x: j.x, y: j.y, kind: j.kind, mass: j.mass });
    if (gems) this.burstGems(j.x, j.y, JUNK[j.kind as JunkKind].gems);
  }

  private ballCollisions(): void {
    for (const b of this.ents) {
      if (b.type !== 'ball' || b.dead) continue;
      for (const j of this.ents) {
        if (j.type !== 'junk' || j.dead) continue;
        const dx = j.x - b.x;
        const dy = j.y - b.y;
        const rr = b.r + j.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        const orbiting = b.ballState !== 'fly';
        if (b.mass >= MASS_CAP) {
          this.shatter(j, true);
          continue;
        }
        if (j.mass <= b.mass + STICK_MASS_SLACK) {
          j.dead = true;
          b.mass = Math.min(MASS_CAP, b.mass + j.mass);
          b.r = Math.max(b.r, BALL_R_PER_SQRT_MASS * Math.sqrt(b.mass));
          if (b.chunks.length < MAX_CHUNKS) b.chunks.push({ kind: j.kind as JunkKind, ang: Math.atan2(dy, dx) - b.spin });
          if (b.ballState === 'fly') {
            b.vx *= STICK_SLOWDOWN;
            b.vy *= STICK_SLOWDOWN;
          }
          this.stats.sticks++;
          this.bumpCombo();
          this.emit({ type: 'stick', x: j.x, y: j.y, kind: j.kind, mass: b.mass });
          this.burstGems(j.x, j.y, JUNK[j.kind as JunkKind].gems);
        } else if (orbiting) {
          this.shatter(j, true);
        } else {
          // Heavier junk: both bounce, the junk is knocked aside and stunned.
          const d = Math.hypot(dx, dy) || 1;
          j.vx = (dx / d) * 320;
          j.stun = STUN_TIME;
          const vn = (b.vx * dx + b.vy * dy) / d;
          b.vx = (b.vx - 2 * vn * (dx / d)) * 0.5;
          b.vy = (b.vy - 2 * vn * (dy / d)) * 0.5;
          b.x -= (dx / d) * 4;
          b.y -= (dy / d) * 4;
          this.emit({ type: 'bounce', x: (j.x + b.x) / 2, y: (j.y + b.y) / 2, kind: j.kind, mass: j.mass });
        }
      }
    }
  }

  private batInWindow(): void {
    const p = this.player;
    if (p.puffT <= 0) return;
    for (const j of this.ents) {
      if (j.type !== 'junk' || j.dead) continue;
      const d = Math.hypot(j.x - p.x, j.y - p.y);
      if (d - j.r >= PUFF_RADIUS) continue;
      const a = this.aim(j.x - p.x);
      const speed = BAT_SPEED + BAT_SPEED_PER_MASS * j.mass;
      this.makeBall(j, Math.cos(a) * speed, Math.sin(a) * speed);
      p.puffHit = true;
      this.stats.bats++;
      this.bumpCombo();
      this.emit({
        type: 'bat', x: j.x, y: j.y, kind: j.kind, mass: j.mass,
        hitstopMs: Math.min(HITSTOP_MAX_MS, HITSTOP_BASE_MS + HITSTOP_PER_MASS_MS * j.mass),
        shake: SHAKE_BASE + SHAKE_PER_MASS * j.mass,
      });
    }
  }

  private playerCollisions(): void {
    const p = this.player;
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.type === 'gem') {
        if (Math.hypot(e.x - p.x, e.y - p.y) < GEM_PICKUP_R) {
          e.dead = true;
          this.stats.gems++;
          this.emit({ type: 'gem', x: e.x, y: e.y, n: this.stats.gems });
        }
        continue;
      }
      if (e.type !== 'junk') continue;
      const edge = Math.hypot(e.x - p.x, e.y - p.y) - (HURT_R + e.r);
      if (edge < 0) {
        if (p.iframes > 0 || this.god) continue;
        this.takeHit(e);
        continue;
      }
      if (edge < e.nearMin) e.nearMin = edge;
      if (!e.grazed && e.nearMin < GRAZE_PX && e.y > p.y + HURT_R + e.r) {
        e.grazed = true;
        this.stats.grazes++;
        this.bumpCombo();
        this.emit({ type: 'graze', x: (e.x + p.x) / 2, y: p.y, close: 1 - Math.max(0, e.nearMin) / GRAZE_PX });
      }
    }
  }

  private takeHit(j: Ent): void {
    const p = this.player;
    j.dead = true;
    p.hearts--;
    p.iframes = IFRAMES;
    this.stats.hits++;
    const lvl = bloomLevel(this.combo);
    this.combo = BLOOM_THRESHOLDS[Math.max(0, lvl - 1)]!;
    this.comboIdle = 0;
    this.emit({ type: 'hit', x: p.x, y: p.y, kind: j.kind, hitstopMs: 70, shake: 0.5 });
    if (p.hearts <= 0) {
      this.dead = true;
      this.deathT = this.t;
      this.emit({ type: 'death', x: p.x, y: p.y });
    }
  }

  private cleanup(): void {
    const f = this.field;
    let w = 0;
    for (let i = 0; i < this.ents.length; i++) {
      const e = this.ents[i]!;
      if (!e.dead && e.type !== 'ball' && (e.y - e.r > f.h + 20 || e.x < -200 || e.x > f.w + 200)) e.dead = true;
      if (!e.dead) this.ents[w++] = e;
    }
    this.ents.length = w;
  }

  private updateCombo(dt: number): void {
    this.comboIdle += dt;
    if (this.combo > 0 && this.comboIdle > COMBO_DECAY) this.combo = 0;
    const lvl = bloomLevel(this.combo);
    if (lvl !== this.bloom) {
      this.emit({ type: lvl > this.bloom ? 'bloomUp' : 'bloomDown', x: this.player.x, y: this.player.y, level: lvl });
      this.bloom = lvl;
    }
    const rate = dt / barLength(this.t);
    if (this.bloomVis < this.bloom) this.bloomVis = Math.min(this.bloom, this.bloomVis + rate);
    else if (this.bloomVis > this.bloom) this.bloomVis = Math.max(this.bloom, this.bloomVis - rate);
  }
}
