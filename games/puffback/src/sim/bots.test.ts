import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot, type BotRun } from './bots.ts';

const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
const MAX_T = 900;

describe('G0 bot gate (headless sim, audio off)', () => {
  const runs: Record<string, BotRun[]> = {};
  for (const key of ['novice', 'good', 'nopuff'] as const) runs[key] = SEEDS.map((s) => runBot(BOTS[key], s, { maxT: MAX_T }));
  const med = (k: string) => median(runs[k]!.map((r) => r.survival));
  const ppm = (k: string) => median(runs[k]!.map((r) => r.puffsPerMin));
  console.log(
    `[puffback bots] seeds 1-${SEEDS.length}, cap ${MAX_T}s | novice median ${med('novice').toFixed(1)}s | ` +
      `good(puff) median ${med('good').toFixed(1)}s, ${ppm('good').toFixed(1)} puffs/min | nopuff median ${med('nopuff').toFixed(1)}s | ` +
      `ratio ${(med('good') / med('nopuff')).toFixed(2)}`,
  );

  it('the puff bot puffs >= 6 times per minute (R13)', () => {
    expect(ppm('good')).toBeGreaterThanOrEqual(6);
  });
  it('the puff bot median run beats the no-puff bot by >= 25 % (puff is not dominated)', () => {
    expect(med('good')).toBeGreaterThanOrEqual(1.25 * med('nopuff'));
  });
  it('runs end: the no-puff bot dies before the cap on most seeds (the comparison is not a tie at the cap)', () => {
    expect(runs.nopuff!.filter((r) => r.survival < MAX_T).length).toBeGreaterThanOrEqual(SEEDS.length - 2);
  });
  it('novice bot lands in the 60-150 s window (spec §3.10 target, report only beyond +/-50 %)', () => {
    expect(med('novice')).toBeGreaterThan(30);
    expect(med('novice')).toBeLessThan(225);
  });
});
