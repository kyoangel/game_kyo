import { expect, it } from 'vitest';
import { simulateRun, simulateCampaign } from './simulator.ts';

it('requires preparation on stage 1 and rewards a planned route', () => {
  const planner = simulateRun(1, 'planner');
  expect(simulateRun(1, 'rusher').won).toBe(false);
  expect(planner).toMatchObject({ won: true, purchases: expect.any(Number) });
  expect(planner.purchases).toBeGreaterThan(0);
  expect(planner.timeLeft).toBeGreaterThanOrEqual(8);
  expect(planner.timeLeft).toBeLessThanOrEqual(14);
  for (const bot of ['hunter', 'hoarder'] as const) {
    const other = simulateRun(1, bot);
    expect(other.won ? other.timeLeft : 0).toBeLessThan(planner.timeLeft);
  }
});

it('clears all 50 stages with camp purchases funded by prior clears', () => {
  const campaign = simulateCampaign();
  expect(campaign).toHaveLength(50);
  expect(campaign.filter((run) => !run.won)).toEqual([]);
  for (const run of campaign) {
    expect(run.extraRuns).toBeLessThanOrEqual(run.stage < 10 ? 0 : 3);
  }
  for (const run of campaign.slice(0, 5)) {
    expect(run.hunter.won ? run.timeLeft - run.hunter.timeLeft : Infinity).toBeGreaterThanOrEqual(5);
    expect(run.shopper.won ? run.timeLeft - run.shopper.timeLeft : Infinity).toBeGreaterThan(0);
  }
});

it('makes stall preparation beat hunting alone, overbuying and hoarding across the campaign', () => {
  for (const run of simulateCampaign()) {
    for (const other of [run.hunter, run.shopper, run.hoarder]) {
      expect(!other.won || run.timeLeft > other.timeLeft, `stage ${run.stage} vs ${other.bot}`).toBe(true);
    }
  }
});
