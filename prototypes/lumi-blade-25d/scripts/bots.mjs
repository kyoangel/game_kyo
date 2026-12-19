import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runBot } from '../src/bots.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const reportPath = path.join(root, 'docs/specs/lumi-blade-25d/bots.json');
const seeds = 200;
const cells = [
  { profile: 'none', upgrade: null, label: 'none / no upgrade', dda: false },
  { profile: 'skilled', upgrade: 'blade', label: 'skilled / Blade', dda: false },
  { profile: 'perfect', upgrade: null, label: 'perfect / no upgrade', dda: false },
  { profile: 'skilled', upgrade: null, label: 'skilled / no upgrade', dda: false },
  { profile: 'casual', upgrade: null, label: 'casual / no upgrade', dda: false },
  { profile: 'mash', upgrade: null, label: 'mash / no upgrade', dda: false },
];
const matrix = [];
const dodgeTotals = Object.fromEntries(['perfect', 'skilled', 'casual', 'mash', 'none'].map((profile) => [profile, { perfect: 0, dodge: 0, tooEarly: 0, tooLate: 0, attempts: 0 }]));
const started = performance.now();

for (const cell of cells) {
  const cellStart = performance.now();
  const runs = [];
  for (let seed = 1; seed <= seeds; seed += 1) {
    const run = runBot({ profile: cell.profile, seed, upgrade: cell.upgrade, dda: cell.dda });
    runs.push(run);
    Object.keys(run.outcomes).forEach((key) => { dodgeTotals[cell.profile][key] += run.outcomes[key]; });
    dodgeTotals[cell.profile].attempts += run.stats.dodgeAttempts;
  }
  const wins = runs.filter((run) => run.won);
  matrix.push({
    profile: cell.profile, upgrade: cell.upgrade, label: cell.label, seeds,
    wins: wins.length, winRate: wins.length / seeds,
    flawlessRate: runs.filter((run) => run.won && run.deaths === 0).length / seeds,
    deathsP50: [...runs].map((run) => run.deaths).sort((a, b) => a - b)[Math.floor(seeds / 2)],
    meanClearTime: wins.length ? wins.reduce((sum, run) => sum + run.time, 0) / wins.length : null,
    meanTimeAll: runs.reduce((sum, run) => sum + run.time, 0) / runs.length,
    meanDeaths: runs.reduce((sum, run) => sum + run.deaths, 0) / runs.length,
    elapsedMs: performance.now() - cellStart,
  });
}

for (const profile of ['casual', 'mash']) {
  for (let seed = 1; seed <= 40; seed += 1) {
    const run = runBot({ profile, seed, dda: false, timeLimit: 120 });
    Object.keys(run.outcomes).forEach((key) => { dodgeTotals[profile][key] += run.outcomes[key]; });
    dodgeTotals[profile].attempts += run.stats.dodgeAttempts;
  }
}

const dda = {};
for (const profile of ['casual', 'perfect']) {
  const runs = [];
  for (let seed = 1; seed <= 20; seed += 1) runs.push(runBot({ profile, seed, dda: true }));
  dda[profile] = {
    runs: runs.length,
    finalTension: runs.reduce((sum, run) => sum + run.tension, 0) / runs.length,
    deaths: runs.reduce((sum, run) => sum + run.deaths, 0) / runs.length,
    meanTime: runs.reduce((sum, run) => sum + run.time, 0) / runs.length,
    wins: runs.filter((run) => run.won).length,
  };
}

const result = {
  generatedAt: new Date().toISOString(),
  matrix,
  dodgeTotals,
  dda,
  wallMs: performance.now() - started,
};
await mkdir(path.dirname(reportPath), { recursive: true });
await writeFile(reportPath, `${JSON.stringify(result, null, 2)}\n`);
console.log('Profile             Win rate  Flawless  Deaths p50  Mean clear time  Mean deaths  Cell time');
for (const row of matrix) {
  console.log(`${row.label.padEnd(20)} ${(row.winRate * 100).toFixed(1).padStart(6)}%  ${(row.flawlessRate * 100).toFixed(1).padStart(7)}%  ${String(row.deathsP50).padStart(10)}  ${(row.meanClearTime ?? 0).toFixed(1).padStart(15)} s  ${row.meanDeaths.toFixed(2).padStart(11)}  ${(row.elapsedMs / 1000).toFixed(2)} s`);
}
console.log('\nDodge outcomes (counts / attempts)');
console.log('Profile   PERFECT  DODGE  TOO_EARLY  TOO_LATE  Attempts');
for (const [profile, row] of Object.entries(dodgeTotals)) {
  console.log(`${profile.padEnd(9)} ${String(row.perfect).padStart(7)} ${String(row.dodge).padStart(6)} ${String(row.tooEarly).padStart(10)} ${String(row.tooLate).padStart(9)} ${String(row.attempts).padStart(9)}`);
}
console.log('\nDDA runs (20 each):', JSON.stringify(dda));
console.log(`Total wall time: ${(result.wallMs / 1000).toFixed(2)} s`);
console.log(`Wrote ${reportPath}`);
