import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

/**
 * G1 bot gate (spec §8, headless, audio off). The full 32-seed numbers live in the plan's gate report
 * (`node games/puffback/scripts/bots.ts 32 600`); here a smaller sample guards against regressions.
 */
describe('G1 bots: identity + novice', { timeout: 120_000 }, () => {
  it('identity (§3.0): a never-puffing bot kills <= 5 % of what the puff bot kills (same seeds, same time)', () => {
    let good = 0;
    let never = 0;
    for (let s = 1; s <= 6; s++) {
      good += runBot(BOTS.good, s, { maxT: 120, god: true }).stats.kills;
      never += runBot(BOTS.nopuff, s, { maxT: 120, god: true }).stats.kills;
    }
    console.log(`[puffback identity] 6 seeds x 120 s: puff bot ${good} kills, never-puff bot ${never} kills`);
    expect(good).toBeGreaterThan(200);
    expect(never).toBeLessThanOrEqual(good * 0.05);
  });

  it('novice run lands near 60-150 s; the puff bot puffs >= 6 / min (R13)', () => {
    const nov = [];
    for (let s = 1; s <= 12; s++) nov.push(runBot(BOTS.novice, s, { maxT: 400 }).survival);
    const g = runBot(BOTS.good, 3, { maxT: 120, god: true });
    console.log(`[puffback novice] median ${median(nov).toFixed(1)} s; good puffs/min ${g.puffsPerMin.toFixed(1)}`);
    expect(median(nov)).toBeGreaterThanOrEqual(45);
    expect(median(nov)).toBeLessThanOrEqual(180);
    expect(g.puffsPerMin).toBeGreaterThanOrEqual(6);
  });

  it('<= 300 gem pickups in a 5-min good run, >= 3 chains of >= 10 kills by 3:00', () => {
    const runs = [1, 2, 3].map((s) => runBot(BOTS.good, s, { maxT: 300, god: true }));
    for (const r of runs) {
      expect(r.pickups300).toBeLessThanOrEqual(330);
      expect(r.chains180).toBeGreaterThanOrEqual(3);
    }
    expect(median(runs.map((r) => r.pickups300))).toBeLessThanOrEqual(300);
  });
});
