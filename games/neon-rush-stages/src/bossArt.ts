// games/neon-rush-stages/src/bossArt.ts  (NEW) - original procedural bosses, Phaser Graphics only
import Phaser from 'phaser';
import { BOSS_LOOKS, type BossLook } from './bossLooks.ts';
import { BOSS_BODY_DEPTH, bellyY, pipsRect } from './bossLayout.ts';
import { hpSegments } from './stageHud.ts';
import { entranceY, leanOffset, lurkAlpha, lurkPeek, lurkScale, releasePulse, trailProgress, type Pulse } from './bossThrow.ts';

export { BOSS_LOOKS, type BossLook };

export const BOSS_Y = 150;
const OUTLINE = 0xffffff;

/** Generates (once) the static cloud body texture for a boss; returns its key. */
export function ensureBossTexture(scene: Phaser.Scene, look: BossLook): string {
  const key = `dd-boss-${look.id}`;
  if (scene.textures.exists(key)) return key;
  const pad = 12;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const W = look.w + pad * 2;
  const H = look.h + pad * 2 + (look.crown ? 60 : 0);
  const top = look.crown ? 60 : 0;
  const cx = W / 2;
  const cy = top + pad + look.h / 2;
  g.lineStyle(5, OUTLINE, 0.9);
  const lobes: Array<[number, number, number, number]> = [
    [0, 0.12, 0.62, 0.62], [-0.32, 0.18, 0.38, 0.42], [0.32, 0.18, 0.38, 0.42], [-0.18, -0.2, 0.34, 0.4], [0.2, -0.22, 0.36, 0.42],
  ];
  for (const [dx, dy, rw, rh] of lobes) {
    g.fillStyle(look.shade, 1).fillEllipse(cx + dx * look.w, cy + dy * look.h + 8, rw * look.w, rh * look.h);
  }
  for (const [dx, dy, rw, rh] of lobes) {
    g.fillStyle(look.body, 1).fillEllipse(cx + dx * look.w, cy + dy * look.h, rw * look.w, rh * look.h);
    g.strokeEllipse(cx + dx * look.w, cy + dy * look.h, rw * look.w, rh * look.h);
  }
  g.fillStyle(look.body, 1).fillEllipse(cx, cy, look.w * 0.78, look.h * 0.7); // hide inner strokes
  if (look.fin) g.fillStyle(look.shade, 1).fillTriangle(cx + look.w * 0.42, cy - 10, cx + look.w * 0.66, cy - 56, cx + look.w * 0.62, cy + 24);
  if (look.crown) {
    g.fillStyle(0xffe14d, 1);
    for (let i = -2; i <= 2; i++) g.fillTriangle(cx + i * 46 - 18, top + pad + 6, cx + i * 46 + 18, top + pad + 6, cx + i * 46, top - 40 + (i % 2 === 0 ? 0 : 18));
  }
  g.generateTexture(key, W, H);
  g.destroy();
  return key;
}

/** Seconds a throw is telegraphed by the boss (mouth opens, boss leans, streak flies). Matches the old mouth lookahead. */
export const THROW_LEAD = 0.35;
const TRAIL_SLOTS = 3;
const PUFF_SLOTS = 4;
const PUFF_LIFE = 0.3;
const TRAIL_FADE = 0.12;
const MAX_LEAN = 70;
const ENTRANCE_S = 0.9;

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

interface TrailSlot { active: boolean; at: number; toX: number }
interface PuffSlot { age: number; x: number; y: number }

/**
 * Boss on screen: body image + eyes that follow the plane + a mouth that opens before an attack.
 * Throw cue (cosmetic only): leans toward the next wave's column, opens its mouth, recoils on release and flings a glowing
 * streak from its mouth to the block's entry point, ending exactly when the block appears (with a puff there).
 */
export class BossView {
  private readonly scene: Phaser.Scene;
  private readonly look: BossLook;
  private readonly x: number;
  private readonly restY: number;
  /** Where a throw streak ends: the boss's belly, where blocks come out from under the body. */
  private readonly entryY: number;
  private readonly reduced: boolean;
  private readonly body: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Graphics;
  private readonly trailG: Phaser.GameObjects.Graphics;
  private readonly puffG: Phaser.GameObjects.Graphics;
  private readonly pipsG: Phaser.GameObjects.Graphics;
  private hpNow = -1;
  private hpMax = 0;
  private readonly trails: TrailSlot[] = [];
  private readonly puffs: PuffSlot[] = [];
  private readonly pulse: Pulse = { sx: 1, sy: 1, dy: 0 };
  private t = 0;
  private flashUntil = 0;
  private lean = 0;
  private leanTarget = 0;
  private leanHoldUntil = 0;
  private cueActive = false;
  private mouth = 0;
  private lastRelease = -10;
  private sinceRelease = 99;
  private mouthX = 0;
  private mouthY = 0;
  private anyTrail = false;
  private anyPuff = false;
  private onPuff: ((x: number, y: number) => void) | null = null;

  constructor(scene: Phaser.Scene, look: BossLook, x: number, restY: number = BOSS_Y, reduced: boolean = prefersReducedMotion()) {
    this.scene = scene;
    this.look = look;
    this.x = x;
    this.restY = restY;
    this.entryY = bellyY(restY, look);
    this.reduced = reduced;
    const key = ensureBossTexture(scene, look);
    this.body = scene.add.image(x, -200, key).setDepth(BOSS_BODY_DEPTH);
    this.face = scene.add.graphics().setDepth(3.05);
    this.trailG = scene.add.graphics().setDepth(3.5);
    this.puffG = scene.add.graphics().setDepth(6);
    this.pipsG = scene.add.graphics().setDepth(3.2);
    for (let i = 0; i < TRAIL_SLOTS; i++) this.trails.push({ active: false, at: 0, toX: 0 });
    for (let i = 0; i < PUFF_SLOTS; i++) this.puffs.push({ age: -1, x: 0, y: 0 });
    this.mouthX = x;
    this.mouthY = restY;
  }

  /** Optional hook for a particle burst at the puff points (kit fx). */
  setPuffBurst(fn: (x: number, y: number) => void): void { this.onPuff = fn; }

  /** Test hook: a throw streak is in flight. */
  trailActive(): boolean { return this.trails.some((s) => s.active); }

  flash(): void { this.flashUntil = this.t + 0.35; }

  get depth(): number { return this.body.depth; }

  /** Draws one segment per HP under the boss (redrawn only when the numbers change). */
  setHp(hp: number, max: number): void {
    if (hp === this.hpNow && max === this.hpMax) return;
    this.hpNow = hp;
    this.hpMax = max;
    const r = pipsRect(this.x, this.restY, this.look);
    const g = this.pipsG.clear();
    for (const s of hpSegments(max, hp, r.w, 5)) {
      g.fillStyle(s.filled ? 0xff5a7a : 0x3a2f66, s.filled ? 1 : 0.8).fillRoundedRect(r.x0 + s.x, r.y, s.w, 12, 5);
      g.lineStyle(2, 0xffffff, s.filled ? 0.8 : 0.3).strokeRoundedRect(r.x0 + s.x, r.y, s.w, 12, 5);
    }
  }

  /** Test hook: the HP the view is showing. */
  hpShown(): { hp: number; max: number } { return { hp: this.hpNow, max: this.hpMax }; }

  /** Called every frame with the next throw cue (or none). */
  setCue(active: boolean, at: number, colX: number): void {
    this.cueActive = active;
    if (!active) return;
    const bounds = { halfW: this.look.w / 2 + 6, fieldW: 720 };
    this.leanTarget = leanOffset(this.x, colX, MAX_LEAN, bounds);
    this.leanHoldUntil = this.t + 0.25;
    for (const s of this.trails) if (s.active && Math.abs(s.at - at) < 0.06) { s.toX = colX; return; }
    const free = this.trails.find((s) => !s.active);
    if (free) { free.active = true; free.at = at; free.toX = colX; }
  }

  /** A block of the wave spawned now: recoil, puff at its entry point. One release per wave. */
  release(at: number, colX: number): void {
    if (Math.abs(at - this.lastRelease) < 0.06) return;
    this.lastRelease = at;
    this.sinceRelease = 0;
    this.mouth = 1;
    const p = this.puffs.find((q) => q.age < 0) ?? this.puffs[0]!;
    p.age = 0;
    p.x = colX;
    p.y = this.entryY;
    this.anyPuff = true;
    this.onPuff?.(colX, this.entryY);
    this.onPuff?.(this.mouthX, this.mouthY);
  }
  /** `now` is the game clock the cue times refer to. `lookX`: the plane's x. */
  update(dt: number, lookX: number, now: number): void {
    this.t += dt;
    this.sinceRelease += dt;
    const entering = this.t < ENTRANCE_S;
    const baseY = this.reduced ? this.restY : entranceY(this.t, ENTRANCE_S, -this.look.h, this.restY);
    const bob = this.reduced || entering ? 0 : Math.sin(this.t * 1.6) * 6;
    // lean eases toward the cue column, then back home
    if (!this.reduced) {
      if (!this.cueActive && this.t > this.leanHoldUntil) this.leanTarget = 0;
      this.lean += (this.leanTarget - this.lean) * (1 - Math.exp(-dt * 10));
    }
    const pulse = this.reduced ? this.pulse : releasePulse(this.sinceRelease, this.pulse);
    const bx = this.x + this.lean;
    const y = baseY + bob + pulse.dy;
    const flashing = this.flashUntil > this.t;
    const fadeIn = this.reduced ? Math.min(1, this.t / 0.5) : 1;
    this.body.setPosition(bx, y).setScale(pulse.sx, pulse.sy).setAlpha((flashing ? 0.75 : 1) * fadeIn);

    this.mouth += ((this.cueActive ? 1 : 0) - this.mouth) * Math.min(1, dt * 18);
    const m = this.mouth;
    const g = this.face.clear().setAlpha(fadeIn);
    const ex = Math.max(-1, Math.min(1, (lookX - bx) / 360)) * 6;
    const blink = Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1;
    const sx = pulse.sx;
    const sy = pulse.sy;
    for (const s of [-1, 1]) {
      const px = bx + s * this.look.w * 0.17 * sx;
      const py = y - this.look.h * 0.05 * sy;
      g.fillStyle(this.look.eye, 1).fillEllipse(px, py, 46 * sx, 52 * blink * sy);
      g.fillStyle(0x1a1033, 1).fillCircle(px + ex, py + 4 * sy, 11 * blink + 1);
    }
    const my = y + this.look.h * 0.2 * sy;
    g.fillStyle(0x1a1033, 1);
    g.fillEllipse(bx, my + 8 * m * sy, (44 + 14 * m) * sx, (8 + 32 * m) * sy);
    this.mouthX = bx;
    this.mouthY = my + 8 * m * sy;

    this.drawTrails(now);
    this.drawPuffs(dt);
  }

  private drawTrails(now: number): void {
    const g = this.trailG;
    if (this.anyTrail) { g.clear(); this.anyTrail = false; }
    for (const s of this.trails) {
      if (!s.active) continue;
      const p = trailProgress(now, s.at, THROW_LEAD);
      if (now - s.at > TRAIL_FADE) { s.active = false; continue; }
      if (this.reduced) continue;
      this.anyTrail = true;
      const fade = p < 1 ? 1 : Math.max(0, 1 - (now - s.at) / TRAIL_FADE);
      // quadratic curve mouth -> control -> entry point; the head is at p, the comet tail 0.4 behind it
      const sxp = this.mouthX;
      const syp = this.mouthY;
      const cx = sxp + (s.toX - sxp) * 0.2;
      const cy = this.entryY + (syp - this.entryY) * 0.35;
      const tail = Math.max(0, p - 0.4);
      const N = 7;
      let px = 0;
      let py = 0;
      for (let i = 0; i <= N; i++) {
        const u = tail + ((p - tail) * i) / N;
        const o = 1 - u;
        const qx = o * o * sxp + 2 * o * u * cx + u * u * s.toX;
        const qy = o * o * syp + 2 * o * u * cy + u * u * this.entryY;
        if (i > 0) {
          const k = i / N;
          g.lineStyle(10 + 22 * k, 0x3ff0ff, 0.34 * k * fade).lineBetween(px, py, qx, qy);
          g.lineStyle(4 + 9 * k, 0xffffff, 0.95 * k * fade).lineBetween(px, py, qx, qy);
        }
        px = qx;
        py = qy;
      }
      g.fillStyle(0x3ff0ff, 0.45 * fade).fillCircle(px, py, 20);
      g.fillStyle(0xffffff, fade).fillCircle(px, py, 11);
    }
  }

  private drawPuffs(dt: number): void {
    const g = this.puffG;
    if (!this.anyPuff) return;
    g.clear();
    let any = false;
    for (const p of this.puffs) {
      if (p.age < 0) continue;
      p.age += dt;
      if (p.age >= PUFF_LIFE) { p.age = -1; continue; }
      any = true;
      const u = p.age / PUFF_LIFE;
      g.lineStyle(5 * (1 - u) + 1, 0xffffff, 0.9 * (1 - u)).strokeCircle(p.x, p.y, 10 + 54 * u);
      g.fillStyle(0x3ff0ff, 0.5 * (1 - u)).fillCircle(p.x, p.y, 8 + 22 * u);
    }
    if (!any) { g.clear(); this.anyPuff = false; }
  }

  /** Win: the boss pops into the caller's burst effect and disappears. */
  defeat(burst: (x: number, y: number) => void): void {
    burst(this.x + this.lean, this.body.y);
    this.trailG.clear();
    this.puffG.clear();
    this.scene.tweens.add({ targets: [this.body, this.face, this.pipsG], alpha: 0, scale: 1.3, duration: 500, onComplete: () => this.destroy() });
  }

  destroy(): void { this.body.destroy(); this.face.destroy(); this.trailG.destroy(); this.puffG.destroy(); this.pipsG.destroy(); }
}

/** The boss lurking at the top edge during the ramp: dim silhouette that grows with the "Boss in N s" bar. */
export class BossLurk {
  private readonly look: BossLook;
  private readonly x: number;
  private readonly reduced: boolean;
  private readonly img: Phaser.GameObjects.Image;
  private readonly eyes: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor(scene: Phaser.Scene, look: BossLook, x: number, reduced: boolean = prefersReducedMotion()) {
    this.look = look;
    this.x = x;
    this.reduced = reduced;
    this.img = scene.add.image(x, -300, ensureBossTexture(scene, look)).setDepth(2).setTint(0x14102e).setVisible(false);
    this.eyes = scene.add.graphics().setDepth(2.05);
  }

  /** `rampProgress`: ramp bar fill 0..1. `localT`: seconds since the stage started. */
  update(dt: number, rampProgress: number, localT: number): void {
    this.t += dt;
    const a = lurkAlpha(rampProgress, localT);
    const sc = lurkScale(rampProgress, localT);
    const peek = lurkPeek(rampProgress, localT);
    const show = a > 0.001;
    this.img.setVisible(show);
    if (!show) { this.eyes.clear(); return; }
    const sway = this.reduced ? 0 : Math.sin(this.t * 0.6) * 16;
    const hh = this.img.height * sc;
    this.img.setScale(sc).setAlpha(a).setPosition(this.x + sway, peek - hh / 2);
    const g = this.eyes.clear();
    if (rampProgress > 0.4) {
      const ea = Math.min(1, (rampProgress - 0.4) / 0.3) * a * 1.6;
      for (const s of [-1, 1]) g.fillStyle(0xff5a7a, Math.min(0.9, ea)).fillEllipse(this.x + sway + s * this.look.w * 0.17 * sc, peek - 12 * sc - 4, 22 * sc + 6, 12 * sc + 4);
    }
  }

  destroy(): void { this.img.destroy(); this.eyes.destroy(); }
}
