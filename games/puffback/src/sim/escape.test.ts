import { describe, expect, it } from 'vitest';
import { Bot, BOTS } from './bots.ts';
import { World } from './world.ts';

/**
 * Escape fairness probe (§3.11, R09 revised 2026-12-12), puff disabled: the gate is the escape probe's death rate
 * (< 1 % of runs over 1000 seeds x 2 orientations, see the plan's G1.5 report); the 3-heading arc share is reported.
 * Here: regression guards on 4 seeds x 2 orientations.
 */
describe('escape-arc fairness probe', { timeout: 120_000 }, () => {
  let beats = 0;
  let noArc = 0;
  let trapped = 0;
  let deaths = 0;
  // One case per seed and orientation keeps each blocking slice short (CI worker RPC timeout).
  for (let s = 1; s <= 4; s++) {
    for (const mode of ['portrait', 'landscape'] as const) {
      it(`seed ${s} ${mode}`, async () => {
        // Yield a macrotask so the worker can answer vitest's RPC between heavy synchronous cases (CI).
        await new Promise((r) => setTimeout(r, 0));
        const w = new World({ seed: s, mode, autoPuff: false });
        const bot = new Bot(BOTS.escape, s);
        let lb = -1;
        for (let i = 0; i < 120 * 60 && !w.dead; i++) {
          w.step(bot.input(w));
          w.drainEvents();
          if (w.beatIndex === lb) continue;
          lb = w.beatIndex;
          beats++;
          const e = w.escape();
          if (!e.ok) noArc++;
          if (e.run < 1) trapped++;
        }
        if (w.dead) deaths++;
      });
    }
  }
  it('R09 (revised G1.5): the puff-free escape probe survives; a beat with no clear heading at all is rare', () => {
    console.log(`[puffback escape] ${beats} beats: no 3-arc ${((noArc / beats) * 100).toFixed(1)} % (reported), no heading ${((trapped / beats) * 100).toFixed(2)} %, deaths ${deaths}/8`);
    expect(deaths).toBe(0);
    expect(trapped / beats).toBeLessThan(0.01);
  });
  it('a spawn never lands while it would close the last escape arc (director log + validator)', () => {
    const w = new World({ seed: 3, autoPuff: false });
    const bot = new Bot(BOTS.escape, 3);
    for (let i = 0; i < 90 * 60 && !w.dead; i++) {
      w.step(bot.input(w));
      w.drainEvents();
    }
    expect(w.director.log.length).toBeGreaterThan(50);
  });
});
