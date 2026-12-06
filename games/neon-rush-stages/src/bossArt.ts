// games/neon-rush-stages/src/bossArt.ts  (NEW) - original procedural bosses, Phaser Graphics only
import Phaser from 'phaser';
import type { BossId } from './bossScript.ts';

export interface BossLook {
  id: BossId;
  /** Body size in logical px (the field is 720 wide). */
  w: number;
  h: number;
  body: number;
  shade: number;
  eye: number;
  /** Extras drawn on the body texture. */
  crown: boolean;
  fin: boolean;
}

export const BOSS_LOOKS: Record<BossId, BossLook> = {
  stormling: { id: 'stormling', w: 260, h: 170, body: 0xa9b8e8, shade: 0x7d8fcf, eye: 0xffffff, crown: false, fin: false },
  gloomWhale: { id: 'gloomWhale', w: 420, h: 190, body: 0x9b7fe0, shade: 0x6f58b8, eye: 0xe8dcff, crown: false, fin: true },
  thunderTitan: { id: 'thunderTitan', w: 330, h: 230, body: 0x4b5a8f, shade: 0x2c3763, eye: 0xffe14d, crown: true, fin: false },
};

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

/** Boss on screen: body image + eyes that follow the plane + a mouth that opens before an attack. */
export class BossView {
  private readonly body: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private readonly look: BossLook;
  private readonly x: number;
  private t = 0;
  private flashUntil = 0;

  constructor(scene: Phaser.Scene, look: BossLook, x: number) {
    this.scene = scene;
    this.look = look;
    this.x = x;
    const key = ensureBossTexture(scene, look);
    this.body = scene.add.image(x, -200, key).setDepth(3);
    this.face = scene.add.graphics().setDepth(3);
    scene.tweens.add({ targets: this.body, y: BOSS_Y, duration: 900, ease: 'Back.Out' });
  }

  flash(): void { this.flashUntil = this.t + 0.35; }

  /** `mouthOpen`: a wave spawns within 0.35 s. `lookX`: the plane's x. */
  update(dt: number, lookX: number, mouthOpen: boolean): void {
    this.t += dt;
    const bob = Math.sin(this.t * 1.6) * 6;
    const y = this.body.y + (this.body.y === BOSS_Y ? bob : 0);
    this.body.setTint(this.flashUntil > this.t ? 0xffffff : 0xffffff).setAlpha(this.flashUntil > this.t ? 0.75 : 1);
    const g = this.face.clear();
    const ex = Math.max(-1, Math.min(1, (lookX - this.x) / 360)) * 6;
    const blink = Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1;
    for (const s of [-1, 1]) {
      const px = this.x + s * this.look.w * 0.17;
      const py = y - this.look.h * 0.05;
      g.fillStyle(this.look.eye, 1).fillEllipse(px, py, 46, 52 * blink);
      g.fillStyle(0x1a1033, 1).fillCircle(px + ex, py + 4, 11 * blink + 1);
    }
    const my = y + this.look.h * 0.2;
    g.fillStyle(0x1a1033, 1);
    if (mouthOpen) g.fillEllipse(this.x, my + 8, 58, 40);
    else g.fillEllipse(this.x, my, 44, 8);
  }

  /** Win: the boss pops into the caller's burst effect and disappears. */
  defeat(burst: (x: number, y: number) => void): void {
    burst(this.x, this.body.y);
    this.scene.tweens.add({ targets: [this.body, this.face], alpha: 0, scale: 1.3, duration: 500, onComplete: () => this.destroy() });
  }

  destroy(): void { this.body.destroy(); this.face.destroy(); }
}
