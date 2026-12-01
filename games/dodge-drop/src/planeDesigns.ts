import { PLAYER_HITBOX_W } from './waves.ts';

export interface Pt { x: number; y: number }
export type Prim =
  | { k: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { k: 'poly'; pts: Pt[] };

export interface PlaneDesign {
  id: string;
  /** Fuselage (filled with the skin colour, white soft outline). */
  body: Prim[];
  /** Wings with a real span, both sides already mirrored. */
  wings: Prim[];
  tail: Prim[];
  /** Skin-specific decoration (sprout leaves, nose cone). */
  extras: Prim[];
  /** Small round cockpit window: drawn as a cute "eye". */
  window: { cx: number; cy: number; r: number };
}

export const PLANE_TEX = 64;
export const PLANE_STROKE = 3;
/** Blush cheeks relative to the window centre (x offset from the plane axis). */
export const CHEEK = { dx: 9.5, dy: 9, rx: 2.6, ry: 1.8 };

const C = PLANE_TEX / 2;
const E = (cx: number, cy: number, rx: number, ry: number): Prim => ({ k: 'ellipse', cx, cy, rx, ry });
const P = (...pts: [number, number][]): Prim => ({ k: 'poly', pts: pts.map(([x, y]) => ({ x, y })) });
const mirror = (p: Prim): Prim =>
  p.k === 'ellipse'
    ? { ...p, cx: PLANE_TEX - p.cx }
    : { k: 'poly', pts: p.pts.map((q) => ({ x: PLANE_TEX - q.x, y: q.y })) };
const sym = (p: Prim): Prim[] => [p, mirror(p)];

function starPts(cx: number, cy: number, ro: number, ri: number): Prim {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return P(...pts);
}
function hexPts(cx: number, cy: number, r: number): Prim {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return P(...pts);
}

/** Swept horizontal stabilizers at the rear (both sides mirrored). */
const tail = (): Prim[] => sym(P([26, 45], [16, 52], [16, 53.4], [26, 52]));

const RAW_DESIGNS: Record<string, PlaneDesign> = {
  // Classic chubby jet: egg body, long swept wings, small dome cockpit.
  cyan: { id: 'cyan', body: [E(C, 33, 12.5, 16)], wings: sym(P([27, 29], [10.2, 42], [10.2, 46.5], [27, 43.5])), tail: tail(), extras: [], window: { cx: C, cy: 26, r: 6 } },
  // Sprout: leaf wings and two seedling leaves on the nose.
  lime: {
    id: 'lime', body: [E(C, 33, 12.5, 16)],
    wings: sym(P([27, 38], [19, 29], [12.5, 30], [10.2, 38], [14, 44.5], [26, 45])), tail: tail(),
    extras: [E(28.5, 15, 3.5, 2.2), E(35.5, 15, 3.5, 2.2)], window: { cx: C, cy: 26, r: 6 },
  },
  // Bubble: round ball body, wide round wings.
  orb: { id: 'orb', body: [E(C, 33, 14, 14.5)], wings: sym(E(18.5, 39, 8.3, 4.5)), tail: tail(), extras: [], window: { cx: C, cy: 28, r: 6.5 } },
  // Paper dart: big delta wings and a nose cone.
  tri: {
    id: 'tri', body: [E(C, 34, 12, 15.5)], wings: sym(P([27, 30], [10.2, 47], [27, 47])), tail: tail(),
    extras: [P([32, 12], [26, 20], [38, 20])], window: { cx: C, cy: 28, r: 6 },
  },
  // Gem: kite / diamond wings.
  diamond: {
    id: 'diamond', body: [E(C, 33, 12, 15.5)], wings: sym(P([27, 32], [10.2, 39], [27, 47], [19, 39])), tail: tail(),
    extras: [], window: { cx: C, cy: 26, r: 6 },
  },
  // Honeycomb: hexagonal body and hexagon-ish wings.
  hex: {
    id: 'hex', body: [hexPts(C, 33, 15.5)], wings: sym(P([27, 32], [18, 29.5], [10.2, 35], [10.2, 41.5], [18, 46], [27, 44])),
    tail: tail(), extras: [], window: { cx: C, cy: 27, r: 6 },
  },
  // Starwing: star-shaped wings.
  star: { id: 'star', body: [E(C, 33, 12.5, 16)], wings: sym(starPts(19, 39, 8.8, 4)), tail: tail(), extras: [], window: { cx: C, cy: 26, r: 6 } },
  // Prism: faceted octagon body, angular faceted wings (rainbow-cycled colour from the skin tint).
  prism: {
    id: 'prism',
    body: [P([32, 16], [43, 21], [45.5, 33], [43, 45], [32, 50], [21, 45], [18.5, 33], [21, 21])],
    wings: sym(P([27, 29], [10.2, 37], [10.2, 45], [27, 47])), tail: tail(), extras: [], window: { cx: C, cy: 27, r: 6.5 },
  },
};

/** Designs are authored in a 44.8 px box; scale about the texture centre so on-screen size matches today's ~56 px plane. */
export const PLANE_ART_SCALE = 1.2;
const sc = (v: number): number => PLANE_TEX / 2 + (v - PLANE_TEX / 2) * PLANE_ART_SCALE;
const scalePrim = (p: Prim): Prim =>
  p.k === 'ellipse'
    ? { ...p, cx: sc(p.cx), cy: sc(p.cy), rx: p.rx * PLANE_ART_SCALE, ry: p.ry * PLANE_ART_SCALE }
    : { ...p, pts: p.pts.map((q) => ({ x: sc(q.x), y: sc(q.y) })) };
const scaleDesign = (d: PlaneDesign): PlaneDesign => ({
  ...d,
  body: d.body.map(scalePrim), wings: d.wings.map(scalePrim), tail: d.tail.map(scalePrim), extras: d.extras.map(scalePrim),
  window: { cx: sc(d.window.cx), cy: sc(d.window.cy), r: d.window.r * PLANE_ART_SCALE },
});
export const PLANE_DESIGNS: Record<string, PlaneDesign> = Object.fromEntries(
  Object.entries(RAW_DESIGNS).map(([k, d]) => [k, scaleDesign(d)]),
);

export const PLANE_HITBOX = PLAYER_HITBOX_W;

/** Unknown / future skin ids fall back to the default plane so save data never breaks. */
export function planeDesign(skinId: string): PlaneDesign {
  return PLANE_DESIGNS[skinId] ?? PLANE_DESIGNS.cyan!;
}

export function bounds(prims: readonly Prim[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number): void => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const p of prims) {
    if (p.k === 'ellipse') { add(p.cx - p.rx, p.cy - p.ry); add(p.cx + p.rx, p.cy + p.ry); }
    else for (const q of p.pts) add(q.x, q.y);
  }
  return { x0, y0, x1, y1 };
}

export interface Mouth { cx: number; cy: number; rx: number; ry: number; teeth: number }

const MOUTH_OPEN_RY = 7;
const MOUTH_OPEN_RX = 9;
const MOUTH_SHUT_RY = 1.5;
const MOUTH_SHUT_RX = 6.5;

/** Chomp-mode mouth under the cockpit; `open` is the wide phase of the chew animation (shut = flat smile line). */
export function chompMouth(d: PlaneDesign, open: boolean): Mouth {
  const top = d.window.cy + d.window.r + 1.5;
  const ry = open ? MOUTH_OPEN_RY : MOUTH_SHUT_RY;
  const rx = open ? MOUTH_OPEN_RX : MOUTH_SHUT_RX;
  // Open grows downward from `top`; the shut line sits where the open mouth's upper lip is.
  return { cx: PLANE_TEX / 2, cy: open ? top + ry : top + 3, rx, ry, teeth: 4 };
}
