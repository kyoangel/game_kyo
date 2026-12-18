import { describe, expect, it } from 'vitest';
import { TIERS } from './difficulty.ts';
import {
  BLESSING_IDS,
  BOSS_CLOCK_MAX,
  BOSS_HP_MULT,
  BOSS_STAGGER_DAMAGE_CAP,
  CLOCK_MAX,
  CRYSTAL_TIME_BONUS,
  MAX_LIVE_ENEMIES,
  MAX_BLESSING_RANK,
  PARRY_TIME_BONUS,
  WAVE_FIRST,
  WAVE_INTERVAL,
  WAVE_EARLY_WARNING_TIME,
  addFever,
  addRunTime,
  applyBossDamage as resolveBossDamage,
  applyPadUpgrade,
  biomeForLoop,
  blessingEffect,
  bossClockOnEntry,
  bossDifficulty,
  calculateRunShards,
  combatStatsForLoop,
  computeCleaveDamage,
  computeHeroStats,
  createBossState,
  createRunState,
  defaultMeta,
  gateQuotaForLoop,
  getWeaponSpec,
  grantXpAndGold,
  nextWaveDueAt,
  purchaseCampUpgrade,
  rankUpBlessing,
  recordBossHit,
  recordEnemyDefeat,
  recordHeroDamage,
  rollBlessingChoices,
  stepBossAiTimer,
  stepFever,
  summarizeRun,
  unlockOrEquipWeapon,
  waveKillRate,
  waveSpawnCount,
  waveSpawnTime,
  MAX_UPGRADE_RANK,
  UPGRADE_COSTS,
  xpForLevel,
} from './sim.ts';

function applyBossDamage(...args: Parameters<typeof resolveBossDamage>) {
  const result = resolveBossDamage(...args);
  Object.assign(args[0], result.boss);
  return result;
}

const beginnerArmoredDamage = Math.round(100 * TIERS.beginner.armorMult);

describe('chrono-blade pure simulation', () => {
  it('starts waves at 10 seconds and adds one enemy every two waves', () => {
    expect(WAVE_FIRST).toBe(10);
    expect(WAVE_INTERVAL).toBe(9);
    const waves = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(waves.map(waveSpawnTime)).toEqual([10, 19, 28, 37, 46, 55, 64, 73]);
    expect(waves.map((wave) => waveSpawnCount(wave, 0))).toEqual([5, 5, 6, 6, 7, 7, 8, 8]);
  });

  it('trims or skips waves to stay within the live enemy cap', () => {
    expect(MAX_LIVE_ENEMIES).toBe(22);
    expect(waveSpawnCount(0, 17)).toBe(5);
    expect(waveSpawnCount(2, 19)).toBe(3);
    expect(waveSpawnCount(3, 22)).toBe(0);
    expect(waveSpawnCount(4, 24)).toBe(0);
    expect(waveSpawnCount(100, 0)).toBe(22);
  });

  it('advances a low-population wave with a full warning and keeps a closer deadline', () => {
    expect(nextWaveDueAt(2, 10, 5, 5, 0)).toBe(10);
    const due = nextWaveDueAt(2, 10, 4, 5, 0);
    expect(due).toBe(2 + WAVE_EARLY_WARNING_TIME);
    expect(nextWaveDueAt(2.25, due, 0, 5, 0)).toBe(due);
    expect(nextWaveDueAt(2.5, due, 5, 5, 0)).toBe(due);
    expect(nextWaveDueAt(9.5, 10, 0, 5, 0)).toBe(10);
    expect(nextWaveDueAt(2, 10, 10, 17, 0)).toBe(due);
  });

  it('never calls an early wave while the wave just sent is still almost whole', () => {
    // A fast killer (bonus 3) right after an 8-enemy wave landed: 8 live must not trigger the next one.
    expect(nextWaveDueAt(2, 11, 8, 8, 2.1)).toBe(11);
    expect(nextWaveDueAt(2, 11, 6, 8, 2.1)).toBe(2 + WAVE_EARLY_WARNING_TIME);
  });

  it('uses an eight-second active window to bring faster killers larger, earlier waves', () => {
    expect(waveKillRate([1, 2, 2.1, 9, 10, 11], 10)).toBe(3 / 8);
    const killsAt = Array.from({ length: 12 }, (_, i) => i / 2);
    const slow = waveKillRate(killsAt.slice(0, 6), 6);
    const fast = waveKillRate(killsAt, 6);
    expect(nextWaveDueAt(6, 12, 8, 10, slow)).toBe(12);
    expect(nextWaveDueAt(6, 12, 8, 10, fast)).toBe(6 + WAVE_EARLY_WARNING_TIME);
    expect(waveSpawnCount(0, 6, slow)).toBe(6);
    expect(waveSpawnCount(0, 6, fast)).toBe(7);
    expect(waveSpawnCount(0, 0, 20)).toBe(9);
    expect(waveSpawnCount(0, 19, fast)).toBe(3);
  });

  it('adds five Beginner gate kills per loop up to 88', () => {
    const loops = [1, 2, 3, 4, 5, 6, 50];
    expect(loops.map((loop) => gateQuotaForLoop(loop))).toEqual([66, 71, 76, 81, 86, 88, 88]);
  });

  it('awards gate progress and one second for every monster defeat', () => {
    const run = createRunState(defaultMeta());
    recordEnemyDefeat(run);
    expect(run).toMatchObject({ timeLeft: 36, stats: { kills: 1 } });
    recordEnemyDefeat(run);
    expect(run).toMatchObject({ timeLeft: 37, stats: { kills: 2 } });
  });

  it('awards two seconds for reflected hits and three for crystals up to 45 seconds', () => {
    const run = createRunState(defaultMeta());
    expect(PARRY_TIME_BONUS).toBe(2);
    expect(CRYSTAL_TIME_BONUS).toBe(3);
    expect(CLOCK_MAX).toBe(45);
    addRunTime(run, PARRY_TIME_BONUS);
    addRunTime(run, CRYSTAL_TIME_BONUS);
    expect(run.timeLeft).toBe(40);
    run.timeLeft = 44.5;
    recordEnemyDefeat(run);
    expect(run.timeLeft).toBe(45);
    addRunTime(run, PARRY_TIME_BONUS);
    expect(run.timeLeft).toBe(45);
  });

  it.each([[0, 45], [20, 65], [45, 90], [60, 90], [20.5, 65.5]])('sets the boss clock with %s seconds left', (left, total) => {
    expect(bossClockOnEntry(left)).toEqual({ base: 45, left, total });
  });

  it('adds parry time up to the boss clock cap', () => {
    const run = createRunState(defaultMeta());
    run.phase = 'boss';
    run.timeLeft = 65;
    addRunTime(run, PARRY_TIME_BONUS);
    expect(run.timeLeft).toBe(67);
    run.timeLeft = 89;
    addRunTime(run, PARRY_TIME_BONUS);
    expect(BOSS_CLOCK_MAX).toBe(90);
    expect(run.timeLeft).toBe(90);
  });

  it('applies Swift Step to movement only in the boss arena', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    expect(run.bossPrep).toBeNull();
    run.bossPrep = 'swiftStep';
    expect(computeHeroStats(run, save).moveSpeed).toBe(280);
    run.phase = 'boss';
    expect(computeHeroStats(run, save).moveSpeed).toBe(322);
  });

  it('cycles 3 distinct biomes and uses Beginner stats for the loop-one boss', () => {
    expect(biomeForLoop(1)).toBe('meadow');
    expect(biomeForLoop(2)).toBe('tundra');
    expect(biomeForLoop(3)).toBe('caldera');
    expect(biomeForLoop(4)).toBe('meadow');

    expect(BOSS_HP_MULT).toBe(3);
    expect(createBossState(1)).toMatchObject({ hp: 960, maxHp: 960, atk: 19 });
  });

  // Attack/HP pairs for slime, goblin, knight (including wave elites), and boss.
  it.each([
    { loop: 1, old: [[7, 22], [11, 42], [16, 78], [16, 960]], tuned: [[7, 22], [11, 42], [16, 78], [19, 960]] },
    { loop: 2, old: [[9, 31], [13, 59], [20, 109], [20, 1392]], tuned: [[9, 33], [14, 63], [21, 117], [25, 1497]] },
    { loop: 3, old: [[10, 43], [16, 82], [24, 153], [25, 2019]], tuned: [[11, 44], [18, 84], [26, 156], [32, 2034]] },
    { loop: 4, old: [[13, 60], [20, 115], [29, 214], [31, 2928]], tuned: [[12, 47], [20, 90], [28, 168], [35, 2631]] },
    { loop: 5, old: [[16, 85], [24, 161], [35, 300], [39, 4245]], tuned: [[14, 51], [22, 97], [31, 180], [38, 3225]] },
    { loop: 6, old: [[19, 118], [30, 226], [43, 420], [49, 6153]], tuned: [[15, 54], [24, 103], [34, 191], [42, 3822]] },
    { loop: 7, old: [[23, 166], [36, 316], [53, 587], [61, 8922]], tuned: [[16, 57], [26, 109], [37, 203], [46, 4416]] },
    { loop: 8, old: [[28, 232], [44, 443], [64, 822], [76, 12936]], tuned: [[18, 61], [28, 116], [40, 215], [49, 5010]] },
  ])('uses the tuned attack and HP in loop $loop', ({ loop, old, tuned }) => {
    const kinds = ['slime', 'goblin', 'knight', 'boss'] as const;
    const actual = kinds.map((kind) => {
      const { atk, maxHp } = combatStatsForLoop(kind, loop);
      return [atk, maxHp];
    });
    expect(actual).toEqual(tuned);
    expect(createBossState(loop)).toMatchObject({ atk: tuned[3]![0], hp: tuned[3]![1], maxHp: tuned[3]![1] });
    if (loop === 1) expect(actual.slice(0, 3)).toEqual(old.slice(0, 3));
    if (loop === 2 || loop === 3) {
      expect(actual.every(([atk, hp], i) => atk! >= old[i]![0]! && hp! > old[i]![1]!)).toBe(true);
    }
    if (loop >= 5) {
      expect(actual.every(([atk, hp], i) => atk! < old[i]![0]! && hp! < old[i]![1]!)).toBe(true);
    }
  });

  it('triggers Fever Mode at 100 and boosts speed, cleave range, and damage', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    const base = computeHeroStats(run, save);
    const weapon = getWeaponSpec('sunblade');
    let triggered = false;
    for (let i = 0; i < 9; i++) {
      if (addFever(run, 12, weapon)) triggered = true;
    }
    expect(triggered).toBe(true);
    expect(run.feverTimer).toBeGreaterThan(0);

    const feverStats = computeHeroStats(run, save);
    expect(feverStats.moveSpeed).toBeGreaterThan(base.moveSpeed);
    expect(feverStats.cleaveRange).toBeGreaterThan(base.cleaveRange);
    expect(computeCleaveDamage(feverStats, { feverActive: true })).toBeGreaterThan(computeCleaveDamage(base));

    stepFever(run, 7, 0);
    expect(run.feverTimer).toBe(0);
    expect(run.fever).toBe(0);
  });

  it('handles walk-on village Forge & Anvil pads without modals', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.gold = 60;
    const before = computeHeroStats(run, save);
    const r1 = applyPadUpgrade(run, save, 'forge');
    const r2 = applyPadUpgrade(run, save, 'anvil');
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    const after = computeHeroStats(run, save);
    expect(after.atk).toBeGreaterThan(before.atk);
    expect(after.maxHp).toBeGreaterThan(before.maxHp);
  });

  it('reports every draft milestone in an XP burst and none after level 9', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    const burst = Array.from({ length: 8 }, (_, i) => xpForLevel(i + 1)).reduce((sum, xp) => sum + xp, 0);
    expect(grantXpAndGold(run, save, burst, 20)).toMatchObject({ levelsGained: 8, draftLevels: [2, 3, 5, 7, 9] });
    expect(run.level).toBe(9);
    expect(grantXpAndGold(run, save, xpForLevel(9) + xpForLevel(10), 0).draftLevels).toEqual([]);
    expect(run.level).toBe(11);
  });

  it('draws distinct eligible blessings and shrinks the hand as ranks max out', () => {
    const run = createRunState(defaultMeta());
    run.blessings = { whirlwind: 3, 'thunder-dash': 1, 'fireball-parry': 2 };
    expect(rollBlessingChoices(run, () => 0)).toEqual(['thunder-dash', 'fireball-parry', 'vampiric-edge']);
    for (const id of BLESSING_IDS) run.blessings[id] = 3;
    run.blessings['thunder-dash'] = 2;
    run.blessings['fireball-parry'] = 1;
    expect(rollBlessingChoices(run, () => 0)).toEqual(['thunder-dash', 'fireball-parry']);
    run.blessings['thunder-dash'] = 3;
    expect(rollBlessingChoices(run, () => 0)).toEqual(['fireball-parry']);
    run.blessings['fireball-parry'] = 3;
    expect(rollBlessingChoices(run, () => 0)).toEqual([]);
  });

  it('uses the approved blessing values and caps upgrades at rank 3', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    const baseCooldown = computeHeroStats(run, save).dashCooldown;
    expect(MAX_BLESSING_RANK).toBe(3);
    expect(blessingEffect('whirlwind', 0)).toBeUndefined();
    for (const rank of [1, 2, 3]) {
      expect(rankUpBlessing(run, 'thunder-dash')).toBe(true);
      expect(run.blessings['thunder-dash']).toBe(rank);
      expect(computeHeroStats(run, save).dashCooldown).toBeCloseTo(baseCooldown * (1 - (15 + rank * 5) / 100));
    }
    expect(rankUpBlessing(run, 'thunder-dash')).toBe(false);
    expect(run.blessings['thunder-dash']).toBe(3);
    expect(blessingEffect('whirlwind', 3)).toEqual({ rangeBonus: 48 });
    expect(blessingEffect('thunder-dash', 3)).toEqual({ bolts: 3, cooldownReduction: 30 });
    expect(blessingEffect('fireball-parry', 3)).toEqual({ stagger: 88 });
    expect(blessingEffect('vampiric-edge', 3)).toEqual({ killHeal: 10, critHeal: 6 });
    expect(blessingEffect('twin-echo', 3)).toEqual({ damage: 75 });
    expect(blessingEffect('chrono-freeze', 3)).toEqual({ slow: 35, duration: 2.4, seconds: 4 });
  });

  it('adds rank-scaled Chrono Freeze time on level-up within the existing clock cap', () => {
    const save = defaultMeta();
    for (const rank of [1, 2, 3]) {
      const run = createRunState(save);
      run.blessings['chrono-freeze'] = rank;
      expect(grantXpAndGold(run, save, xpForLevel(1), 0).timeBonus).toBe(rank + 1);
      expect(run.timeLeft).toBe(35 + rank + 1);
      run.timeLeft = CLOCK_MAX - 1;
      grantXpAndGold(run, save, xpForLevel(2), 0);
      expect(run.timeLeft).toBe(CLOCK_MAX);
    }
  });

  it('applies Beginner armor and doubles damage within the stagger budget', () => {
    const boss = createBossState(1);
    expect(applyBossDamage(boss, 100, 'cleave').damage).toBe(beginnerArmoredDamage);
    expect(applyBossDamage(boss, 100, 'lightning').damage).toBe(beginnerArmoredDamage);
    expect(applyBossDamage(boss, 1, 'dash').damage).toBe(1);
    expect(boss.hp).toBe(boss.maxHp - 2 * beginnerArmoredDamage - 1);
    boss.hp = 600;
    boss.staggerTimer = 2;
    expect(applyBossDamage(boss, 50, 'cleave').damage).toBe(100);
    expect(applyBossDamage(boss, 30, 'reflected-fireball')).toMatchObject({ damage: 60, newlyEnraged: true });
    expect(boss.staggerTimer).toBe(2);
    expect(boss.stagger).toBe(7);
    boss.staggerTimer = 0;
    expect(applyBossDamage(boss, 100, 'dash').damage).toBe(beginnerArmoredDamage);
  });

  it.each([
    ['fresh fight at full HP and high clock', { sinceReflect: 0, timeLeft: 90, hpRatio: 1 }, 0.75, 1, 1.35],
    ['at the no-reflect delay', { sinceReflect: 8, timeLeft: 40, hpRatio: 1 }, 1, 1, 1],
    ['halfway through the no-reflect ramp', { sinceReflect: 13, timeLeft: 40, hpRatio: 1 }, 0.875, 1.175, 1],
    ['20 seconds without a reflect', { sinceReflect: 20, timeLeft: 90, hpRatio: 1 }, 0.5625, 1.35, 1.35],
    ['low HP with both pressures active', { sinceReflect: 20, timeLeft: 68, hpRatio: 0.35 }, 0.87075, 1.08, 1.2],
    ['low HP without pressure', { sinceReflect: 0, timeLeft: 30, hpRatio: 0.2 }, 1.35, 0.8, 1],
    ['just above the HP threshold', { sinceReflect: 0, timeLeft: 40, hpRatio: 0.36 }, 1, 1, 1],
    ['immediately after a reflect at 30 seconds left', { sinceReflect: 0, timeLeft: 30, hpRatio: 1 }, 1, 1, 1],
    ['combined pressure below the cooldown floor', { sinceReflect: 20, timeLeft: 110, hpRatio: 1 }, 0.55, 1.35, 1.35],
  ])('scales boss difficulty %s', (_name, inputs, cooldown, meleeDamage, fireballSpeed) => {
    const result = bossDifficulty(inputs);
    expect(result.armorMult).toBe(TIERS.beginner.armorMult);
    expect(result.cooldownMult).toBeCloseTo(cooldown);
    expect(result.meleeDamageMult).toBeCloseTo(meleeDamage);
    expect(result.fireballSpeedMult).toBeCloseTo(fireballSpeed);
  });

  it.each([[30, 1], [40, 1], [60, 0.9], [90, 0.75], [100, 0.7], [110, 0.65]])(
    'scales boss attack timing at %s seconds left', (timeLeft, expected) => {
      const { cooldownMult } = bossDifficulty({ sinceReflect: 0, timeLeft, hpRatio: 1 });
      expect(cooldownMult).toBeCloseTo(expected);
      expect(stepBossAiTimer(1, 0.1, false, cooldownMult)).toBeCloseTo(1 - 0.1 / expected);
      expect(stepBossAiTimer(1, 0.1, true, cooldownMult)).toBeCloseTo(1 - 0.128 / expected);
    },
  );

  it('summarizes completed and current no-hit streaks using active time across phases', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.stats = recordHeroDamage(run.stats, 12);
    run.phase = 'boss';
    run.stats = recordHeroDamage(run.stats, 20);
    const boss = createBossState(1);
    expect(summarizeRun(run, save, 'defeat', 24, boss).longestNoHitSeconds).toBe(12);
    expect(summarizeRun(run, save, 'timeUp', 38, boss).longestNoHitSeconds).toBe(18);
    expect(summarizeRun(createRunState(save), save, 'timeUp', 30).longestNoHitSeconds).toBe(30);
  });

  it('counts only new armor breaks and records the final phase progress', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.stats = { ...run.stats, kills: 31, parries: 3 };
    expect(summarizeRun(run, save, 'defeat', 15).killsToGate).toBe(35);
    run.stats.kills = 67;
    expect(summarizeRun(run, save, 'timeUp', 15).killsToGate).toBe(0);
    run.phase = 'boss';
    const boss = createBossState(1);
    boss.hp = 92; // 9.58% remaining
    run.stats = recordBossHit(run.stats, boss, true);
    run.stats = recordBossHit(run.stats, boss, false);
    const summary = summarizeRun(run, save, 'timeUp', 30, boss);
    expect(summary).toMatchObject({ parries: 3, armorBreaks: 1, bossHpPct: 10 });
    expect(summary).not.toHaveProperty('killsToGate');
    boss.hp = 0;
    expect(summarizeRun(run, save, 'victory', 31, boss)).toMatchObject({ won: true, bossHpPct: 0 });
  });

  it('caps all damage sources at 30% of max HP per stagger and resets the budget on the next break', () => {
    expect(BOSS_STAGGER_DAMAGE_CAP).toBe(0.30);
    const boss = createBossState(2);
    const damageCap = Math.floor(boss.maxHp * 0.30);
    const attack = () => applyBossDamage(boss, 100, 'reflected-fireball');
    attack();
    expect(attack()).toMatchObject({ damage: beginnerArmoredDamage, newlyStaggered: true });
    expect(applyBossDamage(boss, 100, 'cleave').damage).toBe(200);
    expect(applyBossDamage(boss, 100, 'dash').damage).toBe(200);
    expect(applyBossDamage(boss, 100, 'lightning').damage).toBe(damageCap - 400);
    expect(attack().damage).toBe(0);
    expect(boss.hp).toBe(boss.maxHp - 2 * beginnerArmoredDamage - damageCap);
    expect(boss.staggerTimer).toBe(3);

    boss.staggerTimer = 0;
    attack();
    expect(attack().newlyStaggered).toBe(true);
    expect(applyBossDamage(boss, 300, 'dash').damage).toBe(damageCap);
  });

  it('breaks armor on the second base reflection and preserves higher Chrono Parry+ gains', () => {
    const boss = createBossState(1);
    expect(applyBossDamage(boss, 100, 'reflected-fireball').newlyStaggered).toBe(false);
    expect(boss.stagger).toBe(50);
    expect(applyBossDamage(boss, 100, 'reflected-fireball')).toMatchObject({ damage: beginnerArmoredDamage, newlyStaggered: true });
    expect(boss.stagger).toBe(0);
    expect(boss.staggerTimer).toBe(3);

    for (const [rank, expected] of [[1, 68], [2, 78], [3, 88]] as const) {
      const rankedBoss = createBossState(1);
      applyBossDamage(rankedBoss, 100, 'reflected-fireball', rank);
      expect(rankedBoss.stagger).toBe(expected);
    }
  });

  it('adds 3 stagger for Dash-Cleave and 2 for lightning or normal cleaves', () => {
    const boss = createBossState(1);
    expect(applyBossDamage(boss, 10, 'lightning').newlyStaggered).toBe(false);
    expect(boss.stagger).toBe(2);
    expect(applyBossDamage(boss, 10, 'cleave').newlyStaggered).toBe(false);
    expect(boss.stagger).toBe(4);
    for (let hit = 1; hit < 32; hit++) {
      expect(applyBossDamage(boss, 10, 'dash').newlyStaggered).toBe(false);
      expect(boss.stagger).toBe(4 + hit * 3);
    }
    expect(applyBossDamage(boss, 10, 'dash').newlyStaggered).toBe(true);
    expect(boss.staggerTimer).toBe(3);
  });

  it('awards shards and unlocks camp upgrades & weapons', () => {
    let save = defaultMeta();
    const run = createRunState(save);
    run.stats.kills = 12;
    run.stats.bossDmgPct = 1;
    const earned = calculateRunShards(run, save, true);
    expect(earned).toBe(57);

    save = { ...save, shards: 300 };
    const upgraded = purchaseCampUpgrade(save, 'whetstone');
    expect(upgraded?.upgrades.whetstone).toBe(1);
    const equipped = unlockOrEquipWeapon(upgraded!, 'twin-daggers');
    expect(equipped?.equippedWeapon).toBe('twin-daggers');
  });

  it('caps credited kills at the quota and pays half a shard per second left on a win', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.stats.kills = 70;
    run.level = 7;
    run.stats.bossDmgPct = 1;
    run.timeLeft = 30;
    expect(calculateRunShards(run, save, true)).toBe(114);
    expect(calculateRunShards(run, save, false)).toBe(89);
    // 3 kills stay at the floor of 8
    const short = createRunState(save);
    short.stats.kills = 3;
    short.level = 1;
    expect(calculateRunShards(short, save, false)).toBe(8);
  });

  it('prices camp upgrades so a first win buys about three rank-1 upgrades, not all five', () => {
    expect(UPGRADE_COSTS).toEqual([40, 75, 120, 180, 260]);
    expect(MAX_UPGRADE_RANK).toBe(5);
    expect(purchaseCampUpgrade({ ...defaultMeta(), shards: 39 }, 'whetstone')).toBeNull();
    expect(purchaseCampUpgrade({ ...defaultMeta(), shards: 40 }, 'whetstone')).toMatchObject({ shards: 0, upgrades: { whetstone: 1 } });
  });

  it('reports the pad gain as a number for localized floating text', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.gold = 200;
    const forge = applyPadUpgrade(run, save, 'forge');
    const anvil = applyPadUpgrade(run, save, 'anvil');
    expect(forge).toMatchObject({ ok: true, gain: expect.any(Number) });
    expect(anvil).toMatchObject({ ok: true, gain: expect.any(Number) });
    expect(forge.gain).toBeGreaterThan(0);
    expect(anvil.gain).toBeGreaterThan(0);
    expect(forge).not.toHaveProperty('bonusText');
  });
});
