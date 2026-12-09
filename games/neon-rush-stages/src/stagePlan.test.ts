import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { BASE_SPEED, dilate, SLOW_FACTOR_DEFAULT } from './moves.ts';
import { mulberry32 } from './rng.ts';
import {
  BOSS_INTRO_S, buildStagePlan, clockAt, CLEAR_MARGIN, MOVE_BANNER_S, MOVE_REST_S, PlanCursor, stagePhaseAt,
} from './stagePlan.ts';
import { STAGES } from './stages.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const s1 = STAGES[0]!;
const plan1 = (seed = 1, o = {}) => buildStagePlan(s1, mulberry32(seed), o);

describe('buildStagePlan timeline', () => {
  it('collect 20 s, a 1.5 s BOSS banner, then the moves one after another', () => {
    const p = plan1();
    expect(p.collectEnd).toBe(20);
    expect(p.moves).toHaveLength(5);
    expect(p.moves[0]!.bannerAt).toBeCloseTo(20 + BOSS_INTRO_S, 9);
    expect(p.moves.map((m) => m.def.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
  });
  it('each move: banner, then the throw 0.8 s later, arrivals after it, clear after the last arrival, rest 1.0 s', () => {
    const p = plan1(4);
    p.moves.forEach((m, i) => {
      expect(m.index).toBe(i);
      expect(m.throwAt).toBeCloseTo(m.bannerAt + MOVE_BANNER_S, 9);
      expect(Math.min(...m.spawns.map((s) => s.at))).toBeGreaterThanOrEqual(m.throwAt);
      expect(m.firstArrival).toBeGreaterThan(m.throwAt);
      expect(m.lastArrival).toBeGreaterThanOrEqual(m.firstArrival);
      expect(m.clearAt).toBeCloseTo(m.lastArrival + CLEAR_MARGIN, 9);
      if (i > 0) expect(m.bannerAt).toBeCloseTo(p.moves[i - 1]!.clearAt + MOVE_REST_S, 9);
    });
    expect(p.end).toBe(p.moves[4]!.clearAt);
  });
  it('moves never overlap: a move spawns only after the previous move has fully passed the plane', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const p = plan1(seed);
      for (let i = 1; i < p.moves.length; i++) {
        expect(Math.min(...p.moves[i]!.spawns.map((s) => s.at))).toBeGreaterThan(p.moves[i - 1]!.clearAt);
      }
    }
  });
  it('is deterministic per seed and differs between seeds', () => {
    expect(plan1(7)).toEqual(plan1(7));
    expect(plan1(7)).not.toEqual(plan1(8));
  });
  it('the assist (0.85x speed) arrives later; Shield Drop and Luck feed the collect plan', () => {
    const fast = plan1(2);
    const slow = plan1(2, { speedMul: 0.85, intervalMul: 1.25 });
    expect(slow.moves[0]!.clearAt - slow.moves[0]!.throwAt).toBeGreaterThan(fast.moves[0]!.clearAt - fast.moves[0]!.throwAt);
    expect(plan1(2, { shieldDrops: 4 }).collect.items.filter((i) => i.kind === 'shield')).toHaveLength(4);
  });
});

describe('stagePhaseAt / clockAt', () => {
  const p = plan1(3);
  it('walks collect -> intro -> move (banner, live) -> rest -> ... -> done', () => {
    expect(stagePhaseAt(p, 0)).toMatchObject({ kind: 'collect', frac: 0 });
    expect(stagePhaseAt(p, 10)).toMatchObject({ kind: 'collect', left: 10, frac: 0.5 });
    expect(stagePhaseAt(p, 20)).toMatchObject({ kind: 'intro' });
    const m0 = p.moves[0]!;
    expect(stagePhaseAt(p, m0.bannerAt)).toEqual({ kind: 'move', index: 0, live: false });
    expect(stagePhaseAt(p, m0.throwAt)).toEqual({ kind: 'move', index: 0, live: true });
    expect(stagePhaseAt(p, m0.clearAt)).toEqual({ kind: 'rest', index: 0 });
    expect(stagePhaseAt(p, p.moves[1]!.bannerAt)).toEqual({ kind: 'move', index: 1, live: false });
    expect(stagePhaseAt(p, p.end)).toEqual({ kind: 'done' });
    expect(stagePhaseAt(p, p.end + 50)).toEqual({ kind: 'done' });
  });
  it('the clock is the collect clock until the first move, then the clock of the current (or just survived) move', () => {
    expect(clockAt(p, 5)).toBe(20);
    expect(clockAt(p, 20.5)).toBe(20);
    expect(clockAt(p, p.moves[1]!.throwAt)).toBe(25);
    expect(clockAt(p, p.moves[1]!.clearAt + 0.1)).toBe(25);
    expect(clockAt(p, p.end + 1)).toBe(40);
  });
});

describe('PlanCursor', () => {
  it('hands every trap, move spawn and collect item out exactly once, in time order', () => {
    const p = plan1(5);
    const total = p.collect.traps.length + p.moves.reduce((a, m) => a + m.spawns.length, 0);
    const c = new PlanCursor(p);
    const seen: number[] = [];
    let items = 0;
    for (let t = 0; t < p.end + 5; t += 0.5) {
      const d = c.drain(t + 2.5);
      seen.push(...d.spawns.map((s) => s.at));
      items += d.items.length;
    }
    expect(seen).toHaveLength(total);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(items).toBe(p.collect.items.length);
    expect(c.drain(1e9)).toEqual({ spawns: [], items: [] });
  });
  it('tags collect traps with move -1 and move spawns with their move index', () => {
    const p = plan1(5);
    const all = new PlanCursor(p).drain(1e9).spawns;
    expect(all.filter((s) => s.move === -1)).toHaveLength(p.collect.traps.length);
    for (const m of p.moves) expect(all.filter((s) => s.move === m.index)).toHaveLength(m.spawns.length);
  });
  it('a warp past a move hands its spawns out at once (the caller decides what to do with late ones)', () => {
    const p = plan1(5);
    expect(new PlanCursor(p).drain(p.end + 1).spawns.length).toBeGreaterThan(20);
  });
});

describe('fairness of the whole timeline', () => {
  for (const st of STAGES) {
    it(`stage ${st.n}: collect traps and every move leave a way through, every seed, with and without assist and Slow`, async () => {
      const bad: string[] = [];
      for (const seed of SEEDS) {
        for (const assist of [false, true]) {
          const sm = assist ? 0.85 : 1;
          const p = buildStagePlan(st, mulberry32(seed), assist ? { speedMul: sm, intervalMul: 1.25 } : {});
          if (firstDeadEnd(p.collect.traps, W, 0, p.collectEnd + 2, { speedMul: sm, constantSpeed: BASE_SPEED }) !== null) bad.push(`collect seed ${seed} assist ${assist}`);
          for (const m of p.moves) {
            const dead = firstDeadEnd(m.spawns, W, m.throwAt - 1, m.clearAt + 1, { speedMul: sm, constantSpeed: BASE_SPEED });
            if (dead !== null) bad.push(`move ${m.index} (${m.def.pattern}) seed ${seed} assist ${assist}`);
            const slow = dilate(m.spawns, m.throwAt, SLOW_FACTOR_DEFAULT);
            const sd = firstDeadEnd(slow, W, m.throwAt - 1, (m.clearAt - m.throwAt) / SLOW_FACTOR_DEFAULT + m.throwAt + 1, { speedMul: sm, constantSpeed: BASE_SPEED });
            if (sd !== null) bad.push(`slow move ${m.index} seed ${seed} assist ${assist}`);
          }
        }
        if (seed % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
  }
  it('the property is meaningful: skipping the pruner and the wall guard would break some move', () => {
    // a spawn list with a full row (no gap) is detected as a dead end in this exact mode
    const row = [120, 360, 600].map((x) => ({ at: 25, x, w: 240, h: 40, speedMul: 2 }));
    expect(firstDeadEnd(row, W, 24, 30, { constantSpeed: BASE_SPEED })).not.toBeNull();
  });
});
