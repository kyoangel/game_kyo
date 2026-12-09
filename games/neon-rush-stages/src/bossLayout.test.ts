import { describe, expect, it } from 'vitest';
import { BOSS_LOOKS } from './bossLooks.ts';
import { BLOCK_DEPTH, BOSS_BODY_DEPTH, bellyY, bossRestY, bossTexHeight, pipsRect } from './bossLayout.ts';
import { SPAWN_Y } from './waves.ts';

describe('boss layout', () => {
  it('blocks are drawn under the boss body', () => {
    expect(BLOCK_DEPTH).toBeLessThan(BOSS_BODY_DEPTH);
  });
  for (const look of Object.values(BOSS_LOOKS)) {
    it(`${look.id}: the body reaches the top edge, so it covers the spawn line, and the belly stays high`, () => {
      const y = bossRestY(look);
      const top = y - bossTexHeight(look) / 2;
      expect(top).toBeLessThanOrEqual(0);
      expect(top).toBeGreaterThan(SPAWN_Y - 80);
      expect(bellyY(y, look)).toBeGreaterThan(y);
      expect(bellyY(y, look)).toBeLessThanOrEqual(330);
    });
    it(`${look.id}: the HP pips hang under the belly, centred and inside the 720 px field`, () => {
      const y = bossRestY(look);
      const r = pipsRect(360, y, look);
      expect(r.y).toBeGreaterThan(bellyY(y, look));
      expect(r.x0).toBeGreaterThanOrEqual(0);
      expect(r.x0 + r.w).toBeLessThanOrEqual(720);
      expect(r.x0 + r.w / 2).toBeCloseTo(360, 6);
    });
  }
});
