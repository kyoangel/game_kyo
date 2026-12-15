import { describe, expect, it } from 'vitest';
import { BOT_NAMES, runBot } from './shiftBots.ts';
import { medalFor } from './shift.ts';
import { TUNING } from './tuning.ts';

describe.each(['market', 'express'] as const)('%s timetable balance', (wharf) => {
  it.each([false, true])('rewards reading clocks at 400 ms (Faster gangway: %s)', (fast) => {
    const [crowd, near, soonest, planner] = BOT_NAMES.map((bot) => runBot(wharf, bot, fast, 400));
    const results = JSON.stringify({ crowd, near, soonest, planner });
    expect(planner!.delivered, results).toBeGreaterThanOrEqual(1.15 * Math.max(crowd!.delivered, near!.delivered));
    expect(planner!.score, results).toBeGreaterThanOrEqual(1.05 * soonest!.score);
    expect(soonest!.decoys, results).toBeGreaterThanOrEqual(2);
  });

  it.each([200, 600])('rewards planning at %i ms with either gangway', (reaction) => {
    for (const fast of [false, true]) {
      const [crowd, near, soonest, planner] = BOT_NAMES.map((bot) => runBot(wharf, bot, fast, reaction));
      expect(planner!.score, JSON.stringify({ fast, crowd, near, soonest, planner }))
        .toBeGreaterThan(Math.max(crowd!.score, near!.score, soonest!.score));
    }
  });

  it('makes bronze blind-reachable, silver clock-reachable and gold upgrade-reachable', () => {
    const targets = TUNING.targets[wharf];
    const crowd = runBot(wharf, 'blind-crowd', false);
    const soonest = runBot(wharf, 'soonest', false);
    const planner = runBot(wharf, 'planner', false);
    const fastPlanner = runBot(wharf, 'planner', true);
    expect(targets.bronze).toBeLessThan(targets.silver);
    expect(targets.silver).toBeLessThan(targets.gold);
    expect(medalFor(crowd.score, targets)).toBe('bronze');
    expect(soonest.score).toBeGreaterThanOrEqual(targets.silver);
    expect(medalFor(planner.score, targets)).toBe('silver');
    expect(medalFor(fastPlanner.score, targets)).toBe('gold');
  });
});
