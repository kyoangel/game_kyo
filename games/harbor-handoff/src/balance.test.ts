import { describe, expect, it } from 'vitest';
import { generateTimetable, validateTimetable } from './timetable.ts';
import { runBot } from './shiftBots.ts';
import { BASE_LOADOUT, TUNING, UPGRADE_LINES, type Loadout, type Level } from './tuning.ts';

const uniform = (level: Level): Loadout => ({ gangway: level, boarding: level, shelter: level });
const seeds = Array.from({ length: 200 }, (_, seed) => seed);
const median = (scores: number[]) => scores.sort((a, b) => a - b)[Math.floor(scores.length / 2)]!;

describe.each(['market', 'express'] as const)('%s generated shifts', (wharf) => {
  const samples = new Map<Level, ReturnType<typeof collect>>();

  function collect(level: Level) {
    const loadout = uniform(level);
    return seeds.map((seed) => {
      const table = generateTimetable(wharf, seed, loadout);
      return { table, result: validateTimetable(wharf, table.sailings, loadout) };
    });
  }

  function sample(level: Level) {
    const existing = samples.get(level);
    if (existing) return existing;
    const drawn = collect(level);
    samples.set(level, drawn);
    return drawn;
  }

  it.each([0, 1, 2, 3] as const)('generates 200 distinct, valid level %i timetables without fallback', (level) => {
    const seen = new Set<string>();
    const attempts: number[] = [];
    for (const { table, result } of sample(level)) {
      expect(table.fallback, `seed ${table.seed}`).toBe(false);
      expect(result.valid, `seed ${table.seed}`).toBe(true);
      seen.add(JSON.stringify(table.sailings));
      attempts.push(table.attempts);
    }
    expect(seen.size).toBe(seeds.length);
    const mean = attempts.reduce((a, b) => a + b) / seeds.length;
    const max = Math.max(...attempts);
    expect(mean).toBeLessThanOrEqual(8);
    expect(max).toBeLessThanOrEqual(40);
    console.info(wharf, level, { mean, max });
  }, 20_000);

  it('keeps generation deterministic and independent of shelter level', () => {
    for (const seed of seeds.slice(0, 10)) {
      const table = generateTimetable(wharf, seed, BASE_LOADOUT);
      expect(generateTimetable(wharf, seed, BASE_LOADOUT)).toEqual(table);
      expect(generateTimetable(wharf, seed, { ...BASE_LOADOUT, shelter: 3 })).toEqual(table);
      expect(generateTimetable(wharf, seed, uniform(3)).sailings).not.toEqual(table.sailings);
    }
  });

  it('rejects impossible dock gaps, ungenerous openers and ferries running past the shift', () => {
    const [first, second, ...remaining] = sample(0)[0]!.table.sailings;
    for (const sailings of [
      [{ ...first!, leave: 1000 }, second!, ...remaining],
      [first!, { ...second!, at: first!.leave + 980, dock: first!.dock }, ...remaining],
      [first!, second!, ...remaining.slice(0, -1), { ...remaining.at(-1)!, leave: 100_020 }],
    ]) {
      expect(validateTimetable(wharf, sailings, BASE_LOADOUT).valid).toBe(false);
    }
  });

  it('calibrates base medals and rewards a full set of first-level upgrades', () => {
    const target = TUNING.targets[wharf];
    expect(target.bronze).toBeLessThan(target.silver);
    expect(target.silver).toBeLessThan(target.gold);
    const reach = (level: Level, bot: 'crowd' | 'planner', score: number) => sample(level).filter(({ result }) =>
      'planner' in result && result[bot].score >= score).length / seeds.length;
    expect(reach(0, 'crowd', target.bronze)).toBeGreaterThanOrEqual(0.85);
    expect(reach(0, 'crowd', target.silver)).toBeLessThanOrEqual(0.15);
    expect(reach(0, 'planner', target.silver)).toBeGreaterThanOrEqual(0.85);
    const gold = reach(0, 'planner', target.gold);
    expect(gold).toBeGreaterThanOrEqual(0.05);
    expect(gold).toBeLessThanOrEqual(0.25);
    expect(reach(1, 'planner', target.gold)).toBeGreaterThanOrEqual(0.60);
  });

  it.each([0, 3] as const)('raises every line’s planner median with the other lines at level %i', (other) => {
    for (const line of UPGRADE_LINES) {
      const scores = ([0, 1, 2, 3] as const).map((level) => {
        const loadout = { ...uniform(other), [line]: level };
        return median(seeds.slice(0, 60).map((seed) => {
          if (level === other) {
            const { result } = sample(other)[seed]!;
            if ('planner' in result) return result.planner.score;
          }
          return runBot(wharf, 'planner', loadout, 400, generateTimetable(wharf, seed, loadout).sailings).score;
        }));
      });
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i], `${line} medians: ${scores.join(', ')}`).toBeGreaterThan(scores[i - 1]!);
      }
    }
  }, 20_000);
});
