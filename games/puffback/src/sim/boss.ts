import { BOSS_INTRO, type BossSpec, type EnemyKind, HURT_R, SIM_DT } from '../tuning.ts';
import { edgePoint } from './view.ts';
import type { Ent, World } from './world.ts';

/**
 * Boss framework (spec §3.9, G2). A boss is one `enemy` entity (so balls, spikes, mines and lightning hit it through the
 * normal paths) driven by this state machine instead of the walker AI. The World owns it, ticks it after the enemies
 * move, and routes damage through `World.damage` (which applies the lid multiplier and ignores environment damage).
 *
 * Bulk the Crate Crab (2:30, arena version): enters from off-screen with a <= 1.5 s intro while the horde continues;
 * circles Puffo at `orbit` px and throws crates from its own position (iron weights in phase 3: the best ammo); every
 * few seconds it claw-slams Puffo's spot (a red circle for `slamWind` s; it hops onto it), knocks two crates loose and
 * opens its belly lid for `lidOpen` s (x`lidMul` damage); after `flee` s unbeaten it flies off.
 */
export type BossState = 'enter' | 'circle' | 'hop' | 'lid' | 'flee' | 'gone' | 'dead';

export class Boss {
  readonly spec: BossSpec;
  readonly ent: Ent;
  readonly hpMax: number;
  state: BossState = 'enter';
  phase = 1;
  /** Sim time it entered. */
  readonly t0: number;
  /** Seconds since the intro ended. */
  fightT = 0;
  done = false;
  result: 'killed' | 'fled' | undefined;
  /** Test/scene: stops all movement and attacks (geometry tests). */
  hold = false;
  slamX = 0;
  slamY = 0;
  /** Seconds left in the current hop / lid state. */
  stateT = 0;
  private ang: number;
  private throwT = 0;
  private slamT: number;
  private hopFromX = 0;
  private hopFromY = 0;
  private throwDue = false;

  constructor(w: World, spec: BossSpec) {
    this.spec = spec;
    this.t0 = w.t;
    const p = w.player;
    // Enter from the side Puffo is not heading to (never a pop-in ahead of a fleeing player), off-screen.
    const head = Math.hypot(p.vx, p.vy) > 60 ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
    this.ang = head + Math.PI * 0.75;
    const pos = edgePoint(w.view, w.camera.x, w.camera.y, p.x, p.y, this.ang, 70);
    const e = w.spawnBoss('bulk', pos.x, pos.y, spec.hp)!;
    this.ent = e;
    this.hpMax = spec.hp;
    this.ang = Math.atan2(e.y - p.y, e.x - p.x);
    this.slamT = spec.slamFirst;
  }

  get lidOpen(): boolean {
    return this.state === 'lid';
  }

  get hpFrac(): number {
    return Math.max(0, this.ent.hp) / this.hpMax;
  }

  /** Damage multiplier while the belly lid is open. */
  get damageMul(): number {
    return this.lidOpen ? this.spec.lidMul : 1;
  }

  /** Is it a live fighting threat (not gone/dead/fled)? */
  get active(): boolean {
    return !this.done;
  }

  forceSlam(): void {
    this.slamT = 0;
    this.state = 'circle';
    this.fightT = Math.max(this.fightT, 0.01);
  }

  forceLid(): void {
    this.state = 'lid';
    this.stateT = this.spec.lidOpen;
  }

  /** Called on every beat: throws land on the beat grid (crash/kick, §3.5). */
  onBeat(w: World): void {
    if (this.throwDue && this.state === 'circle' && !this.hold) {
      this.throwDue = false;
      this.volley(w);
    }
  }

  tick(w: World, dt = SIM_DT): void {
    if (this.state === 'gone' || this.state === 'dead') return;
    const e = this.ent;
    const p = w.player;
    e.kbx = 0;
    e.kby = 0;
    e.stun = 0;
    e.age += dt;
    if (e.dead) return;
    // Phases by HP.
    const f = this.hpFrac;
    const ph = f <= this.spec.phases[1] ? 3 : f <= this.spec.phases[0] ? 2 : 1;
    if (ph > this.phase) {
      this.phase = ph;
      w.emit({ type: 'bossPhase', x: e.x, y: e.y, n: ph, shake: 0.4 });
    }
    if (this.hold) return;
    const since = w.t - this.t0;
    if (this.state === 'enter') {
      this.approach(w, dt, 260);
      if (since >= BOSS_INTRO) {
        this.state = 'circle';
        w.emit({ type: 'bossFight', x: e.x, y: e.y });
      }
      return;
    }
    if (this.state === 'flee') {
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      e.x += Math.cos(a) * 520 * dt;
      e.y += Math.sin(a) * 520 * dt;
      if (Math.hypot(e.x - p.x, e.y - p.y) > 1500) {
        w.removeBoss(this);
        this.state = 'gone';
      }
      return;
    }
    this.fightT += dt;
    if (this.fightT >= this.spec.flee) {
      this.state = 'flee';
      this.done = true;
      this.result = 'fled';
      w.emit({ type: 'bossFlee', x: e.x, y: e.y });
      return;
    }
    const pi = this.phase - 1;
    if (this.state === 'circle') {
      this.approach(w, dt, 700);
      this.throwT += dt;
      if (this.throwT >= this.spec.throwEvery[pi]!) {
        this.throwT = 0;
        this.throwDue = true;
      }
      this.slamT -= dt;
      if (this.slamT <= 0) {
        this.slamT = this.spec.slamEvery[pi]!;
        this.state = 'hop';
        this.stateT = this.spec.slamWind;
        this.slamX = p.x;
        this.slamY = p.y;
        this.hopFromX = e.x;
        this.hopFromY = e.y;
        w.emit({ type: 'bossWind', x: p.x, y: p.y, r: this.spec.slamR });
      }
    } else if (this.state === 'hop') {
      // It leaps onto the marked spot; airborne it cannot touch anything.
      this.stateT -= dt;
      const k = 1 - Math.max(0, this.stateT) / this.spec.slamWind;
      const ease = k * k * (3 - 2 * k);
      e.x = this.hopFromX + (this.slamX - this.hopFromX) * ease;
      e.y = this.hopFromY + (this.slamY - this.hopFromY) * ease;
      if (this.stateT <= 0) {
        e.x = this.slamX;
        e.y = this.slamY;
        this.state = 'lid';
        this.stateT = this.spec.lidOpen;
        w.bossSlam(this);
      }
    } else if (this.state === 'lid') {
      this.stateT -= dt;
      if (this.stateT <= 0) {
        this.state = 'circle';
        this.ang = Math.atan2(e.y - p.y, e.x - p.x);
        w.emit({ type: 'bossLid', x: e.x, y: e.y, n: 0 });
      }
    }
  }

  /** Airborne during the hop: no contact. */
  get airborne(): boolean {
    return this.state === 'hop';
  }

  /** Moves toward its orbit point around Puffo (orbit px, advancing at `speed`), catching up at <= maxSpeed. */
  private approach(w: World, dt: number, maxSpeed: number): void {
    const e = this.ent;
    const p = w.player;
    this.ang += (this.spec.speed / this.spec.orbit) * dt * (this.phase === 3 ? 1.35 : 1);
    const tx = p.x + Math.cos(this.ang) * this.spec.orbit;
    const ty = p.y + Math.sin(this.ang) * this.spec.orbit;
    const dx = tx - e.x;
    const dy = ty - e.y;
    const d = Math.hypot(dx, dy);
    const sp = Math.min(maxSpeed, d * 3 + this.spec.speed * 0.5);
    if (d > 1e-6) {
      let ux = dx / d;
      let uy = dy / d;
      // Never barge through Puffo on the way round (contact is for the slam): inside 75 % of the orbit it slides
      // outward/tangentially instead of across.
      const px = e.x - p.x;
      const py = e.y - p.y;
      const pd = Math.hypot(px, py) || 1;
      const close = this.spec.orbit * 0.75;
      if (pd < close) {
        const k = (close - pd) / close;
        ux += (px / pd) * k * 3;
        uy += (py / pd) * k * 3;
        const ul = Math.hypot(ux, uy) || 1;
        ux /= ul;
        uy /= ul;
      } else {
        const ahead = (p.x - e.x) * ux + (p.y - e.y) * uy;
        const lateral = Math.abs((p.x - e.x) * uy - (p.y - e.y) * ux);
        if (ahead > 0 && ahead < d && lateral < e.r + 90) {
          // The straight path crosses Puffo: veer to the side away from it.
          let nx = -uy;
          let ny = ux;
          if (nx * (p.x - e.x) + ny * (p.y - e.y) > 0) {
            nx = -nx;
            ny = -ny;
          }
          ux = ux * 0.4 + nx;
          uy = uy * 0.4 + ny;
          const ul = Math.hypot(ux, uy) || 1;
          ux /= ul;
          uy /= ul;
        }
      }
      const step = Math.min(d, sp * dt);
      e.vx = ux * (step / dt);
      e.vy = uy * (step / dt);
      e.x += ux * step;
      e.y += uy * step;
    } else {
      e.vx = 0;
      e.vy = 0;
    }
    // Keep the polar angle honest if Puffo outran it.
    if (d > 200) this.ang = Math.atan2(e.y - p.y, e.x - p.x) + 0.15;
  }

  /** A volley from its own position: one throw at Puffo's spot (led a little), the rest scattered nearby as ammo. */
  private volley(w: World): void {
    const p = w.player;
    const n = this.spec.volley[this.phase - 1]!;
    const kind: EnemyKind = this.phase === 3 ? 'weight' : 'crate';
    for (let i = 0; i < n; i++) {
      let tx: number;
      let ty: number;
      if (i === 0) {
        tx = p.x + p.vx * 0.35;
        ty = p.y + p.vy * 0.35;
      } else {
        const a = w.rand() * Math.PI * 2;
        const r = HURT_R + 110 + w.rand() * 120;
        tx = p.x + Math.cos(a) * r;
        ty = p.y + Math.sin(a) * r;
      }
      w.throwLob(this.ent, tx, ty, kind);
    }
  }
}
