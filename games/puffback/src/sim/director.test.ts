import { describe, expect, it } from 'vitest';
import { isOnGrid } from './beat.ts';
import { Director, blocksFor } from './director.ts';
import { firstDeadEnd } from './fairness.ts';
import { makeField, type Orientation } from './field.ts';
import { CRATES_FROM, IRON_FROM } from '../tuning.ts';

describe('Director', () => {
  it('every scheduled arrival lies on the 8th-note grid (both orientations, 10 min)', () => {
    for (const mode of ['portrait', 'landscape'] as Orientation[]) {
      const d = new Director(5, makeField(mode));
      d.scheduleUntil(600);
      expect(d.arrivals.length).toBeGreaterThan(500);
      for (const a of d.arrivals) expect(isOnGrid(a.t), `t=${a.t}`).toBe(true);
    }
  });

  it('spawn time = arrival - fall time, so the junk crosses the band top on the beat', () => {
    const f = makeField('portrait');
    const d = new Director(9, f);
    d.scheduleUntil(120);
    for (const a of d.arrivals) expect(a.spawnT + (f.bandTop - f.spawnY) / a.speed).toBeCloseTo(a.t, 9);
  });

  it('first threat lands within 1.5 s of control, gems first, no crates before 0:04 or iron before 0:18', () => {
    const d = new Director(3, makeField('portrait'));
    d.scheduleUntil(60);
    const hazards = d.arrivals.filter((a) => a.kind !== 'gems');
    expect(hazards[0]!.t).toBeLessThanOrEqual(1.5);
    expect(d.arrivals[0]!.kind).toBe('gems');
    for (const a of d.arrivals) {
      if (a.kind === 'crate') expect(a.t).toBeGreaterThanOrEqual(CRATES_FROM);
      if (a.kind === 'iron') expect(a.t).toBeGreaterThanOrEqual(IRON_FROM);
    }
    expect(d.arrivals.some((a) => a.kind === 'iron')).toBe(true);
  });

  it('density never drops: arrivals per 10 s are non-decreasing (+/- 1) for 90 s (R08)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const d = new Director(seed, makeField('portrait'));
      d.scheduleUntil(100);
      const counts: number[] = [];
      for (let w = 0; w < 9; w++) counts.push(d.arrivals.filter((a) => a.kind !== 'gems' && a.t >= w * 10 && a.t < w * 10 + 10).length);
      for (let i = 1; i < counts.length; i++) expect(counts[i]!, `seed ${seed} ${counts}`).toBeGreaterThanOrEqual(counts[i - 1]! - 1);
    }
  });

  it('is deterministic per seed', () => {
    const a = new Director(77, makeField('portrait'));
    const b = new Director(77, makeField('portrait'));
    a.scheduleUntil(60);
    b.scheduleUntil(60);
    expect(a.arrivals).toEqual(b.arrivals);
  });

  it('R09: 0 dead ends over 1000 seeds with puff disabled (all junk solid)', () => {
    let dead = 0;
    const bad: number[] = [];
    for (let seed = 1; seed <= 1000; seed++) {
      const mode: Orientation = seed % 4 === 0 ? 'landscape' : 'portrait';
      const f = makeField(mode);
      const d = new Director(seed, f);
      d.scheduleUntil(75);
      const blocks = blocksFor(d.arrivals.filter((a) => a.t < 70), f);
      if (firstDeadEnd(blocks, f.playerSpan, 0, 70) !== null) {
        dead++;
        bad.push(seed);
      }
    }
    expect(bad.slice(0, 10)).toEqual([]);
    expect(dead).toBe(0);
  }, 60_000);

  it('R09 holds late in the run too (densest tier, 50 seeds x 9:00-10:00)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const f = makeField(seed % 2 ? 'portrait' : 'landscape');
      const d = new Director(seed, f);
      d.scheduleUntil(605);
      const blocks = blocksFor(d.arrivals.filter((a) => a.t > 535), f);
      expect(firstDeadEnd(blocks, f.playerSpan, 538, 600), `seed ${seed}`).toBeNull();
    }
  }, 60_000);
});
