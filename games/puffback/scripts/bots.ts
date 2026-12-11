/** Prints the G1 bot gate table: `node games/puffback/scripts/bots.ts [seeds=12] [maxT=600] [bots=novice,good,nopuff]`. */
import { BOTS, median, runBot, type BotRun } from '../src/sim/bots.ts';

const seeds = Number(process.argv[2] ?? 12);
const maxT = Number(process.argv[3] ?? 600);
const which = (process.argv[4] ?? 'novice,good,nopuff').split(',') as Array<keyof typeof BOTS>;
const t0 = performance.now();
const all: Record<string, BotRun[]> = {};
for (const key of which) {
  const profile = BOTS[key];
  const runs: BotRun[] = [];
  for (let s = 1; s <= seeds; s++) runs.push(runBot(profile, s, { maxT }));
  all[key] = runs;
  const surv = runs.map((r) => r.survival);
  const avg = (f: (r: BotRun) => number) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
  console.log(
    `${profile.name.padEnd(7)} median ${median(surv).toFixed(1)}s [${surv.map((s) => s.toFixed(0)).join(' ')}] ` +
      `puffs/min ${median(runs.map((r) => r.puffsPerMin)).toFixed(1)} whiff ${avg((r) => r.stats.whiffs / Math.max(1, r.stats.puffs)).toFixed(2)} ` +
      `kills300 ${avg((r) => r.kills300).toFixed(0)} pick300 ${avg((r) => r.pickups300).toFixed(0)} chains180 ${avg((r) => r.chains180).toFixed(1)} ` +
      `onScr240 ${avg((r) => r.onScreen240).toFixed(0)} (alive@240 ${median(runs.filter((r) => r.survival >= 240).map((r) => r.onScreen240)).toFixed(0)}) wreck ${avg((r) => r.stats.wreckers).toFixed(1)} launch ${avg((r) => r.stats.launches).toFixed(1)} ` +
      `pods ${avg((r) => r.stats.pods).toFixed(1)} firstPod ${avg((r) => r.firstPodT).toFixed(1)} hits ${avg((r) => r.stats.hits).toFixed(1)} ` +
      `bloom ${[0, 1, 2, 3, 4].map((i) => avg((r) => r.bloomShare[i]!).toFixed(2)).join('/')} maxLadder ${avg((r) => r.stats.maxLadder).toFixed(0)} env ${avg((r) => r.stats.envKills).toFixed(1)}`,
  );
}
if (all.good && all.nopuff) {
  const g = median(all.good.map((r) => r.survival));
  const n = median(all.nopuff.map((r) => r.survival));
  const kg = all.good.reduce((a, r) => a + r.kills300, 0);
  const kn = all.nopuff.reduce((a, r) => a + r.kills300, 0);
  console.log(`ratio good/nopuff survival ${(g / n).toFixed(2)}  nopuff kills / good kills (first 300 s) ${(kn / Math.max(1, kg) * 100).toFixed(2)} %`);
}
console.log(`(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
