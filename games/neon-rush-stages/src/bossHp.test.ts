import { describe, expect, it } from 'vitest';
import { BossFight, dueClears } from './bossHp.ts';

describe('BossFight', () => {
  it('starts at full HP; each survived move breaks one segment', () => {
    const f = new BossFight(5);
    expect([f.max, f.hp, f.survived, f.won]).toEqual([5, 5, 0, false]);
    expect(f.clear(0)).toBe(true);
    expect([f.hp, f.survived]).toEqual([4, 1]);
  });
  it('a move counts once however often it is reported', () => {
    const f = new BossFight(3);
    expect(f.clear(1)).toBe(true);
    expect(f.clear(1)).toBe(false);
    expect(f.clear(1, 2)).toBe(false);
    expect(f.hp).toBe(2);
  });
  it('Counter Chomp deals 2 HP; the boss falls when HP reaches 0 (also one move early)', () => {
    const f = new BossFight(5);
    f.clear(0, 2);
    f.clear(1);
    f.clear(2);
    expect(f.won).toBe(false);
    f.clear(3);
    expect([f.hp, f.won, f.survived]).toEqual([0, true, 4]);
  });
  it('HP never goes below 0 and max is at least 1', () => {
    const f = new BossFight(1);
    f.clear(0, 2);
    expect(f.hp).toBe(0);
    expect(new BossFight(0).max).toBe(1);
  });
  it('knows which moves were cleared', () => {
    const f = new BossFight(3);
    f.clear(2);
    expect([f.has(0), f.has(2)]).toEqual([false, true]);
  });
});

describe('dueClears', () => {
  const moves = [{ index: 0, clearAt: 30 }, { index: 1, clearAt: 40 }, { index: 2, clearAt: 50 }];
  it('lists the moves whose last block has passed by time t', () => {
    expect(dueClears({ moves }, 29.9)).toEqual([]);
    expect(dueClears({ moves }, 30)).toEqual([0]);
    expect(dueClears({ moves }, 45)).toEqual([0, 1]);
    expect(dueClears({ moves }, 99)).toEqual([0, 1, 2]);
  });
});
