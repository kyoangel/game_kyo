import {
  MAX_UPGRADE_RANK, UPGRADE_COSTS, UPGRADE_KEYS, calculateRunShards, combatStatsForLoop,
  computeCleaveDamage, computeHeroStats, createRunState, defaultMeta, gateQuotaForLoop,
  purchaseCampUpgrade, type EnemyKind, type MetaSave,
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

// Model one win at each loop's quota, level 7, full boss damage and 80s remaining.
// Reinvest in the cheapest camp upgrades until the next is unaffordable. For ties
// use UPGRADE_KEYS order. Carry unspent shards forward and keep the Sunblade.
function campAfterWin(save: MetaSave): MetaSave {
  const run = createRunState(save);
  run.level = 7;
  run.timeLeft = 80;
  run.stats.kills = gateQuotaForLoop(run.loop);
  run.stats.bossDmgPct = 1;
  let next = { ...save, shards: save.shards + calculateRunShards(run, save, true) };
  while (true) {
    const cost = (key: typeof UPGRADE_KEYS[number]) => UPGRADE_COSTS[next.upgrades[key]] ?? Infinity;
    const cheapest = UPGRADE_KEYS.reduce((best, key) => cost(key) < cost(best) ? key : best);
    const bought = purchaseCampUpgrade(next, cheapest);
    if (!bought) return next;
    next = bought;
  }
}

const kinds: readonly EnemyKind[] = ['slime', 'goblin', 'knight'];
const oldEnemyHp = (kind: EnemyKind, loop: number): number => loop <= 3
  ? combatStatsForLoop(kind, loop).maxHp
  : Math.round(combatStatsForLoop(kind, 1).maxHp * (2 + (loop - 3) * 0.32));

function hitsToKill(save: MetaSave, level: number, previous = false): number[] {
  const run = createRunState(save);
  run.level = level;
  const damage = computeCleaveDamage(computeHeroStats(run, save));
  return kinds.map((kind) => {
    const hp = previous ? oldEnemyHp(kind, run.loop) : combatStatsForLoop(kind, run.loop).maxHp;
    return Math.ceil(hp / damage);
  });
}

console.log('\nExpected ranks assume one Sunblade win per loop at quota, level 7 and 80s left.');
console.log('Buy the cheapest upgrades first, break ties by upgrade order, and carry over remaining shards.');
console.log('Hits use a level 2 Sunblade regular cleave with no forge, crit, dash or Fever.');
console.log('Triplets are slime / goblin / knight. Rank order is hourglass / whetstone / vitality / greed / swiftness.');
console.log('Time saved compares whole cleave cycles at the same weapon cadence.');
console.log('\n| Loop | Expected ranks | 1.6.0 hits | 1.7.0 hits | Rank 0 hits | Rank 5 hits | Time saved (%) |');
console.log('| ---: | --- | --- | --- | --- | --- | --- |');
let expected = defaultMeta();
const baseline = hitsToKill(expected, 2);
const entryBaseline = hitsToKill(expected, 1);
const oldOverLimit: number[] = [];
const overLimit: number[] = [];
const entryOverLimit: number[] = [];
const underTarget: string[] = [];
for (let loop = 1; loop <= 10; loop++) {
  expected.selectedLoop = loop;
  const oldHits = hitsToKill(expected, 2, true);
  const hits = hitsToKill(expected, 2);
  const entryHits = hitsToKill(expected, 1);
  const rank0 = hitsToKill({ ...expected, upgrades: { ...expected.upgrades, whetstone: 0 } }, 2);
  const rank5 = hitsToKill({ ...expected, upgrades: { ...expected.upgrades, whetstone: MAX_UPGRADE_RANK } }, 2);
  const savings = rank0.map((count, i) => 100 * (count - rank5[i]!) / count);
  if (oldHits.slice(0, 2).some((count, i) => count > baseline[i]! + 1)) oldOverLimit.push(loop);
  if (hits.slice(0, 2).some((count, i) => count > baseline[i]! + 1)) overLimit.push(loop);
  if (entryHits.slice(0, 2).some((count, i) => count > entryBaseline[i]! + 1)) entryOverLimit.push(loop);
  savings.forEach((value, i) => { if (value < 30) underTarget.push(`${kinds[i]} at loop ${loop}`); });
  console.log(`| ${loop} | ${UPGRADE_KEYS.map((key) => expected.upgrades[key]).join(' / ')} | ${oldHits.join(' / ')} | ${hits.join(' / ')} | ${rank0.join(' / ')} | ${rank5.join(' / ')} | ${savings.map((value) => value.toFixed(1)).join(' / ')} |`);
  expected = campAfterWin(expected);
}
console.log(`\nSlime/goblin loop-1 + 1 hit limit (${baseline[0]! + 1}/${baseline[1]! + 1}): ${overLimit.length ? 'FAIL at loops ' + overLimit.join(', ') : 'PASS at loops 1–10'}.`);
console.log(`1.6.0 exceeds that limit at loops ${oldOverLimit.join(', ')}.`);
console.log(`At level 1 before the first level-up, 1.7.0 exceeds the corresponding limit at loops ${entryOverLimit.join(', ')}.`);
console.log(`Rank 5 saves at least 30% of cleave time: ${underTarget.length ? 'FAIL for ' + underTarget.join(', ') : 'PASS in all pairs'}.`);
