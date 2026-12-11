import { describe, expect, it } from 'vitest';
import { BOTS, median, runBot } from './bots.ts';

/**
 * Bot gates (spec §7 C, §8; headless, audio off). G1.5: Puffo auto-puffs, so the identity checks compare a Puffo that
 * stands still with one that moves. The full gate numbers (40 seeds) live in the plan's gate report
 * (`node games/puffback/scripts/bots.ts 40 600`); here a smaller sample guards against regressions.
 */
describe('G1.5 bots: identity + novice', { timeout: 120_000 }, () => {
  it('identity (§3.0): a Puffo that stands still dies within 30 s and kills nothing', () => {
    const runs = [1, 2, 3, 4, 5, 6].map((s) => runBot(BOTS.still, s, { maxT: 120 }));
    console.log(`[puffback still] survival ${runs.map((r) => r.survival.toFixed(1)).join(' ')}; kills ${runs.map((r) => r.stats.kills).join(' ')}`);
    expect(median(runs.map((r) => r.survival))).toBeLessThan(30);
    for (const r of runs) expect(r.stats.kills).toBe(0);
  });

  it('identity (§3.0): kills come only from batting; a moving Puffo kills far more than a still one (same seeds, 60 s, god)', () => {
    let moving = 0;
    let still = 0;
    for (let s = 1; s <= 4; s++) {
      const m = runBot(BOTS.good, s, { maxT: 60, god: true });
      moving += m.stats.kills;
      // every kill traces to a bat: no bats, no kills
      if (m.stats.bats === 0) expect(m.stats.kills).toBe(0);
      const st = runBot(BOTS.still, s, { maxT: 60, god: true });
      expect(st.stats.bats).toBe(0);
      still += st.stats.kills;
    }
    console.log(`[puffback identity] 4 seeds x 60 s: moving (good bot) ${moving} kills, still ${still}`);
    expect(moving).toBeGreaterThan(100);
    expect(still).toBe(0);
  });

  const nov: number[] = [];
  for (let s = 1; s <= 12; s++) {
    it(`novice seed ${s}`, async () => {
      await new Promise((r) => setTimeout(r, 0));
      nov.push(runBot(BOTS.novice, s, { maxT: 400 }).survival);
    });
  }
  it('novice run lands near 120-180 s (G1.5 easier start)', () => {
    console.log(`[puffback novice] median ${median(nov).toFixed(1)} s [${nov.map((x) => x.toFixed(0)).join(' ')}]`);
    expect(median(nov)).toBeGreaterThanOrEqual(100);
    expect(median(nov)).toBeLessThanOrEqual(200);
  });

  const picks: number[] = [];
  for (const s of [1, 2, 3]) {
    it(`good 5-min run seed ${s}: <= 330 gem pickups, >= 3 chains of >= 10 kills by 3:00`, async () => {
      await new Promise((r) => setTimeout(r, 0));
      const r = runBot(BOTS.good, s, { maxT: 300, god: true });
      expect(r.pickups300).toBeLessThanOrEqual(330);
      expect(r.chains180).toBeGreaterThanOrEqual(3);
      picks.push(r.pickups300);
    });
  }
  it('<= 300 gem pickups in a 5-min good run (median)', () => {
    expect(median(picks)).toBeLessThanOrEqual(300);
  });
});
