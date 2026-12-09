import { describe, expect, it } from 'vitest';
import { classifyTap, TapTracker } from './tap.ts';

describe('classifyTap', () => {
  it('a short, still touch is a tap', () => {
    expect(classifyTap(80, 3)).toBe(true);
  });
  it('holding at or past the time limit is a re-grip', () => {
    expect(classifyTap(150, 0)).toBe(false);
    expect(classifyTap(400, 0)).toBe(false);
  });
  it('moving at or past the travel limit is a re-grip', () => {
    expect(classifyTap(60, 10)).toBe(false);
    expect(classifyTap(60, 42)).toBe(false);
  });
  it('honours custom limits', () => {
    expect(classifyTap(180, 4, { maxMs: 200, maxTravel: 12 })).toBe(true);
  });
});

/** Deterministic LCG so the synthetic gestures are reproducible. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('TapTracker', () => {
  it('200 synthetic re-grips trigger 0 puffs', () => {
    const rnd = lcg(7);
    const t = new TapTracker();
    let puffs = 0;
    let now = 0;
    for (let i = 0; i < 200; i++) {
      const x = 100 + rnd() * 500;
      const y = 900 + rnd() * 200;
      now += 500;
      if (t.down(1, x, y, now) === 'second') puffs++;
      // Half are long holds (>=150 ms, small travel), half are quick drags (travel >= 10 px).
      const hold = i % 2 === 0;
      const dur = hold ? 150 + rnd() * 900 : 20 + rnd() * 120;
      const steps = 6;
      let px = x;
      let py = y;
      for (let k = 1; k <= steps; k++) {
        const ang = rnd() * Math.PI * 2;
        const step = hold ? rnd() * 1.2 : 4 + rnd() * 30;
        px += Math.cos(ang) * step;
        py += Math.sin(ang) * step;
        t.move(1, px, py);
      }
      // Quick drags must have travelled >= 10 px in total from the press point.
      if (!hold && Math.hypot(px - x, py - y) < 10) {
        px = x + 12;
        t.move(1, px, py);
      }
      if (t.up(1, px, py, now + dur)) puffs++;
    }
    expect(puffs).toBe(0);
  });

  it('quick still taps are puffs', () => {
    const rnd = lcg(3);
    const t = new TapTracker();
    let puffs = 0;
    for (let i = 0; i < 50; i++) {
      const now = i * 400;
      t.down(1, 300, 1000, now);
      t.move(1, 300 + rnd() * 4, 1000 + rnd() * 4);
      if (t.up(1, 302, 1001, now + 40 + rnd() * 100)) puffs++;
    }
    expect(puffs).toBe(50);
  });

  it('travel is measured as the furthest point from the press, not the release point', () => {
    const t = new TapTracker();
    t.down(1, 0, 0, 0);
    t.move(1, 30, 0);
    t.move(1, 1, 0);
    expect(t.up(1, 1, 0, 60)).toBe(false);
  });

  it('a second simultaneous touch is reported at once and its release never puffs again', () => {
    const t = new TapTracker();
    expect(t.down(1, 100, 100, 0)).toBe('primary');
    expect(t.down(2, 400, 100, 30)).toBe('second');
    expect(t.up(2, 400, 100, 60)).toBe(false);
    expect(t.up(1, 100, 100, 90)).toBe(true);
  });

  it('cancel forgets a pointer', () => {
    const t = new TapTracker();
    t.down(1, 0, 0, 0);
    t.cancel(1);
    expect(t.up(1, 0, 0, 50)).toBe(false);
    expect(t.down(2, 0, 0, 60)).toBe('primary');
  });

  it('an unknown pointer id never puffs', () => {
    expect(new TapTracker().up(9, 0, 0, 10)).toBe(false);
  });
});
