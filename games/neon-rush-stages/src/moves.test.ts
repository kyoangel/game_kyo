import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { planPattern, type PatternId } from './bossScript.ts';
import {
  arrivalAt, BASE_SPEED, dilate, MOVE_NAME_KEYS, planMove, SLOW_FACTOR_DEFAULT, speedFactor, stageSpeed, travelTime,
} from './moves.ts';
import { mulberry32 } from './rng.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const PATTERNS: PatternId[] = ['rain', 'rainHeavy', 'wall', 'stairs', 'zigzag', 'pincer', 'fence'];
const ASSIST = { speedMul: 0.85, intervalMul: 1.25 };
const CLOCKS = [20, 30, 40, 60, 80, 105, 130, 160, 200];

describe('speed model', () => {
  it('BASE_SPEED is the clock-0 fall speed; stage speed grows with the clock', () => {
    expect(stageSpeed(0)).toBe(BASE_SPEED);
    expect(stageSpeed(20)).toBe(500);
    expect(stageSpeed(60)).toBeGreaterThan(stageSpeed(40));
    expect(speedFactor(20)).toBeCloseTo(500 / 260, 6);
  });
  it('Overdrive adds its +30% speed bonus from clock 130, but no rush or surge ever applies', () => {
    expect(stageSpeed(130)).toBeCloseTo(1150 * 1.3, 6);
    expect(stageSpeed(185)).toBe(1150 * 1.3);
  });
  it('travel time is the spawn-to-plane distance over the speed', () => {
    expect(travelTime(1)).toBeCloseTo(1054 / 260, 6);
    expect(travelTime(2)).toBeCloseTo(1054 / 520, 6);
    expect(arrivalAt({ at: 3, speedMul: 2 })).toBeCloseTo(3 + 1054 / 520, 6);
    expect(arrivalAt({ at: 3, speedMul: 2 }, 0.5)).toBeCloseTo(3 + 1054 / 260, 6);
  });
});

describe('planMove', () => {
  it('has a name key for every pattern', () => {
    for (const p of PATTERNS) expect(MOVE_NAME_KEYS[p]).toBe(`move.${p}`);
  });
  it('is deterministic per seed', () => {
    for (const p of PATTERNS) {
      expect(planMove({ pattern: p, clock: 40 }, mulberry32(5), W, undefined)).toEqual(planMove({ pattern: p, clock: 40 }, mulberry32(5), W, undefined));
    }
  });
  it('every spawn carries the move clock speed factor; arrivals are ordered and positive', () => {
    for (const p of PATTERNS) {
      const m = planMove({ pattern: p, clock: 40 }, mulberry32(9), W, undefined);
      expect(m.spawns.length).toBeGreaterThan(0);
      expect(m.spawns.every((s) => s.speedMul >= speedFactor(40) - 1e-9)).toBe(true);
      expect(m.firstArrival).toBeGreaterThan(0);
      expect(m.lastArrival).toBeGreaterThanOrEqual(m.firstArrival);
    }
  });
  it('a later clock falls faster (arrives sooner for the same pattern and seed)', () => {
    const slow = planMove({ pattern: 'wall', clock: 20 }, mulberry32(3), W, undefined);
    const fast = planMove({ pattern: 'wall', clock: 60 }, mulberry32(3), W, undefined);
    expect(fast.firstArrival).toBeLessThan(slow.firstArrival);
  });
  it('the fairness pruner is almost never needed: < 5 % of authored spawns removed', () => {
    let kept = 0;
    let raw = 0;
    for (const p of PATTERNS) {
      for (const clock of [20, 40, 60]) {
        for (const seed of SEEDS.slice(0, 30)) {
          kept += planMove({ pattern: p, clock }, mulberry32(seed), W, undefined).spawns.length;
          raw += planPattern(p, clock, mulberry32(seed), W, undefined, 1).spawns.length;
        }
      }
    }
    expect((raw - kept) / raw).toBeLessThan(0.05);
  }, 30_000);
  for (const p of PATTERNS) {
    it(`a way through always remains: ${p}, every clock, every seed (also with the assist)`, async () => {
      const bad: string[] = [];
      for (const clock of CLOCKS) {
        for (const seed of SEEDS) {
          for (const assist of [false, true]) {
            const o: { speedMul?: number; intervalMul?: number } = assist ? ASSIST : {};
            const m = planMove({ pattern: p, clock }, mulberry32(seed), W, undefined, o);
            const dead = firstDeadEnd(m.spawns, W, 0, m.lastArrival + 1, { speedMul: o.speedMul ?? 1, constantSpeed: BASE_SPEED });
            if (dead !== null) bad.push(`${p}@${clock} seed ${seed} assist ${assist}`);
          }
        }
        await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
  }
});

describe('dilate (Slow)', () => {
  it('stretches the times from the move start and slows every block by the factor, keeping the geometry', () => {
    const base = planMove({ pattern: 'stairs', clock: 30 }, mulberry32(2), W, undefined);
    const slow = dilate(base.spawns, 0, SLOW_FACTOR_DEFAULT);
    expect(slow.length).toBe(base.spawns.length);
    slow.forEach((s, i) => {
      expect(s.at).toBeCloseTo(base.spawns[i]!.at / SLOW_FACTOR_DEFAULT, 9);
      expect(s.speedMul).toBeCloseTo(base.spawns[i]!.speedMul * SLOW_FACTOR_DEFAULT, 9);
      expect(s.x).toBe(base.spawns[i]!.x);
    });
  });
  it('a slowed move stays survivable (more time, same geometry)', () => {
    for (const p of PATTERNS) {
      for (const seed of SEEDS.slice(0, 40)) {
        const m = planMove({ pattern: p, clock: 60 }, mulberry32(seed), W, undefined);
        const s = dilate(m.spawns, 0, SLOW_FACTOR_DEFAULT);
        const last = Math.max(...s.map((x) => arrivalAt(x)));
        expect(firstDeadEnd(s, W, 0, last + 1, { constantSpeed: BASE_SPEED }), `${p} seed ${seed}`).toBeNull();
      }
    }
  });
});
