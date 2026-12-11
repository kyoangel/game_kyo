/**
 * R09 sweep: `node games/puffback/scripts/fairness.ts <seedFrom> <seedTo> [t0=0] [t1=120]` (puff disabled, both
 * orientations). Prints beats without a 3-heading arc / with no clear heading, escape-bot deaths, and each death's
 * cause (the hitting kind) and whether the last beat before the fatal hit had an escape arc (unfair = it had none).
 */
import { Bot, BOTS } from '../src/sim/bots.ts';
import { World } from '../src/sim/world.ts';

const [a, b, t0, t1] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 50), Number(process.argv[4] ?? 0), Number(process.argv[5] ?? 120)];
let beats = 0;
let noArc = 0;
let trapped = 0;
let deaths = 0;
let unfair = 0;
let runs = 0;
const causes: Record<string, number> = {};
const hitCauses: Record<string, number> = {};
const deathList: string[] = [];
for (let s = a; s <= b; s++) {
  for (const mode of ['portrait', 'landscape'] as const) {
    // Late windows start from a god-mode warm-up so the escape bot reaches 9:00 with the real horde.
    const w = new World({ seed: s, mode, god: t0 > 0, autoPuff: false });
    const bot = new Bot(BOTS.escape, s);
    let lb = -1;
    let lastRun = 16;
    let lastHit = '';
    runs++;
    bot.warmup = t0 > 0;
    for (let i = 0; i < t1 * 60 && !w.dead; i++) {
      if (t0 > 0 && w.t >= t0) {
        w.god = false;
        bot.warmup = false;
      }
      w.step(bot.input(w));
      for (const e of w.drainEvents()) {
        if (e.type === 'hit') {
          lastHit = e.kind ?? 'blast';
          hitCauses[lastHit] = (hitCauses[lastHit] ?? 0) + 1;
        }
      }
      if (w.t < t0 || w.beatIndex === lb) continue;
      lb = w.beatIndex;
      beats++;
      const e = w.escape();
      lastRun = e.run;
      if (!e.ok) noArc++;
      if (e.run < 1) trapped++;
    }
    if (w.dead) {
      deaths++;
      causes[lastHit] = (causes[lastHit] ?? 0) + 1;
      if (lastRun < 3) unfair++;
      deathList.push(`${s}${mode[0]}@${w.deathT.toFixed(0)}:${lastHit}${lastRun < 3 ? '!' : ''}`);
    }
  }
}
console.log(JSON.stringify({ seeds: [a, b], window: [t0, t1], runs, beats, noArc, trapped, deaths, unfair, causes, hitCauses, deathList: deathList.slice(0, 40) }));
