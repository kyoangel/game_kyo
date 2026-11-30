import type Phaser from 'phaser';
import { CHEEK, PLANE_STROKE, planeDesign } from './planeDesigns.ts';

/**
 * Neon night-sky theme (owner pick 2026-11-28): falling obstacles are storm clouds, the player is an original little
 * plane. Shapes are drawn procedurally. A cloud silhouette always stays inside its w x h box (flat-ish bottom, lobes on
 * top), so what you see matches the rectangular hit box.
 */

/** Lobe circles (x, y, r) of a cloud filling the box (x0, y0, w, h); the body is a rounded rect under them. */
export function cloudLobes(x0: number, y0: number, w: number, h: number): { x: number; y: number; r: number }[] {
  // Thicker clouds get bigger, fewer lobes, so a wide cloud reads as a few big puffs rather than a row of beads.
  const n = Math.max(2, Math.round(w / (h * 0.75)));
  const out: { x: number; y: number; r: number }[] = [];
  const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    // Puffy middle, smaller edges, a fixed per-lobe wobble so no two neighbours are the same size.
    const centre = mid === 0 ? 1 : 1 - Math.abs(i - mid) / mid;
    const wobble = [0.03, -0.05, 0.05, -0.02, 0.0, -0.06, 0.04][(i * 3 + n) % 7]!;
    const r = Math.min(w / 2, h / 2, h * (0.31 + 0.2 * centre + wobble * 0.7));
    const x = x0 + r * 0.8 + ((w - 1.6 * r) * (i + 0.5)) / n;
    // Every lobe sits on the body line (bottom at 0.78 h) and never pokes above y0.
    out.push({ x: Math.min(x0 + w - r, Math.max(x0 + r, x)), y: Math.max(y0 + r, y0 + h * 0.78 - r), r });
  }
  return out;
}

/** Fills the cloud silhouette, grown by `grow` px on every side (for rims and glows). */
export function fillCloud(g: Phaser.GameObjects.Graphics, x0: number, y0: number, w: number, h: number, grow = 0): void {
  const bodyTop = y0 + h * 0.4;
  const bodyH = h - h * 0.4;
  g.fillRoundedRect(x0 - grow, bodyTop - grow, w + grow * 2, bodyH + grow * 2, Math.min(bodyH / 2, 14) + grow);
  for (const l of cloudLobes(x0, y0, w, h)) g.fillCircle(l.x, l.y, l.r + grow);
}

/** Zig-zag lightning bolt centred at (cx, cy), height s. */
export function boltPoints(cx: number, cy: number, s: number): Phaser.Types.Math.Vector2Like[] {
  const k = s / 24;
  return [
    { x: cx + 3 * k, y: cy - 12 * k }, { x: cx - 6 * k, y: cy + 2 * k }, { x: cx - 1 * k, y: cy + 2 * k },
    { x: cx - 4 * k, y: cy + 12 * k }, { x: cx + 6 * k, y: cy - 2 * k }, { x: cx + 1 * k, y: cy - 2 * k },
  ];
}

/** Storm cloud: violet body with lit puffs on top and a scalloped dark belly, neon rim + glow in `rim`, lightning. */
export function drawStormCloud(g: Phaser.GameObjects.Graphics, x0: number, y0: number, w: number, h: number, rim: number, glowPad: number): void {
  const inset = 2.5;
  for (let i = 4; i >= 1; i--) {
    g.fillStyle(rim, 0.06 * (5 - i));
    fillCloud(g, x0, y0, w, h, (i * glowPad) / 4);
  }
  g.fillStyle(rim, 1);
  fillCloud(g, x0, y0, w, h, 0);
  // Body: the same silhouette shrunk by the rim width (same lobes, so the rim is an even line all round).
  g.fillStyle(0x4a2d7d, 1);
  fillCloud(g, x0, y0, w, h, -inset);
  // Lit crown: the silhouette's upper part in a lighter violet (every lobe shrunk a little and lifted, plus the
  // body down to 60 % height). Overlapping lobes merge into one shape, so the cloud keeps a darker underside.
  const lobes = cloudLobes(x0, y0, w, h);
  g.fillStyle(0x7354b8, 1);
  for (const l of lobes) g.fillCircle(l.x, l.y - l.r * 0.1, (l.r - inset) * 0.86);
  const bodyTop = y0 + h * 0.4;
  g.fillRoundedRect(x0 + inset + 4, bodyTop, w - 2 * inset - 8, h * 0.2, Math.min(8, h * 0.1));
  // Soft sheen on the biggest puff only.
  const top = lobes.reduce((a, b) => (b.r > a.r ? b : a));
  g.fillStyle(0xa58cf0, 0.5);
  g.fillCircle(top.x - top.r * 0.3, top.y - top.r * 0.38, top.r * 0.26);
  // Lightning: one bolt per ~130 px, sizes and heights varied so they never line up like a pattern.
  const bolts = Math.max(1, Math.round(w / 130));
  for (let i = 0; i < bolts; i++) {
    const jitter = [0, 0.18, -0.14, 0.1, -0.2][i % 5]!;
    const cx = x0 + (w * (i + 0.5 + jitter * 0.5)) / bolts;
    const size = h * (0.5 + (i % 2 === 0 ? 0.08 : -0.04));
    const pts = boltPoints(cx, y0 + h * 0.66 + (i % 2 === 0 ? 0 : h * 0.04), size);
    g.fillStyle(0xffe14d, 1);
    g.fillPoints(pts, true);
    g.lineStyle(1.5, 0xffffff, 0.9);
    g.strokePoints(pts, true);
  }
}

/** Harmless fluffy cloud (Chomp mode: edible). */
export function drawFluffyCloud(g: Phaser.GameObjects.Graphics, x0: number, y0: number, w: number, h: number, body: number, glow: number, glowPad: number): void {
  for (let i = 4; i >= 1; i--) {
    g.fillStyle(glow, 0.08 * (5 - i));
    fillCloud(g, x0, y0, w, h, (i * glowPad) / 4);
  }
  g.fillStyle(glow, 1);
  fillCloud(g, x0, y0, w, h, 0);
  g.fillStyle(body, 1);
  fillCloud(g, x0, y0, w, h, -2.5);
  g.fillStyle(0xffffff, 0.45);
  for (const l of cloudLobes(x0, y0, w, h)) g.fillCircle(l.x - l.r * 0.15, l.y - l.r * 0.15, (l.r - 2.5) * 0.7);
}

/**
 * Chubby little plane, nose up, in `fill`, drawn into a 64 x 64 box from the tested `planeDesign(skinId)` geometry:
 * round body, stubby wings, big round cockpit "eye" with blush cheeks and a soft outline. `lookUp` (Chomp mode)
 * moves the pupil up for an excited look.
 */
export function drawPlane(g: Phaser.GameObjects.Graphics, fill: number, skinId: string, lookUp = false): void {
  const d = planeDesign(skinId);
  const OUT = 0xffffff;
  const OUT_A = 0.9;
  g.lineStyle(PLANE_STROKE, OUT, OUT_A);
  for (const prim of [...d.tail, ...d.wings, ...d.body, ...d.extras]) {
    g.fillStyle(fill, 1);
    if (prim.k === 'ellipse') {
      g.fillEllipse(prim.cx, prim.cy, prim.rx * 2, prim.ry * 2);
      g.strokeEllipse(prim.cx, prim.cy, prim.rx * 2, prim.ry * 2);
    } else {
      g.fillPoints(prim.pts, true);
      g.strokePoints(prim.pts, true);
      // Round the corners: a dot of outline colour at every vertex.
      g.fillStyle(OUT, OUT_A);
      for (const p of prim.pts) g.fillCircle(p.x, p.y, PLANE_STROKE / 2);
    }
  }
  // Re-cover the body/wing seams so the fuselage reads as one chubby shape.
  g.fillStyle(fill, 1);
  for (const prim of d.body) {
    if (prim.k === 'ellipse') g.fillEllipse(prim.cx, prim.cy, prim.rx * 2 - 1, prim.ry * 2 - 1);
    else g.fillPoints(prim.pts, true);
  }
  // Cockpit eye.
  const { cx, cy, r } = d.window;
  g.fillStyle(0x1a1033, 1);
  g.fillCircle(cx, cy, r + 1.5);
  g.fillStyle(0xb8f6ff, 1);
  g.fillCircle(cx, cy, r);
  g.fillStyle(0x1a1033, 1);
  g.fillCircle(cx + 1, cy + (lookUp ? -1.5 : 1.5), r * 0.42);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(cx - r * 0.35, cy - r * 0.4, r * 0.28);
  // Blush cheeks.
  g.fillStyle(0xff7ad9, 0.55);
  g.fillEllipse(cx - CHEEK.dx, cy + CHEEK.dy, CHEEK.rx * 2, CHEEK.ry * 2);
  g.fillEllipse(cx + CHEEK.dx, cy + CHEEK.dy, CHEEK.rx * 2, CHEEK.ry * 2);
}

/** Exhaust flame (white core, yellow, orange), pointing down, 24 x 40 box. */
export function drawFlame(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0xff7a2e, 0.5);
  g.fillEllipse(12, 16, 22, 32);
  g.fillStyle(0xffa14d, 1);
  g.fillTriangle(3, 8, 21, 8, 12, 38);
  g.fillEllipse(12, 8, 18, 12);
  g.fillStyle(0xffe14d, 1);
  g.fillTriangle(6, 8, 18, 8, 12, 28);
  g.fillEllipse(12, 8, 12, 9);
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(12, 7, 6, 7);
}
