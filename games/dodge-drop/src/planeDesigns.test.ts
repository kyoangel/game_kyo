// games/dodge-drop/src/planeDesigns.test.ts
import { describe, expect, it } from 'vitest';
import { SKINS } from './economy.ts';
import { PLAYER_HITBOX_W } from './waves.ts';
import {
  CHEEK, PLANE_DESIGNS, PLANE_STROKE, PLANE_TEX, bounds, chompMouth, planeDesign, type Prim,
} from './planeDesigns.ts';

const ART_BOX = 56; // today's plane art span; art may exceed the 44.8 px hit box, as today
const LO = (PLANE_TEX - ART_BOX) / 2; // 4
const HI = PLANE_TEX - LO; // 60
const all = (d: ReturnType<typeof planeDesign>): Prim[] => [...d.body, ...d.wings, ...d.tail, ...d.extras];

describe('plane designs', () => {
  it('has one design per skin id', () => {
    for (const s of SKINS) expect(PLANE_DESIGNS[s.id], s.id).toBeDefined();
  });
  it('all 8 designs are pairwise different', () => {
    const sig = SKINS.map((s) => JSON.stringify(PLANE_DESIGNS[s.id]!.body.concat(PLANE_DESIGNS[s.id]!.wings, PLANE_DESIGNS[s.id]!.extras)));
    expect(new Set(sig).size).toBe(SKINS.length);
  });
  it('is not shrunk: every plane is at least as wide as the hit box', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      expect(b.x1 - b.x0 + PLANE_STROKE, s.id).toBeGreaterThanOrEqual(PLAYER_HITBOX_W);
    }
  });
  it('every pixel including the outline is inside today\'s art box', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      const h = PLANE_STROKE / 2;
      expect(b.x0 - h, `${s.id} x0`).toBeGreaterThanOrEqual(LO - 1e-9);
      expect(b.x1 + h, `${s.id} x1`).toBeLessThanOrEqual(HI + 1e-9);
      expect(b.y0 - h, `${s.id} y0`).toBeGreaterThanOrEqual(LO - 1e-9);
      expect(b.y1 + h, `${s.id} y1`).toBeLessThanOrEqual(HI + 1e-9);
    }
  });
  it('is centred horizontally (left/right symmetric)', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      expect((b.x0 + b.x1) / 2, s.id).toBeCloseTo(PLANE_TEX / 2, 2);
    }
  });
  it('is chubby with a real wingspan: fuselage height / width <= 1.3, each wing >= 19 px wide', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      expect((b.y1 - b.y0) / (b.x1 - b.x0), `${s.id} ratio`).toBeLessThanOrEqual(1.3);
      for (const w of d.wings) {
        const wb = bounds([w]);
        expect(wb.x1 - wb.x0, `${s.id} wing`).toBeGreaterThanOrEqual(19);
      }
      const wb = bounds(d.wings);
      expect(wb.x1 - wb.x0, `${s.id} wingspan`).toBeGreaterThanOrEqual(1.4 * (b.x1 - b.x0));
    }
  });
  it('has a visible tail stabilizer behind the fuselage centre', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      expect(d.tail.length, s.id).toBeGreaterThan(0);
      const tb = bounds(d.tail);
      expect(tb.x1 - tb.x0, `${s.id} tail span`).toBeGreaterThanOrEqual(24);
      expect(tb.y0, `${s.id} tail low`).toBeGreaterThan(PLANE_TEX / 2 + 8);
    }
  });
  it('has a small round cockpit window inside the fuselage', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      expect(d.window.r, s.id).toBeGreaterThanOrEqual(6);
      expect(d.window.r, s.id).toBeLessThanOrEqual(8);
      expect(d.window.cx - d.window.r).toBeGreaterThanOrEqual(b.x0);
      expect(d.window.cx + d.window.r).toBeLessThanOrEqual(b.x1);
      expect(d.window.cy - d.window.r).toBeGreaterThanOrEqual(b.y0);
      expect(d.window.cy + d.window.r).toBeLessThanOrEqual(b.y1);
    }
  });
  it('blush cheeks sit inside the fuselage', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      const cy = d.window.cy + CHEEK.dy;
      expect(PLANE_TEX / 2 - CHEEK.dx - CHEEK.rx).toBeGreaterThanOrEqual(b.x0);
      expect(PLANE_TEX / 2 + CHEEK.dx + CHEEK.rx).toBeLessThanOrEqual(b.x1);
      expect(cy + CHEEK.ry).toBeLessThanOrEqual(b.y1);
    }
  });
  it('an unknown saved skin id falls back to the cyan design', () => {
    expect(planeDesign('no-such-skin')).toBe(PLANE_DESIGNS.cyan);
  });
});

describe('chomp plane mouth', () => {
  it('opens wider than it closes and sits under the cockpit window', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const open = chompMouth(d, true);
      const shut = chompMouth(d, false);
      expect(open.ry, s.id).toBeGreaterThanOrEqual(6);
      expect(open.ry, s.id).toBeGreaterThanOrEqual(3 * shut.ry);
      expect(open.rx, s.id).toBeGreaterThan(shut.rx);
      expect(open.cy - open.ry, s.id).toBeGreaterThanOrEqual(d.window.cy + d.window.r + 1);
    }
  });
  it('stays inside the fuselage box and the hit box', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const m = chompMouth(d, true);
      const b = bounds(d.body);
      expect(m.cx - m.rx).toBeGreaterThanOrEqual(b.x0);
      expect(m.cx + m.rx).toBeLessThanOrEqual(b.x1);
      expect(m.cy + m.ry).toBeLessThanOrEqual(b.y1);
      expect(m.cy + m.ry + PLANE_STROKE / 2).toBeLessThanOrEqual(HI + 1e-9);
    }
  });
  it('has crumbs-eating teeth count 4', () => {
    expect(chompMouth(PLANE_DESIGNS.cyan!, true).teeth).toBe(4);
  });
});
