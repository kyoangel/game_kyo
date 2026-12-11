import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

/** Regression guard for run length and Bloom (the gate numbers use 40 seeds, see the plan). One case per seed keeps the worker responsive. */
describe('G1.5 bots: good-bot run length and Bloom share', { timeout: 120_000 }, () => {
  const seeds = Array.from({ length: 8 }, (_, i) => i + 1);
  const g: number[] = [];
  const b4: number[] = [];
  for (const s of seeds) {
    it(`seed ${s}`, async () => {
      await new Promise((r) => setTimeout(r, 0));
      const r = runBot(BOTS.good, s, { maxT: 600 });
      g.push(r.survival);
      b4.push(r.bloomShare[4]!);
    });
  }
  it('the good bot lives minutes, not seconds, and max Bloom is a peak, not a state', () => {
    const share = b4.reduce((a, x) => a + x, 0) / b4.length;
    console.log(`[puffback good] 8 seeds: median ${median(g).toFixed(0)} s [${g.map((x) => x.toFixed(0)).join(' ')}]; B4 share ${(share * 100).toFixed(0)} %`);
    expect(median(g)).toBeGreaterThanOrEqual(240);
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.45);
  });
});
