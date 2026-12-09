import { describe, expect, it } from 'vitest';
import { COUNTER_CHOMP_DAMAGE, COUNTER_CHOMP_LEAD, COUNTER_CHOMP_MIN_S, counterChompWindow } from './counterChomp.ts';

describe('counterChompWindow', () => {
  it('starts a little before the first block reaches the plane', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 31 }).from).toBeCloseTo(30 - COUNTER_CHOMP_LEAD, 9);
  });
  it('lasts at least 3 s, longer when the move spans more (all its blocks are eaten)', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 30.5 }).seconds).toBe(COUNTER_CHOMP_MIN_S);
    const long = counterChompWindow({ firstArrival: 30, lastArrival: 36 });
    expect(long.seconds).toBeCloseTo(36 - 30 + COUNTER_CHOMP_LEAD + 0.6, 9);
    expect(long.from + long.seconds).toBeGreaterThan(36);
  });
  it('real seconds stretch when the move runs slowed (rate 0.6)', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 30.5 }, 0.6).seconds).toBeCloseTo(COUNTER_CHOMP_MIN_S / 0.6, 9);
  });
  it('the move deals 2 HP', () => {
    expect(COUNTER_CHOMP_DAMAGE).toBe(2);
  });
});
