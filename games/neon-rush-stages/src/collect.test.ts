import { describe, expect, it } from 'vitest';
import {
  COLLECT_TAIL, pickupArrival, planCollect, STAR_COUNT, supportChance, TRAP_EVERY, TRAP_FIRST, TRAP_W, type CollectInput,
} from './collect.ts';
import { firstDeadEnd } from './fairness.ts';
import { BASE_SPEED, speedFactor, travelTime } from './moves.ts';
import { mulberry32 } from './rng.ts';
import { SPAWN_Y } from './waves.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const base = (seed: number, o: Partial<CollectInput> = {}): CollectInput => ({
  rng: mulberry32(seed), width: W, seconds: 20, clock: 20, luck: 0, shieldDrops: 1, ...o,
});
const count = (p: ReturnType<typeof planCollect>, kind: string): number => p.items.filter((i) => i.kind === kind).length;

describe('planCollect', () => {
  it('is deterministic per seed', () => {
    expect(planCollect(base(7))).toEqual(planCollect(base(7)));
  });
  it('~30 stars, exactly the requested shield drops, one support at Luck 0', () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const p = planCollect(base(seed, { shieldDrops: 3 }));
      expect(count(p, 'star')).toBe(STAR_COUNT);
      expect(count(p, 'shield')).toBe(3);
      expect(count(p, 'bomb') + count(p, 'slow')).toBe(1);
    }
  });
  it('Luck raises the chance of a second support (never the same kind twice)', () => {
    expect(supportChance(0)).toBe(0);
    expect(supportChance(1)).toBeCloseTo(0.12);
    expect(supportChance(5)).toBeCloseTo(0.6);
    expect(supportChance(99)).toBe(0.6);
    let two = 0;
    // Statistical: fixed sample, independent of PROPERTY_SEEDS (expected ~60% of 300 = 180).
    for (let seed = 1; seed <= 300; seed++) {
      const p = planCollect(base(seed, { luck: 5 }));
      const n = count(p, 'bomb') + count(p, 'slow');
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(2);
      expect(count(p, 'bomb')).toBeLessThanOrEqual(1);
      expect(count(p, 'slow')).toBeLessThanOrEqual(1);
      if (n === 2) two++;
    }
    expect(two).toBeGreaterThan(135);
    expect(two).toBeLessThan(225);
  });
  it('items are sorted, inside the field, and none spawn in the last second', () => {
    const p = planCollect(base(11, { shieldDrops: 6, luck: 5 }));
    expect(p.items.map((i) => i.at)).toEqual([...p.items.map((i) => i.at)].sort((a, b) => a - b));
    for (const i of p.items) {
      expect(i.x).toBeGreaterThanOrEqual(60);
      expect(i.x).toBeLessThanOrEqual(W - 60);
      expect(i.at).toBeGreaterThanOrEqual(0);
      expect(i.at).toBeLessThanOrEqual(20 - COLLECT_TAIL + 1e-9);
    }
  });
  it('traps: first at 5 s, every 4 s, small single clouds, at most one on screen at a time', () => {
    const p = planCollect(base(3));
    expect(p.traps.map((t) => t.at)).toEqual([5, 9, 13, 17]);
    expect(TRAP_FIRST).toBe(5);
    expect(TRAP_EVERY).toBe(4);
    for (const t of p.traps) {
      expect(t.w).toBe(TRAP_W);
      expect(t.h).toBeLessThanOrEqual(40);
      expect(t.speedMul).toBeCloseTo(speedFactor(20), 9);
    }
    // time on screen: spawn y -54 until the bottom of the 1280 field plus the cloud's half height
    const onScreen = (1280 + 20 - SPAWN_Y) / (BASE_SPEED * speedFactor(20));
    expect(onScreen).toBeLessThan(TRAP_EVERY);
    expect(travelTime(speedFactor(20))).toBeLessThan(onScreen);
  });
  it('no star, shield or support shares a column with a trap that reaches the plane at the same moment', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const p = planCollect(base(seed, { shieldDrops: 4, luck: 5 }));
      const f = speedFactor(20);
      for (const it of p.items) {
        for (const tr of p.traps) {
          const dt = Math.abs(pickupArrival(it.at, f) - (tr.at + travelTime(f)));
          if (dt <= 0.6) expect(Math.abs(it.x - tr.x), `seed ${seed}`).toBeGreaterThan(TRAP_W / 2 + 60);
        }
      }
    }
  });
  for (const clock of [20, 30, 40]) {
    it(`the collect phase is always survivable at clock ${clock}, every seed (also with the assist)`, () => {
      const bad: number[] = [];
      for (const seed of SEEDS) {
        const p = planCollect(base(seed, { clock }));
        for (const sm of [1, 0.85]) {
          if (firstDeadEnd(p.traps, W, 0, 22, { speedMul: sm, constantSpeed: BASE_SPEED }) !== null) bad.push(seed);
        }
      }
      expect(bad).toEqual([]);
    });
  }
});
