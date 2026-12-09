import { describe, expect, it } from 'vitest';
import { addSupport, bombFires, noSupports, SLOW_FACTOR, slowStep, slowWindow } from './supports.ts';

const moves = [
  { index: 0, throwAt: 22.3, clearAt: 27 },
  { index: 1, throwAt: 29, clearAt: 34 },
];

describe('supports held', () => {
  it('start empty; at most one of each is held', () => {
    expect(noSupports()).toEqual({ bomb: false, slow: false });
    const s = addSupport(addSupport(noSupports(), 'bomb'), 'bomb');
    expect(s).toEqual({ bomb: true, slow: false });
    expect(addSupport(s, 'slow')).toEqual({ bomb: true, slow: true });
  });
  it('does not mutate its input', () => {
    const s = noSupports();
    addSupport(s, 'slow');
    expect(s).toEqual({ bomb: false, slow: false });
  });
});

describe('Bomb', () => {
  it('fires only for a boss-move block (never for a collect trap) and only while held', () => {
    expect(bombFires(true, 0)).toBe(true);
    expect(bombFires(true, 3)).toBe(true);
    expect(bombFires(true, -1)).toBe(false);
    expect(bombFires(false, 0)).toBe(false);
  });
});

describe('Slow', () => {
  it('is 0.6x and its window opens 0.5 s before the move throws and closes when the move clears', () => {
    expect(SLOW_FACTOR).toBe(0.6);
    expect(slowWindow(moves[0]!)).toEqual({ from: 21.8, to: 27 });
  });
  it('held Slow is spent when the next move window opens; the move runs at 0.6 until it clears', () => {
    let st = { held: true, active: -1 };
    let r = slowStep(st.held, st.active, moves, 20);
    expect(r).toEqual({ held: true, active: -1, rate: 1 });
    r = slowStep(r.held, r.active, moves, 22);
    expect(r).toEqual({ held: false, active: 0, rate: 0.6 });
    r = slowStep(r.held, r.active, moves, 26.9);
    expect(r.rate).toBe(0.6);
    r = slowStep(r.held, r.active, moves, 27);
    expect(r).toEqual({ held: false, active: -1, rate: 1 });
    st = { held: r.held, active: r.active };
    expect(slowStep(st.held, st.active, moves, 31).rate).toBe(1);
  });
  it('nothing held means the rate stays 1', () => {
    expect(slowStep(false, -1, moves, 23)).toEqual({ held: false, active: -1, rate: 1 });
  });
});
