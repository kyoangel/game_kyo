/** Prints the G0 bot gate table: `node games/puffback/scripts/bots.ts [seeds=20] [maxT=900]`. */
import { BOTS, median, runBot, type BotRun } from '../src/sim/bots.ts';

const seeds = Number(process.argv[2] ?? 20);
const maxT = Number(process.argv[3] ?? 900);
const t0 = performance.now();
for (const profile of Object.values(BOTS)) {
  const runs: BotRun[] = [];
  for (let s = 1; s <= seeds; s++) runs.push(runBot(profile, s, { maxT }));
  const surv = runs.map((r) => r.survival);
  const ppm = runs.map((r) => r.puffsPerMin);
  const sum = (k: 'bats' | 'sticks' | 'wreckers' | 'launches' | 'gems' | 'grazes' | 'hits') => runs.reduce((a, r) => a + r.stats[k], 0) / runs.length;
  console.log(
    `${profile.name.padEnd(7)} median ${median(surv).toFixed(1)}s  min ${Math.min(...surv).toFixed(1)}  max ${Math.max(...surv).toFixed(1)}  ` +
      `puffs/min ${median(ppm).toFixed(1)}  bats ${sum('bats').toFixed(0)}  sticks ${sum('sticks').toFixed(0)}  wreckers ${sum('wreckers').toFixed(1)}  ` +
      `launches ${sum('launches').toFixed(1)}  gems ${sum('gems').toFixed(0)}  grazes ${sum('grazes').toFixed(0)}  capped ${runs.filter((r) => r.survival >= maxT).length}/${seeds}`,
  );
}
console.log(`(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
