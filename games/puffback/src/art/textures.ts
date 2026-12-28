import type Phaser from 'phaser';
import { SKINS, type Skin } from '../progression.ts';
import { ENEMY, type EnemyKind } from '../tuning.ts';

/**
 * Placeholder art (G1): vector shapes drawn once with Canvas 2D in the final palette (spec §6.1). Danger family is
 * angular and frowning; friendly things are round and soft. Every enemy has four moods: angry (default), panic
 * (batted: cyan rim, wide eyes, open mouth), dizzy (Charger) and dazed (carcass ammo, harmless).
 * Textures are drawn at RES x their logical size; sprites use setScale(1 / RES) (see `artScale`).
 */
export const RES = 2;

type Ctx = CanvasRenderingContext2D;
export type Mood = 'angry' | 'panic' | 'dizzy' | 'dazed';

const C = {
  body: '#FFC23D', belly: '#FFF1D6', beak: '#FF8A3D', cheek: '#FF8FA3',
  outline: '#8A4B00', eye: '#2A1606',
  danger: '#FF2E63', dangerHi: '#FF6F92', dangerDark: '#C9184A', dangerOut: '#3A0F2E', iron: '#39375B', ironHi: '#5E5C8E',
  friendly: '#2EE6C5', gemHi: '#B8FFF1', gemLo: '#13A88E', gold: '#FFD23F', goldLo: '#E09A00', blue: '#4C9BFF', blueLo: '#1F5FCC',
  wood: '#E8475F', woodLo: '#A81E3C',
};

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Ctx, w: number, h: number) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, Math.ceil(w * RES), Math.ceil(h * RES));
  if (!tex) return;
  const g = tex.getContext();
  g.save();
  g.scale(RES, RES);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  draw(g, w, h);
  g.restore();
  tex.refresh();
}

function circle(g: Ctx, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

function ellipse(g: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function poly(g: Ctx, pts: Array<[number, number]>): void {
  g.beginPath();
  g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]![0], pts[i]![1]);
  g.closePath();
}

function fillStroke(g: Ctx, fill: string | CanvasGradient, stroke: string, lw: number): void {
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  g.stroke();
}

function vgrad(g: Ctx, y0: number, y1: number, stops: string[]): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}

// ------------------------------------------------------------------ Puffo

function eye(g: Ctx, x: number, y: number, rx: number, ry: number): void {
  ellipse(g, x, y, rx, ry);
  g.fillStyle = C.eye;
  g.fill();
  circle(g, x + rx * 0.35, y - ry * 0.4, rx * 0.42);
  g.fillStyle = '#FFFFFF';
  g.fill();
  circle(g, x - rx * 0.35, y + ry * 0.35, rx * 0.2);
  g.fill();
}

function bodyGradient(g: Ctx, cx: number, cy: number, r: number, colors: Skin['colors']): CanvasGradient {
  const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[2]);
  return grad;
}

type PuffoMood = 'happy' | 'puffed' | 'hurt' | 'nervous' | 'smug';

function puffoFace(g: Ctx, cx: number, cy: number, mood: PuffoMood): void {
  g.globalAlpha = 0.85;
  ellipse(g, cx - 27, cy + 9, 9, 6);
  g.fillStyle = C.cheek;
  g.fill();
  ellipse(g, cx + 27, cy + 9, 9, 6);
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = C.eye;
  g.lineWidth = 4;
  if (mood === 'hurt') {
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 15;
      g.beginPath();
      g.moveTo(ex - 6, cy - 12);
      g.lineTo(ex + 6, cy - 2);
      g.moveTo(ex + 6, cy - 12);
      g.lineTo(ex - 6, cy - 2);
      g.stroke();
    }
  } else if (mood === 'smug') {
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 15;
      ellipse(g, ex, cy - 6, 7, 5);
      g.fillStyle = C.eye;
      g.fill();
      g.fillStyle = C.body;
      g.fillRect(ex - 9, cy - 14, 18, 7);
      g.beginPath();
      g.moveTo(ex - 8, cy - 8);
      g.lineTo(ex + 8, cy - 8);
      g.stroke();
    }
  } else {
    eye(g, cx - 15, cy - 7, 7, 9.5);
    eye(g, cx + 15, cy - 7, 7, 9.5);
    if (mood === 'puffed') {
      g.beginPath();
      g.moveTo(cx - 24, cy - 22);
      g.lineTo(cx - 8, cy - 17);
      g.moveTo(cx + 24, cy - 22);
      g.lineTo(cx + 8, cy - 17);
      g.stroke();
    } else if (mood === 'nervous') {
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx - 23, cy - 19);
      g.lineTo(cx - 9, cy - 23);
      g.moveTo(cx + 23, cy - 19);
      g.lineTo(cx + 9, cy - 23);
      g.stroke();
      // Sweat drop
      g.beginPath();
      g.moveTo(cx + 34, cy - 24);
      g.quadraticCurveTo(cx + 41, cy - 12, cx + 34, cy - 9);
      g.quadraticCurveTo(cx + 27, cy - 12, cx + 34, cy - 24);
      g.fillStyle = '#9EE7FF';
      g.fill();
      g.strokeStyle = '#2E7FA8';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  g.fillStyle = C.beak;
  g.strokeStyle = C.outline;
  g.lineWidth = 2.5;
  if (mood === 'puffed') ellipse(g, cx, cy + 9, 7, 6);
  else if (mood === 'nervous') ellipse(g, cx, cy + 8, 5, 4);
  else if (mood === 'smug') poly(g, [[cx - 9, cy + 4], [cx + 9, cy + 2], [cx + 1, cy + 12]]);
  else poly(g, [[cx - 8, cy + 3], [cx + 8, cy + 3], [cx, cy + 13]]);
  g.fill();
  g.stroke();
}

function drawPuffo(g: Ctx, w: number, h: number, mood: PuffoMood, colors: Skin['colors']): void {
  const cx = w / 2;
  const cy = h / 2 + 2;
  const r = 46;
  g.fillStyle = C.beak;
  g.strokeStyle = C.outline;
  g.lineWidth = 3;
  for (const sx of [-1, 1]) {
    ellipse(g, cx + sx * 16, cy + r - 2, 10, 6);
    g.fill();
    g.stroke();
  }
  for (const sx of [-1, 1]) {
    ellipse(g, cx + sx * (r - 2), cy + 8, 11, 16, sx * 0.5);
    g.fillStyle = colors[2];
    g.fill();
    g.stroke();
  }
  g.fillStyle = colors[1];
  for (const [dx, rot] of [[-7, -0.5], [0, 0], [7, 0.5]] as const) {
    ellipse(g, cx + dx, cy - r - 4, 5, 11, rot);
    g.fill();
    g.stroke();
  }
  circle(g, cx, cy, r);
  g.fillStyle = bodyGradient(g, cx, cy, r, colors);
  g.fill();
  g.lineWidth = 4;
  g.stroke();
  ellipse(g, cx, cy + 20, 27, 21);
  g.fillStyle = C.belly;
  g.fill();
  puffoFace(g, cx, cy, mood);
}

function drawPuffed(g: Ctx, w: number, h: number, colors: Skin['colors']): void {
  const cx = w / 2;
  const cy = h / 2;
  const spikes = 16;
  const ro = 60;
  const ri = 47;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? ro : ri;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  poly(g, pts);
  g.fillStyle = bodyGradient(g, cx, cy, ro, colors);
  g.fill();
  g.strokeStyle = C.outline;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = C.belly;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 - Math.PI / 2;
    circle(g, cx + Math.cos(a) * (ro - 6), cy + Math.sin(a) * (ro - 6), 2.2);
    g.fill();
  }
  ellipse(g, cx, cy + 18, 28, 20);
  g.fillStyle = C.belly;
  g.fill();
  puffoFace(g, cx, cy, 'puffed');
}

// ------------------------------------------------------------------ enemy faces

/** Face for the danger family. `s` = face width. */
function face(g: Ctx, cx: number, cy: number, s: number, mood: Mood, opts: { mouth?: 'fang' | 'grit' | 'frown' | 'under'; eyeColor?: string } = {}): void {
  const ink = C.dangerOut;
  const ew = s * 0.17;
  const eh = s * 0.19;
  for (const sx of [-1, 1]) {
    const ex = cx + sx * s * 0.26;
    const ey = cy - s * 0.04;
    if (mood === 'dizzy') {
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.6, s * 0.045);
      g.beginPath();
      for (let k = 0; k < 18; k++) {
        const a = k * 0.75;
        const rr = (k / 18) * ew * 1.1;
        const px = ex + Math.cos(a * sx) * rr;
        const py = ey + Math.sin(a * sx) * rr;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();
      continue;
    }
    if (mood === 'dazed') {
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.8, s * 0.05);
      g.beginPath();
      g.moveTo(ex - ew * 0.7, ey - eh * 0.6);
      g.lineTo(ex + ew * 0.7, ey + eh * 0.6);
      g.moveTo(ex + ew * 0.7, ey - eh * 0.6);
      g.lineTo(ex - ew * 0.7, ey + eh * 0.6);
      g.stroke();
      continue;
    }
    if (mood === 'panic') {
      ellipse(g, ex, ey, ew * 1.15, eh * 1.3);
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.4, s * 0.03);
      g.stroke();
      circle(g, ex + sx * ew * 0.1, ey + eh * 0.1, ew * 0.38);
      g.fillStyle = ink;
      g.fill();
      continue;
    }
    // angry: slanted white eye with pupil + a hard brow
    poly(g, [[ex - ew, ey - eh * (sx < 0 ? 0.55 : 0.05)], [ex + ew, ey - eh * (sx < 0 ? 0.05 : 0.55)], [ex + ew * 0.8, ey + eh * 0.85], [ex - ew * 0.8, ey + eh * 0.85]]);
    g.fillStyle = opts.eyeColor ?? '#FFFFFF';
    g.fill();
    circle(g, ex - sx * ew * 0.15, ey + eh * 0.25, ew * 0.42);
    g.fillStyle = ink;
    g.fill();
    circle(g, ex - sx * ew * 0.05, ey + eh * 0.12, ew * 0.14);
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = Math.max(2, s * 0.07);
    g.beginPath();
    g.moveTo(ex - ew * 1.25, ey - eh * (sx < 0 ? 1.35 : 0.65));
    g.lineTo(ex + ew * 1.25, ey - eh * (sx < 0 ? 0.65 : 1.35));
    g.stroke();
  }
  // mouth
  const my = cy + s * 0.26;
  g.strokeStyle = ink;
  g.lineWidth = Math.max(1.6, s * 0.045);
  if (mood === 'panic') {
    ellipse(g, cx, my + s * 0.02, s * 0.09, s * 0.12);
    g.fillStyle = ink;
    g.fill();
    // sweat drop
    g.beginPath();
    const dx = cx + s * 0.5;
    const dy = cy - s * 0.32;
    g.moveTo(dx, dy);
    g.quadraticCurveTo(dx + s * 0.08, dy + s * 0.14, dx, dy + s * 0.17);
    g.quadraticCurveTo(dx - s * 0.08, dy + s * 0.14, dx, dy);
    g.fillStyle = '#B8F4FF';
    g.fill();
    return;
  }
  if (mood === 'dizzy' || mood === 'dazed') {
    g.beginPath();
    for (let k = 0; k <= 6; k++) {
      const px = cx - s * 0.18 + (k / 6) * s * 0.36;
      const py = my + (k % 2 ? -s * 0.04 : s * 0.04);
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    return;
  }
  const m = opts.mouth ?? 'frown';
  if (m === 'grit') {
    g.fillStyle = '#FFFFFF';
    g.fillRect(cx - s * 0.2, my - s * 0.06, s * 0.4, s * 0.12);
    g.strokeRect(cx - s * 0.2, my - s * 0.06, s * 0.4, s * 0.12);
    g.beginPath();
    for (let k = 1; k < 4; k++) {
      g.moveTo(cx - s * 0.2 + (k * s * 0.4) / 4, my - s * 0.06);
      g.lineTo(cx - s * 0.2 + (k * s * 0.4) / 4, my + s * 0.06);
    }
    g.stroke();
  } else if (m === 'under') {
    g.beginPath();
    g.moveTo(cx - s * 0.22, my);
    g.lineTo(cx + s * 0.22, my - s * 0.03);
    g.stroke();
    for (const sx of [-1, 1]) {
      poly(g, [[cx + sx * s * 0.16, my], [cx + sx * s * 0.11, my - s * 0.12], [cx + sx * s * 0.06, my]]);
      g.fillStyle = '#FFFFFF';
      g.fill();
    }
  } else if (m === 'fang') {
    g.beginPath();
    g.moveTo(cx - s * 0.18, my + s * 0.03);
    g.quadraticCurveTo(cx, my - s * 0.08, cx + s * 0.18, my + s * 0.03);
    g.stroke();
    poly(g, [[cx + s * 0.04, my - s * 0.03], [cx + s * 0.1, my + s * 0.1], [cx + s * 0.14, my - s * 0.01]]);
    g.fillStyle = '#FFFFFF';
    g.fill();
  } else {
    g.beginPath();
    g.moveTo(cx - s * 0.16, my + s * 0.04);
    g.quadraticCurveTo(cx, my - s * 0.06, cx + s * 0.16, my + s * 0.04);
    g.stroke();
  }
}

/** Rim (outline) colour by mood: batted = friendly cyan, carcass = soft, else the danger outline. */
function rimOf(mood: Mood): string {
  return mood === 'panic' ? C.friendly : mood === 'dazed' ? '#6A5A7A' : C.dangerOut;
}
function rimW(mood: Mood, base: number): number {
  return mood === 'panic' ? base + 2.5 : base;
}

function dangerGrad(g: Ctx, cy: number, s: number, mood: Mood): CanvasGradient {
  if (mood === 'dazed') return vgrad(g, cy - s / 2, cy + s / 2, ['#C78A9E', '#9C6A80']);
  return vgrad(g, cy - s / 2, cy + s / 2, [C.dangerHi, C.danger, C.dangerDark]);
}

type Drawer = (g: Ctx, cx: number, cy: number, s: number, mood: Mood) => void;

const DRAW: Record<EnemyKind, Drawer> = {
  mite: (g, cx, cy, s, mood) => {
    // A pebble bug: jagged little body, stubby feet, one fang.
    g.fillStyle = C.dangerOut;
    for (const sx of [-1, 1]) {
      ellipse(g, cx + sx * s * 0.22, cy + s * 0.42, s * 0.11, s * 0.07);
      g.fill();
    }
    const r = s * 0.44;
    const jag = [1, 0.86, 1, 0.9, 1, 0.84, 1, 0.92];
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(a) * r * jag[i]!, cy + Math.sin(a) * r * jag[i]! * 0.95]);
    }
    poly(g, pts);
    fillStroke(g, dangerGrad(g, cy, s, mood), rimOf(mood), rimW(mood, 3));
    face(g, cx, cy, s * 0.8, mood, { mouth: 'fang' });
  },
  buzzer: (g, cx, cy, s, mood) => {
    // Wasp: two glassy wings, striped wedge body, stinger.
    g.globalAlpha = 0.6;
    for (const sx of [-1, 1]) {
      ellipse(g, cx + sx * s * 0.28, cy - s * 0.3, s * 0.2, s * 0.12, sx * 0.6);
      fillStroke(g, '#F2F7FF', '#8FA3C9', 1.5);
    }
    g.globalAlpha = 1;
    poly(g, [[cx, cy + s * 0.48], [cx - s * 0.08, cy + s * 0.3], [cx + s * 0.08, cy + s * 0.3]]);
    fillStroke(g, C.dangerOut, C.dangerOut, 1);
    poly(g, [[cx - s * 0.36, cy - s * 0.12], [cx, cy - s * 0.32], [cx + s * 0.36, cy - s * 0.12], [cx + s * 0.22, cy + s * 0.32], [cx - s * 0.22, cy + s * 0.32]]);
    fillStroke(g, dangerGrad(g, cy, s, mood), rimOf(mood), rimW(mood, 2.5));
    g.strokeStyle = C.dangerDark;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - s * 0.25, cy + s * 0.18);
    g.lineTo(cx + s * 0.25, cy + s * 0.18);
    g.stroke();
    face(g, cx, cy - s * 0.06, s * 0.7, mood, { mouth: 'frown' });
  },
  crab: (g, cx, cy, s, mood) => {
    // Crate crab: a boxy plank body, two raised claws, eyes on stalks.
    const hs = s * 0.36;
    for (const sx of [-1, 1]) {
      const kx = cx + sx * s * 0.4;
      const ky = cy - s * 0.18;
      g.strokeStyle = rimOf(mood);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx + sx * hs * 0.8, cy);
      g.lineTo(kx, ky + s * 0.1);
      g.stroke();
      poly(g, [[kx - s * 0.1, ky], [kx + sx * s * 0.08, ky - s * 0.16], [kx + s * 0.1, ky - s * 0.02], [kx, ky + s * 0.1]]);
      fillStroke(g, C.dangerDark, rimOf(mood), rimW(mood, 3));
    }
    const pts: Array<[number, number]> = [
      [cx - hs + 6, cy - hs * 0.8], [cx + hs - 6, cy - hs * 0.8], [cx + hs, cy - hs * 0.8 + 6], [cx + hs, cy + hs - 6],
      [cx + hs - 6, cy + hs], [cx - hs + 6, cy + hs], [cx - hs, cy + hs - 6], [cx - hs, cy - hs * 0.8 + 6],
    ];
    poly(g, pts);
    fillStroke(g, dangerGrad(g, cy, s * 0.8, mood), rimOf(mood), rimW(mood, 3.5));
    g.strokeStyle = C.dangerDark;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx - hs + 4, cy + hs * 0.55);
    g.lineTo(cx + hs - 4, cy + hs * 0.55);
    g.stroke();
    face(g, cx, cy, s * 0.62, mood, { mouth: 'grit' });
  },
  lobber: (g, cx, cy, s, mood) => {
    // A squat mortar-toad: wide base, a barrel on its back, grumpy.
    const bw = s * 0.42;
    poly(g, [[cx - s * 0.12, cy - s * 0.46], [cx + s * 0.2, cy - s * 0.5], [cx + s * 0.22, cy - s * 0.18], [cx - s * 0.1, cy - s * 0.14]]);
    fillStroke(g, C.iron, rimOf(mood), rimW(mood, 3));
    poly(g, [[cx - bw, cy + s * 0.4], [cx - bw * 0.8, cy - s * 0.18], [cx, cy - s * 0.3], [cx + bw * 0.8, cy - s * 0.18], [cx + bw, cy + s * 0.4]]);
    fillStroke(g, dangerGrad(g, cy, s, mood), rimOf(mood), rimW(mood, 4));
    g.fillStyle = C.dangerDark;
    for (const sx of [-1, 1]) {
      ellipse(g, cx + sx * bw * 0.7, cy + s * 0.38, s * 0.12, s * 0.06);
      g.fill();
    }
    face(g, cx, cy + s * 0.06, s * 0.6, mood, { mouth: 'under' });
  },
  beetle: (g, cx, cy, s, mood) => {
    // Bomb beetle: dark shell with magenta stripes, a fuse on top.
    g.strokeStyle = '#7A6A5A';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy - s * 0.36);
    g.quadraticCurveTo(cx + s * 0.12, cy - s * 0.5, cx + s * 0.06, cy - s * 0.56);
    g.stroke();
    circle(g, cx + s * 0.06, cy - s * 0.57, s * 0.06);
    g.fillStyle = C.gold;
    g.fill();
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(a) * s * 0.42, cy + Math.sin(a) * s * 0.38]);
    }
    poly(g, pts);
    fillStroke(g, mood === 'dazed' ? '#5A5470' : vgrad(g, cy - s * 0.4, cy + s * 0.4, [C.ironHi, C.iron]), rimOf(mood) === C.dangerOut ? C.danger : rimOf(mood), rimW(mood, 3.5));
    g.strokeStyle = C.danger;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - s * 0.3, cy + s * 0.2);
    g.lineTo(cx + s * 0.3, cy + s * 0.2);
    g.stroke();
    face(g, cx, cy - s * 0.04, s * 0.66, mood, { mouth: 'grit', eyeColor: '#FFD6E0' });
  },
  charger: (g, cx, cy, s, mood) => {
    // Rhino wedge with a horn pointing right (sprites flip to face their heading).
    poly(g, [[cx + s * 0.48, cy - s * 0.04], [cx + s * 0.22, cy - s * 0.2], [cx + s * 0.26, cy + s * 0.02]]);
    fillStroke(g, '#FFF1E0', rimOf(mood), rimW(mood, 2.5));
    poly(g, [[cx - s * 0.44, cy - s * 0.24], [cx + s * 0.1, cy - s * 0.36], [cx + s * 0.34, cy - s * 0.08], [cx + s * 0.3, cy + s * 0.32], [cx - s * 0.4, cy + s * 0.34]]);
    fillStroke(g, dangerGrad(g, cy, s * 0.8, mood), rimOf(mood), rimW(mood, 3.5));
    g.fillStyle = C.dangerOut;
    for (const fx of [-0.28, 0.14]) {
      g.fillRect(cx + s * fx, cy + s * 0.3, s * 0.12, s * 0.1);
    }
    face(g, cx - s * 0.02, cy - s * 0.02, s * 0.6, mood, { mouth: 'grit' });
  },
  brute: (g, cx, cy, s, mood) => {
    // Iron brute: heavy block, magenta rim, heavy brow, underbite.
    poly(g, [[cx - s * 0.36, cy - s * 0.42], [cx + s * 0.36, cy - s * 0.42], [cx + s * 0.46, cy - s * 0.1], [cx + s * 0.42, cy + s * 0.42], [cx - s * 0.42, cy + s * 0.42], [cx - s * 0.46, cy - s * 0.1]]);
    fillStroke(g, mood === 'dazed' ? '#5A5470' : vgrad(g, cy - s / 2, cy + s / 2, [C.ironHi, C.iron, '#24223F']), mood === 'panic' ? C.friendly : C.danger, mood === 'panic' ? 7 : 5);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(cx - s * 0.3, cy - s * 0.36, s * 0.6, s * 0.08);
    g.fillStyle = C.danger;
    for (const [dx, dy] of [[-0.34, -0.32], [0.34, -0.32], [-0.34, 0.32], [0.34, 0.32]] as const) {
      circle(g, cx + dx * s, cy + dy * s, s * 0.035);
      g.fill();
    }
    face(g, cx, cy - s * 0.02, s * 0.62, mood, { mouth: 'under', eyeColor: '#FFD6E0' });
  },
  brick: (g, cx, cy, s, mood) => {
    const hs = s * 0.46;
    g.beginPath();
    g.rect(cx - hs, cy - hs, hs * 2, hs * 2);
    fillStroke(g, mood === 'dazed' ? '#B07A88' : vgrad(g, cy - hs, cy + hs, ['#FF5C80', '#E8355C', '#B5173F']), rimOf(mood), rimW(mood, 3.5));
    g.strokeStyle = 'rgba(58,15,46,0.45)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx - hs, cy - hs * 0.3);
    g.lineTo(cx + hs, cy - hs * 0.3);
    g.moveTo(cx, cy - hs);
    g.lineTo(cx, cy - hs * 0.3);
    g.stroke();
    face(g, cx, cy + hs * 0.22, s * 0.56, mood, { mouth: 'frown' });
  },
  spiker: (g, cx, cy, s, mood) => {
    // Crimson star with white spikes, no cyan rim ever (not batable).
    const n = 10;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? s * 0.5 : s * 0.3;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    poly(g, pts);
    fillStroke(g, '#FFFFFF', C.dangerOut, 2.5);
    circle(g, cx, cy, s * 0.32);
    fillStroke(g, vgrad(g, cy - s * 0.32, cy + s * 0.32, ['#E0285F', C.dangerDark]), C.dangerOut, 3);
    face(g, cx, cy, s * 0.5, mood === 'panic' ? 'angry' : mood, { mouth: 'grit' });
  },
  splitter: (g, cx, cy, s, mood) => {
    // Cracked hexagon: you can see where it will split into three.
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(a) * s * 0.45, cy + Math.sin(a) * s * 0.45]);
    }
    poly(g, pts);
    fillStroke(g, dangerGrad(g, cy, s, mood), rimOf(mood), rimW(mood, 3.5));
    g.strokeStyle = '#FFE0EA';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx, cy + s * 0.05);
    g.lineTo(cx, cy + s * 0.45);
    g.moveTo(cx, cy + s * 0.05);
    g.lineTo(cx - s * 0.39, cy - s * 0.2);
    g.moveTo(cx, cy + s * 0.05);
    g.lineTo(cx + s * 0.39, cy - s * 0.2);
    g.stroke();
    face(g, cx, cy - s * 0.06, s * 0.58, mood, { mouth: 'fang' });
  },
  shell: (g, cx, cy, s, mood) => {
    const hs = s * 0.4;
    g.beginPath();
    g.rect(cx - hs, cy - hs, hs * 2, hs * 2);
    fillStroke(g, mood === 'dazed' ? '#C49A7A' : vgrad(g, cy - hs, cy + hs, ['#FF8A5C', C.wood, C.woodLo]), rimOf(mood), rimW(mood, 3.5));
    g.strokeStyle = C.woodLo;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - hs + 4, cy - hs + 4);
    g.lineTo(cx + hs - 4, cy + hs - 4);
    g.stroke();
    face(g, cx, cy, s * 0.62, mood, { mouth: 'frown' });
  },
  weight: (g, cx, cy, s, mood) => {
    g.strokeStyle = C.iron;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy - s * 0.2, s * 0.16, Math.PI, 0);
    g.stroke();
    poly(g, [[cx - s * 0.28, cy - s * 0.24], [cx + s * 0.28, cy - s * 0.24], [cx + s * 0.44, cy + s * 0.4], [cx - s * 0.44, cy + s * 0.4]]);
    fillStroke(g, vgrad(g, cy - s * 0.3, cy + s * 0.4, [C.ironHi, C.iron]), mood === 'panic' ? C.friendly : '#8D88C0', mood === 'panic' ? 6 : 3.5);
    face(g, cx, cy + s * 0.1, s * 0.6, mood, { mouth: 'frown', eyeColor: '#E6E3FF' });
  },
  crate: (g, cx, cy, s, mood) => DRAW.shell(g, cx, cy, s, mood),
  junk: (g, cx, cy, s, mood) => {
    // Harmless drifting junk (G2): a dented tin can, soft lilac-grey, sleepy face; never magenta (it never hurts).
    const w = s * 0.62;
    const h = s * 0.74;
    g.beginPath();
    g.roundRect(cx - w / 2, cy - h / 2, w, h, s * 0.12);
    fillStroke(g, vgrad(g, cy - h / 2, cy + h / 2, ['#D9DCF2', '#A9ADD0', '#7E83B3']), mood === 'panic' ? C.friendly : '#4B4F7E', mood === 'panic' ? 5 : 3);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(cx - w * 0.36, cy - h * 0.38, w * 0.12, h * 0.6);
    g.strokeStyle = 'rgba(75,79,126,0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - w / 2 + 3, cy - h * 0.22);
    g.lineTo(cx + w / 2 - 3, cy - h * 0.22);
    g.moveTo(cx - w / 2 + 3, cy + h * 0.26);
    g.lineTo(cx + w / 2 - 3, cy + h * 0.26);
    g.stroke();
    // a sleepy face: two arcs, a tiny smile
    g.strokeStyle = '#3B3F6A';
    g.lineWidth = Math.max(2, s * 0.05);
    for (const sx of [-1, 1]) {
      g.beginPath();
      if (mood === 'panic') {
        circle(g, cx + sx * w * 0.2, cy + h * 0.02, s * 0.07);
        g.fillStyle = '#FFFFFF';
        g.fill();
        g.stroke();
      } else g.arc(cx + sx * w * 0.2, cy, s * 0.06, 0.2, Math.PI - 0.2);
      g.stroke();
    }
    g.beginPath();
    g.arc(cx, cy + h * 0.1, s * 0.06, 0.3, Math.PI - 0.3);
    g.stroke();
  },
  bulk: (g, cx, cy, s, mood) => drawBulk(g, cx, cy, s, mood, false),
};

/**
 * Bulk the Crate Crab (G2 boss 1): a huge plank crate on crab legs, two giant claws, eye stalks, and a belly lid (the
 * weak point). With the lid open the hatch flips up and shows a glowing gold core with a target ring.
 */
function drawBulk(g: Ctx, cx: number, cy: number, s: number, mood: Mood, lid: boolean): void {
  const hw = s * 0.36;
  const hh = s * 0.27;
  const rim = mood === 'panic' ? C.friendly : C.dangerOut;
  // legs
  g.strokeStyle = C.dangerOut;
  g.lineWidth = s * 0.035;
  g.lineCap = 'round';
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lx = cx + sx * (hw * 0.45 + i * s * 0.07);
      g.beginPath();
      g.moveTo(lx, cy + hh * 0.7);
      g.lineTo(lx + sx * s * 0.08, cy + hh + s * 0.1);
      g.lineTo(lx + sx * s * 0.11, cy + hh + s * 0.16);
      g.stroke();
    }
  }
  // claws on arms
  for (const sx of [-1, 1]) {
    const kx = cx + sx * s * 0.42;
    const ky = cy - s * 0.2;
    g.strokeStyle = C.dangerOut;
    g.lineWidth = s * 0.05;
    g.beginPath();
    g.moveTo(cx + sx * hw * 0.9, cy - hh * 0.2);
    g.quadraticCurveTo(cx + sx * s * 0.47, cy - hh * 0.1, kx, ky + s * 0.08);
    g.stroke();
    // upper pincer
    poly(g, [[kx - sx * s * 0.08, ky + s * 0.04], [kx - sx * s * 0.02, ky - s * 0.17], [kx + sx * s * 0.1, ky - s * 0.12], [kx + sx * s * 0.04, ky]]);
    fillStroke(g, vgrad(g, ky - s * 0.17, ky + s * 0.05, [C.dangerHi, C.danger, C.dangerDark]), rim, s * 0.02);
    // lower pincer
    poly(g, [[kx - sx * s * 0.07, ky + s * 0.06], [kx + sx * s * 0.08, ky + s * 0.03], [kx + sx * s * 0.07, ky + s * 0.1], [kx - sx * s * 0.04, ky + s * 0.12]]);
    fillStroke(g, C.dangerDark, rim, s * 0.018);
  }
  // eye stalks
  for (const sx of [-1, 1]) {
    const ex = cx + sx * hw * 0.4;
    g.strokeStyle = C.dangerOut;
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.moveTo(ex, cy - hh);
    g.lineTo(ex + sx * s * 0.02, cy - hh - s * 0.12);
    g.stroke();
    circle(g, ex + sx * s * 0.02, cy - hh - s * 0.15, s * 0.06);
    fillStroke(g, '#FFFFFF', C.dangerOut, s * 0.014);
    circle(g, ex + sx * s * 0.025, cy - hh - s * 0.145, s * (mood === 'panic' ? 0.018 : 0.03));
    g.fillStyle = C.eye;
    g.fill();
    // angry brow
    if (mood !== 'panic') {
      g.strokeStyle = C.dangerOut;
      g.lineWidth = s * 0.022;
      g.beginPath();
      g.moveTo(ex - sx * s * 0.06, cy - hh - s * 0.24);
      g.lineTo(ex + sx * s * 0.08, cy - hh - s * 0.2);
      g.stroke();
    }
  }
  // the crate body: planks
  g.beginPath();
  g.roundRect(cx - hw, cy - hh, hw * 2, hh * 2, s * 0.04);
  fillStroke(g, vgrad(g, cy - hh, cy + hh, ['#FF8A5C', C.wood, C.woodLo]), rim, s * 0.028);
  g.strokeStyle = 'rgba(58,15,46,0.5)';
  g.lineWidth = s * 0.012;
  for (const k of [-0.5, 0, 0.5]) {
    g.beginPath();
    g.moveTo(cx - hw + 4, cy + hh * k);
    g.lineTo(cx + hw - 4, cy + hh * k);
    g.stroke();
  }
  // corner bolts
  g.fillStyle = C.iron;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    circle(g, cx + dx * (hw - s * 0.04), cy + dy * (hh - s * 0.04), s * 0.018);
    g.fill();
  }
  // belly lid (the weak point)
  const lw = hw * 0.9;
  const lh = hh * 0.95;
  const ly = cy + hh * 0.02;
  if (lid) {
    g.beginPath();
    g.roundRect(cx - lw / 2, ly - lh / 2, lw, lh, s * 0.03);
    const core = g.createRadialGradient(cx, ly, 2, cx, ly, lw * 0.6);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.35, C.gold);
    core.addColorStop(1, '#FF8A3D');
    fillStroke(g, core, C.dangerOut, s * 0.02);
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = s * 0.018;
    circle(g, cx, ly, lh * 0.32);
    g.stroke();
    g.beginPath();
    g.moveTo(cx - lh * 0.5, ly);
    g.lineTo(cx + lh * 0.5, ly);
    g.moveTo(cx, ly - lh * 0.45);
    g.lineTo(cx, ly + lh * 0.45);
    g.stroke();
    // the hatch flipped up above
    poly(g, [[cx - lw / 2, ly - lh / 2], [cx + lw / 2, ly - lh / 2], [cx + lw * 0.42, ly - lh * 1.05], [cx - lw * 0.42, ly - lh * 1.05]]);
    fillStroke(g, vgrad(g, ly - lh, ly - lh / 2, [C.woodLo, C.wood]), C.dangerOut, s * 0.02);
  } else {
    g.beginPath();
    g.roundRect(cx - lw / 2, ly - lh / 2, lw, lh, s * 0.03);
    fillStroke(g, vgrad(g, ly - lh / 2, ly + lh / 2, [C.danger, C.dangerDark]), C.dangerOut, s * 0.02);
    // a grumpy mouth on the lid
    g.strokeStyle = C.dangerOut;
    g.lineWidth = s * 0.02;
    g.beginPath();
    g.moveTo(cx - lw * 0.3, ly + lh * 0.18);
    for (let i = 1; i <= 6; i++) g.lineTo(cx - lw * 0.3 + (i * lw * 0.6) / 6, ly + lh * (i % 2 ? 0.05 : 0.18));
    g.stroke();
    g.fillStyle = C.gold;
    g.fillRect(cx - s * 0.03, ly - lh / 2 - s * 0.005, s * 0.06, s * 0.03);
  }
}

function drawChest(g: Ctx, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2 + 6;
  const bw = w * 0.7;
  const bh = h * 0.42;
  g.beginPath();
  g.roundRect(cx - bw / 2, cy - bh / 2 + 6, bw, bh, 8);
  fillStroke(g, vgrad(g, cy - bh / 2, cy + bh / 2, ['#B86B2A', '#7A3F14']), '#3A1E08', 4);
  g.beginPath();
  g.ellipse(cx, cy - bh / 2 + 8, bw / 2, bh * 0.45, 0, Math.PI, 0);
  fillStroke(g, vgrad(g, cy - bh, cy - bh / 2 + 8, ['#D98A3C', '#A55A1E']), '#3A1E08', 4);
  g.fillStyle = C.gold;
  g.fillRect(cx - bw / 2, cy - bh / 2 + 4, bw, 7);
  g.beginPath();
  g.roundRect(cx - 9, cy - bh / 2, 18, 22, 4);
  fillStroke(g, C.gold, '#8A5A00', 3);
}

/** Texture key for an enemy in a mood (the scene picks it per frame). */
export function enemyKey(kind: EnemyKind, mood: Mood): string {
  return `pb-e-${kind}-${mood}`;
}

/** Padded canvas size for an enemy texture (room for rims, claws, wings). */
export function enemyCanvas(kind: EnemyKind): number {
  return Math.round(ENEMY[kind].size * 1.3 + 8);
}

// ------------------------------------------------------------------ pickups, pods, icons

function drawGem(g: Ctx, w: number, h: number, tier: 0 | 1 | 2): void {
  const cx = w / 2;
  const cy = h / 2;
  const [hi, mid, lo, glowC] = tier === 2 ? ['#FFF6C2', C.gold, C.goldLo, '255,210,63'] : tier === 1 ? ['#CFE4FF', C.blue, C.blueLo, '76,155,255'] : [C.gemHi, C.friendly, C.gemLo, '46,230,197'];
  const glow = g.createRadialGradient(cx, cy, 2, cx, cy, w / 2);
  glow.addColorStop(0, `rgba(${glowC},0.55)`);
  glow.addColorStop(1, `rgba(${glowC},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const r = w * 0.3;
  poly(g, [[cx, cy - r], [cx + r * 0.85, cy - r * 0.2], [cx, cy + r], [cx - r * 0.85, cy - r * 0.2]]);
  const grad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.5, mid);
  grad.addColorStop(1, lo);
  fillStroke(g, grad, tier === 2 ? '#8A5A00' : tier === 1 ? '#173E85' : '#0E6E5E', 2);
  poly(g, [[cx - r * 0.45, cy - r * 0.35], [cx - r * 0.1, cy - r * 0.75], [cx, cy - r * 0.3]]);
  g.fillStyle = '#FFFFFF';
  g.fill();
}

function drawHeart(g: Ctx, w: number, h: number, full: boolean): void {
  const cx = w / 2;
  const cy = h / 2 + 2;
  const s = w * 0.36;
  g.beginPath();
  g.moveTo(cx, cy + s);
  g.bezierCurveTo(cx - s * 1.8, cy - s * 0.2, cx - s * 0.9, cy - s * 1.5, cx, cy - s * 0.55);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 1.5, cx + s * 1.8, cy - s * 0.2, cx, cy + s);
  g.closePath();
  fillStroke(g, full ? '#FF5A7A' : 'rgba(36,48,94,0.55)', full ? '#7A1030' : 'rgba(255,255,255,0.75)', 3);
  if (full) {
    ellipse(g, cx - s * 0.5, cy - s * 0.45, s * 0.25, s * 0.18, -0.6);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fill();
  }
}

export type IconId = 'pea' | 'bigpuff' | 'quickpuff' | 'sticky' | 'heavy' | 'spiky' | 'thunder' | 'mines' | 'magnet' | 'heart';
export const ICONS: readonly IconId[] = ['pea', 'bigpuff', 'quickpuff', 'sticky', 'heavy', 'spiky', 'thunder', 'mines', 'magnet', 'heart'];

function drawIcon(g: Ctx, cx: number, cy: number, s: number, id: IconId): void {
  const ink = '#24305E';
  g.lineWidth = 3;
  g.strokeStyle = ink;
  switch (id) {
    case 'pea':
      ellipse(g, cx, cy, s * 0.42, s * 0.22, -0.5);
      fillStroke(g, '#7BD957', ink, 2.5);
      for (let i = -1; i <= 1; i++) {
        circle(g, cx + i * s * 0.17, cy - i * s * 0.09, s * 0.1);
        fillStroke(g, '#C8F7A8', ink, 1.5);
      }
      break;
    case 'bigpuff':
      circle(g, cx, cy, s * 0.3);
      fillStroke(g, C.body, C.outline, 2.5);
      g.strokeStyle = C.friendly;
      g.lineWidth = 3;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36);
        g.lineTo(cx + Math.cos(a) * s * 0.48, cy + Math.sin(a) * s * 0.48);
        g.stroke();
      }
      break;
    case 'quickpuff':
      circle(g, cx, cy, s * 0.38);
      fillStroke(g, '#FFFFFF', ink, 2.5);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx, cy - s * 0.26);
      g.moveTo(cx, cy);
      g.lineTo(cx + s * 0.18, cy + s * 0.08);
      g.stroke();
      poly(g, [[cx + s * 0.32, cy - s * 0.4], [cx + s * 0.18, cy - s * 0.1], [cx + s * 0.3, cy - s * 0.1], [cx + s * 0.16, cy + s * 0.2]]);
      g.fillStyle = C.gold;
      g.fill();
      break;
    case 'sticky':
      circle(g, cx, cy - s * 0.04, s * 0.32);
      fillStroke(g, '#5B2A55', C.friendly, 3);
      for (const [dx, dy] of [[-0.12, -0.12], [0.14, 0.02], [-0.04, 0.16]] as const) {
        g.beginPath();
        g.rect(cx + dx * s - s * 0.07, cy + dy * s - s * 0.07, s * 0.14, s * 0.14);
        fillStroke(g, C.danger, C.dangerOut, 1.5);
      }
      ellipse(g, cx + s * 0.1, cy + s * 0.34, s * 0.05, s * 0.09);
      g.fillStyle = C.friendly;
      g.fill();
      break;
    case 'heavy':
      poly(g, [[cx - s * 0.4, cy + s * 0.08], [cx + s * 0.12, cy + s * 0.08], [cx + s * 0.12, cy + s * 0.24], [cx + s * 0.44, cy], [cx + s * 0.12, cy - s * 0.24], [cx + s * 0.12, cy - s * 0.08], [cx - s * 0.4, cy - s * 0.08]]);
      fillStroke(g, C.friendly, ink, 2.5);
      break;
    case 'spiky': {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rr = i % 2 === 0 ? s * 0.46 : s * 0.26;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      poly(g, pts);
      fillStroke(g, C.body, C.outline, 2.5);
      break;
    }
    case 'thunder':
      poly(g, [[cx + s * 0.08, cy - s * 0.46], [cx - s * 0.26, cy + s * 0.06], [cx - s * 0.02, cy + s * 0.06], [cx - s * 0.1, cy + s * 0.46], [cx + s * 0.26, cy - s * 0.08], [cx + s * 0.02, cy - s * 0.08]]);
      fillStroke(g, C.gold, ink, 2.5);
      break;
    case 'mines':
      circle(g, cx, cy, s * 0.34);
      fillStroke(g, 'rgba(158,231,255,0.8)', '#2E7FA8', 3);
      ellipse(g, cx - s * 0.12, cy - s * 0.14, s * 0.08, s * 0.05, -0.6);
      g.fillStyle = '#FFFFFF';
      g.fill();
      break;
    case 'magnet':
      g.lineWidth = s * 0.18;
      g.strokeStyle = C.danger;
      g.beginPath();
      g.arc(cx, cy - s * 0.02, s * 0.26, Math.PI, 0, true);
      g.stroke();
      g.lineWidth = s * 0.18;
      g.strokeStyle = '#E8E8F0';
      g.beginPath();
      g.moveTo(cx - s * 0.26, cy);
      g.lineTo(cx - s * 0.26, cy - s * 0.3);
      g.moveTo(cx + s * 0.26, cy);
      g.lineTo(cx + s * 0.26, cy - s * 0.3);
      g.stroke();
      break;
    case 'heart':
      g.save();
      g.translate(cx - 20, cy - 20);
      drawHeart(g, 40, 40, true);
      g.restore();
      break;
  }
}

function drawPod(g: Ctx, w: number, h: number, gold: boolean): void {
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.44;
  const glow = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, w / 2);
  glow.addColorStop(0, gold ? 'rgba(255,224,102,0.5)' : 'rgba(255,255,255,0.45)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  circle(g, cx, cy, r * 0.86);
  const glass = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  glass.addColorStop(0, 'rgba(255,255,255,0.98)');
  glass.addColorStop(1, 'rgba(226,240,255,0.9)');
  fillStroke(g, glass, C.gold, 5);
  ellipse(g, cx - r * 0.35, cy - r * 0.45, r * 0.22, r * 0.12, -0.6);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.fill();
}

// ------------------------------------------------------------------ sky layers

function blob(g: Ctx, x: number, y: number, r: number): void {
  for (const [dx, dy, k] of [[-0.55, 0.15, 0.55], [0, -0.1, 0.75], [0.55, 0.12, 0.58], [0.1, 0.3, 0.6]] as const) {
    circle(g, x + dx * r, y + dy * r, r * k);
    g.fill();
  }
}

/** Seeded scatter so tiles are stable between boots. */
function scatter(n: number, seed: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  let s = seed;
  const r = (): number => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < n; i++) out.push([r(), r(), r()]);
  return out;
}

function drawFarClouds(g: Ctx, w: number, h: number): void {
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (const [x, y, k] of scatter(7, 7)) {
    // keep blobs away from the tile edges so the tile repeats seamlessly
    blob(g, 82 + x * (w - 164), 64 + y * (h - 128), 36 + k * 34);
  }
}

function drawIslands(g: Ctx, w: number, h: number): void {
  for (const [x, y, k] of scatter(4, 41)) {
    const cx = 130 + x * (w - 260);
    const cy = 124 + y * (h - 248);
    const rw = 60 + k * 50;
    // rock underside
    g.beginPath();
    g.moveTo(cx - rw, cy);
    g.quadraticCurveTo(cx - rw * 0.4, cy + rw * 0.9, cx, cy + rw * 1.1);
    g.quadraticCurveTo(cx + rw * 0.5, cy + rw * 0.8, cx + rw, cy);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.globalAlpha = 0.55;
    g.fill();
    // grass top
    g.globalAlpha = 1;
    ellipse(g, cx, cy, rw, rw * 0.22);
    g.fill();
  }
  g.globalAlpha = 1;
}

function drawNearPuffs(g: Ctx, w: number, h: number): void {
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, k] of scatter(8, 99)) blob(g, 50 + x * (w - 100), 50 + y * (h - 100), 12 + k * 12);
}

// ------------------------------------------------------------------ boot

export function puffoKey(skin: Skin['id'], mood: PuffoMood = 'happy'): string {
  return `pb-puffo-${skin}-${mood}`;
}

export function ensureArt(scene: Phaser.Scene): void {
  for (const { id, colors } of SKINS) {
    for (const mood of ['happy', 'hurt', 'nervous', 'smug'] as const) {
      canvas(scene, puffoKey(id, mood), 128, 128, (g, w, h) => drawPuffo(g, w, h, mood, colors));
    }
    canvas(scene, puffoKey(id, 'puffed'), 132, 132, (g, w, h) => drawPuffed(g, w, h, colors));
  }
  for (const kind of Object.keys(DRAW) as EnemyKind[]) {
    const s = ENEMY[kind].size;
    const c = enemyCanvas(kind);
    for (const mood of ['angry', 'panic', 'dizzy', 'dazed'] as Mood[]) {
      canvas(scene, enemyKey(kind, mood), c, c, (g, w, h) => DRAW[kind](g, w / 2, h / 2, s, mood));
    }
  }
  for (const t of [0, 1, 2] as const) canvas(scene, `pb-gem-${t}`, 30 + t * 8, 30 + t * 8, (g, w, h) => drawGem(g, w, h, t));
  canvas(scene, 'pb-heart', 44, 44, (g, w, h) => drawHeart(g, w, h, true));
  canvas(scene, 'pb-heart-empty', 44, 44, (g, w, h) => drawHeart(g, w, h, false));
  canvas(scene, 'pb-pod', 84, 84, (g, w, h) => drawPod(g, w, h, false));
  {
    const c = enemyCanvas('bulk');
    canvas(scene, 'pb-bulk-lid', c, c, (g, w, h) => drawBulk(g, w / 2, h / 2, ENEMY.bulk.size, 'angry', true));
  }
  canvas(scene, 'pb-chest', 96, 96, drawChest);
  for (const id of ICONS) canvas(scene, `pb-icon-${id}`, 48, 48, (g, w, h) => drawIcon(g, w / 2, h / 2, 40, id));
  canvas(scene, 'pb-spark', 16, 16, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
  canvas(scene, 'pb-shard', 14, 14, (g) => {
    poly(g, [[2, 2], [12, 5], [5, 12]]);
    g.fillStyle = '#FFFFFF';
    g.fill();
  });
  canvas(scene, 'pb-ring', 128, 128, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 5);
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 6;
    g.stroke();
  });
  canvas(scene, 'pb-disc', 64, 64, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 1);
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fill();
  });
  canvas(scene, 'pb-core', 64, 64, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 4);
    const grad = g.createRadialGradient(w * 0.4, w * 0.35, 2, w / 2, w / 2, w / 2);
    grad.addColorStop(0, '#5B2A55');
    grad.addColorStop(1, C.dangerOut);
    fillStroke(g, grad, C.friendly, 5);
  });
  canvas(scene, 'pb-mine', 56, 56, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 4);
    fillStroke(g, 'rgba(158,231,255,0.55)', '#FFFFFF', 3);
    ellipse(g, w * 0.36, w * 0.34, 7, 4, -0.6);
    g.fillStyle = '#FFFFFF';
    g.fill();
  });
  canvas(scene, 'pb-spike', 26, 12, (g) => {
    poly(g, [[1, 2], [25, 6], [1, 10]]);
    fillStroke(g, C.belly, C.outline, 1.5);
  });
  canvas(scene, 'pb-pea', 16, 16, (g) => {
    circle(g, 8, 8, 6);
    fillStroke(g, '#8BE05F', '#2F6B1A', 2);
  });
  canvas(scene, 'pb-chev', 52, 48, (g) => {
    // A chunky warning chevron with a dark halo so it reads on any sky.
    poly(g, [[6, 6], [46, 24], [6, 42], [18, 24]]);
    g.shadowColor = 'rgba(58,15,46,0.6)';
    g.shadowBlur = 6;
    fillStroke(g, C.danger, '#FFFFFF', 4);
    g.shadowBlur = 0;
    circle(g, 24, 24, 3.5);
    g.fillStyle = '#FFFFFF';
    g.fill();
  });
  canvas(scene, 'pb-tick', 24, 24, (g) => {
    g.strokeStyle = C.friendly;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(12, 12, 9, -2.4, -0.7);
    g.stroke();
  });
  canvas(scene, 'pb-star', 18, 18, (g) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? 8 : 3.5;
      pts.push([9 + Math.cos(a) * rr, 9 + Math.sin(a) * rr]);
    }
    poly(g, pts);
    fillStroke(g, C.gold, '#8A5A00', 1.2);
  });
  canvas(scene, 'pb-far', 512, 512, drawFarClouds);
  canvas(scene, 'pb-isles', 1024, 1024, drawIslands);
  canvas(scene, 'pb-near', 640, 640, drawNearPuffs);
  canvas(scene, 'pb-finger', 64, 80, (g) => {
    g.fillStyle = '#FFFFFF';
    g.strokeStyle = 'rgba(36,48,94,0.9)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(18, 78);
    g.lineTo(18, 26);
    g.arc(32, 26, 14, Math.PI, 0);
    g.lineTo(46, 78);
    g.stroke();
    g.fill();
    ellipse(g, 32, 22, 7, 8);
    g.fillStyle = 'rgba(255,143,163,0.6)';
    g.fill();
  });
  canvas(scene, 'pb-pause', 64, 64, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 3);
    fillStroke(g, 'rgba(36,48,94,0.72)', 'rgba(255,255,255,0.9)', 3);
    g.fillStyle = '#FFFFFF';
    g.fillRect(w / 2 - 11, w / 2 - 13, 8, 26);
    g.fillRect(w / 2 + 3, w / 2 - 13, 8, 26);
  });
}

/** Scale that draws a RES texture at its logical size (times k). */
export function artScale(k = 1): number {
  return k / RES;
}
