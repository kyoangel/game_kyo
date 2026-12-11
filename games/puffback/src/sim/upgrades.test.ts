import { describe, expect, it } from 'vitest';
import { MASS_CAP, ORBIT_MAX_S, PUFF_COOLDOWN, PUFF_COOLDOWN_FLOOR, PUFF_RADIUS, OVERPUFF_RADIUS } from '../tuning.ts';
import { mulberry32 } from './rng.ts';
import { FIRST_OFFER, emptyLevels, massCap, makeOffer, orbitTime, puffCooldown, puffRadius, UPGRADES, type UpgradeId } from './upgrades.ts';

describe('upgrades 1-8 (+ Magnet Belly for the curated first offer)', () => {
  it('has the eight G1 upgrades, 6 of them behaviour changers, plus magnet', () => {
    const ids = UPGRADES.map((u) => u.id);
    expect(ids).toEqual(['pea', 'bigpuff', 'quickpuff', 'sticky', 'heavy', 'spiky', 'thunder', 'mines', 'magnet']);
    expect(UPGRADES.filter((u) => u.behaviour).length).toBe(6);
  });
  it('the first offer is curated: Big Puff / Sticky Ball / Magnet Belly, never Pea Shooter', () => {
    expect(makeOffer(mulberry32(1), emptyLevels(), 0)).toEqual(FIRST_OFFER);
    expect(FIRST_OFFER).not.toContain('pea');
  });
  it('later offers: 3 distinct, never a maxed upgrade', () => {
    const r = mulberry32(5);
    const lv = emptyLevels();
    lv.bigpuff = 4;
    lv.quickpuff = 4;
    for (let n = 1; n < 200; n++) {
      const o = makeOffer(r, lv, n);
      expect(new Set(o).size).toBe(3);
      expect(o).not.toContain('bigpuff' as UpgradeId);
      expect(o).not.toContain('quickpuff' as UpgradeId);
    }
  });
  it('offers fewer when fewer remain', () => {
    const lv = emptyLevels();
    for (const u of UPGRADES) lv[u.id] = 4;
    lv.spiky = 3;
    expect(makeOffer(mulberry32(2), lv, 5)).toEqual(['spiky']);
  });
  it('puff radius / cooldown math, Overpuff, the cooldown floor', () => {
    const lv = emptyLevels();
    expect(puffRadius(lv, false)).toBe(PUFF_RADIUS);
    lv.bigpuff = 2;
    expect(puffRadius(lv, false)).toBeCloseTo(PUFF_RADIUS * 1.3);
    expect(puffRadius(lv, true)).toBeCloseTo(PUFF_RADIUS * 1.3 * OVERPUFF_RADIUS);
    expect(puffCooldown(lv, false)).toBe(PUFF_COOLDOWN);
    lv.quickpuff = 4;
    expect(puffCooldown(lv, false)).toBeCloseTo(Math.max(PUFF_COOLDOWN_FLOOR, PUFF_COOLDOWN * 0.52));
    expect(puffCooldown(lv, true)).toBe(PUFF_COOLDOWN_FLOOR);
  });
  it('Sticky Ball raises the mass cap and orbit time', () => {
    const lv = emptyLevels();
    expect(massCap(lv)).toBe(MASS_CAP);
    expect(orbitTime(4, lv)).toBe(6);
    expect(orbitTime(30, lv)).toBe(ORBIT_MAX_S);
    lv.sticky = 2;
    expect(massCap(lv)).toBe(MASS_CAP + 6);
    expect(orbitTime(4, lv)).toBe(9);
  });
});
