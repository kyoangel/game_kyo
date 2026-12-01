import Phaser from 'phaser';
import { artImage } from './art.ts';
import type { Skin } from './economy.ts';
import { chompMouth, planeDesign } from './planeDesigns.ts';
import { drawFlame, drawFluffyCloud, drawPlane, drawStormCloud } from './skyArt.ts';
import { SKIN_TEX } from './skinArt.ts';
import { BLOCK_PAD } from './waves.ts';

export { BLOCK_PAD };
export const BLOCK_PINK = 0xff4fa3;
export const BLOCK_ORANGE = 0xffa14d;
export const WARN_H = 26;

function bucket(w: number): number {
  return Math.max(16, Math.ceil(w / 8) * 8);
}

/** Rounded-top crest (shield) outline centred on (cx, cy); scale 1 is about 40 px wide and 46 px tall. */
export function shieldPoints(cx: number, cy: number, scale: number): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [];
  const v = (x: number, y: number): void => {
    pts.push(new Phaser.Math.Vector2(cx + x * scale, cy + y * scale));
  };
  v(-20, -20);
  for (let i = 0; i <= 4; i++) v(-20 + i * 10, -22 + 3 * Math.sin((i / 4) * Math.PI) * -1 + 0);
  v(20, -20);
  v(20, 2);
  for (let i = 1; i <= 5; i++) {
    const a = (i / 6) * (Math.PI / 2);
    v(20 * Math.cos(a), 2 + 21 * Math.sin(a));
  }
  v(0, 23);
  for (let i = 5; i >= 1; i--) {
    const a = (i / 6) * (Math.PI / 2);
    v(-20 * Math.cos(a), 2 + 21 * Math.sin(a));
  }
  v(-20, 2);
  return pts;
}

function gfx(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  return scene.make.graphics({}, false);
}

/** Storm-cloud obstacle texture (neon rim pink, rush amber), cached per width bucket and height. Returns key and body width. */
export function blockTexture(scene: Phaser.Scene, w: number, h: number, rush: boolean): { key: string; bodyW: number } {
  const bw = bucket(w);
  const key = `dd-cloud-${bw}x${h}-${rush ? 'r' : 'p'}`;
  if (!scene.textures.exists(key)) {
    const g = gfx(scene);
    const P = BLOCK_PAD;
    drawStormCloud(g, P, P, bw, h, rush ? BLOCK_ORANGE : BLOCK_PINK, P);
    g.generateTexture(key, bw + P * 2, h + P * 2);
    g.destroy();
  }
  return { key, bodyW: bw };
}

/** Edible fluffy cloud during Chomp mode (flashes white/blue in the final 1.5 s). */
export function edibleBlockTexture(scene: Phaser.Scene, w: number, h: number, flash: boolean): { key: string; bodyW: number } {
  const bw = bucket(w);
  const key = `dd-fluff-${bw}x${h}-${flash ? 'w' : 'b'}`;
  if (!scene.textures.exists(key)) {
    const g = gfx(scene);
    const P = BLOCK_PAD;
    drawFluffyCloud(g, P, P, bw, h, flash ? 0xeaf6ff : 0x9fe6ff, flash ? 0xffffff : 0x3ff0ff, P);
    g.generateTexture(key, bw + P * 2, h + P * 2);
    g.destroy();
  }
  return { key, bodyW: bw };
}

/** Telegraph chevron strip texture (red chevrons on a faint bar), cached per width bucket. */
export function warnTexture(scene: Phaser.Scene, w: number): string {
  const bw = bucket(w);
  const key = `dd-warn-${bw}`;
  if (scene.textures.exists(key)) return key;
  const g = gfx(scene);
  g.fillStyle(0xff3b6b, 0.28);
  g.fillRoundedRect(0, 0, bw, WARN_H, 8);
  g.lineStyle(3, 0xff3b6b, 0.9);
  g.strokeRoundedRect(1, 1, bw - 2, WARN_H - 2, 8);
  g.fillStyle(0xffffff, 0.95);
  const n = Math.max(1, Math.floor(bw / 56));
  const step = bw / n;
  for (let i = 0; i < n; i++) {
    const cx = step * (i + 0.5);
    g.fillTriangle(cx - 12, 6, cx + 12, 6, cx, 20);
  }
  g.generateTexture(key, bw, WARN_H);
  g.destroy();
  return key;
}

export function ensurePlayTextures(scene: Phaser.Scene): void {
  const tex = scene.textures;
  if (!tex.exists('dd-star')) {
    const g = gfx(scene);
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 18 : 8;
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      pts.push({ x: 24 + Math.cos(a) * r, y: 24 + Math.sin(a) * r });
    }
    for (let i = 3; i >= 1; i--) {
      g.fillStyle(0xffe14d, 0.1 * (4 - i));
      g.fillCircle(24, 24, 18 + i * 2);
    }
    g.fillStyle(0xffe14d, 1);
    g.fillPoints(pts, true);
    g.lineStyle(2, 0xffffff, 0.9);
    g.strokePoints(pts, true);
    g.generateTexture('dd-star', 48, 48);
    g.destroy();
  }
  if (!tex.exists('dd-shield')) {
    const g = gfx(scene);
    const crest = shieldPoints(32, 32, 1);
    g.fillStyle(0x58ff9a, 0.3);
    g.fillPoints(shieldPoints(32, 32, 1.12), true);
    g.fillStyle(0x58ff9a, 1);
    g.fillPoints(crest, true);
    g.lineStyle(4, 0xffffff, 1);
    g.strokePoints(crest, true);
    g.fillStyle(0xffffff, 0.35);
    g.fillPoints(shieldPoints(32, 32, 0.55), true);
    g.generateTexture('dd-shield', 64, 64);
    g.destroy();
  }
  if (!tex.exists('dd-ring')) {
    const g = gfx(scene);
    g.lineStyle(10, 0x58ff9a, 0.25);
    g.strokeCircle(48, 48, 40);
    g.lineStyle(4, 0x58ff9a, 1);
    g.strokeCircle(48, 48, 38);
    g.fillStyle(0x58ff9a, 0.12);
    g.fillCircle(48, 48, 38);
    g.generateTexture('dd-ring', 96, 96);
    g.destroy();
  }
  if (!tex.exists('dd-chomp-open')) {
    // Original glowing neon-cyan chomper cube with an upward-facing animated jaw
    const drawChomper = (key: string, jawHalfW: number, jawDepth: number): void => {
      const g = gfx(scene);
      for (let i = 3; i >= 1; i--) {
        g.fillStyle(0x3ff0ff, 0.1 * (4 - i));
        g.fillRoundedRect(10 - i * 2, 10 - i * 2, 52 + i * 4, 52 + i * 4, 14 + i * 2);
      }
      g.fillStyle(0x3ff0ff, 1);
      g.fillRoundedRect(10, 10, 52, 52, 13);
      g.lineStyle(3, 0xffffff, 0.95);
      g.strokeRoundedRect(10, 10, 52, 52, 13);
      // Dark neon-lined upward chomping V-jaw
      g.fillStyle(0x1a1033, 1);
      g.fillTriangle(36 - jawHalfW, 10, 36 + jawHalfW, 10, 36, 10 + jawDepth);
      // Little white neon fangs along the jaw rim
      g.fillStyle(0xffffff, 0.95);
      g.fillTriangle(36 - jawHalfW + 2, 10, 36 - jawHalfW + 8, 10, 36 - jawHalfW + 5, 16);
      g.fillTriangle(36 + jawHalfW - 8, 10, 36 + jawHalfW - 2, 10, 36 + jawHalfW - 5, 16);
      // Bright eyes below the jaw
      g.fillStyle(0x1a1033, 1);
      g.fillCircle(23, 40, 4.5);
      g.fillCircle(49, 40, 4.5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(22, 38.5, 1.8);
      g.fillCircle(48, 38.5, 1.8);
      g.generateTexture(key, 72, 72);
      g.destroy();
    };
    drawChomper('dd-chomp-open', 20, 24);
    drawChomper('dd-chomp-closed', 14, 9);
  }
  if (!tex.exists('dd-flame')) {
    const g = gfx(scene);
    drawFlame(g);
    g.generateTexture('dd-flame', 24, 40);
    g.destroy();
  }
  if (!tex.exists('dd-chomp-ring')) {
    const g = gfx(scene);
    g.lineStyle(8, 0x3ff0ff, 0.28);
    g.strokeCircle(48, 48, 42);
    g.lineStyle(3, 0x3ff0ff, 0.95);
    g.strokeCircle(48, 48, 40);
    g.generateTexture('dd-chomp-ring', 96, 96);
    g.destroy();
  }
}

/** Small UI textures (boost icons, check mark, tilt glyph), generated once at runtime. */
export function ensureUiTextures(scene: Phaser.Scene): void {
  ensurePlayTextures(scene);
  const tex = scene.textures;
  if (!tex.exists('dd-boost-shrink')) {
    const g = gfx(scene);
    const diamond = (r: number): Phaser.Types.Math.Vector2Like[] => [
      { x: 32, y: 32 - r }, { x: 32 + r, y: 32 }, { x: 32, y: 32 + r }, { x: 32 - r, y: 32 },
    ];
    g.fillStyle(0x4dd8ff, 0.25);
    g.fillPoints(diamond(30), true);
    g.lineStyle(5, 0x4dd8ff, 1);
    g.strokePoints(diamond(26), true);
    g.fillStyle(0x4dd8ff, 1);
    g.fillPoints(diamond(12), true);
    g.lineStyle(3, 0xffffff, 0.95);
    g.strokePoints(diamond(12), true);
    g.generateTexture('dd-boost-shrink', 64, 64);
    g.destroy();
  }
  if (!tex.exists('dd-check')) {
    const g = gfx(scene);
    g.lineStyle(9, 0x1a1033, 1);
    g.beginPath();
    g.moveTo(10, 34);
    g.lineTo(26, 50);
    g.lineTo(54, 16);
    g.strokePath();
    g.generateTexture('dd-check', 64, 64);
    g.destroy();
  }
  if (!tex.exists('dd-check-green')) {
    const g = gfx(scene);
    g.lineStyle(9, 0x58ff9a, 1);
    g.beginPath();
    g.moveTo(10, 34);
    g.lineTo(26, 50);
    g.lineTo(54, 16);
    g.strokePath();
    g.generateTexture('dd-check-green', 64, 64);
    g.destroy();
  }
  if (!tex.exists('dd-tilt')) {
    // Phone outline tilted 25 degrees, white so it can be tinted (accent when on, dim when off).
    const g = gfx(scene);
    const rot = (x: number, y: number): Phaser.Types.Math.Vector2Like => {
      const a = (25 * Math.PI) / 180;
      return { x: 32 + x * Math.cos(a) - y * Math.sin(a), y: 32 + x * Math.sin(a) + y * Math.cos(a) };
    };
    const body = [rot(-11, -20), rot(11, -20), rot(11, 20), rot(-11, 20)];
    g.lineStyle(5, 0xffffff, 1);
    g.strokePoints(body, true);
    g.lineBetween(rot(-4, 14).x, rot(-4, 14).y, rot(4, 14).x, rot(4, 14).y);
    g.generateTexture('dd-tilt', 64, 64);
    g.destroy();
  }
}

/** Chomp-mode texture: the skin's own plane (excited eye) with a chewing mouth under the cockpit; built once per skin and phase. */
export function chompPlaneKey(scene: Phaser.Scene, skin: Skin, open: boolean): string {
  const key = `dd-chomp-${skin.id}-${open ? 'open' : 'shut'}`;
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  drawPlane(g, skin.color === 'cycle' ? 0xffffff : skin.color, skin.id, true);
  const m = chompMouth(planeDesign(skin.id), open);
  if (open) {
    g.fillStyle(0x1a1033, 1);
    g.fillEllipse(m.cx, m.cy, m.rx * 2, m.ry * 2);
    // Little white teeth along the top edge of the mouth.
    g.fillStyle(0xffffff, 1);
    const tw = (m.rx * 2) / m.teeth;
    const th = Math.min(3.2, m.ry);
    for (let i = 0; i < m.teeth; i++) {
      const x0 = m.cx - m.rx + i * tw + 0.6;
      const edge = m.cy - m.ry * Math.sqrt(Math.max(0, 1 - ((x0 + tw / 2 - m.cx) / m.rx) ** 2));
      g.fillTriangle(x0, edge, x0 + tw - 1.2, edge, x0 + tw / 2 - 0.6, edge + th);
    }
  } else {
    // Shut: a happy smile line.
    g.lineStyle(2.6, 0x1a1033, 1);
    g.beginPath();
    g.arc(m.cx, m.cy - 4, m.rx + 1, 0.3, Math.PI - 0.3, false);
    g.strokePath();
  }
  g.generateTexture(key, SKIN_TEX, SKIN_TEX);
  g.destroy();
  return key;
}

/** Texture key for a boost icon. */
export function boostIconKey(id: 'shield' | 'shrink' | 'chomp'): string {
  return id === 'shield' ? 'dd-shield' : id === 'shrink' ? 'dd-boost-shrink' : 'dd-chomp-open';
}

/** Currency icon: the same star as the in-game pickup, so collected stars visibly read as star coins. */
export function drawCurrencyIcon(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Image {
  ensureUiTextures(scene);
  return artImage(scene, x, y, 'dd-star').setDisplaySize(size, size);
}
