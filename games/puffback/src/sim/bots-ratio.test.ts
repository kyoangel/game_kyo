import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

describe('G1 bots: puff vs no-puff survival (regression guard; gate numbers use 32 seeds)', { timeout: 240_000 }, () => {
  it('the puff bot outlives the no-puff bot (same player, same seeds)', () => {
    const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
    const g = seeds.map((s) => runBot(BOTS.good, s, { maxT: 600 }).survival);
    const n = seeds.map((s) => runBot(BOTS.nopuff, s, { maxT: 600 }).survival);
    console.log(`[puffback ratio] 12 seeds: good median ${median(g).toFixed(0)} s, no-puff ${median(n).toFixed(0)} s, ratio ${(median(g) / median(n)).toFixed(2)}`);
    expect(median(g)).toBeGreaterThan(median(n));
    expect(median(g)).toBeGreaterThanOrEqual(180);
  });
});
