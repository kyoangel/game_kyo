/** Prints the bot gate table: `node games/puffback/scripts/bots.ts [seeds=12] [maxT=600] [bots=novice,good,still] [seedFrom=1]`. */
import { BOTS, median, runBot, type BotRun } from '../src/sim/bots.ts';

const seeds = Number(process.argv[2] ?? 12);
const maxT = Number(process.argv[3] ?? 600);
const which = (process.argv[4] ?? 'novice,good,still').split(',') as Array<keyof typeof BOTS>;
const from = Number(process.argv[5] ?? 1);
const t0 = performance.now();
const all: Record<string, BotRun[]> = {};
for (const key of which) {
  const profile = BOTS[key];
  const runs: BotRun[] = [];
  for (let s = from; s < from + seeds; s++) runs.push(runBot(profile, s, { maxT }));
  all[key] = runs;
  if (process.env.PB_JSON) {
    for (const r of runs) {
      console.log(JSON.stringify({
        bot: r.bot, seed: r.seed, surv: r.survival, ppm: r.puffsPerMin, kills300: r.kills300, pick300: r.pickups300, chains180: r.chains180,
        on240: r.onScreen240, bloom: r.bloomShare, hits: r.stats.hits, heals: r.stats.heals, launches: r.stats.launches, kills: r.stats.kills,
        wreckers: r.stats.wreckers, pods: r.stats.pods, firstPod: r.firstPodT, guards: r.stats.guards, puffs: r.stats.puffs, hitKinds: r.hitKinds,
        boss: r.boss,
      }));
    }
    continue;
  }
  const surv = runs.map((r) => r.survival);
  const avg = (f: (r: BotRun) => number) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
  console.log(
    `${profile.name.padEnd(7)} median ${median(surv).toFixed(1)}s [${surv.map((s) => s.toFixed(0)).join(' ')}] ` +
      `puffs/min ${median(runs.map((r) => r.puffsPerMin)).toFixed(1)} guards ${avg((r) => r.stats.guards / Math.max(1, r.stats.puffs)).toFixed(2)} shoves ${avg((r) => r.stats.shoves / Math.max(1, r.stats.puffs)).toFixed(2)} ` +
      `kills300 ${avg((r) => r.kills300).toFixed(0)} pick300 ${avg((r) => r.pickups300).toFixed(0)} chains180 ${avg((r) => r.chains180).toFixed(1)} ` +
      `onScr240 ${avg((r) => r.onScreen240).toFixed(0)} (alive@240 ${median(runs.filter((r) => r.survival >= 240).map((r) => r.onScreen240)).toFixed(0)}) wreck ${avg((r) => r.stats.wreckers).toFixed(1)} launch ${avg((r) => r.stats.launches).toFixed(1)} auto ${avg((r) => r.stats.autoThrows).toFixed(1)} ` +
      `pods ${avg((r) => r.stats.pods).toFixed(1)} firstPod ${avg((r) => r.firstPodT).toFixed(1)} hits ${avg((r) => r.stats.hits).toFixed(1)} heals ${avg((r) => r.stats.heals).toFixed(1)} ` +
      `bloom ${[0, 1, 2, 3, 4].map((i) => avg((r) => r.bloomShare[i]!).toFixed(2)).join('/')} maxLadder ${avg((r) => r.stats.maxLadder).toFixed(0)} env ${avg((r) => r.stats.envKills).toFixed(1)} fled ${avg((r) => r.stats.fled).toFixed(0)}`,
  );
}
for (const [k, runs] of Object.entries(all)) {
  const met = runs.filter((r) => r.boss.entered);
  if (met.length === 0) continue;
  const killed = met.filter((r) => r.boss.result === 'killed');
  const hits: Record<string, number> = {};
  for (const r of runs) for (const [kk, v] of Object.entries(r.hitKinds)) hits[kk] = (hits[kk] ?? 0) + v;
  console.log(
    `${k.padEnd(7)} boss: met ${met.length}/${runs.length}, killed ${killed.length}, fled ${met.filter((r) => r.boss.result === 'fled').length}, ` +
      `died in fight ${met.filter((r) => r.boss.result === 'died').length}, TTK median ${median(killed.map((r) => r.boss.ttk)).toFixed(1)} s ` +
      `[${killed.map((r) => r.boss.ttk.toFixed(0)).join(' ')}], survived entry (+15 s) ${met.filter((r) => r.boss.survivedEntry).length}/${met.length}; hits ${JSON.stringify(hits)}`,
  );
}
if (all.still) {
  const st = all.still;
  console.log(`still: dead within 30 s ${st.filter((r) => r.survival < 30).length}/${st.length}, median ${median(st.map((r) => r.survival)).toFixed(1)} s, kills ${st.reduce((a, r) => a + r.stats.kills, 0)}`);
}
console.log(`(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
