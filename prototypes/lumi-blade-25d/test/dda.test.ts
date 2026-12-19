import { describe, expect, it } from 'vitest';
import { factors, onCleanSegment, onDeath } from '../src/dda.js';

describe('hidden tension adjustment', () => {
  it('moves one integer step and clamps at both bounds', () => {
    expect(onDeath(-2)).toBe(-2);
    expect(onDeath(2)).toBe(1);
    expect(onCleanSegment(2)).toBe(2);
    expect(onCleanSegment(-2)).toBe(-1);
    expect(onDeath(0)).toBe(-1);
    expect(onCleanSegment(0)).toBe(1);
  });

  it('returns the specified telegraph, damage, and perfect-window factors', () => {
    expect(factors(-2)).toEqual({ telegraph: 1.16, damage: 0.84, perfectWindowBonus: 0.03 });
    expect(factors(0)).toEqual({ telegraph: 1, damage: 1, perfectWindowBonus: 0 });
    expect(factors(2)).toEqual({ telegraph: 0.84, damage: 1.16, perfectWindowBonus: -0.03 });
    for (let value = -20; value <= 20; value += 1) expect(factors(value).telegraph).toBeGreaterThan(0);
  });
});
