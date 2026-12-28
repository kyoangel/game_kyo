import {
  GUARD_WHILE_MOVING, AUTO_BAT_ARC_DEG, AUTO_FRONT_DEG, AUTO_GUARD_GAP, AUTO_GUARD_T, AUTO_MOVE_MIN, AUTO_THROW, EARLY_RAMP_S,
  EARLY_SPEED_MUL, FLEE_DESPAWN, FLEE_SPEED, HEAL_XP, HEAL_XP_GROWTH, NEAR_R, SHOVE_PX, SPIKER_LIFE, SWARM_LIFE, AMMO_RUSH_SPEED, AMMO_RUSH_STOP, BALL_HIT_COOLDOWN, BALL_R_PER_SQRT_MASS, BAT_AIM_BEND_DEG, BAT_AIM_CONE_DEG,
  BAT_AIM_RANGE, BAT_INHERIT, BAT_SPEED, BAT_SPEED_PER_MASS, BATTED_BOMB_RADIUS, BEETLE_FUSE, BEETLE_FUSE_RANGE,
  BLOOM_THRESHOLDS, BOMB_DMG, BOMB_RADIUS, BOOMERANG_BONUS_S, BRUTE_KNOCK, BUZZER_AMP, BUZZER_WAVE_HZ, CHARGER_DASH,
  CHARGER_DASH_SPEED, CHARGER_DIZZY, CHARGER_LINE_SEP_DEG, CHARGER_MAX, CHARGER_MAX_WINDING, CHARGER_WIND,
  COMBO_DECAY, COMBO_LEAK, CONTACT_KNOCK, CRAB_SIDESTEP, DMG_PER_MASS, DRAG_CAP, DRAG_GAIN, ENEMY, ESCAPE_WALKER_MUL, ENEMY_HIT_SCALE, FRAGMENT_RANGE,
  FRAGMENT_SPEED, GEM_ABSORB_R, GEM_CAP, GEM_COALESCE_R, GEM_HOMING_AGE, GEM_MAGNET_R, GEM_MAGNET_SPEED, GEM_MERGE_R, GEM_PICKUP_R, GEM_SETTLE, GRAZE_IN,
  GRAZE_OUT, GRAZE_REPEAT, HASH_CELL, HEARTS, HEART_POD_CHANCE, HEAVY_FRAGMENTS, HEAVY_PIERCE, HITSTOP_BASE_MS,
  HITSTOP_MAX_MS, HITSTOP_PER_MASS_MS, HOP_AMP, HOP_BASE, HURT_R, IFRAMES, KEY_ACCEL_TIME, KEY_STOP_TIME,
  KEY_TOP_SPEED, KNOCK_PX, LADDER_GAP, LATE_FROM, LATE_SPEEDUP_CAP, LATE_SPEEDUP_PER_MIN, LAUNCH_DMG_MUL,
  LAUNCH_RANGE, LAUNCH_SEEK_RANGE, LAUNCH_SPEED, LOB_FLIGHT, LOBBER_HOLD, MAGNET_STEP, MAX_CHUNKS, MAX_ENEMIES,
  MAX_ENTITIES, MINE_DMG, MINE_EVERY, MINE_FUSE, MINE_RADIUS, NONBAT_BOUNCE_KEEP, ORBIT_MAX_S, ORBIT_R, ORBIT_RAD_S,
  PEA_RANGE, PEA_RATE, PEA_SPEED, PEA_STUN, POD_BURST_AFTER, POD_FIRST_XP, POD_IDLE_COMBO, POD_LIFE, POD_R, POD_RING,
  POD_SHOCK_PX, POD_SHOCK_R, POD_XP_GROWTH, POD_XP_MIN_STEP, POINTER_DEAD, POINTER_RANGE, POINTER_SPEED,
  PROJ_RANGE, PROJECTILE_MIN_SPEED, PUFF_WINDOW, RECYCLE_DIST, SEEK_TURN, SEPARATION_PX, SHAKE_BASE, SHAKE_PER_MASS,
  SHELL_SIT, SIM_DT, SMASH_AT, SMASH_HITSTOP_MS, SMASH_SHAKE, SPIKE_RANGE, SPIKE_SPEED, SPIKER_TURN, SPIKES,
  STICK_MASS_SLACK, STICK_SLOWDOWN, STUN_TIME, SWARM_SPEED, THUNDER_DMG, THUNDER_RANGE, THUNDER_TARGETS,
  WHIFF_COOLDOWN, LESSON_STRIKE_FRONT_DEG, LESSON_STRIKE_RADIUS, LESSON_WRECKER_MIN_MASS, LESSON_WRECKER_UNTIL, WRECKER_LIFE_MAX, WRECKER_MIN_MASS, WRECKER_RETURN_SPEED, type EnemyKind,
  LOB_CATCH_T, LOB_DEFLECT_PX, BOSS_AIM_BEND_DEG, BOSS_AIM_CONE_DEG, BOSS_AIM_RANGE, BOSS_BULK, BOSS_CHEST_VALUE,
  BOSS_HIT_COOLDOWN, BOSS_PEA_CHIP,
} from '../tuning.ts';
import { Boss } from './boss.ts';
import { barAt, barLength, barStart, bpmAt, eighthLength } from './beat.ts';
import { Director, nearCap } from './director.ts';
import { escapeArc, type EscapeResult, type Threat } from './fairness.ts';
import { burstSplit, killSplit } from './gems.ts';
import { mulberry32, type Rng } from './rng.ts';
import { SpatialHash } from './spatial.ts';
import { emptyLevels, makeOffer, massCap, orbitMax, orbitTime, puffCooldown, puffRadius, type Levels, type UpgradeId } from './upgrades.ts';
import { Camera, makeView, type Orientation, type View } from './view.ts';

/**
 * PUFFBACK pure simulation (arena, spec §3): fixed dt, seeded RNG, no Phaser. The scene feeds SimInput and renders
 * `ents`; bots and vitest drive the same class headless. World coordinates are unbounded floats, Puffo starts at 0,0.
 */
export interface WorldOptions {
  seed: number;
  mode?: Orientation;
  /** Beat-quantised director spawns (default true). */
  director?: boolean;
  /** The 3 opening Mites at 300 px (default = director). */
  opening?: boolean;
  /** A straight opening shot, paired with the in-game movement prompt. */
  lesson?: boolean;
  /** Hits are ignored (attract mode, stress, tests). */
  god?: boolean;
  /** Keeps 160 enemies steering around Puffo (perf probe). Implies god. */
  stress?: boolean;
  /** Puffo puffs on its own (G1.5, default true). Off: only `SimInput.puff` puffs (escape bot, unit tests). */
  autoPuff?: boolean;
  /** Override Bulk's entry time for simulation fixtures. */
  bossAt?: number;
}

export interface SimInput {
  /** Keyboard axes in [-1, 1]. */
  kx?: number;
  ky?: number;
  /** Touch drag: finger delta since the last step (logical px). */
  dx?: number;
  dy?: number;
  /** Pointer joystick: pointer offset from Puffo on screen (logical px). */
  mx?: number;
  my?: number;
  /** Edge-triggered manual puff (tests, legacy hook; radial bat). The game itself never sends it. */
  puff?: boolean;
  /** Edge-triggered LAUNCH (optional super): throws an orbiting Wrecker; boomerangs back. */
  launch?: boolean;
}

export type EntType = 'enemy' | 'ball' | 'gem' | 'pod' | 'mine' | 'spike' | 'pea' | 'lob';
export type BallState = 'fly' | 'return' | 'orbit' | 'launch' | 'boomerang';
export type PodKind = UpgradeId | 'heart';

export interface Chunk {
  kind: EnemyKind;
  ang: number;
}

export interface Ent {
  id: number;
  type: EntType;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Knockback velocity (decays). */
  kbx: number;
  kby: number;
  r: number;
  mass: number;
  hp: number;
  dead: boolean;
  born: number;
  /** Sim time the Wrecker formed. */
  formed: number;
  // --- enemy AI
  state: string;
  aiT: number;
  stun: number;
  heading: number;
  tx: number;
  ty: number;
  ox: number;
  oy: number;
  swarm: boolean;
  rush: boolean;
  fuse: number;
  owner: number;
  wall: number;
  wallIdx: number;
  /** Sim time of the last hit (render flash/squash). */
  hitAt: number;
  hitCool: number;
  grazeIn: boolean;
  grazeNext: number;
  // --- ball
  ballState: BallState;
  travel: number;
  orbitLeft: number;
  orbitAng: number;
  chunks: Chunk[];
  spin: number;
  pierce: number;
  bombs: number;
  bomb: boolean;
  fragment: boolean;
  /** Thrown automatically at orbit end: bursts at the end of its range instead of boomeranging. */
  autoThrow: boolean;
  // --- gem / pod / misc
  value: number;
  age: number;
  upgrade: PodKind;
  group: number;
  burstAt: number;
  range: number;
}

export type SimEventType =
  | 'puff' | 'whiff' | 'bat' | 'knock' | 'stick' | 'bounce' | 'shatter' | 'kill' | 'smash' | 'wrecker' | 'launch'
  | 'boomerang' | 'burst' | 'gem' | 'graze' | 'hit' | 'death' | 'bloomUp' | 'bloomDown' | 'spawn' | 'swarm'
  | 'topple' | 'backfire' | 'explode' | 'fuse' | 'windup' | 'dash' | 'lob' | 'land' | 'podDrop' | 'podLand'
  | 'podTake' | 'podBurst' | 'thunder' | 'mine' | 'pea' | 'damage' | 'beat' | 'hop' | 'heal'
  | 'bossEnter' | 'bossFight' | 'bossPhase' | 'bossWind' | 'bossSlam' | 'bossLid' | 'bossHit' | 'bossFlee' | 'bossKill';

export interface SimEvent {
  type: SimEventType;
  t: number;
  x: number;
  y: number;
  id?: number;
  mass?: number;
  kind?: string;
  n?: number;
  level?: number;
  close?: number;
  hitstopMs?: number;
  shake?: number;
  x2?: number;
  y2?: number;
  r?: number;
  /** Spawn instrument: crash / kick / snare / hat (§3.5). */
  inst?: string;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kvx: number;
  kvy: number;
  hearts: number;
  maxHearts: number;
  iframes: number;
  puffT: number;
  cooldown: number;
  /** The current puff touched something (bat, knock, launch, pod). */
  puffHit: boolean;
  /** Sim time of the last puff (identity rule §3.0). */
  lastPuff: number;
  /** How the current puff treats batables: radial (manual), front arc around `puffDir` (moving), shove (still). */
  puffMode: 'radial' | 'front' | 'shove';
  puffDir: number;
  /** Bats made by the current puff (spikes/mines fire on the first one). */
  puffBats: number;
}

export interface WorldStats {
  puffs: number;
  whiffs: number;
  bats: number;
  sticks: number;
  kills: number;
  envKills: number;
  wreckers: number;
  launches: number;
  pickups: number;
  gemValue: number;
  grazes: number;
  hits: number;
  maxCombo: number;
  maxLadder: number;
  /** Times (s) at which a kill ladder reached 10. */
  chain10: number[];
  pods: number;
  podsIdle: number;
  topples: number;
  backfires: number;
  peaHits: number;
  mines: number;
  spawned: number;
  maxOnScreen: number;
  autoPuffs: number;
  guards: number;
  shoves: number;
  autoThrows: number;
  heals: number;
  fled: number;
  /** G2 boss: kills, flights, time from entry to kill (s, -1 = none), damage dealt to it. */
  bossKills: number;
  bossFled: number;
  bossTTK: number;
  bossDamage: number;
}

export function bloomLevel(combo: number): number {
  let lvl = 0;
  for (let i = 0; i < BLOOM_THRESHOLDS.length; i++) if (combo >= BLOOM_THRESHOLDS[i]!) lvl = i;
  return lvl;
}

const DEG = Math.PI / 180;
const KB_DECAY = 0.85;
const CARCASS_LIFE = 25;

function angDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class World {
  view: View;
  readonly opts: WorldOptions;
  readonly director: Director;
  readonly camera = new Camera();
  readonly player: Player;
  readonly ents: Ent[] = [];
  readonly stats: WorldStats = {
    puffs: 0, whiffs: 0, bats: 0, sticks: 0, kills: 0, envKills: 0, wreckers: 0, launches: 0, pickups: 0, gemValue: 0,
    grazes: 0, hits: 0, maxCombo: 0, maxLadder: 0, chain10: [], pods: 0, podsIdle: 0, topples: 0, backfires: 0,
    peaHits: 0, mines: 0, spawned: 0, maxOnScreen: 0, autoPuffs: 0, guards: 0, shoves: 0, autoThrows: 0, heals: 0,
    fled: 0, bossKills: 0, bossFled: 0, bossTTK: -1, bossDamage: 0,
  };
  /** The current (or last) boss event (§3.9). */
  boss: Boss | undefined;
  private readonly bossAt: number | undefined;
  levels: Levels = emptyLevels();
  t = 0;
  combo = 0;
  comboIdle = 0;
  bloom = 0;
  bloomVis = 0;
  ladder = 0;
  lastKillT = -99;
  xp = 0;
  nextPodXp = POD_FIRST_XP;
  podStep = POD_FIRST_XP;
  podOffers = 0;
  dead = false;
  deathT = 0;
  god: boolean;
  autoPuff: boolean;
  /** Gem value picked up while hurt, toward the next heart (HEAL_XP). */
  healXp = 0;
  /** Hostile non-swarm walkers within NEAR_R at the last beat (density cap, R09). */
  nearWalkers = 0;
  enemyCount = 0;
  /** Beat pulse 1 -> 0 over each beat (walker hop). */
  pulse = 1;
  beatIndex = -1;
  private readonly rng: Rng;
  private events: SimEvent[] = [];
  private nextId = 1;
  private nextSlotT = 0;
  private slotIdx = 0;
  private podDue = false;
  private battingPuffs = 0;
  private podGroup = 0;
  private puffTouched = new Set<number>();
  private peaT = 0;
  private hash = new SpatialHash(HASH_CELL);
  private hashEnts: Ent[] = [];

  constructor(opts: WorldOptions) {
    this.opts = opts;
    this.view = makeView(opts.mode ?? 'portrait');
    this.rng = mulberry32(opts.seed * 7919 + 13);
    this.director = new Director(opts.seed);
    this.god = !!(opts.god || opts.stress);
    this.autoPuff = opts.autoPuff ?? true;
    this.bossAt = opts.bossAt ?? (opts.director !== false && !opts.stress ? BOSS_BULK.at : undefined);
    this.player = {
      x: 0, y: 0, vx: 0, vy: 0, kvx: 0, kvy: 0, hearts: HEARTS, maxHearts: HEARTS, iframes: 0, puffT: 0, cooldown: 0,
      puffHit: false, lastPuff: -99, puffMode: 'radial', puffDir: 0, puffBats: 0,
    };
    this.camera.snap(0, 0);
    if (opts.lesson) {
      this.spawnEnemy('crate', 0, -220);
      this.spawnEnemy('mite', 0, -365);
      this.spawnEnemy('mite', 120, -420);
    } else if (opts.opening ?? opts.director !== false) {
      // C+0: 3 Pebble Mites wobble 300 px away (spec §4); they predate control, so the spawn rules do not apply.
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.55;
        this.spawnEnemy('mite', Math.cos(a) * 300, Math.sin(a) * 300);
      }
    }
  }

  setView(mode: Orientation): void {
    this.view = makeView(mode);
  }

  get rand(): Rng {
    return this.rng;
  }

  // ---------------------------------------------------------------- allocation

  private blank(type: EntType, kind: EnemyKind, x: number, y: number, r: number): Ent {
    return {
      id: this.nextId++, type, kind, x, y, vx: 0, vy: 0, kbx: 0, kby: 0, r, mass: 0, hp: 0, dead: false, born: this.t, formed: this.t,
      state: 'walk', aiT: 0, stun: 0, heading: 0, tx: 0, ty: 0, ox: x, oy: y, swarm: false, rush: false, fuse: -1,
      owner: 0, wall: 0, wallIdx: 0, hitAt: -99, hitCool: 0, grazeIn: false, grazeNext: 0, ballState: 'fly',
      travel: 0, orbitLeft: 0, orbitAng: 0, chunks: [], spin: 0, pierce: 0, bombs: 0, bomb: false, fragment: false,
      autoThrow: false, value: 0, age: 0, upgrade: 'bigpuff', group: 0, burstAt: 0, range: 0,
    };
  }

  private alloc(type: EntType, kind: EnemyKind, x: number, y: number, r: number): Ent | undefined {
    if (this.ents.length >= MAX_ENTITIES) return undefined;
    const e = this.blank(type, kind, x, y, r);
    this.ents.push(e);
    return e;
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number, o: { wall?: number; wallIdx?: number; swarm?: boolean } = {}): Ent | undefined {
    if (this.enemyCount >= MAX_ENEMIES) return undefined;
    const spec = ENEMY[kind];
    const e = this.alloc('enemy', kind, x, y, (spec.size * ENEMY_HIT_SCALE) / 2);
    if (!e) return undefined;
    this.enemyCount++;
    e.mass = spec.mass;
    e.hp = spec.hp;
    e.heading = Math.atan2(this.player.y - y, this.player.x - x);
    e.spin = this.rng() * Math.PI * 2;
    e.wall = o.wall ?? 0;
    e.wallIdx = o.wallIdx ?? 0;
    e.swarm = !!o.swarm;
    e.aiT = this.rng() * 2;
    if (kind === 'brick' || kind === 'buzzer') e.state = 'line';
    return e;
  }

  /** A boss entity: never refused by the enemy/entity caps (the farthest plain enemy makes room). */
  spawnBoss(kind: EnemyKind, x: number, y: number, hp: number): Ent {
    if (this.ents.length >= MAX_ENTITIES || this.enemyCount >= MAX_ENEMIES) {
      let far = -1;
      let fd = -1;
      this.ents.forEach((e, i) => {
        if (e.type !== 'enemy' || e.dead) return;
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (d > fd) {
          fd = d;
          far = i;
        }
      });
      if (far >= 0) {
        this.ents.splice(far, 1);
        this.enemyCount--;
      }
    }
    const spec = ENEMY[kind];
    const e = this.blank('enemy', kind, x, y, (spec.size * ENEMY_HIT_SCALE) / 2);
    this.ents.push(e);
    this.enemyCount++;
    e.mass = spec.mass;
    e.hp = hp;
    e.state = 'boss';
    return e;
  }

  /** Test hook: Puffo takes a hit now (deterministic death in e2e; the auto-puff could shove a spawned enemy away). */
  hurt(): void {
    this.takeHit(undefined, 'test');
  }

  /** Test hook: the boss enters now (screenshots, e2e). */
  summonBoss(): void {
    if (this.boss) return;
    this.boss = new Boss(this, BOSS_BULK);
    this.emit({ type: 'bossEnter', x: this.boss.ent.x, y: this.boss.ent.y, kind: 'bulk' });
  }

  removeBoss(b: Boss): void {
    if (b.ent.dead) return;
    b.ent.dead = true;
    this.enemyCount--;
  }

  /** The claw slam lands (§3.9): hits Puffo inside the circle, pushes enemies out, knocks two crates loose as ammo. */
  bossSlam(b: Boss): void {
    const e = b.ent;
    const p = this.player;
    const R = b.spec.slamR;
    this.emit({ type: 'bossSlam', x: e.x, y: e.y, r: R, shake: 0.6, hitstopMs: 70 });
    this.near(e.x, e.y, R + 40, (o) => {
      if (o === e || o.dead) return;
      const d = Math.hypot(o.x - e.x, o.y - e.y) || 1;
      if (ENEMY[o.kind].knock) this.kick(o, (o.x - e.x) / d, (o.y - e.y) / d, 160);
    });
    if (Math.hypot(p.x - e.x, p.y - e.y) < R + HURT_R * 0.5) this.takeHit(e, 'slam');
    const a0 = Math.atan2(p.y - e.y, p.x - e.x);
    for (const s of [-1, 1]) {
      const a = a0 + s * 1.2;
      const c = this.spawnEnemy(b.phase === 3 ? 'weight' : 'crate', e.x + Math.cos(a) * (e.r + 50), e.y + Math.sin(a) * (e.r + 50));
      if (c) {
        c.owner = e.id;
        this.kick(c, Math.cos(a), Math.sin(a), 70);
      }
    }
  }

  private killBoss(e: Ent): void {
    const b = this.boss;
    if (!b || b.ent !== e || b.done) return;
    b.done = true;
    b.result = 'killed';
    b.state = 'dead';
    e.dead = true;
    this.enemyCount--;
    this.stats.bossKills++;
    this.stats.bossTTK = this.t - b.t0;
    this.ladderKill(e.x, e.y, e.kind);
    this.emit({ type: 'bossKill', x: e.x, y: e.y, hitstopMs: 100, shake: 0.9 });
    // The chest: a gold gem payout, every gem vacuumed, a pod set on the next bar.
    this.dropGems(e.x, e.y, BOSS_CHEST_VALUE);
    for (const g of this.ents) if (g.type === 'gem') g.age = Math.max(g.age, GEM_HOMING_AGE);
    this.podDue = true;
  }

  /** Turns an enemy into a friendly projectile (bat, tests). */
  makeBall(e: Ent, vx: number, vy: number): void {
    if (e.type === 'enemy') this.enemyCount--;
    e.type = 'ball';
    e.vx = vx;
    e.vy = vy;
    e.kbx = 0;
    e.kby = 0;
    e.ballState = 'fly';
    e.travel = 0;
    e.stun = 0;
    e.born = this.t;
    e.bomb = e.kind === 'beetle';
    if (e.chunks.length === 0) e.chunks.push({ kind: e.kind, ang: 0 });
    e.r = Math.max(e.r, BALL_R_PER_SQRT_MASS * Math.sqrt(e.mass));
  }

  /** Drops `value` worth of gems at (x, y): the fewest gems, merged into a nearby gem, capped at 40 live (§3.7). */
  dropGems(x: number, y: number, value: number, split: 'kill' | 'burst' = 'kill'): void {
    const parts = split === 'kill' ? killSplit(value) : burstSplit(value / 2);
    for (const v of parts) this.addGem(x + (this.rng() - 0.5) * 30, y + (this.rng() - 0.5) * 30, v);
  }

  /** Gem trail (G2 gently busy start): separate 1-value gems in a line from (x, y) along a; they never merge. */
  layTrail(x: number, y: number, a: number, n: number, gap: number): void {
    let live = 0;
    for (const g of this.ents) if (g.type === 'gem' && !g.dead) live++;
    for (let i = 0; i < n && live < GEM_CAP; i++, live++) {
      const wob = Math.sin(i * 1.3) * 18;
      const g = this.alloc('gem', 'mite', x + Math.cos(a) * gap * i - Math.sin(a) * wob, y + Math.sin(a) * gap * i + Math.cos(a) * wob, 12);
      if (!g) return;
      g.value = 1;
    }
    this.emit({ type: 'spawn', x, y, kind: 'trail', inst: 'hat', n });
  }

  private addGem(x: number, y: number, value: number): void {
    let near: Ent | undefined;
    let nd = Infinity;
    let live = 0;
    for (const g of this.ents) {
      if (g.type !== 'gem' || g.dead) continue;
      live++;
      const d = Math.hypot(g.x - x, g.y - y);
      if (d < nd) {
        nd = d;
        near = g;
      }
    }
    if (near && (nd < GEM_MERGE_R || live >= GEM_CAP)) {
      near.value += value;
      return;
    }
    const g = this.alloc('gem', 'mite', x, y, 12);
    if (!g) {
      if (near) near.value += value;
      return;
    }
    g.value = value;
    const a = this.rng() * Math.PI * 2;
    g.vx = Math.cos(a) * 160;
    g.vy = Math.sin(a) * 160;
  }

  // ---------------------------------------------------------------- events / state

  emit(e: Omit<SimEvent, 't'>): void {
    this.events.push({ ...e, t: this.t });
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private bumpCombo(n = 1): void {
    this.combo += n;
    this.comboIdle = 0;
    if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
  }

  get wrecker(): Ent | undefined {
    for (const e of this.ents) if (e.type === 'ball' && !e.dead && e.ballState !== 'fly') return e;
    return undefined;
  }

  get overpuff(): boolean {
    return this.bloom >= 4;
  }

  private get lessonAssist(): boolean {
    return !!this.opts.lesson && this.stats.wreckers === 0 && this.t < LESSON_WRECKER_UNTIL;
  }

  private get basePuffRadius(): number {
    return puffRadius(this.levels, this.overpuff);
  }

  private get strikeRadius(): number {
    return this.basePuffRadius * (this.lessonAssist ? LESSON_STRIKE_RADIUS : 1);
  }

  get puffRadius(): number {
    const p = this.player;
    const striking = p.puffT > 0 ? p.puffMode === 'front' : Math.hypot(p.vx, p.vy) >= AUTO_MOVE_MIN;
    return striking ? this.strikeRadius : this.basePuffRadius;
  }

  get puffCooldown(): number {
    return puffCooldown(this.levels, this.overpuff);
  }

  get lateMul(): number {
    return this.t > LATE_FROM ? 1 + Math.min(LATE_SPEEDUP_CAP, (LATE_SPEEDUP_PER_MIN * (this.t - LATE_FROM)) / 60) : 1;
  }

  /** Walker speed multiplier: gentle first minute (G1.5) x late speed-up (§3.8). */
  get speedMul(): number {
    const early = EARLY_SPEED_MUL + (1 - EARLY_SPEED_MUL) * Math.min(1, this.t / EARLY_RAMP_S);
    return early * this.lateMul;
  }

  /** Alive hostile enemies (carcasses and fleeing leftovers excluded): what the director tops up. */
  get alive(): number {
    let n = 0;
    for (const e of this.ents) if (e.type === 'enemy' && !e.dead && !ENEMY[e.kind].harmless && e.state !== 'flee') n++;
    return n;
  }

  onScreen(): number {
    const v = this.view;
    let n = 0;
    for (const e of this.ents) {
      if (e.type !== 'enemy' || e.dead) continue;
      if (Math.abs(e.x - this.camera.x) <= v.w / 2 && Math.abs(e.y - this.camera.y) <= v.h / 2) n++;
    }
    return n;
  }

  snapshot(): Record<string, unknown> {
    return {
      t: Math.round(this.t * 1000) / 1000,
      px: Math.round(this.player.x * 100) / 100,
      py: Math.round(this.player.y * 100) / 100,
      hearts: this.player.hearts,
      combo: this.combo,
      bloom: this.bloom,
      ents: this.ents.length,
      stats: { ...this.stats, chain10: this.stats.chain10.length },
      dead: this.dead,
    };
  }

  // ---------------------------------------------------------------- threats (fairness §3.11)

  threats(): Threat[] {
    const out: Threat[] = [];
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.type === 'lob') {
        const left = Math.max(0, e.burstAt - this.t);
        out.push({ kind: 'zone', x: e.tx, y: e.ty, r: e.r, from: left, to: left + (ENEMY[e.kind].harmless ? 0.1 : SHELL_SIT) });
        continue;
      }
      if (e.type !== 'enemy') continue;
      const spec = ENEMY[e.kind];
      if (spec.harmless) continue;
      if (e.kind === 'bulk') {
        const b = this.boss;
        if (b && b.ent === e && b.state === 'hop') {
          out.push({ kind: 'zone', x: b.slamX, y: b.slamY, r: b.spec.slamR - HURT_R / 2, from: Math.max(0, b.stateT), to: b.stateT + 0.15 });
        } else out.push({ kind: 'line', x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.r });
        continue;
      }
      const delay = e.stun;
      if (e.state === 'flee') {
        out.push({ kind: 'line', x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.r, delay });
        continue;
      }
      if (e.kind === 'charger' && (e.state === 'wind' || e.state === 'dash')) {
        const a = Math.atan2(e.ty - e.oy, e.tx - e.ox);
        const wait = e.state === 'wind' ? e.aiT : 0;
        const dur = e.state === 'wind' ? CHARGER_DASH : e.aiT;
        out.push({ kind: 'line', x: e.x, y: e.y, vx: Math.cos(a) * CHARGER_DASH_SPEED, vy: Math.sin(a) * CHARGER_DASH_SPEED, r: e.r, delay: wait, dur });
      } else if (e.kind === 'charger' && e.state === 'dizzy') {
        out.push({ kind: 'line', x: e.x, y: e.y, vx: 0, vy: 0, r: e.r });
      } else if (e.kind === 'buzzer' || e.kind === 'brick' || (e.kind === 'shell' && e.state === 'roll')) {
        out.push({ kind: 'line', x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.kind === 'buzzer' ? e.r + BUZZER_AMP * 0.5 : e.r, delay });
      } else if (e.kind === 'shell') {
        out.push({ kind: 'seek', x: e.x, y: e.y, r: e.r, speed: spec.speed, delay: Math.max(delay, e.aiT) });
      } else {
        const sp = e.swarm ? SWARM_SPEED : spec.speed * this.speedMul;
        out.push({ kind: 'seek', x: e.x, y: e.y, r: e.r, speed: sp * ESCAPE_WALKER_MUL, delay });
      }
      if (e.kind === 'beetle' && e.fuse >= 0) out.push({ kind: 'zone', x: e.x, y: e.y, r: BOMB_RADIUS - HURT_R, from: e.fuse, to: e.fuse + 0.1 });
    }
    return out;
  }

  escape(extra: Threat[] = []): EscapeResult {
    const p = this.player;
    const th = this.threats();
    for (const x of extra) th.push(x);
    return escapeArc(p.x, p.y, th, undefined, Math.atan2(p.vy, p.vx));
  }

  // ---------------------------------------------------------------- step

  step(input: SimInput, dt = SIM_DT): void {
    this.t += dt;
    if (this.dead) return;
    this.clock();
    this.movePlayer(input, dt);
    this.camera.follow(this.player.x, this.player.y, this.player.vx, this.player.vy);
    this.handlePuff(input);
    if (!this.boss && this.bossAt !== undefined && this.t >= this.bossAt) {
      this.boss = new Boss(this, BOSS_BULK);
      this.emit({ type: 'bossEnter', x: this.boss.ent.x, y: this.boss.ent.y, kind: 'bulk' });
    }
    this.buildHash();
    this.moveEnemies(dt);
    if (this.boss && !this.boss.ent.dead) {
      this.boss.tick(this, dt);
      if (this.boss.result === 'fled' && this.stats.bossFled === 0) this.stats.bossFled = 1;
    }
    this.moveBalls(dt);
    this.batInWindow();
    this.moveMisc(dt);
    this.playerContacts();
    this.moveGems(dt);
    this.pods();
    this.cleanup();
    this.updateCombo(dt);
    if (this.opts.stress) this.topUpStress();
    const on = this.onScreen();
    if (on > this.stats.maxOnScreen) this.stats.maxOnScreen = on;
  }

  /** 8th-grid slots drive the director; beats drive the hop pulse and the ammo guarantee. */
  private clock(): void {
    const b = barAt(this.t);
    const t0 = barStart(b);
    const beatLen = 60 / bpmAt(t0);
    const ph = (this.t - t0) / beatLen;
    const beat = b * 4 + Math.floor(ph + 1e-9);
    this.pulse = 1 - (ph - Math.floor(ph));
    if (beat !== this.beatIndex) {
      this.beatIndex = beat;
      this.emit({ type: 'beat', x: 0, y: 0, n: beat });
      if (this.boss && !this.boss.ent.dead) this.boss.onBeat(this);
      if (this.opts.director !== false) {
        this.capDensity();
        this.director.onBeat(this, beat);
      }
      // Crab sidestep on the snare (beats 2 and 4).
      if (beat % 2 === 1) {
        for (const e of this.ents) {
          if (e.type === 'enemy' && e.kind === 'crab' && e.stun <= 0) {
            const side = e.id % 2 === 0 ? 1 : -1;
            const a = e.heading + (side * Math.PI) / 2;
            this.kick(e, Math.cos(a), Math.sin(a), CRAB_SIDESTEP);
          }
        }
      }
    }
    while (this.t >= this.nextSlotT - 1e-9) {
      const st = this.nextSlotT;
      const bar = barAt(st + 1e-9);
      const slot = Math.round((st - barStart(bar)) / eighthLength(st + 1e-9)) % 8;
      if (this.opts.director !== false && st > 0) this.director.onSlot(this, st, slot, bar);
      if (slot === 0 && this.podDue && st > 0) this.dropPods();
      this.slotIdx++;
      this.nextSlotT = st + eighthLength(st + 1e-9);
    }
  }

  private topUpStress(): void {
    while (this.enemyCount < MAX_ENEMIES) {
      const a = this.rng() * Math.PI * 2;
      const d = 300 + this.rng() * 600;
      const k: EnemyKind = this.rng() < 0.15 ? 'crab' : this.rng() < 0.1 ? 'buzzer' : 'mite';
      if (!this.spawnEnemy(k, this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d)) break;
    }
  }

  // ---------------------------------------------------------------- player

  private movePlayer(inp: SimInput, dt: number): void {
    const p = this.player;
    const x0 = p.x;
    const y0 = p.y;
    let kx = inp.kx ?? 0;
    let ky = inp.ky ?? 0;
    const kl = Math.hypot(kx, ky);
    if (kl > 1) {
      kx /= kl;
      ky /= kl;
    }
    const keyMode = kx !== 0 || ky !== 0 || (inp.dx === undefined && inp.mx === undefined && (p.kvx !== 0 || p.kvy !== 0));
    if (keyMode) {
      // R11: top speed in 0.13 s, stop in 0.08 s; vector form keeps diagonals at 560.
      const wx = kx * KEY_TOP_SPEED;
      const wy = ky * KEY_TOP_SPEED;
      const accel = (kx !== 0 || ky !== 0 ? KEY_TOP_SPEED / KEY_ACCEL_TIME : KEY_TOP_SPEED / KEY_STOP_TIME) * dt;
      const ex = wx - p.kvx;
      const ey = wy - p.kvy;
      const el = Math.hypot(ex, ey);
      if (el <= accel) {
        p.kvx = wx;
        p.kvy = wy;
      } else {
        p.kvx += (ex / el) * accel;
        p.kvy += (ey / el) * accel;
      }
      p.x += p.kvx * dt;
      p.y += p.kvy * dt;
    } else if (inp.dx !== undefined || inp.dy !== undefined) {
      p.kvx = 0;
      p.kvy = 0;
      let mx = (inp.dx ?? 0) * DRAG_GAIN;
      let my = (inp.dy ?? 0) * DRAG_GAIN;
      const l = Math.hypot(mx, my);
      const cap = DRAG_CAP * dt;
      if (l > cap) {
        mx *= cap / l;
        my *= cap / l;
      }
      p.x += mx;
      p.y += my;
    } else if (inp.mx !== undefined || inp.my !== undefined) {
      p.kvx = 0;
      p.kvy = 0;
      const ox = inp.mx ?? 0;
      const oy = inp.my ?? 0;
      const d = Math.hypot(ox, oy);
      const sp = Math.max(0, Math.min(1, (d - POINTER_DEAD) / POINTER_RANGE)) * POINTER_SPEED;
      if (d > 0 && sp > 0) {
        p.x += (ox / d) * sp * dt;
        p.y += (oy / d) * sp * dt;
      }
    }
    p.vx = (p.x - x0) / dt;
    p.vy = (p.y - y0) / dt;
    if (p.iframes > 0) p.iframes = Math.max(0, p.iframes - dt);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.puffT > 0) {
      p.puffT = Math.max(0, p.puffT - dt);
      if (p.puffT === 0 && !p.puffHit) {
        // Whiff penalty (§3.2): the next puff only WHIFF_COOLDOWN after the whiffed one.
        p.cooldown = Math.max(p.cooldown, WHIFF_COOLDOWN - PUFF_WINDOW);
        this.stats.whiffs++;
        this.emit({ type: 'whiff', x: p.x, y: p.y });
      }
    }
  }

  /**
   * Auto-puff trigger (§3.2, G1.5): 'strike' when a batable is inside puff range in the front arc of motion while
   * moving; 'guard' when a shove-able hostile would touch the hurtbox within AUTO_GUARD_T s. Undefined = hold.
   */
  autoTrigger(): 'strike' | 'guard' | undefined {
    const p = this.player;
    const guardRadius = this.basePuffRadius;
    const speed = Math.hypot(p.vx, p.vy);
    const moving = speed >= AUTO_MOVE_MIN;
    const R = moving ? this.strikeRadius : guardRadius;
    const head = Math.atan2(p.vy, p.vx);
    const half = ((this.lessonAssist ? LESSON_STRIKE_FRONT_DEG : AUTO_FRONT_DEG) / 2) * DEG;
    let guard = false;
    for (const e of this.ents) {
      if (e.type === 'lob' && !e.dead && e.burstAt - this.t <= LOB_CATCH_T && Math.hypot(e.tx - p.x, e.ty - p.y) - e.r < R) {
        // G2: a throw about to land in reach: a moving Puffo bats it out of the air, a still one deflects it.
        if (moving) return 'strike';
        guard = true;
        continue;
      }
      if (e.type !== 'enemy' || e.dead) continue;
      const spec = ENEMY[e.kind];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (moving && this.batable(e) && d - e.r < R && Math.abs(angDiff(Math.atan2(dy, dx), head)) <= half) return 'strike';
      if (guard || d - e.r > guardRadius + 160 || spec.harmless || !spec.knock || (moving && !GUARD_WHILE_MOVING)) continue;
      const gap = d - e.r - HURT_R;
      const closing = -((e.vx + e.kbx - p.vx) * dx + (e.vy + e.kby - p.vy) * dy) / d;
      if (gap < AUTO_GUARD_GAP || (closing > 0 && gap < closing * AUTO_GUARD_T)) guard = true;
    }
    return guard ? 'guard' : undefined;
  }

  private handlePuff(inp: SimInput): void {
    const p = this.player;
    if (inp.launch) {
      const w = this.wrecker;
      if (w && (w.ballState === 'orbit' || w.ballState === 'return')) this.launch(w, true);
    }
    if (p.cooldown > 0 || p.puffT > 0) return;
    let mode: Player['puffMode'] = 'radial';
    if (inp.puff) mode = 'radial';
    else if (this.autoPuff) {
      const why = this.autoTrigger();
      if (!why) return;
      this.stats.autoPuffs++;
      if (why === 'guard') this.stats.guards++;
      mode = Math.hypot(p.vx, p.vy) >= AUTO_MOVE_MIN ? 'front' : 'shove';
      if (mode === 'shove') this.stats.shoves++;
    } else return;
    p.puffMode = mode;
    p.puffDir = Math.atan2(p.vy, p.vx);
    p.puffBats = 0;
    p.puffT = PUFF_WINDOW;
    p.cooldown = this.puffCooldown;
    p.puffHit = false;
    p.lastPuff = this.t;
    this.puffTouched.clear();
    this.stats.puffs++;
    this.emit({ type: 'puff', x: p.x, y: p.y, r: this.puffRadius, kind: mode });
  }

  /** Batting upgrades (§3.0: every damage upgrade amplifies batting): Spiky Puff and Bubble Mines fire on a puff's first bat. */
  private onFirstBat(): void {
    const p = this.player;
    // Spiky Puff: a ring of spikes.
    const sl = this.levels.spiky;
    if (sl > 0) {
      const n = SPIKES[sl - 1]!;
      const a0 = this.rng() * Math.PI;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2;
        const s = this.alloc('spike', 'mite', p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, 10);
        if (!s) break;
        s.vx = Math.cos(a) * SPIKE_SPEED;
        s.vy = Math.sin(a) * SPIKE_SPEED;
        s.range = SPIKE_RANGE;
      }
    }
    // Bubble Mines: every Nth batting puff.
    this.battingPuffs++;
    const ml = this.levels.mines;
    if (ml > 0 && this.battingPuffs % MINE_EVERY[ml - 1]! === 0) {
      const m = this.alloc('mine', 'mite', p.x, p.y, 22);
      if (m) {
        m.vx = p.vx * 0.3;
        m.vy = p.vy * 0.3;
        m.burstAt = this.t + MINE_FUSE;
        m.range = MINE_RADIUS[ml - 1]!;
        this.stats.mines++;
      }
    }
  }

  /** LAUNCH (super: along the move direction, boomerangs back) or the orbit-end auto-throw (densest group, no return). */
  private launch(w: Ent, superLaunch: boolean): void {
    const p = this.player;
    let a: number;
    if (superLaunch && Math.hypot(p.vx, p.vy) > 60) a = Math.atan2(p.vy, p.vx);
    else {
      // Standing still: at the densest group within 600 px.
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (const e of this.ents) {
        if (e.type !== 'enemy' || e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > LAUNCH_SEEK_RANGE) continue;
        const wgt = (e.kind === 'bulk' ? 8 : 1) / (1 + d / 150);
        sx += (e.x - p.x) * wgt;
        sy += (e.y - p.y) * wgt;
        n++;
      }
      a = n > 0 ? Math.atan2(sy, sx) : Math.atan2(w.y - p.y, w.x - p.x);
    }
    w.ballState = 'launch';
    w.autoThrow = !superLaunch;
    w.travel = 0;
    w.born = this.t;
    w.vx = Math.cos(a) * LAUNCH_SPEED;
    w.vy = Math.sin(a) * LAUNCH_SPEED;
    if (superLaunch) this.stats.launches++;
    else this.stats.autoThrows++;
    this.emit({
      type: 'launch', x: w.x, y: w.y, id: w.id, mass: w.mass, kind: superLaunch ? 'super' : 'auto',
      shake: superLaunch ? 0.35 : 0.2, hitstopMs: superLaunch ? 40 : 0,
    });
  }

  // ---------------------------------------------------------------- enemies

  private buildHash(): void {
    this.hash.clear();
    this.hashEnts.length = 0;
    for (const e of this.ents) {
      if (e.type !== 'enemy' || e.dead) continue;
      this.hash.insert(this.hashEnts.length, e.x, e.y);
      this.hashEnts.push(e);
    }
  }

  /** Every live enemy whose centre is within r + its radius of (x, y). */
  private near(x: number, y: number, r: number, fn: (e: Ent) => void): void {
    this.hash.query(x, y, r + 60, (i) => {
      const e = this.hashEnts[i]!;
      if (e.dead || e.type !== 'enemy') return;
      const rr = r + e.r;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= rr * rr) fn(e);
    });
  }

  /** Knockback that travels `dist` px in total (geometric decay). */
  kick(e: Ent, ux: number, uy: number, dist: number): void {
    const v = (dist * (1 - KB_DECAY)) / SIM_DT;
    e.kbx = ux * v;
    e.kby = uy * v;
  }

  private moveEnemies(dt: number): void {
    const p = this.player;
    const hop = HOP_BASE + HOP_AMP * this.pulse;
    const late = this.speedMul;
    let winding = 0;
    for (const e of this.hashEnts) if (e.kind === 'charger' && e.state === 'wind') winding++;
    for (const e of this.hashEnts) {
      if (e.dead || e.type !== 'enemy') continue;
      const spec = ENEMY[e.kind];
      const dxp = p.x - e.x;
      const dyp = p.y - e.y;
      const dist = Math.hypot(dxp, dyp) || 1;
      const toP = Math.atan2(dyp, dxp);
      let vx = 0;
      let vy = 0;
      if (e.hitCool > 0) e.hitCool = Math.max(0, e.hitCool - dt);
      if (e.kind === 'bulk') continue; // the Boss drives it
      if (e.kind === 'spiker' && e.state !== 'flee' && e.age >= SPIKER_LIFE) {
        // Puff-proof hazards drift through and leave; a player who cannot kill them is never buried by them.
        e.state = 'flee';
        this.stats.fled++;
      }
      if (e.swarm && e.state === 'walk' && e.age >= SWARM_LIFE) {
        // The swarm has passed: its leftovers disperse instead of lingering as a blob (R09).
        e.state = 'flee';
        this.stats.fled++;
      }
      if (e.stun > 0) {
        e.stun = Math.max(0, e.stun - dt);
      } else if (e.state === 'flee') {
        const away = toP + Math.PI;
        const d = angDiff(away, e.heading);
        const turn = SEEK_TURN * 2 * dt;
        e.heading += Math.max(-turn, Math.min(turn, d));
        vx = Math.cos(e.heading) * FLEE_SPEED;
        vy = Math.sin(e.heading) * FLEE_SPEED;
      } else if (spec.harmless) {
        // carcass: lies there as ammo; junk drifts slowly across (G2 gently busy start)
        if (e.kind === 'junk') {
          vx = Math.cos(e.heading) * spec.speed;
          vy = Math.sin(e.heading) * spec.speed;
        }
      } else {
        switch (e.kind) {
          case 'buzzer': {
            e.aiT += dt;
            const ux = Math.cos(e.heading);
            const uy = Math.sin(e.heading);
            const wave = Math.sin(e.aiT * Math.PI * 2 * BUZZER_WAVE_HZ) * BUZZER_AMP;
            const nx = e.ox + ux * spec.speed * late * e.aiT - uy * wave;
            const ny = e.oy + uy * spec.speed * late * e.aiT + ux * wave;
            vx = (nx - e.x) / dt;
            vy = (ny - e.y) / dt;
            e.vx = ux * spec.speed;
            e.vy = uy * spec.speed;
            break;
          }
          case 'brick':
            vx = e.vx;
            vy = e.vy;
            break;
          case 'spiker': {
            const d = angDiff(toP, e.heading);
            e.heading += Math.max(-SPIKER_TURN * dt, Math.min(SPIKER_TURN * dt, d));
            vx = Math.cos(e.heading) * spec.speed * late;
            vy = Math.sin(e.heading) * spec.speed * late;
            break;
          }
          case 'lobber': {
            const want = dist > LOBBER_HOLD + 30 ? 1 : dist < LOBBER_HOLD - 30 ? -1 : 0;
            vx = (dxp / dist) * spec.speed * want;
            vy = (dyp / dist) * spec.speed * want;
            e.aiT += dt;
            if (e.aiT >= barLength(this.t) * 2 && dist < 760) {
              e.aiT = 0;
              this.lob(e);
            }
            break;
          }
          case 'charger': {
            if (e.state === 'wind') {
              e.aiT -= dt;
              if (e.aiT <= 0) {
                e.state = 'dash';
                e.aiT = CHARGER_DASH;
                this.emit({ type: 'dash', x: e.x, y: e.y, id: e.id });
              }
            } else if (e.state === 'dash') {
              const a = Math.atan2(e.ty - e.oy, e.tx - e.ox);
              vx = Math.cos(a) * CHARGER_DASH_SPEED;
              vy = Math.sin(a) * CHARGER_DASH_SPEED;
              e.aiT -= dt;
              if (e.aiT <= 0) {
                e.state = 'dizzy';
                e.aiT = CHARGER_DIZZY;
              }
            } else if (e.state === 'dizzy') {
              e.aiT -= dt;
              if (e.aiT <= 0) {
                e.state = 'walk';
                e.aiT = -1.2;
              }
            } else {
              e.aiT += dt;
              if (dist <= CHARGER_MAX && e.aiT >= 0 && winding < CHARGER_MAX_WINDING && this.lineFree(e, toP)) {
                e.state = 'wind';
                e.aiT = CHARGER_WIND;
                e.ox = e.x;
                e.oy = e.y;
                e.tx = p.x;
                e.ty = p.y;
                winding++;
                this.emit({ type: 'windup', x: e.x, y: e.y, id: e.id, x2: p.x, y2: p.y });
              } else {
                const sp = dist > CHARGER_MAX ? spec.speed * hop * late : 0;
                vx = (dxp / dist) * sp;
                vy = (dyp / dist) * sp;
              }
            }
            break;
          }
          case 'shell': {
            if (e.state === 'sit') {
              e.aiT -= dt;
              if (e.aiT <= 0) {
                e.state = 'roll';
                e.vx = (dxp / dist) * spec.speed;
                e.vy = (dyp / dist) * spec.speed;
              }
            } else {
              vx = e.vx;
              vy = e.vy;
            }
            break;
          }
          default: {
            // Walkers: seek with a turn limit, hop on the beat.
            let sp = (e.swarm ? SWARM_SPEED : spec.speed * late) * hop;
            if (e.rush) {
              sp = AMMO_RUSH_SPEED;
              if (dist < AMMO_RUSH_STOP) e.rush = false;
            }
            const d = angDiff(toP, e.heading);
            const turn = (e.rush || e.swarm ? SEEK_TURN * 3 : SEEK_TURN) * dt;
            e.heading += Math.max(-turn, Math.min(turn, d));
            vx = Math.cos(e.heading) * sp;
            vy = Math.sin(e.heading) * sp;
            if (e.kind === 'beetle') {
              if (e.fuse < 0 && dist < BEETLE_FUSE_RANGE) {
                e.fuse = BEETLE_FUSE;
                this.emit({ type: 'fuse', x: e.x, y: e.y, id: e.id });
              }
              if (e.fuse >= 0) {
                e.fuse -= dt;
                vx *= 0.5;
                vy *= 0.5;
                if (e.fuse <= 0) {
                  this.explode(e.x, e.y, BOMB_RADIUS, false);
                  this.killEnemy(e, 'env');
                  continue;
                }
              }
            }
          }
        }
      }
      // Separation (4 px) so hordes read as a mass, not a stack.
      let sx = 0;
      let sy = 0;
      if (e.kind !== 'brick') {
        this.hash.query(e.x, e.y, e.r + 40, (i) => {
          const o = this.hashEnts[i]!;
          if (o === e || o.dead || o.kind === 'brick') return;
          const ddx = e.x - o.x;
          const ddy = e.y - o.y;
          const min = e.r + o.r + SEPARATION_PX;
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 >= min * min || d2 === 0) return;
          const d = Math.sqrt(d2);
          const push = ((min - d) / min) * 240;
          sx += (ddx / d) * push;
          sy += (ddy / d) * push;
        });
      }
      e.x += (vx + e.kbx + sx) * dt;
      e.y += (vy + e.kby + sy) * dt;
      e.kbx *= KB_DECAY;
      e.kby *= KB_DECAY;
      if (Math.abs(e.kbx) < 1) e.kbx = 0;
      if (Math.abs(e.kby) < 1) e.kby = 0;
      if ((e.kind !== 'buzzer' && e.kind !== 'brick' && e.kind !== 'shell') || e.state === 'flee') {
        e.vx = vx;
        e.vy = vy;
      }
      e.age += dt;
    }
  }

  /** <= 2 Chargers wind up at once and their dash lines stay >= 30 deg apart (§3.11). */
  private lineFree(c: Ent, toP: number): boolean {
    for (const o of this.hashEnts) {
      if (o === c || o.kind !== 'charger' || o.state !== 'wind') continue;
      const a = Math.atan2(o.ty - o.oy, o.tx - o.ox);
      if (Math.abs(angDiff(a, toP)) < CHARGER_LINE_SEP_DEG * DEG) return false;
    }
    return true;
  }

  private lob(l: Ent): void {
    this.throwLob(l, this.player.x, this.player.y, 'shell');
  }

  /**
   * A lobbed throw from `from` landing at (tx, ty) after `flight` s with a landing ring (Lobber shells, boss crates and
   * iron weights). The landed object is ammo; a shell sits then rolls, boss throws hit the ring on landing.
   */
  throwLob(from: Ent, tx: number, ty: number, kind: EnemyKind, flight = LOB_FLIGHT): Ent | undefined {
    const s = this.alloc('lob', kind, from.x, from.y, ENEMY[kind].size * 0.45);
    if (!s) return undefined;
    s.ox = from.x;
    s.oy = from.y;
    s.tx = tx;
    s.ty = ty;
    s.burstAt = this.t + flight;
    s.range = flight;
    s.owner = from.id;
    this.emit({ type: 'lob', x: from.x, y: from.y, x2: tx, y2: ty, id: s.id, kind });
    return s;
  }

  // ---------------------------------------------------------------- kills, damage

  private ladderKill(x: number, y: number, kind: string): void {
    this.stats.kills++;
    if (this.t - this.lastKillT < LADDER_GAP) this.ladder++;
    else this.ladder = 1;
    this.lastKillT = this.t;
    if (this.ladder > this.stats.maxLadder) this.stats.maxLadder = this.ladder;
    if (this.ladder === SMASH_AT) this.stats.chain10.push(this.t);
    this.bumpCombo();
    this.emit({ type: 'kill', x, y, kind, n: this.ladder });
    if (this.ladder >= SMASH_AT && (this.ladder === SMASH_AT || this.ladder % 5 === 0)) {
      this.emit({ type: 'smash', x: this.player.x, y: this.player.y, n: this.ladder, hitstopMs: SMASH_HITSTOP_MS, shake: SMASH_SHAKE });
    }
  }

  /** Removes an enemy as a kill: gems, carcass drops, Splitter Mites. `bat` keeps the entity (it became a ball). */
  killEnemy(e: Ent, cause: 'bat' | 'stick' | 'dmg' | 'shatter' | 'topple' | 'env'): void {
    if (e.dead || e.type !== 'enemy') return;
    if (e.kind === 'bulk') {
      if (cause !== 'env' && cause !== 'bat') this.killBoss(e);
      return;
    }
    if (cause !== 'bat') {
      if (e.type === 'enemy') this.enemyCount--;
      e.dead = true;
    }
    if (cause === 'env') this.stats.envKills++;
    else this.ladderKill(e.x, e.y, e.kind);
    if (cause !== 'bat') this.dropGems(e.x, e.y, e.mass);
    if (e.kind === 'brute' && cause !== 'bat') this.carcass('weight', e.x, e.y);
    if (e.kind === 'lobber' && cause !== 'bat') this.carcass('crate', e.x, e.y);
    if (e.kind === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + this.rng();
        const m = this.spawnEnemy('mite', e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34);
        if (m) {
          m.stun = 0.4;
          this.kick(m, Math.cos(a), Math.sin(a), 60);
        }
      }
    }
  }

  private carcass(kind: EnemyKind, x: number, y: number): void {
    const c = this.spawnEnemy(kind, x, y);
    if (c) c.born = this.t;
  }

  /** Damage to an enemy; returns true when it died. */
  damage(e: Ent, dmg: number, cause: 'dmg' | 'env' = 'dmg'): boolean {
    if (e.dead || e.type !== 'enemy') return false;
    if (e.kind === 'bulk') {
      // Bosses take damage only from batted junk, balls, spikes, mines and lightning (§3.9); the belly lid doubles it.
      const b = this.boss;
      if (cause === 'env' || !b || b.ent !== e || b.done || b.state === 'enter') return false;
      const d = dmg * b.damageMul;
      e.hp -= d;
      e.hitAt = this.t;
      this.stats.bossDamage += d;
      this.emit({ type: 'bossHit', x: e.x, y: e.y, n: d, kind: b.lidOpen ? 'lid' : 'body' });
      if (e.hp <= 0) this.killBoss(e);
      return e.dead;
    }
    e.hp -= dmg;
    e.hitAt = this.t;
    if (e.hp <= 0) {
      this.killEnemy(e, cause);
      return true;
    }
    this.emit({ type: 'damage', x: e.x, y: e.y, id: e.id, kind: e.kind });
    return false;
  }

  private explode(x: number, y: number, r: number, friendly: boolean): void {
    this.emit({ type: 'explode', x, y, r, shake: 0.4, hitstopMs: 50 });
    this.near(x, y, r, (o) => {
      if (o.dead) return;
      this.damage(o, BOMB_DMG, friendly ? 'dmg' : 'env');
      if (!o.dead && ENEMY[o.kind].knock) {
        const d = Math.hypot(o.x - x, o.y - y) || 1;
        this.kick(o, (o.x - x) / d, (o.y - y) / d, 90);
      }
    });
    if (!friendly) {
      const p = this.player;
      if (Math.hypot(p.x - x, p.y - y) < r) this.takeHit(undefined);
    }
  }

  // ---------------------------------------------------------------- balls

  private moveBalls(dt: number): void {
    const p = this.player;
    for (const b of this.ents) {
      if (b.type !== 'ball' || b.dead) continue;
      b.spin += dt * 12;
      // Identity rule (§3.0): nothing Puffo owns outlives its last puff by more than 10 s. An orbiting Wrecker at its
      // limit is thrown (nothing is wasted); a ball already flying out bursts.
      if (b.ballState !== 'fly' && !b.autoThrow && (this.t - b.born >= ORBIT_MAX_S || this.t - b.formed >= WRECKER_LIFE_MAX)) {
        if (b.ballState === 'orbit' && AUTO_THROW) this.launch(b, false);
        else {
          this.burst(b);
          continue;
        }
      }
      // Orbit time keeps running while a launched Wrecker is out.
      if (b.ballState === 'launch' || b.ballState === 'boomerang') b.orbitLeft -= dt;
      if (b.ballState === 'fly' || b.ballState === 'launch') {
        const sp = Math.hypot(b.vx, b.vy);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.travel += sp * dt;
        this.ballHits(b);
        if (b.dead) continue;
        if (b.ballState === 'launch') {
          if (b.travel >= LAUNCH_RANGE && b.autoThrow) {
            this.burst(b);
            continue;
          }
          if (b.travel >= LAUNCH_RANGE) {
            b.ballState = 'boomerang';
            this.emit({ type: 'boomerang', x: b.x, y: b.y, id: b.id });
          }
          continue;
        }
        const range = b.fragment ? FRAGMENT_RANGE : PROJ_RANGE;
        if (b.travel < range && Math.hypot(b.vx, b.vy) >= PROJECTILE_MIN_SPEED) continue;
        const minMass = this.lessonAssist && b.chunks.length >= 2 ? LESSON_WRECKER_MIN_MASS : WRECKER_MIN_MASS;
        if (!b.fragment && b.mass >= minMass && !this.wrecker) {
          b.ballState = 'return';
          b.formed = this.t;
          this.stats.wreckers++;
          this.emit({ type: 'wrecker', x: b.x, y: b.y, id: b.id, mass: b.mass });
          continue;
        }
        this.burst(b);
      } else if (b.ballState === 'return' || b.ballState === 'boomerang') {
        if (b.ballState === 'return') b.orbitAng = Math.atan2(b.y - p.y, b.x - p.x);
        const tx = p.x + Math.cos(b.orbitAng) * ORBIT_R;
        const ty = p.y + Math.sin(b.orbitAng) * ORBIT_R;
        const dx = tx - b.x;
        const dy = ty - b.y;
        const d = Math.hypot(dx, dy);
        const step = WRECKER_RETURN_SPEED * dt;
        if (d <= step) {
          b.x = tx;
          b.y = ty;
          if (b.ballState === 'return') b.orbitLeft = orbitTime(b.mass, this.levels);
          else b.orbitLeft = Math.min(orbitMax(this.levels), b.orbitLeft + BOOMERANG_BONUS_S);
          b.ballState = 'orbit';
        } else {
          b.vx = (dx / d) * WRECKER_RETURN_SPEED;
          b.vy = (dy / d) * WRECKER_RETURN_SPEED;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.ballState === 'boomerang') b.orbitAng = Math.atan2(b.y - p.y, b.x - p.x);
        }
        this.ballHits(b);
      } else {
        b.orbitAng += ORBIT_RAD_S * dt;
        b.orbitLeft -= dt;
        const nx = p.x + Math.cos(b.orbitAng) * ORBIT_R;
        const ny = p.y + Math.sin(b.orbitAng) * ORBIT_R;
        b.vx = (nx - b.x) / dt;
        b.vy = (ny - b.y) / dt;
        b.x = nx;
        b.y = ny;
        this.ballHits(b);
        if (!b.dead && b.orbitLeft <= 0) {
          if (AUTO_THROW) this.launch(b, false);
          else this.burst(b);
        }
      }
    }
  }

  private burst(b: Ent): void {
    if (b.dead) return;
    b.dead = true;
    this.emit({ type: 'burst', x: b.x, y: b.y, id: b.id, mass: b.mass });
    if (!b.fragment) this.dropGems(b.x, b.y, b.mass * 2, 'burst');
    // Heavy Return: split into fragments on the last hit.
    const hl = this.levels.heavy;
    if (hl > 0 && !b.fragment) {
      const n = HEAVY_FRAGMENTS[hl - 1]!;
      const a0 = Math.atan2(b.vy, b.vx);
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i - (n - 1) / 2) * 0.6);
        const f = this.alloc('ball', 'mite', b.x, b.y, BALL_R_PER_SQRT_MASS);
        if (!f) break;
        f.mass = 1;
        f.fragment = true;
        f.born = b.born;
        f.chunks.push({ kind: b.chunks[0]?.kind ?? 'mite', ang: 0 });
        f.vx = Math.cos(a) * FRAGMENT_SPEED;
        f.vy = Math.sin(a) * FRAGMENT_SPEED;
      }
    }
  }

  private batable(e: Ent): boolean {
    const b = ENEMY[e.kind].bat;
    return b === 'yes' || (b === 'dizzy' && e.state === 'dizzy');
  }

  private ballHits(b: Ent): void {
    const cap = massCap(this.levels);
    const orbiting = b.ballState !== 'fly';
    const dmgMul = b.ballState === 'launch' || b.ballState === 'boomerang' ? LAUNCH_DMG_MUL : 1;
    const toppled: Ent[] = [];
    this.near(b.x, b.y, b.r, (j) => {
      if (b.dead || j.dead) return;
      const dx = j.x - b.x;
      const dy = j.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      // Bombs: a batted Beetle explodes on its first impact; a Beetle inside a ball on the next one.
      if (b.bomb || b.bombs > 0) {
        if (b.bomb) b.bomb = false;
        else b.bombs--;
        this.explode(j.x, j.y, BATTED_BOMB_RADIUS, true);
        if (b.chunks.length === 1 && !orbiting) {
          this.burst(b);
          return;
        }
        if (j.dead) return;
      }
      if (b.owner && j.id === b.owner) {
        // BACKFIRE: a shell batted back into its thrower.
        j.hitCool = j.kind === 'bulk' ? BOSS_HIT_COOLDOWN : j.hitCool;
        this.stats.backfires++;
        this.emit({ type: 'backfire', x: j.x, y: j.y, hitstopMs: 90, shake: 0.5 });
        this.damage(j, DMG_PER_MASS * b.mass * 2);
        b.owner = 0;
        if (!orbiting) this.reflect(b, dx / d, dy / d, NONBAT_BOUNCE_KEEP);
        return;
      }
      if (this.batable(j) && !b.fragment) {
        if (b.mass >= cap) {
          this.emit({ type: 'shatter', x: j.x, y: j.y, kind: j.kind });
          this.killEnemy(j, 'shatter');
          return;
        }
        if (j.mass <= b.mass + STICK_MASS_SLACK) {
          b.mass = Math.min(cap, b.mass + j.mass);
          b.r = Math.max(b.r, BALL_R_PER_SQRT_MASS * Math.sqrt(b.mass));
          if (b.chunks.length < MAX_CHUNKS) b.chunks.push({ kind: j.kind, ang: Math.atan2(dy, dx) - b.spin });
          if (j.kind === 'beetle') b.bombs++;
          if (b.ballState === 'fly') {
            b.vx *= STICK_SLOWDOWN;
            b.vy *= STICK_SLOWDOWN;
          }
          this.stats.sticks++;
          this.emit({ type: 'stick', x: j.x, y: j.y, kind: j.kind, mass: b.mass, id: b.id });
          this.killEnemy(j, 'stick');
          return;
        }
        if (orbiting) {
          if (j.hitCool > 0) return;
          j.hitCool = BALL_HIT_COOLDOWN;
          this.damage(j, DMG_PER_MASS * b.mass * dmgMul);
          if (!j.dead) this.kick(j, dx / d, dy / d, 80);
          return;
        }
        if (b.pierce > 0) {
          b.pierce--;
          j.stun = STUN_TIME;
          this.kick(j, dx / d, dy / d, 90);
          return;
        }
        j.stun = STUN_TIME;
        j.hitAt = this.t;
        this.kick(j, dx / d, dy / d, 90);
        this.reflect(b, dx / d, dy / d, 0.7);
        this.emit({ type: 'bounce', x: (j.x + b.x) / 2, y: (j.y + b.y) / 2, kind: j.kind, mass: j.mass });
        return;
      }
      if (j.hitCool > 0) return;
      // Non-batable (or a fragment): 3 x m damage, the projectile bounces off (-30 %) unless it pierces/orbits.
      j.hitCool = j.kind === 'bulk' ? BOSS_HIT_COOLDOWN : BALL_HIT_COOLDOWN;
      if (j.kind === 'brick' && b.mass >= 3 && !b.fragment) {
        toppled.push(j);
        return;
      }
      this.damage(j, DMG_PER_MASS * b.mass * dmgMul);
      if (!j.dead && j.kind !== 'bulk') {
        this.emit({ type: 'bounce', x: j.x, y: j.y, kind: j.kind, mass: j.mass });
        if (ENEMY[j.kind].knock) this.kick(j, dx / d, dy / d, 40);
      }
      if (b.fragment) {
        b.dead = true;
        return;
      }
      if (!orbiting) {
        if (b.pierce > 0) b.pierce--;
        else this.reflect(b, dx / d, dy / d, NONBAT_BOUNCE_KEEP);
      }
    });
    if (toppled.length > 0) this.topple(toppled[0]!, b.mass);
  }

  private reflect(b: Ent, nx: number, ny: number, keep: number): void {
    const vn = b.vx * nx + b.vy * ny;
    if (vn > 0) {
      b.vx = (b.vx - 2 * vn * nx) * keep;
      b.vy = (b.vy - 2 * vn * ny) * keep;
    } else {
      b.vx *= keep;
      b.vy *= keep;
    }
    b.x -= nx * 4;
    b.y -= ny * 4;
  }

  /** TOPPLE: the struck brick is knocked out and pushes its neighbours while the push budget (m bricks) lasts. */
  private topple(first: Ent, mass: number): void {
    const wall = this.ents.filter((e) => e.type === 'enemy' && !e.dead && e.kind === 'brick' && e.wall === first.wall);
    const budget = Math.floor(mass);
    const out: Ent[] = [first];
    let lo = first.wallIdx - 1;
    let hi = first.wallIdx + 1;
    const byIdx = new Map(wall.map((e) => [e.wallIdx, e]));
    while (out.length < budget) {
      const a = byIdx.get(lo);
      const c = byIdx.get(hi);
      if (!a && !c) break;
      if (a) {
        out.push(a);
        lo--;
      }
      if (out.length < budget && c) {
        out.push(c);
        hi++;
      }
      if (!a && c) lo = -999;
      if (!c && a) hi = 999;
    }
    for (const k of out) {
      const ux = k.x - first.x;
      const uy = k.y - first.y;
      const l = Math.hypot(ux, uy) || 1;
      this.emit({ type: 'shatter', x: k.x, y: k.y, kind: 'brick', x2: ux / l, y2: uy / l });
      this.killEnemy(k, 'topple');
    }
    this.stats.topples++;
    this.emit({ type: 'topple', x: first.x, y: first.y, n: out.length, shake: 0.3 + 0.03 * out.length, hitstopMs: 60 });
  }

  // ---------------------------------------------------------------- puff window

  /** Bat direction (§3.2): outward through the enemy, bent <= 20 deg toward the densest group in a 60 deg cone. */
  private aim(e: Ent): number {
    const p = this.player;
    const out = Math.atan2(e.y - p.y, e.x - p.x);
    let sum = 0;
    let wsum = 0;
    for (const o of this.hashEnts) {
      if (o === e || o.dead || o.type !== 'enemy') continue;
      const dx = o.x - e.x;
      const dy = o.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > BAT_AIM_RANGE || d < 1) continue;
      const da = angDiff(Math.atan2(dy, dx), out);
      if (Math.abs(da) > (BAT_AIM_CONE_DEG / 2) * DEG) continue;
      const wgt = o.mass / (1 + d / 200);
      sum += da * wgt;
      wsum += wgt;
    }
    const bend = wsum > 0 ? Math.max(-BAT_AIM_BEND_DEG * DEG, Math.min(BAT_AIM_BEND_DEG * DEG, sum / wsum)) : 0;
    // G2: the boss is the target a bat bends to (its throws are the ammo, §3.9).
    const b = this.boss;
    if (b && !b.done && !b.ent.dead && b.state !== 'enter') {
      const bx = b.ent.x - e.x;
      const by = b.ent.y - e.y;
      if (Math.hypot(bx, by) < BOSS_AIM_RANGE) {
        const da = angDiff(Math.atan2(by, bx), out);
        if (Math.abs(da) <= (BOSS_AIM_CONE_DEG / 2) * DEG) return out + Math.max(-BOSS_AIM_BEND_DEG * DEG, Math.min(BOSS_AIM_BEND_DEG * DEG, da));
      }
    }
    return out + bend;
  }

  private batInWindow(): void {
    const p = this.player;
    if (p.puffT <= 0) return;
    const R = this.puffRadius;
    this.near(p.x, p.y, R, (e) => {
      if (e.dead || this.puffTouched.has(e.id)) return;
      this.puffTouched.add(e.id);
      const spec = ENEMY[e.kind];
      if (this.batable(e)) {
        // Momentum rule (G1.5): a moving auto-puff bats what lies in its front arc; a still one only shoves.
        const inArc = p.puffMode === 'radial'
          || (p.puffMode === 'front' && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.puffDir)) <= (AUTO_BAT_ARC_DEG / 2) * DEG);
        if (inArc) {
          this.bat(e);
          p.puffHit = true;
          return;
        }
        const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
        this.kick(e, (e.x - p.x) / d, (e.y - p.y) / d, SHOVE_PX / Math.sqrt(e.mass));
        e.stun = STUN_TIME;
        e.hitAt = this.t;
        if (e.kind === 'beetle' && e.fuse >= 0) e.fuse = Math.max(e.fuse, 0.6);
        p.puffHit = true;
        this.emit({ type: 'knock', x: e.x, y: e.y, kind: e.kind, mass: e.mass });
        return;
      }
      if (!spec.knock) return;
      const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      const dist = e.kind === 'brute' ? BRUTE_KNOCK : KNOCK_PX / Math.sqrt(e.mass);
      this.kick(e, (e.x - p.x) / d, (e.y - p.y) / d, dist);
      e.stun = STUN_TIME;
      e.hitAt = this.t;
      if (e.kind === 'charger' && e.state !== 'dizzy') e.state = 'walk';
      p.puffHit = true;
      this.emit({ type: 'knock', x: e.x, y: e.y, kind: e.kind, mass: e.mass });
    });
    // G2: throws about to land in reach are caught: batted (moving, in the arc) or deflected (shoved away).
    for (const l of this.ents) {
      if (l.type !== 'lob' || l.dead || this.puffTouched.has(l.id) || l.burstAt - this.t > LOB_CATCH_T + PUFF_WINDOW) continue;
      if (Math.hypot(l.x - p.x, l.y - p.y) - l.r >= R && Math.hypot(l.tx - p.x, l.ty - p.y) - l.r >= R) continue;
      this.puffTouched.add(l.id);
      const e = this.spawnEnemy(l.kind, l.x, l.y);
      if (!e) continue;
      l.dead = true;
      e.owner = l.owner;
      this.puffTouched.add(e.id);
      p.puffHit = true;
      const inArc = p.puffMode === 'radial'
        || (p.puffMode === 'front' && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.puffDir)) <= (AUTO_BAT_ARC_DEG / 2) * DEG);
      if (inArc) {
        this.bat(e);
        continue;
      }
      let dx = e.x - p.x;
      let dy = e.y - p.y;
      let d = Math.hypot(dx, dy);
      if (d < 1) {
        dx = Math.cos(p.puffDir + Math.PI);
        dy = Math.sin(p.puffDir + Math.PI);
        d = 1;
      }
      // Place it just outside the hurtbox and shove it on: a deflected throw never lands on Puffo.
      const out = HURT_R + e.r + 6;
      if (d < out) {
        e.x = p.x + (dx / d) * out;
        e.y = p.y + (dy / d) * out;
      }
      this.kick(e, dx / d, dy / d, LOB_DEFLECT_PX);
      e.stun = STUN_TIME;
      e.hitAt = this.t;
      if (e.kind === 'shell') {
        e.state = 'sit';
        e.aiT = SHELL_SIT;
      }
      this.emit({ type: 'knock', x: e.x, y: e.y, kind: e.kind, mass: e.mass });
    }
    // Pods can be batted (taken) too.
    for (const pod of this.ents) {
      if (pod.type !== 'pod' || pod.dead || pod.burstAt > 0) continue;
      if (Math.hypot(pod.x - p.x, pod.y - p.y) - POD_R < R) {
        this.takePod(pod);
        p.puffHit = true;
      }
    }
  }

  private bat(e: Ent): void {
    const p = this.player;
    const a = this.aim(e);
    const sp = BAT_SPEED + BAT_SPEED_PER_MASS * e.mass;
    const fromLobber = e.owner;
    const kind = e.kind;
    this.killEnemy(e, 'bat');
    this.makeBall(e, Math.cos(a) * sp + p.vx * BAT_INHERIT, Math.sin(a) * sp + p.vy * BAT_INHERIT);
    if (p.puffBats++ === 0) this.onFirstBat();
    e.owner = fromLobber;
    const hl = this.levels.heavy;
    e.pierce = hl > 0 ? HEAVY_PIERCE[hl - 1]! : 0;
    this.stats.bats++;
    this.emit({
      type: 'bat', x: e.x, y: e.y, id: e.id, kind, mass: e.mass,
      hitstopMs: Math.min(HITSTOP_MAX_MS, HITSTOP_BASE_MS + HITSTOP_PER_MASS_MS * e.mass),
      shake: SHAKE_BASE + SHAKE_PER_MASS * e.mass,
    });
    // Thunder Tail: lightning from the projectile to the nearest targets.
    const tl = this.levels.thunder;
    if (tl > 0) {
      const n = THUNDER_TARGETS[tl - 1]!;
      const cands: Array<[number, Ent]> = [];
      this.near(e.x, e.y, THUNDER_RANGE, (o) => {
        if (o !== e && !o.dead) cands.push([Math.hypot(o.x - e.x, o.y - e.y), o]);
      });
      cands.sort((x, y) => x[0] - y[0]);
      for (const [, o] of cands.slice(0, n)) {
        this.emit({ type: 'thunder', x: e.x, y: e.y, x2: o.x, y2: o.y });
        this.damage(o, THUNDER_DMG);
      }
    }
  }

  // ---------------------------------------------------------------- spikes, peas, mines, lobs, pods

  private moveMisc(dt: number): void {
    const p = this.player;
    // Pea Shooter (stun only, never damage: §3.0).
    const pl = this.levels.pea;
    if (pl > 0) {
      this.peaT += dt;
      const every = 1 / PEA_RATE[pl - 1]!;
      if (this.peaT >= every) {
        this.peaT = 0;
        let best: Ent | undefined;
        let bd = PEA_RANGE;
        for (const e of this.hashEnts) {
          if (e.dead || ENEMY[e.kind].harmless) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
        if (best) {
          const a = Math.atan2(best.y - p.y, best.x - p.x);
          const s = this.alloc('pea', 'mite', p.x, p.y, 8);
          if (s) {
            s.vx = Math.cos(a) * PEA_SPEED;
            s.vy = Math.sin(a) * PEA_SPEED;
            s.range = PEA_RANGE;
            this.emit({ type: 'pea', x: p.x, y: p.y });
          }
        }
      }
    }
    for (const s of this.ents) {
      if (s.dead) continue;
      if (s.type === 'spike' || s.type === 'pea') {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.travel += Math.hypot(s.vx, s.vy) * dt;
        if (s.travel > s.range) {
          s.dead = true;
          continue;
        }
        this.near(s.x, s.y, s.r, (e) => {
          if (s.dead || e.dead) return;
          s.dead = true;
          if (s.type === 'pea' && e.kind === 'bulk') {
            this.damage(e, BOSS_PEA_CHIP);
            this.stats.peaHits++;
          } else if (s.type === 'pea') {
            e.stun = Math.max(e.stun, PEA_STUN);
            e.hitAt = this.t;
            this.stats.peaHits++;
          } else this.damage(e, 1);
        });
      } else if (s.type === 'mine') {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (this.t >= s.burstAt) {
          s.dead = true;
          this.emit({ type: 'mine', x: s.x, y: s.y, r: s.range, shake: 0.2 });
          this.near(s.x, s.y, s.range, (e) => {
            this.damage(e, MINE_DMG);
          });
        }
      } else if (s.type === 'lob') {
        const k = 1 - Math.max(0, s.burstAt - this.t) / (s.range || LOB_FLIGHT);
        s.x = s.ox + (s.tx - s.ox) * k;
        s.y = s.oy + (s.ty - s.oy) * k;
        if (k >= 1) {
          s.dead = true;
          const sh = this.spawnEnemy(s.kind, s.tx, s.ty);
          this.emit({ type: 'land', x: s.tx, y: s.ty, kind: s.kind });
          if (sh) {
            sh.owner = s.owner;
            if (s.kind === 'shell') {
              sh.state = 'sit';
              sh.aiT = SHELL_SIT;
            }
          }
          // Harmless boss throws (crates, iron weights) hurt only as they land in their ring.
          if (ENEMY[s.kind].harmless && Math.hypot(p.x - s.tx, p.y - s.ty) < s.r + HURT_R) this.takeHit(sh, `land-${s.kind}`);
        }
      }
    }
  }

  private pods(): void {
    const p = this.player;
    if (this.xp >= this.nextPodXp && !this.podDue) {
      this.podDue = true;
      this.podStep = Math.max(POD_XP_MIN_STEP, this.podStep * POD_XP_GROWTH);
      this.nextPodXp += this.podStep;
    }
    const groups = new Map<number, Ent[]>();
    for (const pod of this.ents) {
      if (pod.type !== 'pod' || pod.dead) continue;
      if (pod.burstAt > 0) {
        if (this.t >= pod.burstAt) {
          pod.dead = true;
          this.emit({ type: 'podBurst', x: pod.x, y: pod.y });
        }
        continue;
      }
      pod.age += SIM_DT;
      if (pod.age < 0.5 && pod.state === 'fall') {
        continue;
      }
      if (pod.state === 'fall') {
        pod.state = 'live';
        this.emit({ type: 'podLand', x: pod.x, y: pod.y, r: POD_SHOCK_R });
        this.near(pod.x, pod.y, POD_SHOCK_R, (e) => {
          const d = Math.hypot(e.x - pod.x, e.y - pod.y) || 1;
          this.kick(e, (e.x - pod.x) / d, (e.y - pod.y) / d, POD_SHOCK_PX);
          e.stun = Math.max(e.stun, 0.3);
        });
      }
      if (Math.hypot(pod.x - p.x, pod.y - p.y) < POD_R + HURT_R) {
        this.takePod(pod);
        continue;
      }
      const g = groups.get(pod.group) ?? [];
      g.push(pod);
      groups.set(pod.group, g);
    }
    for (const g of groups.values()) {
      if (g[0]!.age >= POD_LIFE + 0.5) {
        this.bumpCombo(POD_IDLE_COMBO);
        this.stats.podsIdle++;
        for (const pod of g) {
          pod.dead = true;
          this.emit({ type: 'podBurst', x: pod.x, y: pod.y });
        }
      }
    }
  }

  private dropPods(): void {
    this.podDue = false;
    const p = this.player;
    const offer: PodKind[] = makeOffer(this.rng, this.levels, this.podOffers++);
    if (offer.length === 0) return;
    if (this.podOffers > 1 && p.hearts < p.maxHearts && this.rng() < HEART_POD_CHANCE) offer[offer.length - 1] = 'heart';
    // Rotate the triangle so the most pods sit on clear escape headings (§3.7: inside the escape arcs).
    const esc = this.escape();
    const n = esc.clear.length;
    let bestK = 0;
    let bestScore = -1;
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let i = 0; i < offer.length; i++) if (esc.clear[Math.round(k + (i * n) / 3) % n]) s++;
      if (s > bestScore) {
        bestScore = s;
        bestK = k;
      }
    }
    const group = ++this.podGroup;
    offer.forEach((id, i) => {
      const a = ((bestK + (i * n) / 3) / n) * Math.PI * 2;
      const pod = this.alloc('pod', 'mite', p.x + Math.cos(a) * POD_RING, p.y + Math.sin(a) * POD_RING, POD_R);
      if (!pod) return;
      pod.upgrade = id;
      pod.group = group;
      pod.state = 'fall';
    });
    this.emit({ type: 'podDrop', x: p.x, y: p.y, n: offer.length });
  }

  private takePod(pod: Ent): void {
    const p = this.player;
    pod.dead = true;
    if (pod.upgrade === 'heart') {
      p.hearts = Math.min(p.maxHearts, p.hearts + 1);
    } else {
      this.levels[pod.upgrade] = Math.min(4, this.levels[pod.upgrade] + 1);
    }
    this.stats.pods++;
    this.bumpCombo();
    this.emit({ type: 'podTake', x: pod.x, y: pod.y, kind: pod.upgrade, level: pod.upgrade === 'heart' ? 0 : this.levels[pod.upgrade] });
    for (const o of this.ents) {
      if (o.type === 'pod' && !o.dead && o.group === pod.group && o.burstAt === 0) o.burstAt = this.t + POD_BURST_AFTER;
    }
    // A pod pick vacuums every gem (§3.7).
    for (const g of this.ents) if (g.type === 'gem') g.age = Math.max(g.age, GEM_HOMING_AGE);
  }

  // ---------------------------------------------------------------- contacts

  private playerContacts(): void {
    const p = this.player;
    this.near(p.x, p.y, HURT_R + GRAZE_OUT + 4, (e) => {
      if (e.dead) return;
      const spec = ENEMY[e.kind];
      if (spec.harmless) return;
      if (e.kind === 'bulk' && this.boss?.airborne) return;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const edge = d - (HURT_R + e.r);
      if (edge < 0) {
        e.grazeIn = false;
        const ux = (e.x - p.x) / (d || 1);
        const uy = (e.y - p.y) / (d || 1);
        if (p.iframes > 0 || this.god) {
          if (this.god && p.iframes <= 0) {
            this.kick(e, ux, uy, CONTACT_KNOCK * 0.5);
            e.stun = Math.max(e.stun, 0.3);
          }
          return;
        }
        if (e.kind !== 'brick') {
          this.kick(e, ux, uy, CONTACT_KNOCK);
          e.stun = Math.max(e.stun, STUN_TIME);
        }
        this.takeHit(e);
        return;
      }
      if (edge < GRAZE_IN) e.grazeIn = true;
    });
    // Graze exits are checked for every enemy that was in (it may have left the query radius in one step).
    for (const e of this.hashEnts) {
      if (!e.grazeIn || e.dead) continue;
      const edge = Math.hypot(e.x - p.x, e.y - p.y) - (HURT_R + e.r);
      if (edge >= GRAZE_OUT) {
        e.grazeIn = false;
        if (this.t >= e.grazeNext) {
          e.grazeNext = this.t + GRAZE_REPEAT;
          this.stats.grazes++;
          this.bumpCombo();
          this.emit({ type: 'graze', x: (e.x + p.x) / 2, y: (e.y + p.y) / 2, close: 1 });
        }
      }
    }
  }

  private takeHit(e: Ent | undefined, why?: string): void {
    const p = this.player;
    if (p.iframes > 0 || this.god || this.dead) return;
    p.hearts--;
    p.iframes = IFRAMES;
    this.stats.hits++;
    const lvl = bloomLevel(this.combo);
    this.combo = BLOOM_THRESHOLDS[Math.max(0, lvl - 1)]!;
    this.comboIdle = 0;
    this.emit({ type: 'hit', x: p.x, y: p.y, kind: why ?? e?.kind, hitstopMs: 70, shake: 0.5 });
    if (p.hearts <= 0) {
      this.dead = true;
      this.deathT = this.t;
      this.emit({ type: 'death', x: p.x, y: p.y });
    }
  }

  /** Gem regen (G1.5): while hurt, HEAL_XP x 2^heals gem value restores one heart; nothing is banked at full hearts. */
  private heal(value: number): void {
    const p = this.player;
    if (p.hearts >= p.maxHearts) {
      this.healXp = 0;
      return;
    }
    this.healXp += value;
    if (this.healXp >= HEAL_XP * HEAL_XP_GROWTH ** this.stats.heals) {
      this.healXp = 0;
      p.hearts++;
      this.stats.heals++;
      this.emit({ type: 'heal', x: p.x, y: p.y, n: p.hearts });
    }
  }

  // ---------------------------------------------------------------- density (R09)

  /**
   * Walker density cap around Puffo (G1.5, R09): hostile non-swarm walkers within NEAR_R above nearCap(t) give up
   * (the farthest first) and flee. Hordes still come in swarm arcs and fresh waves, but a player who kills nothing is
   * never buried by stragglers that pile up.
   */
  private capDensity(): void {
    const p = this.player;
    const near: Array<[number, Ent]> = [];
    for (const e of this.ents) {
      if (e.type !== 'enemy' || e.dead || e.swarm || e.state !== 'walk') continue;
      const spec = ENEMY[e.kind];
      if (spec.harmless || e.kind === 'buzzer' || e.kind === 'brick' || e.kind === 'spiker' || e.kind === 'shell') continue;
      if (e.kind === 'beetle' && e.fuse >= 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < NEAR_R) near.push([d, e]);
    }
    const cap = nearCap(this.t);
    this.nearWalkers = near.length;
    if (near.length <= cap) return;
    near.sort((a, b) => b[0] - a[0]);
    for (let i = 0; i < near.length - cap; i++) {
      near[i]![1].state = 'flee';
      this.stats.fled++;
    }
    this.nearWalkers = cap;
  }

  // ---------------------------------------------------------------- gems

  private moveGems(dt: number): void {
    const p = this.player;
    const magnet = GEM_MAGNET_R * (1 + MAGNET_STEP * this.levels.magnet);
    for (const g of this.ents) {
      if (g.type !== 'gem' || g.dead) continue;
      g.age += dt;
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy);
      if (g.age < GEM_SETTLE) {
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.vx *= 0.9;
        g.vy *= 0.9;
        continue;
      }
      if (d < GEM_PICKUP_R) {
        g.dead = true;
        for (const o of this.ents) {
          if (o === g || o.type !== 'gem' || o.dead || o.state !== 'home') continue;
          if (Math.hypot(o.x - p.x, o.y - p.y) < GEM_ABSORB_R) {
            g.value += o.value;
            o.dead = true;
          }
        }
        this.xp += g.value;
        this.heal(g.value);
        this.stats.pickups++;
        this.stats.gemValue += g.value;
        this.emit({ type: 'gem', x: g.x, y: g.y, n: this.stats.pickups, mass: g.value });
        continue;
      }
      if (d < magnet || g.age >= GEM_HOMING_AGE) {
        const sp = Math.max(GEM_MAGNET_SPEED, Math.hypot(p.vx, p.vy) * 1.3);
        const k = Math.min(d, sp * dt) / d;
        g.x += dx * k;
        g.y += dy * k;
        g.state = 'home';
        // Homing gems that touch coalesce: one bigger gem, one pickup.
        for (const o of this.ents) {
          if (o === g || o.type !== 'gem' || o.dead || o.state !== 'home') continue;
          if (Math.abs(o.x - g.x) < GEM_COALESCE_R && Math.abs(o.y - g.y) < GEM_COALESCE_R) {
            g.value += o.value;
            o.dead = true;
          }
        }
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= 0.9;
      g.vy *= 0.9;
    }
  }

  // ---------------------------------------------------------------- cleanup / combo

  private cleanup(): void {
    const p = this.player;
    let w = 0;
    for (let i = 0; i < this.ents.length; i++) {
      const e = this.ents[i]!;
      if (!e.dead && e.type === 'enemy') {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        const spec = ENEMY[e.kind];
        if (spec.harmless && this.t - e.born > CARCASS_LIFE) {
          e.dead = true;
          this.enemyCount--;
        } else if (e.state === 'flee' && d > FLEE_DESPAWN) {
          e.dead = true;
          this.enemyCount--;
        } else if (d > RECYCLE_DIST && e.kind !== 'bulk') {
          if (e.kind === 'buzzer' || e.kind === 'brick' || e.kind === 'shell' || spec.harmless) {
            if (d > RECYCLE_DIST + 300 || e.kind !== 'brick') {
              e.dead = true;
              this.enemyCount--;
            }
          } else this.director.recycle(this, e);
        }
      } else if (!e.dead && (e.type === 'ball' && e.ballState === 'fly') && Math.hypot(e.x - p.x, e.y - p.y) > RECYCLE_DIST + 400) {
        e.dead = true;
      }
      if (!e.dead) this.ents[w++] = e;
    }
    this.ents.length = w;
    let n = 0;
    for (const e of this.ents) if (e.type === 'enemy') n++;
    this.enemyCount = n;
  }

  private updateCombo(dt: number): void {
    this.comboIdle += dt;
    if (this.combo > 0 && this.comboIdle > COMBO_DECAY) this.combo = 0;
    // The leak: Bloom tracks the recent kill rate (a negative idle = frozen by the test hook).
    if (this.comboIdle >= 0) this.combo -= this.combo * COMBO_LEAK * dt;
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
