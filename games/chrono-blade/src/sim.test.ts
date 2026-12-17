import { describe, expect, it } from 'vitest';
import {
  BOSS_ENTRY_FLOOR,
  BOSS_HP_MULT,
  CLOCK_MAX,
  CRYSTAL_TIME_BONUS,
  KILL_TIME_BONUS,
  MAX_LIVE_ENEMIES,
  PARRY_TIME_BONUS,
  WAVE_FIRST,
  WAVE_INTERVAL,
  addFever,
  addRunTime,
  applyBossDamage,
  applyPadUpgrade,
  biomeForLoop,
  bossEntryTime,
  calculateRunShards,
  computeCleaveDamage,
  computeHeroStats,
  createBossState,
  createRunState,
  defaultMeta,
  gateQuotaForLoop,
  getWeaponSpec,
  grantXpAndGold,
  purchaseCampUpgrade,
  recordEnemyDefeat,
  rollBlessingChoices,
  stepFever,
  unlockOrEquipWeapon,
  waveSpawnCount,
  waveSpawnTime,
} from './sim.ts';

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

  it('adds five gate kills per loop up to 60', () => {
    const loops = [1, 2, 3, 4, 5, 50];
    expect(loops.map(gateQuotaForLoop)).toEqual([40, 45, 50, 55, 60, 60]);
  });

  it('awards gate progress and one second for every monster defeat', () => {
    const run = createRunState(defaultMeta());
    expect(KILL_TIME_BONUS).toBe(1);
    recordEnemyDefeat(run);
    expect(run).toMatchObject({ timeLeft: 31, stats: { kills: 1 } });
    recordEnemyDefeat(run);
    expect(run).toMatchObject({ timeLeft: 32, stats: { kills: 2 } });
  });

  it('awards two seconds for reflected hits and three for crystals up to 45 seconds', () => {
    const run = createRunState(defaultMeta());
    expect(PARRY_TIME_BONUS).toBe(2);
    expect(CRYSTAL_TIME_BONUS).toBe(3);
    expect(CLOCK_MAX).toBe(45);
    addRunTime(run, PARRY_TIME_BONUS);
    addRunTime(run, CRYSTAL_TIME_BONUS);
    expect(run.timeLeft).toBe(35);
    run.timeLeft = 44.5;
    recordEnemyDefeat(run);
    expect(run.timeLeft).toBe(45);
    addRunTime(run, PARRY_TIME_BONUS);
    expect(run.timeLeft).toBe(45);
  });

  it('adds eight seconds at boss entry, with a 20 second floor that wins over the cap', () => {
    expect(BOSS_ENTRY_FLOOR).toBe(20);
    expect(bossEntryTime(5)).toBe(20);
    expect(bossEntryTime(14)).toBe(22);
    expect(bossEntryTime(43)).toBe(45);
    expect(bossEntryTime(25, 15)).toBe(20);
  });

  it('cycles 3 distinct biomes across loops and scales boss cleanly', () => {
    expect(biomeForLoop(1)).toBe('meadow');
    expect(biomeForLoop(2)).toBe('tundra');
    expect(biomeForLoop(3)).toBe('caldera');
    expect(biomeForLoop(4)).toBe('meadow');

    expect(BOSS_HP_MULT).toBe(4.5);
    expect(createBossState(1)).toMatchObject({ hp: 1440, maxHp: 1440, atk: 16 });
    expect(createBossState(2)).toMatchObject({ hp: 2088, maxHp: 2088, atk: 20 });
    expect(createBossState(3)).toMatchObject({ hp: 3029, maxHp: 3029, atk: 25 });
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

  it('triggers 3 distinct blessings on LV3 & LV6 and staggers/enrages boss on parries', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    const lvlRes = grantXpAndGold(run, save, 90, 20);
    expect(run.level).toBeGreaterThanOrEqual(3);
    expect(lvlRes.triggerBlessing).toBe(true);

    const picks = rollBlessingChoices(run, () => 0.1);
    expect(picks).toHaveLength(3);
    expect(new Set(picks).size).toBe(3);

    const boss = createBossState(1);
    const hit1 = applyBossDamage(boss, Math.ceil(boss.maxHp * 0.55), 55);
    expect(hit1.newlyEnraged).toBe(true);
    expect(hit1.newlyStaggered).toBe(false);

    const hit2 = applyBossDamage(boss, 40, 55);
    expect(hit2.newlyStaggered).toBe(true);
    expect(boss.staggerTimer).toBe(3.0);
  });

  it('awards shards and unlocks camp upgrades & weapons', () => {
    let save = defaultMeta();
    const run = createRunState(save);
    run.stats.kills = 12;
    run.stats.bossDmgPct = 1;
    const earned = calculateRunShards(run, save, true);
    expect(earned).toBeGreaterThanOrEqual(70);

    save = { ...save, shards: 300 };
    const upgraded = purchaseCampUpgrade(save, 'whetstone');
    expect(upgraded?.upgrades.whetstone).toBe(1);
    const equipped = unlockOrEquipWeapon(upgraded!, 'twin-daggers');
    expect(equipped?.equippedWeapon).toBe('twin-daggers');
  });
});
