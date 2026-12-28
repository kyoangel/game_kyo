import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

const seeds = Array.from({ length: 24 }, (_, index) => index + 1);

describe.each([
  { mode: 'portrait', stillMedian: 17.425, stillMax: 34.1 },
  { mode: 'landscape', stillMedian: 14.9334, stillMax: 31.0834 },
] as const)('first manual run in $mode', ({ mode, stillMedian, stillMax }) => {
  it('gives most novices a Wrecker and a throw by 30 s without reducing first-minute survival', () => {
    const runs = seeds.map((seed) => runBot(BOTS.novice, seed, { mode, lesson: true, maxT: 60 }));
    expect(runs.filter((run) => (run.firstWreckerT ?? Infinity) <= 30).length).toBeGreaterThan(12);
    expect(runs.filter((run) => (run.firstThrowT ?? Infinity) <= 30).length).toBeGreaterThan(12);
    expect(runs.filter((run) => run.survival >= 60)).toHaveLength(24);
  }, 30_000);

  it('keeps stationary Puffo as vulnerable and unable to kill', () => {
    const runs = seeds.map((seed) => runBot(BOTS.still, seed, { mode, lesson: true, maxT: 60 }));
    const survival = runs.map((run) => run.survival);
    expect(median(survival)).toBeLessThanOrEqual(stillMedian + 0.001);
    expect(Math.max(...survival)).toBeLessThanOrEqual(stillMax + 0.001);
    expect(runs.every((run) => run.stats.kills === 0 && run.stats.bats === 0)).toBe(true);
  }, 30_000);
});
