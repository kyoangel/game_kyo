import { describe, expect, it } from 'vitest';
import {
  applyBossDamage, computeHeroStats, createBossState, createRunState, defaultMeta, grantSkill,
  minionContactDamage, nextMiniBoss, summarizeRun,
} from './sim.ts';
import { strings } from './strings.ts';

describe('1.13.0 combat and relic progression', () => {
  it('damages a parry-stunned Demon and keeps damage after a stagger budget runs out', () => {
    const demon = createBossState(1, 'demon');
    demon.parryStunTimer = 1;
    expect(applyBossDamage(demon, 100, 'dash', false, 'demon').damage).toBe(25);
    demon.staggerTimer = 1;
    demon.staggerDamageTaken = Math.floor(demon.maxHp * 0.3);
    expect(applyBossDamage(demon, 100, 'dash', false, 'demon')).toMatchObject({
      damage: 25, boss: { staggerDamageTaken: demon.staggerDamageTaken },
    });
  });

  it('preserves the floor on a hit that crosses the stagger budget and counts only doubled damage', () => {
    const boss = createBossState(1, 'normal');
    const budget = Math.floor(boss.maxHp * 0.3);
    boss.staggerTimer = 1;
    boss.staggerDamageTaken = budget - 1;
    expect(applyBossDamage(boss, 102, 'dash', false, 'normal')).toMatchObject({
      damage: 26, boss: { staggerDamageTaken: budget },
    });
  });

  it('reports a Hard lock that clamps a stunned hit to zero', () => {
    const boss = createBossState(1, 'hard');
    boss.hp = Math.ceil(boss.maxHp * 0.66);
    boss.parryStunTimer = 1;
    expect(applyBossDamage(boss, 100, 'dash', false, 'hard')).toMatchObject({ damage: 0, armorBlocked: true });
  });

  const touching = {
    distance: 34, atk: 11, iaiActive: false, invulnTimer: 0, contactInvulnerable: false,
    stunTimer: 0, lungeTimer: 0, strikeSpent: false, strikeGrace: false,
  };
  it('hurts on the edge of contact and respects each exemption', () => {
    expect(minionContactDamage(touching)).toBe(4);
    expect(minionContactDamage({ ...touching, lungeTimer: 0.2, strikeSpent: true })).toBe(4);
    for (const exemption of [
      { distance: 34.01 }, { iaiActive: true }, { invulnTimer: 0.1 }, { contactInvulnerable: true },
      { stunTimer: 0.1 }, { lungeTimer: 0.1 }, { strikeGrace: true },
    ]) {
      expect(minionContactDamage({ ...touching, ...exemption })).toBe(0);
    }
  });

  it('raises base move speed by level and stops increasing it after level 9', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    expect([1, 2, 9, 12].map(level => computeHeroStats({ ...run, level }, save).moveSpeed)).toEqual([235, 242, 291, 291]);
  });

  it('gates mini-bosses in order and grants each relic once for the run summary', () => {
    expect(nextMiniBoss(66, 9, 0, false)).toBeUndefined();
    expect(nextMiniBoss(66, 10, 0, false)).toMatchObject({ kind: 'slime', skill: 'whirlwind', hpMult: 10 });
    expect(nextMiniBoss(66, 26, 1, true)).toBeUndefined();
    expect(nextMiniBoss(66, 26, 1, false)).toMatchObject({ kind: 'goblin', skill: 'parry-mastery', hpMult: 7 });
    expect(nextMiniBoss(66, 43, 2, false)).toMatchObject({ kind: 'knight', skill: 'thunder-iai', hpMult: 6 });
    expect(nextMiniBoss(66, 100, 3, false)).toBeUndefined();
    const save = defaultMeta();
    const run = createRunState(save);
    expect(grantSkill(run, 'whirlwind')).toBe(true);
    expect(grantSkill(run, 'whirlwind')).toBe(false);
    expect(summarizeRun(run, save, 'timeUp', 0).skills).toEqual(['whirlwind']);
    for (const locale of ['en', 'zh-TW']) {
      expect(strings[locale]?.contactHint).toBeTruthy();
      expect(strings[locale]?.relicHint).toBeTruthy();
      expect(strings[locale]?.speedUp).toBeTruthy();
    }
  });
});
