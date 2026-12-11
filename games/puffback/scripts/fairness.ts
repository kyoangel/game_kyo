/** R09 sweep: `node games/puffback/scripts/fairness.ts <seedFrom> <seedTo> [t0=0] [t1=120]` (puff disabled, both orientations). */
import { Bot, BOTS } from '../src/sim/bots.ts';
import { World } from '../src/sim/world.ts';

const [a, b, t0, t1] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 50), Number(process.argv[4] ?? 0), Number(process.argv[5] ?? 120)];
let beats = 0;
let noArc = 0;
let trapped = 0;
let deaths = 0;
let runs = 0;
for (let s = a; s <= b; s++) {
  for (const mode of ['portrait', 'landscape'] as const) {
    // Late windows start from a god-mode warm-up so the escape bot reaches 9:00 with the real horde.
    const w = new World({ seed: s, mode, god: t0 > 0 });
    const bot = new Bot(BOTS.escape, s);
    let lb = -1;
    runs++;
    for (let i = 0; i < t1 * 60 && !w.dead; i++) {
      if (t0 > 0 && w.t >= t0) w.god = false;
      w.step(bot.input(w));
      w.drainEvents();
      if (w.t < t0 || w.beatIndex === lb) continue;
      lb = w.beatIndex;
      beats++;
      const e = w.escape();
      if (!e.ok) noArc++;
      if (e.run < 1) trapped++;
    }
    if (w.dead) deaths++;
  }
}
console.log(JSON.stringify({ seeds: [a, b], window: [t0, t1], runs, beats, noArc, trapped, deaths }));
