import {
  MAX_UPGRADE_RANK, combatStatsForLoop, computeHeroStats, createRunState, defaultMeta, gateQuotaForLoop,
} from '../src/sim.ts';

console.log('| Loop | Slime | Goblin | Knight | Boss | Gate quota |');
console.log('| ---: | ---: | ---: | ---: | ---: | ---: |');
for (let loop = 1; loop <= 10; loop++) {
  const combat = (['slime', 'goblin', 'knight', 'boss'] as const).map((kind) => {
    const { maxHp, atk } = combatStatsForLoop(kind, loop);
    return `${maxHp} / ${atk}`;
  });
  console.log(`| ${loop} | ${combat.join(' | ')} | ${gateQuotaForLoop(loop)} |`);
}

console.log('\n| Camp rank | Max HP | Damage | Starting time (s) | Move speed (px/s) |');
console.log('| ---: | ---: | ---: | ---: | ---: |');
for (let rank = 0; rank <= MAX_UPGRADE_RANK; rank++) {
  const save = defaultMeta();
  Object.assign(save.upgrades, { vitality: rank, whetstone: rank, hourglass: rank, swiftness: rank });
  const run = createRunState(save);
  const { maxHp, atk, moveSpeed } = computeHeroStats(run, save);
  console.log(`| ${rank} | ${maxHp} | ${atk} | ${run.timeLeft} | ${moveSpeed} |`);
}
