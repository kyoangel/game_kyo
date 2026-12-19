import { describe, expect, it } from 'vitest';
import { LEVEL_LENGTH, PIT_GAPS, platformAt, SEGMENTS, segmentAt, groundHeightAt } from '../src/level.js';
import { TUNING } from '../src/sim.js';

describe('Lumi level table', () => {
  it('covers the 96 m length with exact segment boundaries and content roles', () => {
    expect(LEVEL_LENGTH).toBe(96);
    expect(SEGMENTS.map(({ id, start, end }) => [id, start, end])).toEqual([
      ['A', 0, 14], ['B', 14, 32], ['T', 32, 38], ['C', 38, 46], ['D', 46, 66], ['E', 66, 96],
    ]);
    expect(segmentAt(35).id).toBe('T');
    expect(segmentAt(42).role).toBe('rest');
    expect(segmentAt(83).lock).toEqual({ start: 66, end: 96 });
    expect(SEGMENTS[0]!.spawns).toHaveLength(1);
    expect(SEGMENTS[1]!.spawns).toHaveLength(3);
    expect(SEGMENTS[3]!.heal.amount).toBe(30);
    expect(SEGMENTS[3]!.pick.cards).toEqual(['blade', 'flash', 'vital']);
    expect(SEGMENTS[4]!.spawns).toHaveLength(6);
    expect(SEGMENTS[5]!.spawns[0]!.kind).toBe('Brute');
  });

  it('marks pits and provides a jump path across the three-metre gap', () => {
    expect(PIT_GAPS).toEqual([{ start: 21, end: 24 }]);
    expect(groundHeightAt(22)).toBeNull();
    expect(groundHeightAt(20)).toBe(0);
    const airtime = 2 * TUNING.jumpVelocity / TUNING.gravity;
    const jumpRange = airtime * TUNING.moveSpeed;
    expect(jumpRange).toBeGreaterThan(3);
  });

  it('places platform heights within the jump reach from ground or another platform', () => {
    const maxRise = TUNING.jumpVelocity ** 2 / (2 * TUNING.gravity);
    for (const segment of SEGMENTS) {
      const platforms = segment.platforms;
      for (const platform of platforms) {
        const preceding = platforms.filter((candidate) => candidate.end <= platform.start).at(-1);
        const rise = platform.y - (preceding?.y ?? 0);
        expect(rise).toBeLessThanOrEqual(maxRise);
      }
    }
    expect(platformAt(8)?.y).toBe(2);
    expect(platformAt(22)?.y).toBe(3.5);
  });
});
