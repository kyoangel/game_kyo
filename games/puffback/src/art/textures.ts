import type Phaser from 'phaser';
import { JUNK } from '../tuning.ts';

/**
 * Placeholder art (G0): clean vector shapes drawn once with Canvas 2D in the final palette (spec §6.1).
 * Textures are drawn at RES x their logical size; sprites use setScale(1 / RES) (see `artScale`).
 */
export const RES = 2;

type Ctx = CanvasRenderingContext2D;

const C = {
  body: '#FFC23D', bodyHi: '#FFE38C', bodyLo: '#F2A417', belly: '#FFF1D6', beak: '#FF8A3D', cheek: '#FF8FA3',
  outline: '#8A4B00', eye: '#2A1606',
  danger: '#FF2E63', dangerDark: '#C9184A', dangerOut: '#3A0F2E', iron: '#39375B', ironHi: '#5A5886',
  friendly: '#2EE6C5', gemHi: '#B8FFF1', gemLo: '#13A88E',
};

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Ctx, w: number, h: number) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * RES, h * RES);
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

/** Eye with two highlights (spec: "eyes with 2 highlights"). */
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

function bodyGradient(g: Ctx, cx: number, cy: number, r: number): CanvasGradient {
  const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
  grad.addColorStop(0, C.bodyHi);
  grad.addColorStop(0.55, C.body);
  grad.addColorStop(1, C.bodyLo);
  return grad;
}

function puffoFace(g: Ctx, cx: number, cy: number, mood: 'happy' | 'puffed' | 'hurt'): void {
  // Cheeks
  g.globalAlpha = 0.85;
  ellipse(g, cx - 27, cy + 9, 9, 6);
  g.fillStyle = C.cheek;
  g.fill();
  ellipse(g, cx + 27, cy + 9, 9, 6);
  g.fill();
  g.globalAlpha = 1;
  if (mood === 'hurt') {
    g.strokeStyle = C.eye;
    g.lineWidth = 4;
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 15;
      g.beginPath();
      g.moveTo(ex - 6, cy - 12);
      g.lineTo(ex + 6, cy - 2);
      g.moveTo(ex + 6, cy - 12);
      g.lineTo(ex - 6, cy - 2);
      g.stroke();
    }
  } else {
    eye(g, cx - 15, cy - 7, 7, 9.5);
    eye(g, cx + 15, cy - 7, 7, 9.5);
    if (mood === 'puffed') {
      // Determined brows
      g.strokeStyle = C.eye;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx - 24, cy - 22);
      g.lineTo(cx - 8, cy - 17);
      g.moveTo(cx + 24, cy - 22);
      g.lineTo(cx + 8, cy - 17);
      g.stroke();
    }
  }
  // Beak
  g.fillStyle = C.beak;
  g.strokeStyle = C.outline;
  g.lineWidth = 2.5;
  if (mood === 'puffed') {
    ellipse(g, cx, cy + 9, 7, 6);
  } else {
    poly(g, [[cx - 8, cy + 3], [cx + 8, cy + 3], [cx, cy + 13]]);
  }
  g.fill();
  g.stroke();
}

function drawPuffo(g: Ctx, w: number, h: number, mood: 'happy' | 'hurt'): void {
  const cx = w / 2;
  const cy = h / 2 + 2;
  const r = 46;
  // Feet
  g.fillStyle = C.beak;
  g.strokeStyle = C.outline;
  g.lineWidth = 3;
  for (const sx of [-1, 1]) {
    ellipse(g, cx + sx * 16, cy + r - 2, 10, 6);
    g.fill();
    g.stroke();
  }
  // Wings
  for (const sx of [-1, 1]) {
    ellipse(g, cx + sx * (r - 2), cy + 8, 11, 16, sx * 0.5);
    g.fillStyle = C.bodyLo;
    g.fill();
    g.stroke();
  }
  // Tuft
  g.fillStyle = C.body;
  for (const [dx, rot] of [[-7, -0.5], [0, 0], [7, 0.5]] as const) {
    ellipse(g, cx + dx, cy - r - 4, 5, 11, rot);
    g.fill();
    g.stroke();
  }
  // Body
  circle(g, cx, cy, r);
  g.fillStyle = bodyGradient(g, cx, cy, r);
  g.fill();
  g.lineWidth = 4;
  g.stroke();
  // Belly
  ellipse(g, cx, cy + 20, 27, 21);
  g.fillStyle = C.belly;
  g.fill();
  puffoFace(g, cx, cy, mood);
}

function drawPuffed(g: Ctx, w: number, h: number): void {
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
  g.fillStyle = bodyGradient(g, cx, cy, ro);
  g.fill();
  g.strokeStyle = C.outline;
  g.lineWidth = 4;
  g.stroke();
  // Spike tips highlight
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

/** Angry slanted eyes for junk (frowning, never round-cute). */
function angryEyes(g: Ctx, cx: number, cy: number, s: number, color = '#FFFFFF'): void {
  for (const sx of [-1, 1]) {
    const ex = cx + sx * s * 0.28;
    poly(g, [[ex - s * 0.14, cy - s * 0.06 * sx * sx], [ex + s * 0.14, cy - s * 0.06], [ex + s * 0.1 * sx, cy + s * 0.1], [ex - s * 0.1 * sx, cy + s * 0.1]]);
    g.fillStyle = color;
    g.fill();
    circle(g, ex + sx * -s * 0.02, cy + s * 0.04, s * 0.045);
    g.fillStyle = C.dangerOut;
    g.fill();
    // Brow
    g.strokeStyle = C.dangerOut;
    g.lineWidth = Math.max(2, s * 0.06);
    g.beginPath();
    g.moveTo(ex - s * 0.16, cy - s * (sx < 0 ? 0.16 : 0.04));
    g.lineTo(ex + s * 0.16, cy - s * (sx < 0 ? 0.04 : 0.16));
    g.stroke();
  }
}

function dangerFill(g: Ctx, x: number, y: number, s: number): CanvasGradient {
  const grad = g.createLinearGradient(x, y - s / 2, x, y + s / 2);
  grad.addColorStop(0, '#FF5C86');
  grad.addColorStop(0.5, C.danger);
  grad.addColorStop(1, C.dangerDark);
  return grad;
}

function drawPebble(g: Ctx, w: number, h: number, rim: string): void {
  const cx = w / 2;
  const cy = h / 2;
  const s = 34;
  const r = s / 2;
  const pts: Array<[number, number]> = [];
  const jag = [1, 0.82, 1, 0.9, 1, 0.8, 0.98];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    pts.push([cx + Math.cos(a) * r * jag[i]!, cy + Math.sin(a) * r * jag[i]!]);
  }
  poly(g, pts);
  g.fillStyle = dangerFill(g, cx, cy, s);
  g.fill();
  g.strokeStyle = rim;
  g.lineWidth = rim === C.dangerOut ? 3.5 : 5;
  g.stroke();
  angryEyes(g, cx, cy, s);
}

function drawCrate(g: Ctx, w: number, h: number, rim: string): void {
  const cx = w / 2;
  const cy = h / 2;
  const s = 78;
  const hs = s / 2;
  const b = 10;
  const pts: Array<[number, number]> = [
    [cx - hs + b, cy - hs], [cx + hs - b, cy - hs], [cx + hs, cy - hs + b], [cx + hs, cy + hs - b],
    [cx + hs - b, cy + hs], [cx - hs + b, cy + hs], [cx - hs, cy + hs - b], [cx - hs, cy - hs + b],
  ];
  poly(g, pts);
  g.fillStyle = dangerFill(g, cx, cy, s);
  g.fill();
  // Planks + brace
  g.strokeStyle = C.dangerDark;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - hs + 6, cy - hs * 0.33);
  g.lineTo(cx + hs - 6, cy - hs * 0.33);
  g.moveTo(cx - hs + 6, cy + hs * 0.55);
  g.lineTo(cx + hs - 6, cy + hs * 0.55);
  g.moveTo(cx - hs + 8, cy + hs - 8);
  g.lineTo(cx + hs - 8, cy - hs + 8);
  g.stroke();
  poly(g, pts);
  g.strokeStyle = rim;
  g.lineWidth = rim === C.dangerOut ? 5 : 7;
  g.stroke();
  // Bolts
  g.fillStyle = C.dangerOut;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    circle(g, cx + dx * (hs - 9), cy + dy * (hs - 9), 2.6);
    g.fill();
  }
  angryEyes(g, cx, cy - 4, s * 0.8);
}

function drawIron(g: Ctx, w: number, h: number, rim: string): void {
  const cx = w / 2;
  const cy = h / 2 + 6;
  const s = 70;
  // Handle
  g.strokeStyle = C.iron;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(cx, cy - s * 0.32, s * 0.2, Math.PI, 0);
  g.stroke();
  g.strokeStyle = rim;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy - s * 0.32, s * 0.2 + 5, Math.PI, 0);
  g.stroke();
  const pts: Array<[number, number]> = [
    [cx - s * 0.3, cy - s * 0.34], [cx + s * 0.3, cy - s * 0.34], [cx + s * 0.48, cy + s * 0.36], [cx - s * 0.48, cy + s * 0.36],
  ];
  poly(g, pts);
  const grad = g.createLinearGradient(cx, cy - s / 2, cx, cy + s / 2);
  grad.addColorStop(0, C.ironHi);
  grad.addColorStop(1, C.iron);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = rim === C.dangerOut ? C.danger : rim;
  g.lineWidth = rim === C.dangerOut ? 5 : 7;
  g.stroke();
  angryEyes(g, cx, cy + 2, s * 0.85, '#FFD6E0');
}

function drawGem(g: Ctx, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  const glow = g.createRadialGradient(cx, cy, 2, cx, cy, w / 2);
  glow.addColorStop(0, 'rgba(46,230,197,0.55)');
  glow.addColorStop(1, 'rgba(46,230,197,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const r = 12;
  poly(g, [[cx, cy - r], [cx + r * 0.85, cy - r * 0.2], [cx, cy + r], [cx - r * 0.85, cy - r * 0.2]]);
  const grad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, C.gemHi);
  grad.addColorStop(0.5, C.friendly);
  grad.addColorStop(1, C.gemLo);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = '#0E6E5E';
  g.lineWidth = 2;
  g.stroke();
  poly(g, [[cx - r * 0.45, cy - r * 0.35], [cx - r * 0.1, cy - r * 0.75], [cx, cy - r * 0.3]]);
  g.fillStyle = '#FFFFFF';
  g.fill();
}

function drawHeart(g: Ctx, w: number, h: number, full: boolean): void {
  const cx = w / 2;
  const cy = h / 2 + 2;
  const s = 15;
  g.beginPath();
  g.moveTo(cx, cy + s);
  g.bezierCurveTo(cx - s * 1.8, cy - s * 0.2, cx - s * 0.9, cy - s * 1.5, cx, cy - s * 0.55);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 1.5, cx + s * 1.8, cy - s * 0.2, cx, cy + s);
  g.closePath();
  g.fillStyle = full ? '#FF5A7A' : 'rgba(36,48,94,0.55)';
  g.fill();
  g.strokeStyle = full ? '#7A1030' : 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  g.stroke();
  if (full) {
    ellipse(g, cx - s * 0.5, cy - s * 0.45, 4, 3, -0.6);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fill();
  }
}

function drawHills(g: Ctx, w: number, h: number, seed: number): void {
  g.beginPath();
  g.moveTo(0, h - 4);
  for (let x = 0; x <= w; x += 8) {
    const t = (x / w) * Math.PI * 2;
    const y = h * 0.45 + Math.sin(t * 2 + seed) * h * 0.16 + Math.sin(t * 5 + seed * 2) * h * 0.06 + Math.sin(t * 9 + seed) * h * 0.02;
    g.lineTo(x, y);
  }
  g.lineTo(w, h - 4);
  g.lineTo(0, h - 4);
  g.closePath();
  g.fillStyle = '#FFFFFF';
  g.fill();
  // The bottom rows stay transparent: the TileSprite repeats vertically and would bleed them into its top edge.
}

function drawCloud(g: Ctx, w: number, h: number): void {
  g.fillStyle = '#FFFFFF';
  for (const [x, y, r] of [[0.3, 0.6, 0.24], [0.5, 0.45, 0.3], [0.7, 0.6, 0.22], [0.5, 0.68, 0.24]] as const) {
    circle(g, w * x, h * y, w * r * 0.5);
    g.fill();
  }
}

export function ensureArt(scene: Phaser.Scene): void {
  canvas(scene, 'pb-puffo', 128, 128, (g, w, h) => drawPuffo(g, w, h, 'happy'));
  canvas(scene, 'pb-puffo-hurt', 128, 128, (g, w, h) => drawPuffo(g, w, h, 'hurt'));
  canvas(scene, 'pb-puffo-puff', 132, 132, drawPuffed);
  const kinds: Array<[string, number, (g: Ctx, w: number, h: number, rim: string) => void]> = [
    ['pebble', JUNK.pebble.size + 12, drawPebble],
    ['crate', JUNK.crate.size + 12, drawCrate],
    ['iron', JUNK.iron.size + 16, drawIron],
  ];
  for (const [k, s, fn] of kinds) {
    canvas(scene, `pb-${k}`, s, s, (g, w, h) => fn(g, w, h, C.dangerOut));
    canvas(scene, `pb-${k}-f`, s, s, (g, w, h) => fn(g, w, h, C.friendly));
  }
  canvas(scene, 'pb-gem', 40, 40, drawGem);
  canvas(scene, 'pb-heart', 40, 40, (g, w, h) => drawHeart(g, w, h, true));
  canvas(scene, 'pb-heart-empty', 40, 40, (g, w, h) => drawHeart(g, w, h, false));
  canvas(scene, 'pb-spark', 16, 16, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
  canvas(scene, 'pb-ring', 128, 128, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 5);
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 6;
    g.stroke();
  });
  canvas(scene, 'pb-disc', 64, 64, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 1);
    g.fillStyle = '#FFFFFF';
    g.fill();
  });
  canvas(scene, 'pb-core', 64, 64, (g, w) => {
    circle(g, w / 2, w / 2, w / 2 - 4);
    const grad = g.createRadialGradient(w * 0.4, w * 0.35, 2, w / 2, w / 2, w / 2);
    grad.addColorStop(0, '#5B2A55');
    grad.addColorStop(1, C.dangerOut);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = C.friendly;
    g.lineWidth = 5;
    g.stroke();
  });
  canvas(scene, 'pb-lane', 16, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  canvas(scene, 'pb-shadow', 64, 24, (g, w, h) => {
    ellipse(g, w / 2, h / 2, w / 2 - 1, h / 2 - 1);
    const grad = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fill();
  });
  for (let i = 0; i < 3; i++) canvas(scene, `pb-hill-${i}`, 1024, 260, (g, w, h) => drawHills(g, w, h, i * 1.7 + 0.4));
  canvas(scene, 'pb-cloud', 200, 100, drawCloud);
  canvas(scene, 'pb-finger', 64, 80, (g) => {
    // A stylised fingertip pressing down (tap hint / ghost thumb).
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
}

/** Scale that draws a RES texture at its logical size (times k). */
export function artScale(k = 1): number {
  return k / RES;
}
