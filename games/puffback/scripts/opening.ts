/** Reproduce the opening table with seeds 1–24: node games/puffback/scripts/opening.ts [cap=150] */
import { BOTS, median, runBot } from '../src/sim/bots.ts';

const maxT = Number(process.argv[2] ?? 150);
const seeds = Array.from({ length: 24 }, (_, index) => index + 1);
const times = (values: Array<number | undefined>): string => {
  const observed = values.filter((value) => value !== undefined);
  if (observed.length === 0) return '— (0/24)';
  return `${median(observed).toFixed(2)} / ${Math.max(...observed).toFixed(2)} (${observed.length}/24)`;
};

console.log('| Layout | Bot | First Wrecker median / max (s) | First throw median / max (s) | Wrecker / throw by 30 s | Alive at 60 s | Median hits before 60 s | Survival median / max (s) | Kills |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const mode of ['portrait', 'landscape'] as const) {
  for (const profile of [BOTS.novice, BOTS.still]) {
    const runs = seeds.map((seed) => runBot(profile, seed, { mode, lesson: true, maxT }));
    const alive60 = runs.filter((run) => run.survival >= 60).length;
    const wreckers30 = runs.filter((run) => (run.firstWreckerT ?? Infinity) <= 30).length;
    const throws30 = runs.filter((run) => (run.firstThrowT ?? Infinity) <= 30).length;
    const kills = runs.reduce((sum, run) => sum + run.stats.kills, 0);
    console.log(`| ${mode} | ${profile.name} | ${times(runs.map((r) => r.firstWreckerT))} | ${times(runs.map((r) => r.firstThrowT))} | ${wreckers30}/24 · ${throws30}/24 | ${alive60}/24 | ${median(runs.map((r) => r.hits60))} | ${times(runs.map((r) => r.survival))} | ${kills} |`);
  }
}
