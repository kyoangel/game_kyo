import { describe, expect, it } from 'vitest';
import {
  addFever,
  applyBossDamage,
  applyPadUpgrade,
  biomeForLoop,
  calculateRunShards,
  computeCleaveDamage,
  computeHeroStats,
  createBossState,
  createRunState,
  defaultMeta,
  getWeaponSpec,
  grantXpAndGold,
  purchaseCampUpgrade,
  rollBlessingChoices,
  stepFever,
  unlockOrEquipWeapon,
} from './sim.ts';

describe('chrono-blade pure simulation', () => {
  it('cycles 3 distinct biomes across loops and scales boss cleanly', () => {
    expect(biomeForLoop(1)).toBe('meadow');
    expect(biomeForLoop(2)).toBe('tundra');
    expect(biomeForLoop(3)).toBe('caldera');
    expect(biomeForLoop(4)).toBe('meadow');

    const b1 = createBossState(1);
    const b2 = createBossState(2);
    expect(b2.maxHp).toBeGreaterThan(b1.maxHp);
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
    const hit1 = applyBossDamage(boss, 170, 55);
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
