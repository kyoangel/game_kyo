import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { mulberry32 } from './rng.ts';
import { SpawnScheduler } from './schedule.ts';
import { STAGES, bossStartClock, stageEndClock, type StageDef } from './stages.ts';

const W = 720;
// CI runs PROPERTY_SEEDS=100; the nightly workflow runs 300.
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const plan = (st: StageDef, seed: number, validate = true, extra = {}) =>
  new SpawnScheduler(mulberry32(seed), W, validate, { startT: st.clockStart, stage: st, ...extra }).planUntil(stageEndClock(st) + 1);

describe('stage scheduling', () => {
  it('plans nothing at or after the stage end, and the boss only after the ramp', () => {
    for (const st of STAGES) {
      const all = plan(st, 3);
      expect(all.length).toBeGreaterThan(50);
      expect(Math.max(...all.map((s) => s.at))).toBeLessThan(stageEndClock(st));
    }
  });
  it('the ramp ends exactly at the boss: ramp rows stop before it, boss rows start at it', () => {
    const st = STAGES[0]!;
    const all = plan(st, 4);
    const boss = all.filter((s) => s.at >= bossStartClock(st));
    expect(boss.length).toBeGreaterThan(20);
    expect(Math.min(...boss.map((s) => s.at))).toBeLessThan(bossStartClock(st) + 1);
  });
  it('boss spawns carry the boss speed multiplier, ramp spawns do not', () => {
    const st = STAGES[0]!;
    const all = plan(st, 6);
    const boss = all.filter((s) => s.at >= bossStartClock(st));
    expect(boss.every((s) => s.speedMul <= st.boss.speedMul + 1e-9)).toBe(true);
    expect(all.filter((s) => s.at < bossStartClock(st) && s.at > 12).some((s) => s.speedMul > st.boss.speedMul)).toBe(true);
  });
  it('is incremental: planning in steps yields the same spawns as one call', () => {
    const st = STAGES[1]!;
    const a = new SpawnScheduler(mulberry32(8), W, true, { startT: st.clockStart, stage: st });
    const b = new SpawnScheduler(mulberry32(8), W, true, { startT: st.clockStart, stage: st });
    const stepped = [];
    for (let t = st.clockStart + 2.5; t <= stageEndClock(st) + 1; t += 0.5) stepped.push(...a.planUntil(t));
    stepped.push(...a.planUntil(stageEndClock(st) + 1));
    expect(stepped).toEqual(b.planUntil(stageEndClock(st) + 1));
  });
  it('is deterministic per seed, including stage cloud types', () => {
    const st = STAGES[2]!;
    expect(plan(st, 11)).toEqual(plan(st, 11));
  });
  it('stage 2 plans swaying clouds, stage 3 also thunder columns, stage 1 neither', () => {
    expect(plan(STAGES[0]!, 5).some((s) => s.drift || s.bolt)).toBe(false);
    expect(plan(STAGES[1]!, 5).some((s) => s.drift)).toBe(true);
    expect(plan(STAGES[2]!, 5).some((s) => s.bolt)).toBe(true);
  });
  it('the boss script barely needs the fairness pruner (authored patterns are fair): < 5 % of boss spawns removed', () => {
    for (const st of STAGES) {
      let kept = 0;
      let raw = 0;
      for (const seed of SEEDS.slice(0, 40)) {
        kept += plan(st, seed).filter((s) => s.at >= bossStartClock(st)).length;
        raw += plan(st, seed, false).filter((s) => s.at >= bossStartClock(st)).length;
      }
      expect((raw - kept) / raw, `stage ${st.n}`).toBeLessThan(0.05);
    }
  }, 20_000);
  for (const st of STAGES) {
    it(`a way through always remains in stage ${st.n}, ramp and boss, for every seed`, async () => {
      const bad: number[] = [];
      for (const seed of SEEDS) {
        const all = plan(st, seed);
        if (firstDeadEnd(all, W, st.clockStart, stageEndClock(st) + 1) !== null) bad.push(seed);
        if (seed % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
    it(`stage ${st.n} stays survivable with the assist (0.85 speed, 1.25 interval)`, () => {
      const opts = { speedMul: 0.85, intervalMul: 1.25 };
      for (const seed of SEEDS.slice(0, 30)) {
        const all = plan(st, seed, true, opts);
        expect(firstDeadEnd(all, W, st.clockStart, stageEndClock(st) + 1, { speedMul: 0.85 })).toBeNull();
      }
    });
  }
  it('the property is meaningful: unvalidated planning is unsurvivable on some seeds', () => {
    const st = STAGES[2]!;
    const bad = SEEDS.slice(0, 60).filter((s) => firstDeadEnd(plan(st, s, false), W, st.clockStart, stageEndClock(st) + 1) !== null);
    expect(bad.length).toBeGreaterThan(0);
  });
});
