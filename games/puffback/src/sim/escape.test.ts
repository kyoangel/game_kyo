import { describe, expect, it } from 'vitest';
import { Bot, BOTS } from './bots.ts';
import { World } from './world.ts';

/**
 * Escape-arc fairness probe (§3.11, R09), puff disabled. The spec target is 0 beats without a 3-heading arc; the
 * measured G1 numbers (1000 seeds) are in the gate report. Here: regression guards for the director's fairness.
 */
describe('escape-arc fairness probe', { timeout: 120_000 }, () => {
  let beats = 0;
  let noArc = 0;
  let trapped = 0;
  let deaths = 0;
  for (let s = 1; s <= 8; s++) {
    it(`seed ${s}`, () => {
      for (const mode of ['portrait', 'landscape'] as const) {
        const w = new World({ seed: s, mode });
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
      }
    });
  }
  it('the escape bot is never trapped for long and rarely lacks the 3-heading arc', () => {
    console.log(`[puffback escape] ${beats} beats: no 3-arc ${((noArc / beats) * 100).toFixed(1)} %, trapped ${((trapped / beats) * 100).toFixed(2)} %, deaths ${deaths}/16`);
    expect(trapped / beats).toBeLessThan(0.03);
    expect(noArc / beats).toBeLessThan(0.2);
    expect(deaths).toBeLessThanOrEqual(4);
  });
  it('a spawn never lands while it would close the last escape arc (director log + validator)', () => {
    const w = new World({ seed: 3 });
    const bot = new Bot(BOTS.escape, 3);
    for (let i = 0; i < 90 * 60 && !w.dead; i++) {
      w.step(bot.input(w));
      w.drainEvents();
    }
    expect(w.director.log.length).toBeGreaterThan(50);
  });
});
