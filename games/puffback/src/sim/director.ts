import {
  AHEAD_ARC_DEG, AHEAD_SHARE, ESCAPE_WALKER_MUL, AMMO_GUARANTEE_S, AMMO_RANGE, ENEMY, ESCALATION, GEM_SPRINKLE, MAX_DELAY_SLOTS,
  MAX_ENEMIES, NEAR_CAP, SPIKER_MAX, MAX_LOBBERS, MAX_WALLS, SECTOR_DEG, SWARM_GAP_HOLD, RECYCLE_AHEAD, FORECAST_S, FORECAST_MIN, SWARM_ARC_DEG, SWARM_EVERY, SWARM_MAX, SWARM_MAX_AT, SWARM_MIN, UNLOCK,
  WALL_GAP, WALL_SPEED, type EnemyKind,
  GEM_TRAIL_EVERY, GEM_TRAIL_FROM, GEM_TRAIL_GAP, GEM_TRAIL_N, GEM_TRAIL_UNTIL, JUNK_CHANCE, JUNK_MAX, JUNK_UNTIL,
  MINI_SWARM_AT, MINI_SWARM_ARC_DEG, MINI_SWARM_N, BOSS_TARGET_SHARE,
} from '../tuning.ts';
import { eighthLength } from './beat.ts';
import { escapeArc, type Threat } from './fairness.ts';
import { mulberry32, randInt, type Rng } from './rng.ts';
import { edgePoint, inView } from './view.ts';
import type { Ent, World } from './world.ts';

/**
 * Beat director (spec §3.5, §3.8): every spawn lands on an 8th-grid slot, 60 px outside the view and >= 400 px from
 * Puffo, by instrument (crash = swarm arcs, kick = heavies, snare = Mite groups, hats = Buzzer lines / gem
 * sprinkles). It tops the alive count up to the escalation target and never spawns below the floor; every unit
 * passes the escape-arc validator (§3.11) or is delayed to the next slot, then dropped.
 */
export type Inst = 'crash' | 'kick' | 'snare' | 'hat';

export interface SpawnRec {
  t: number;
  kind: EnemyKind;
  unit: string;
  inst: Inst;
  x: number;
  y: number;
  /** Puffo and camera at spawn time. */
  px: number;
  py: number;
  inView: boolean;
  dist: number;
}

type Unit =
  | { u: 'group'; enemy: EnemyKind; n: number }
  | { u: 'single'; enemy: EnemyKind }
  | { u: 'buzzers'; n: number }
  | { u: 'wall' }
  | { u: 'swarm'; n?: number; arc?: number }
  | { u: 'gems' };

/** Walkers moved straight toward Puffo for FORECAST_S (never closer than FORECAST_MIN): where they will be soon. */
function forecast(threats: Threat[], px: number, py: number): Threat[] {
  return threats.map((t) => {
    if (t.kind !== 'seek') return t;
    const dx = px - t.x;
    const dy = py - t.y;
    const d = Math.hypot(dx, dy);
    const move = Math.max(0, Math.min(t.speed * FORECAST_S, d - FORECAST_MIN));
    return { ...t, x: t.x + (dx / (d || 1)) * move, y: t.y + (dy / (d || 1)) * move };
  });
}

/** Mean spawn point of a unit (the swarm's arc centre lies opposite its open side). */
function first0(spots: Array<{ x: number; y: number }>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const s of spots) {
    x += s.x;
    y += s.y;
  }
  return { x: x / spots.length, y: y / spots.length };
}

export function escalation(t: number): { target: number; floor: number } {
  const rows = ESCALATION;
  for (let i = 0; i < rows.length - 1; i++) {
    const [ta, na, fa] = rows[i]!;
    const [tb, nb, fb] = rows[i + 1]!;
    if (t < tb) {
      const k = Math.max(0, (t - ta) / (tb - ta));
      return { target: na + (nb - na) * k, floor: fa + (fb - fa) * k };
    }
  }
  const last = rows[rows.length - 1]!;
  return { target: last[1], floor: last[2] };
}

/** Max hostile non-swarm walkers within NEAR_R of Puffo at run time t (R09 density cap, G1.5). */
export function nearCap(t: number): number {
  const rows = NEAR_CAP;
  for (let i = 0; i < rows.length - 1; i++) {
    const [ta, na] = rows[i]!;
    const [tb, nb] = rows[i + 1]!;
    if (t < tb) return Math.round(na + (nb - na) * Math.max(0, (t - ta) / (tb - ta)));
  }
  return rows[rows.length - 1]![1];
}

const HEAVIES: ReadonlyArray<readonly [EnemyKind | 'wall', number]> = [
  ['crab', 3], ['lobber', 1], ['beetle', 1.4], ['charger', 1.2], ['brute', 0.8], ['spiker', 1], ['wall', 0.6],
];

export class Director {
  readonly log: SpawnRec[] = [];
  /** Per-unit records for the audio accents (time + instrument). */
  readonly accents: Array<{ t: number; inst: Inst }> = [];
  private readonly rng: Rng;
  private credit = 0;
  private nextSwarm: number;
  private nextBuzzer = UNLOCK.buzzer;
  private nextWall = UNLOCK.wall;
  private wallId = 0;
  private forceAmmo = false;
  private sprinkled = false;
  private delayed: { unit: Unit; tries: number } | undefined;
  /** Beats without a batable in range (ammo guarantee). */
  ammoMiss = 0;
  private phrase = -1;
  private gapAngle = 0;
  private gapUntil = -1;
  private sectors: number[] = [0];
  dropped = 0;
  delays = 0;
  /** G2 gently busy start: its own stream so the main spawn sequence is unchanged by the extras. */
  private readonly extraRng: Rng;
  private miniDone = false;
  private nextTrail = GEM_TRAIL_FROM;

  constructor(seed: number) {
    this.rng = mulberry32(seed * 104729 + 7);
    this.extraRng = mulberry32(seed * 7717 + 3);
    this.nextSwarm = UNLOCK.swarm;
  }

  /**
   * G2 (G1.5 concern 3, "the first 45 s may feel empty"): harmless drifting junk (ammo that never hurts) and gem trails
   * ahead of Puffo keep the opening gently busy without adding danger.
   */
  private earlyExtras(w: World, t: number): void {
    const p = w.player;
    const r = this.extraRng;
    if (t >= this.nextTrail && t <= GEM_TRAIL_UNTIL) {
      this.nextTrail = t + GEM_TRAIL_EVERY;
      const moving = Math.hypot(p.vx, p.vy) > 60;
      const a = moving ? Math.atan2(p.vy, p.vx) + (r() - 0.5) * 1.2 : r() * Math.PI * 2;
      w.layTrail(p.x + Math.cos(a) * 190, p.y + Math.sin(a) * 190, a, GEM_TRAIL_N, GEM_TRAIL_GAP);
      this.accents.push({ t, inst: 'hat' });
    }
    if (t < JUNK_UNTIL && r() < JUNK_CHANCE) {
      let junk = 0;
      for (const e of w.ents) if (e.type === 'enemy' && !e.dead && e.kind === 'junk') junk++;
      if (junk >= JUNK_MAX) return;
      const a = r() * Math.PI * 2;
      const pos = edgePoint(w.view, w.camera.x, w.camera.y, p.x, p.y, a);
      const j = w.spawnEnemy('junk', pos.x, pos.y);
      if (!j) return;
      // Drifts across, passing 100-260 px from Puffo's spot: easy ammo to steer into.
      const side = r() < 0.5 ? -1 : 1;
      const tx = p.x + Math.cos(a + (side * Math.PI) / 2) * (100 + r() * 160);
      const ty = p.y + Math.sin(a + (side * Math.PI) / 2) * (100 + r() * 160);
      j.heading = Math.atan2(ty - j.y, tx - j.x);
      w.emit({ type: 'spawn', x: j.x, y: j.y, kind: 'junk', inst: 'hat', n: 1 });
    }
  }

  // ---------------------------------------------------------------- beat hooks

  /** Ammo guarantee (§3.2): during the first 60 s a batable enemy is within 200 px on >= 1 of every 2 beats. */
  onBeat(w: World, _beat: number): void {
    if (w.t > AMMO_GUARANTEE_S) return;
    const p = w.player;
    let has = false;
    let rushing = false;
    let best: Ent | undefined;
    let bd = 1100;
    for (const e of w.ents) {
      if (e.type !== 'enemy' || e.dead) continue;
      const spec = ENEMY[e.kind];
      if (spec.bat !== 'yes') continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < AMMO_RANGE - 12 && !spec.harmless) has = true;
      if (e.rush) rushing = true;
      if (!e.swarm && !spec.harmless && d < bd) {
        bd = d;
        best = e;
      }
    }
    if (has) {
      this.ammoMiss = 0;
      return;
    }
    this.ammoMiss++;
    // Rush the nearest batable in; with none around (or a miss streak), also spawn a Mite pair ahead.
    if (best) best.rush = true;
    if (!best || (rushing && this.ammoMiss >= 2)) this.forceAmmo = true;
  }

  /** Stragglers left > 1400 px behind re-enter mostly ahead of a moving Puffo: running away never empties the screen. */
  recycle(w: World, e: Ent): void {
    const p = w.player;
    const moving = Math.hypot(p.vx, p.vy) > 50;
    const a = moving && this.rng() < RECYCLE_AHEAD
      ? this.avoidGap(w, Math.atan2(p.vy, p.vx) + (this.rng() - 0.5) * ((AHEAD_ARC_DEG * Math.PI) / 180))
      : this.angle(w);
    const pos = edgePoint(w.view, w.camera.x, w.camera.y, w.player.x, w.player.y, a);
    e.x = pos.x;
    e.y = pos.y;
    e.kbx = 0;
    e.kby = 0;
    e.heading = Math.atan2(w.player.y - e.y, w.player.x - e.x);
  }

  // ---------------------------------------------------------------- slots

  onSlot(w: World, t: number, slot: number, bar: number): void {
    const inst: Inst = slot === 0 && bar % 2 === 0 ? 'crash' : slot % 4 === 0 ? 'kick' : slot % 2 === 0 ? 'snare' : 'hat';
    const esc = escalation(t);
    const floor = esc.floor;
    // During a boss the alive target falls (§3.8): the boss and its throws are the threat.
    const target = w.boss && !w.boss.done ? esc.target * BOSS_TARGET_SHARE : esc.target;
    if (inst === 'hat') this.earlyExtras(w, t);
    this.credit = Math.min(this.credit + floor * eighthLength(t + 1e-9), 6);
    if (this.delayed) {
      const d = this.delayed;
      this.delayed = undefined;
      this.tryUnit(w, t, d.unit, inst, d.tries);
      return;
    }
    if (w.enemyCount >= MAX_ENEMIES - 2) return;
    const alive = w.alive;
    const deficit = target - alive;
    const unit = this.pick(w, t, inst, deficit);
    if (unit) this.tryUnit(w, t, unit, inst, 0);
  }

  private pick(w: World, t: number, inst: Inst, deficit: number): Unit | undefined {
    if (!this.sprinkled && inst === 'hat' && t > 0.2) {
      this.sprinkled = true;
      return { u: 'gems' };
    }
    if (inst === 'crash' && t >= this.nextSwarm) {
      this.nextSwarm = t + SWARM_EVERY[0] + this.rng() * (SWARM_EVERY[1] - SWARM_EVERY[0]);
      return { u: 'swarm' };
    }
    if (this.forceAmmo) {
      this.forceAmmo = false;
      return { u: 'group', enemy: 'mite', n: 2 };
    }
    if (inst === 'crash' && !this.miniDone && t >= MINI_SWARM_AT) {
      this.miniDone = true;
      return { u: 'swarm', n: MINI_SWARM_N, arc: MINI_SWARM_ARC_DEG };
    }
    // Density cap (R09): with the walkers around Puffo at the cap, only line units (Buzzers, walls) may come.
    const full = w.nearWalkers >= nearCap(t);
    const want = (deficit > 0.5 || this.credit >= 1) && !full;
    const late = t > 240 ? 2 : t > 120 ? 1 : 0;
    if (inst === 'kick' || inst === 'crash') {
      // Heavies get first call on the kick, so a passive player still meets the whole roster.
      if (deficit > 0.5 || this.credit >= 0.3) {
        const h = this.heavy(w, t, full);
        if (h && this.rng() < 0.75) return h;
      }
      if (want && deficit >= 2) return { u: 'group', enemy: 'mite', n: Math.min(10, Math.max(2 + late, Math.round(deficit / 3))) };
      return undefined;
    }
    if (inst === 'hat' && t >= this.nextBuzzer && (deficit > 0.5 || this.credit >= 1)) {
      this.nextBuzzer = t + 5 + this.rng() * 4;
      return { u: 'buzzers', n: randInt(this.rng, 3, 5) };
    }
    if (!want) return undefined;
    if (inst === 'snare') {
      const n = deficit > 0.5
        ? Math.max(2, Math.min(4 + late * 3, Math.round(2 + deficit / 3 + this.rng() * 1.5)))
        : Math.max(2, Math.min(4 + late * 2, Math.round(this.credit)));
      if (t >= UNLOCK.splitter && this.rng() < 0.25) return { u: 'group', enemy: 'splitter', n: Math.max(1, Math.round(n / 2)) };
      return { u: 'group', enemy: 'mite', n };
    }
    // hats
    if (deficit >= 6) return { u: 'group', enemy: 'mite', n: Math.min(6, Math.round(deficit / 4)) };
    if (deficit >= 3) return { u: 'single', enemy: 'mite' };
    return undefined;
  }

  private heavy(w: World, t: number, full = false): Unit | undefined {
    let lobbers = 0;
    let walls = 0;
    let chargers = 0;
    let spikers = 0;
    for (const e of w.ents) {
      if (e.type !== 'enemy' || e.dead) continue;
      if (e.kind === 'spiker' && e.state !== 'flee') spikers++;
      if (e.kind === 'lobber') lobbers++;
      else if (e.kind === 'charger') chargers++;
      else if (e.kind === 'brick') walls = Math.max(walls, 1);
    }
    const opts: Array<[EnemyKind | 'wall', number]> = [];
    for (const [k, wgt] of HEAVIES) {
      if (t < UNLOCK[k]) continue;
      // At the density cap only units that do not pile up on Puffo (lobbers hold off, spikers drift, walls cross).
      if (full && k !== 'lobber' && k !== 'spiker' && k !== 'wall') continue;
      if (k === 'lobber' && lobbers >= MAX_LOBBERS) continue;
      if (k === 'charger' && chargers >= 4) continue;
      if (k === 'spiker' && spikers >= SPIKER_MAX[0] + Math.floor((t - UNLOCK.spiker) / SPIKER_MAX[1])) continue;
      if (k === 'wall' && (walls >= MAX_WALLS || t < this.nextWall)) continue;
      opts.push([k, wgt]);
    }
    if (opts.length === 0) return undefined;
    // Spikers (puff-proof, must be dodged) grow in share after they unlock: the late threat a perfect puff cannot fix.
    for (const o of opts) if (o[0] === 'spiker') o[1] *= 1 + Math.max(0, t - UNLOCK.spiker) / 90;
    const total = opts.reduce((a, o) => a + o[1], 0);
    let r = this.rng() * total;
    for (const [k, wgt] of opts) {
      r -= wgt;
      if (r < 0) {
        if (k === 'wall') {
          this.nextWall = t + 25 + this.rng() * 10;
          return { u: 'wall' };
        }
        return { u: 'single', enemy: k };
      }
    }
    return undefined;
  }

  /** Ahead bias (§3.5): 40 % inside the 120 deg arc ahead of Puffo's velocity, the rest anywhere. */
  private angle(w: World): number {
    const p = w.player;
    if (Math.hypot(p.vx, p.vy) > 50 && this.rng() < AHEAD_SHARE) {
      return this.avoidGap(w, Math.atan2(p.vy, p.vx) + (this.rng() - 0.5) * ((AHEAD_ARC_DEG * Math.PI) / 180));
    }
    // The rest come from this phrase's sectors (waves from a side): scattered singles would block every heading.
    const phrase = Math.floor(w.beatIndex / 8);
    if (phrase !== this.phrase) {
      this.phrase = phrase;
      this.sectors = [this.rng() * Math.PI * 2];
      if (this.rng() < 0.5) this.sectors.push(this.sectors[0]! + Math.PI * (0.6 + this.rng() * 0.8));
    }
    const base = this.sectors[Math.floor(this.rng() * this.sectors.length)]!;
    return this.avoidGap(w, base + (this.rng() - 0.5) * ((SECTOR_DEG * Math.PI) / 180));
  }

  /** For a few seconds after a swarm arc nothing spawns into its open side (the escape gap stays open). */
  private avoidGap(w: World, a: number): number {
    if (w.t > this.gapUntil) return a;
    let d = a - this.gapAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) < Math.PI / 2 ? this.gapAngle + Math.PI + d : a;
  }

  // ---------------------------------------------------------------- placing units

  private layout(w: World, unit: Unit): Array<{ kind: EnemyKind; x: number; y: number; o?: { wall?: number; wallIdx?: number; swarm?: boolean }; vx?: number; vy?: number; heading?: number }> {
    const v = w.view;
    const p = w.player;
    const cx = w.camera.x;
    const cy = w.camera.y;
    const out: ReturnType<Director['layout']> = [];
    if (unit.u === 'group' || unit.u === 'single') {
      const n = unit.u === 'group' ? unit.n : 1;
      const enemy = unit.enemy;
      const a = this.angle(w);
      const spread = ENEMY[enemy].size * 1.1;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * spread;
        const base = edgePoint(v, cx, cy, p.x, p.y, a, (i % 2) * spread * 0.6);
        const d = Math.hypot(base.x - p.x, base.y - p.y);
        const aa = a + off / d;
        out.push({ kind: enemy, ...edgePoint(v, cx, cy, p.x, p.y, aa, (i % 2) * spread * 0.6) });
      }
    } else if (unit.u === 'buzzers') {
      const a = this.angle(w);
      const start = edgePoint(v, cx, cy, p.x, p.y, a);
      const heading = Math.atan2(p.y - start.y, p.x - start.x);
      for (let i = 0; i < unit.n; i++) {
        out.push({ kind: 'buzzer', x: start.x - Math.cos(heading) * 72 * i, y: start.y - Math.sin(heading) * 72 * i, heading });
      }
    } else if (unit.u === 'swarm') {
      const n = Math.min(MAX_ENEMIES - w.enemyCount, unit.n ?? Math.round(SWARM_MIN + (SWARM_MAX - SWARM_MIN) * Math.max(0, Math.min(1, (w.t - UNLOCK.swarm) / (SWARM_MAX_AT - UNLOCK.swarm)))));
      const open = w.escape().bestAngle;
      this.gapAngle = open;
      this.gapUntil = w.t + SWARM_GAP_HOLD;
      const arc = ((unit.arc ?? SWARM_ARC_DEG) * Math.PI) / 180;
      const mid = open + Math.PI;
      for (let i = 0; i < n; i++) {
        const a = mid + ((n === 1 ? 0.5 : i / (n - 1)) - 0.5) * arc;
        out.push({ kind: 'mite', ...edgePoint(v, cx, cy, p.x, p.y, a, (i % 2) * 30), o: { swarm: true } });
      }
    } else if (unit.u === 'wall') {
      // A line of 6-10 bricks drifting across the view at 70 px/s, with a >= 160 px gap near Puffo's line.
      const dirs = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
      const d = dirs[Math.floor(this.rng() * 4)]!;
      const ux = Math.cos(d);
      const uy = Math.sin(d);
      const half = Math.abs(ux) > 0.5 ? v.w / 2 : v.h / 2;
      const back = Math.max(half + 60 + 40, 440);
      const ccx = (Math.abs(ux) > 0.5 ? cx : p.x) - ux * back;
      const ccy = (Math.abs(uy) > 0.5 ? cy : p.y) - uy * back;
      const n = randInt(this.rng, 6, 10);
      const size = ENEMY.brick.size;
      const gapSlots = Math.ceil(WALL_GAP / size);
      const total = n + gapSlots;
      const gapAt = randInt(this.rng, 1, n - 1);
      const id = ++this.wallId;
      let idx = 0;
      for (let k = 0; k < total; k++) {
        if (k >= gapAt && k < gapAt + gapSlots) continue;
        const off = (k - (total - 1) / 2) * size;
        out.push({ kind: 'brick', x: ccx - uy * off, y: ccy + ux * off, o: { wall: id, wallIdx: k }, vx: ux * WALL_SPEED, vy: uy * WALL_SPEED });
        idx++;
      }
    }
    return out;
  }

  private threatsOf(spots: ReturnType<Director['layout']>): Threat[] {
    return spots.map((s) => {
      const spec = ENEMY[s.kind];
      const r = (spec.size * 0.9) / 2;
      if (s.kind === 'brick') return { kind: 'line', x: s.x, y: s.y, vx: s.vx ?? 0, vy: s.vy ?? 0, r } as Threat;
      if (s.kind === 'buzzer') {
        const h = s.heading ?? 0;
        return { kind: 'line', x: s.x, y: s.y, vx: Math.cos(h) * spec.speed, vy: Math.sin(h) * spec.speed, r: r + 30 } as Threat;
      }
      return { kind: 'seek', x: s.x, y: s.y, r, speed: (s.o?.swarm ? 80 : spec.speed) * ESCAPE_WALKER_MUL } as Threat;
    });
  }

  private tryUnit(w: World, t: number, unit: Unit, inst: Inst, tries: number): void {
    const p = w.player;
    if (unit.u === 'gems') {
      const a = Math.hypot(p.vx, p.vy) > 30 ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
      for (let i = 0; i < GEM_SPRINKLE; i++) w.dropGems(p.x + Math.cos(a) * (150 + i * 46), p.y + Math.sin(a) * (150 + i * 46), 1);
      this.accents.push({ t, inst: 'hat' });
      w.emit({ type: 'spawn', x: p.x, y: p.y, kind: 'gems', inst: 'hat', n: GEM_SPRINKLE });
      return;
    }
    const spots = this.layout(w, unit);
    if (spots.length === 0) return;
    // Fairness (§3.11): a unit may not take the escape run below 3 (or shrink it when it already is).
    const before = w.escape();
    const extra = this.threatsOf(spots);
    const after = w.escape(extra);
    // Also judge the unit where walkers will be FORECAST_S later (they converge): spawns that would close the last
    // escape arc a couple of seconds from now are delayed too.
    const base = w.threats();
    const fBefore = escapeArc(p.x, p.y, forecast(base, p.x, p.y));
    const fAfter = escapeArc(p.x, p.y, forecast([...base, ...extra], p.x, p.y));
    const fair = (after.ok || after.run >= before.run) && (fAfter.ok || fAfter.run >= fBefore.run);
    if (!fair) {
      if (tries + 1 >= MAX_DELAY_SLOTS) this.dropped++;
      else {
        this.delays++;
        this.delayed = { unit, tries: tries + 1 };
      }
      return;
    }
    let n = 0;
    for (const s of spots) {
      const e = w.spawnEnemy(s.kind, s.x, s.y, s.o);
      if (!e) break;
      if (s.vx !== undefined) {
        e.vx = s.vx;
        e.vy = s.vy ?? 0;
      }
      if (s.heading !== undefined) e.heading = s.heading;
      e.ox = s.x;
      e.oy = s.y;
      n++;
      w.stats.spawned++;
      this.log.push({
        t, kind: s.kind, unit: unit.u, inst, x: s.x, y: s.y, px: p.x, py: p.y,
        inView: inView(w.view, w.camera.x, w.camera.y, s.x, s.y), dist: Math.hypot(s.x - p.x, s.y - p.y),
      });
    }
    if (n === 0) return;
    if (this.log.length > 4000) this.log.splice(0, 2000);
    this.credit = Math.max(-1, this.credit - n);
    this.accents.push({ t, inst });
    if (this.accents.length > 400) this.accents.splice(0, 200);
    if (unit.u === 'swarm') {
      // The open side faces clear space and holds a gem trail as a lure (§3.3).
      const open = Math.atan2(p.y - first0(spots).y, p.x - first0(spots).x);
      for (let i = 0; i < 4; i++) w.dropGems(p.x + Math.cos(open) * (170 + i * 120), p.y + Math.sin(open) * (170 + i * 120), 1);
    }
    const first = spots[0]!;
    w.emit({ type: unit.u === 'swarm' ? 'swarm' : 'spawn', x: first.x, y: first.y, kind: first.kind, inst, n });
  }
}
