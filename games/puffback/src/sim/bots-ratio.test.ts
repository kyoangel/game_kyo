import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

/** Regression guard (the gate numbers use 32 seeds, see the plan). One case per seed keeps the worker responsive. */
describe('G1 bots: puff vs no-puff survival', { timeout: 120_000 }, () => {
  const seeds = Array.from({ length: 8 }, (_, i) => i + 1);
  const g: number[] = [];
  const n: number[] = [];
  for (const s of seeds) {
    it(`seed ${s}`, () => {
      g.push(runBot(BOTS.good, s, { maxT: 480 }).survival);
      n.push(runBot(BOTS.nopuff, s, { maxT: 480 }).survival);
    });
  }
  it('the puff bot outlives the no-puff bot (same player, same seeds)', () => {
    console.log(`[puffback ratio] 8 seeds: good median ${median(g).toFixed(0)} s, no-puff ${median(n).toFixed(0)} s, ratio ${(median(g) / median(n)).toFixed(2)}`);
    expect(median(g)).toBeGreaterThan(median(n));
    expect(median(g)).toBeGreaterThanOrEqual(180);
  });
});
