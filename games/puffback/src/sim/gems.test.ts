import { describe, expect, it } from 'vitest';
import { burstSplit, killSplit, tierOf } from './gems.ts';

describe('gem tiers (§3.7)', () => {
  it('a kill drops its mass in value as the fewest gems (cyan 1, blue 5, gold 20)', () => {
    expect(killSplit(1)).toEqual([1]);
    expect(killSplit(3)).toEqual([1, 1, 1]);
    expect(killSplit(5)).toEqual([5]);
    expect(killSplit(7)).toEqual([5, 1, 1]);
    expect(killSplit(26)).toEqual([20, 5, 1]);
  });
  it('a burst drops m x 2 value in <= 2 gems', () => {
    for (let m = 1; m <= 15; m++) {
      const g = burstSplit(m);
      expect(g.length).toBeLessThanOrEqual(2);
      expect(g.reduce((a, b) => a + b, 0)).toBe(m * 2);
    }
  });
  it('tier by value', () => {
    expect(tierOf(1)).toBe(0);
    expect(tierOf(4)).toBe(0);
    expect(tierOf(5)).toBe(1);
    expect(tierOf(19)).toBe(1);
    expect(tierOf(20)).toBe(2);
  });
});
