import { describe, expect, it } from 'vitest';
import {
  clampDdaStep, ddaMultipliers, fanChargeIsDue, fanIsDue, isTierUnlocked, minionAttackMultiplier, nextDdaStep, stepFanTimer, TIER_IDS, TIERS, vampiricHealAmount, type DdaOutcome,
} from './difficulty.ts';
import {
  applyBossDamage, applyPadUpgrade, bossDifficulty, bossStaggerGain, calculateRunShards, combatStatsForLoop,
  createBossState, createRunState, defaultMeta, fountainRecovery, gateQuotaForLoop, grantXpAndGold,
  padUpgradeCost, recordEnemyDefeat, sanitizeMeta,
  shouldShowForgeHint, waveEnemyKinds, waveSpawnCount,
} from './sim.ts';

describe('Chrono Blade difficulty tiers', () => {
  it.each([
    ['easy', 0.6, 0.8, 0.6, 0.7, 0.3, 42, 4, 58, 40, 1.2, 0.8, 0.5, 0.6],
    ['beginner', 1, 1, 1.2, 1, 0.12, 66, 5, 88, 35, 1, 1, 1, 0.85],
    ['normal', 1.7, 1.25, 1.25, 1.1, 0.08, 92, 6, 118, 30, 0.8, 1.1, 1.25, 1],
    ['hard', 1.9, 1.5, 1.45, 1.5, 0.1, 112, 7, 142, 28, 0.7, 1.2, 1.25, 1.4],
    ['demon', 2.4, 1.8, 1.75, 1.6, 0, 126, 8, 156, 25, 0.6, 1.3, 1.5, 2.4],
  ] as const)('applies the %s tier table to a run', (tier, minionAtk, minionHp, bossAtk, bossHp, armor, quota, perLoop, cap, clock, killBonus, wave, knights, shards) => {
    const spec = TIERS[tier];
    expect(spec).toMatchObject({
      skulls: TIER_IDS.indexOf(tier), armorMult: armor, minionAtkMult: minionAtk, minionHpMult: minionHp,
      bossAtkMult: bossAtk, bossHpMult: bossHp, startClock: clock, killBonus,
      waveSizeMult: wave, knightShareMult: knights, shardMult: shards, gate: { first: quota, perLoop, cap },
    });
    expect([1, 2, 4, 5, 6].map((loop) => gateQuotaForLoop(loop, tier)))
      .toEqual([quota, quota + perLoop, quota + 3 * perLoop, Math.min(cap, quota + 4 * perLoop), cap]);
    const save = { ...defaultMeta(), difficulty: tier };
    const run = createRunState(save);
    expect(run).toMatchObject({ tier, step: 0, timeLeft: clock });
    recordEnemyDefeat(run);
    expect(run.timeLeft).toBeCloseTo(clock + killBonus);
    save.upgrades.hourglass = 5;
    save.ddaSteps[tier] = 2;
    expect(createRunState(save)).toMatchObject({ step: 2, timeLeft: Math.min(45, clock + 15) });
    const baseline = combatStatsForLoop('knight', 3);
    expect(combatStatsForLoop('knight', 3, tier, 2)).toEqual({
      atk: Math.round(baseline.atk * minionAtk * 1.12), maxHp: Math.round(baseline.maxHp * minionHp),
    });
    const loopThreeBoss = { atk: 27, maxHp: 2034 };
    expect(createBossState(3, tier, -2)).toMatchObject({
      atk: Math.round(loopThreeBoss.atk * bossAtk * 0.88), maxHp: Math.round(loopThreeBoss.maxHp * bossHp),
    });
    expect(waveSpawnCount(2, 0, 2, tier, 2)).toBe(Math.round(9 * wave * 1.1));
    expect(waveSpawnCount(2, 21, 2, tier, 2)).toBe(1);
    let carry = 0;
    let totalKnights = 0;
    for (let waveIndex = 2; waveIndex < 10; waveIndex++) {
      const waveResult = waveEnemyKinds(waveIndex, 8, tier, carry);
      expect(waveResult.kinds).toHaveLength(8);
      totalKnights += waveResult.kinds.filter((kind) => kind === 'knight').length;
      carry = waveResult.knightCarry;
    }
    expect(totalKnights).toBe(16 * knights);
    expect(waveEnemyKinds(1, 8, tier, 0).kinds).not.toContain('knight');
  });

  it('loads legacy saves, sanitizes the new fields, and rejects a locked choice', () => {
    expect(sanitizeMeta({ shards: 23 })).toMatchObject({
      difficulty: 'beginner', ddaSteps: { easy: 0, beginner: 0, normal: 0, hard: 0, demon: 0 }, clearedTiers: [], shards: 23,
    });
    const raw = { difficulty: 'hard', clearedTiers: ['normal', 'normal', 7, 'foo', 'easy'],
      ddaSteps: { easy: -20, beginner: 1.9, normal: Infinity, hard: 12, demon: '2', foo: 1 } };
    expect(sanitizeMeta(raw)).toMatchObject({
      difficulty: 'hard', clearedTiers: ['normal', 'easy'], ddaSteps: { easy: -2, beginner: 1, normal: 0, hard: 2, demon: 0 },
    });
    expect(sanitizeMeta({ difficulty: 'demon', clearedTiers: ['normal'], ddaSteps: true }).difficulty).toBe('beginner');
    expect(sanitizeMeta({ difficulty: '__proto__', clearedTiers: 1 }).difficulty).toBe('beginner');
    expect(sanitizeMeta({ difficulty: 'demon', clearedTiers: ['normal', 'hard'] }).difficulty).toBe('demon');
    expect(clampDdaStep(-0.2)).toBe(0);
  });

  it('requires the specific prior tier win', () => {
    expect(TIER_IDS.filter((tier) => isTierUnlocked(tier, []))).toEqual(['easy', 'beginner', 'normal']);
    expect(isTierUnlocked('hard', ['normal'])).toBe(true);
    expect(isTierUnlocked('hard', ['demon'])).toBe(false);
    expect(isTierUnlocked('demon', ['normal'])).toBe(false);
    expect(isTierUnlocked('demon', ['hard'])).toBe(true);
  });

  it('handles qualifying wins and losses, aborted runs, and bounds across a streak', () => {
    const loss: DdaOutcome = { reason: 'timeUp', activeSeconds: 15, kills: 23, quota: 92, reachedBoss: false, hpRatio: 0.8 };
    expect(nextDdaStep(0, { ...loss, activeSeconds: 14 })).toBe(0);
    expect(nextDdaStep(0, { ...loss, kills: 22 })).toBe(0);
    expect(nextDdaStep(0, { ...loss, kills: 22, reachedBoss: true })).toBe(-1);
    expect(nextDdaStep(0, { ...loss, reason: 'quit' })).toBe(0);
    expect(nextDdaStep(0, { ...loss, reason: 'restart' })).toBe(0);
    const win = { ...loss, reason: 'victory' as const, hpRatio: 0.5 };
    expect(nextDdaStep(0, { ...win, hpRatio: 0.49 })).toBe(0);
    let step = 0;
    expect([loss, loss, loss, win, win, win, win, win].map((outcome) => {
      step = nextDdaStep(step, outcome);
      return step;
    })).toEqual([-1, -2, -2, -1, 0, 1, 2, 2]);
    expect(ddaMultipliers(2)).toEqual({ atk: 1.12, wave: 1.1, cooldown: 0.92 });
    expect(ddaMultipliers(-2)).toEqual({ atk: 0.88, wave: 0.9, cooldown: 1.08 });
  });

  it('layers tier mercy and run DDA on the existing boss pressure', () => {
    const inputs = { sinceReflect: 20, timeLeft: 40, hpRatio: 0.5 };
    expect(bossDifficulty(inputs, 'easy').cooldownMult).toBeCloseTo(0.75 * 1.35);
    expect(bossDifficulty(inputs, 'easy').meleeDamageMult).toBeCloseTo(1.35 * 0.8);
    expect(bossDifficulty(inputs, 'beginner').cooldownMult).toBe(0.75);
    const low = { ...inputs, hpRatio: 0.35, timeLeft: 68 };
    expect(bossDifficulty(low, 'normal', -2).cooldownMult).toBeCloseTo(0.75 * 0.86 * 1.35 * 1.08);
    expect(bossDifficulty(low, 'hard').meleeDamageMult).toBeCloseTo(1.35 * 0.9);
    expect(bossDifficulty(low, 'hard', 2).cooldownMult).toBeCloseTo(0.75 * 0.86 * 0.92);
    expect(bossDifficulty(low, 'demon')).toMatchObject({ armorMult: 0, meleeDamageMult: 1.35, fireballSpeedMult: 1.2 });
  });

  it.each(TIER_IDS)('enforces stagger sources and blessing ranks on %s', (tier) => {
    const required = tier === 'hard' || tier === 'demon';
    expect(TIERS[tier].parryRequired).toBe(required);
    expect((['cleave', 'dash', 'lightning'] as const).map((hit) => bossStaggerGain(tier, hit, 3)))
      .toEqual(required ? [0, 0, 0] : [2, 3, 2]);
    expect([0, 1, 2, 3].map((rank) => bossStaggerGain(tier, 'reflected-fireball', rank))).toEqual([50, 68, 78, 88]);
  });

  it('stops Hard chip at both lines and consumes a separate stagger for each crossing', () => {
    const pristine = createBossState(1, 'hard');
    const hit = (boss: typeof pristine, damage = 100_000) => applyBossDamage(boss, damage, 'cleave', 0, 'hard');
    const reflect = (boss: typeof pristine) => applyBossDamage(boss, 100, 'reflected-fireball', 0, 'hard');
    const sealed = hit(pristine);
    expect(pristine.hp).toBe(1440);
    expect(sealed).toMatchObject({ boss: { hp: 951 }, armorBlocked: true, defeated: false });
    expect(hit(sealed.boss)).toMatchObject({ damage: 0, armorBlocked: true });
    const opened = reflect(reflect(sealed.boss).boss);
    expect(opened).toMatchObject({ newlyStaggered: true, damage: 0 });
    const crossing = hit(opened.boss);
    expect(crossing.boss).toMatchObject({ hp: 519, nextLockLine: 1, lockArmed: false });
    const sealedAgain = hit({ ...crossing.boss, staggerTimer: 0 });
    expect(sealedAgain).toMatchObject({ boss: { hp: 476 }, armorBlocked: true });
    const next = reflect(reflect(sealedAgain.boss).boss);
    expect(hit(next.boss).boss).toMatchObject({ hp: 44, nextLockLine: 2 });
    expect(hit({ ...hit(next.boss).boss, staggerTimer: 0 }).defeated).toBe(true);
  });

  it('makes Demon immune outside the break but still tracks reflected hits', () => {
    const fresh = createBossState(1, 'demon');
    expect(applyBossDamage(fresh, 10000, 'dash', 0, 'demon')).toMatchObject({ damage: 0, boss: { stagger: 0 } });
    const first = applyBossDamage(fresh, 100, 'reflected-fireball', 0, 'demon');
    const second = applyBossDamage(first.boss, 100, 'reflected-fireball', 0, 'demon');
    expect(second).toMatchObject({ damage: 0, newlyStaggered: true, boss: { staggerTimer: 3 } });
    expect(applyBossDamage(second.boss, 10000, 'dash', 0, 'demon').damage).toBe(Math.floor(fresh.maxHp * 0.3));
  });

  it('requires a fan after 3.5 seconds of unstaggered time', () => {
    const elapsed = stepFanTimer(0, 3.49, false);
    expect(stepFanTimer(elapsed, 3, true)).toBe(elapsed);
    expect(fanIsDue(elapsed)).toBe(false);
    expect(fanIsDue(stepFanTimer(elapsed, 0.02, false))).toBe(true);
    expect(fanIsDue(0)).toBe(false);
    expect(fanChargeIsDue(2.74)).toBe(false);
    expect(fanChargeIsDue(2.75)).toBe(true);
  });

  it('pays fractional win time and applies tier after loop and greed independently of DDA', () => {
    const save = { ...defaultMeta(), difficulty: 'hard' as const, selectedLoop: 2 };
    save.upgrades.greed = 1;
    const run = createRunState(save);
    run.stats.kills = 125;
    run.level = 4;
    run.timeLeft = 5;
    expect(calculateRunShards(run, save, true)).toBe(Math.round((119 * 0.75 + 20 + 15 + 2.5) * 1.2 * 1.4 * 1.4));
    const loss = Math.round((119 * 0.75 + 20) * 1.2 * 1.4 * 1.4);
    expect(calculateRunShards({ ...run, step: 2 }, save, false)).toBe(loss);
    expect(calculateRunShards({ ...run, step: -2 }, save, false)).toBe(loss);
  });

  it.each([
    ['easy', 25, 100, 6, 0.8, 48, 100, 14, 13],
    ['beginner', 25, 100, 6, 1, 48, 100, 18, 16],
    ['normal', 0, 50, 15, 2.5, 20, 60, 45, 40],
    ['hard', 0, 30, 20, 2, 20, 36, 36, 32],
    ['demon', 0, 20, 25, 2.5, 20, 24, 45, 40],
  ] as const)('applies %s recovery and rounded pad prices', (
    tier, levelUpHealPct, fountainHealPct, fountainCooldown, padCostMult, levelHp, fountainGain, forgeCost, anvilCost,
  ) => {
    expect(TIERS[tier]).toMatchObject({ levelUpHealPct, fountainHealPct, fountainCooldown, padCostMult });
    const save = { ...defaultMeta(), difficulty: tier };
    const run = createRunState(save);
    run.hp = 20;
    grantXpAndGold(run, save, run.xpNext, 0);
    expect(run).toMatchObject({ level: 2, maxHp: 112, hp: levelHp });

    expect(fountainRecovery({ tier, hp: 20, maxHp: 120 })).toEqual({
      healed: fountainGain, cooldown: fountainCooldown, fullHeal: fountainHealPct === 100,
    });
    expect(fountainRecovery({ tier, hp: 117, maxHp: 120 }).healed).toBe(3);

    expect(padUpgradeCost('forge', 0, tier)).toBe(forgeCost);
    expect(padUpgradeCost('anvil', 0, tier)).toBe(anvilCost);
    expect(padUpgradeCost('forge', 4, tier)).toBeNull();
    run.gold = forgeCost - 1;
    expect(applyPadUpgrade(run, save, 'forge').ok).toBe(false);
    expect(run).toMatchObject({ gold: forgeCost - 1, weaponTier: 0 });
    run.gold = forgeCost + anvilCost;
    expect(applyPadUpgrade(run, save, 'forge')).toEqual({ ok: true, gain: 5 });
    expect(applyPadUpgrade(run, save, 'anvil')).toEqual({ ok: true, gain: 22 });
    expect(run).toMatchObject({ gold: 0, weaponTier: 1, armorTier: 1, maxHp: 134, hp: levelHp + 22 });
  });

  it.each([
    ['easy', 1, 6, 5],
    ['beginner', 1, 6, 5],
    ['normal', 0.09, 1, 0],
    ['hard', 0.075, 0, 0],
    ['demon', 0.065, 0, 0],
  ] as const)('scales and rounds %s vampiric kill and crit healing', (tier, multiplier, killHeal, critHeal) => {
    expect(TIERS[tier].vampiricMult).toBe(multiplier);
    expect(vampiricHealAmount(100, 6, tier)).toBe(killHeal);
    expect(vampiricHealAmount(100, 5, tier)).toBe(critHeal);
    expect(vampiricHealAmount(100, -1, tier)).toBe(0);
  });

  it.each([
    ['easy', 0.6, 0.6],
    ['beginner', 1, 1],
    ['normal', 1, 1.7],
    ['hard', 1, 1.9],
    ['demon', 1, 2.4],
  ] as const)('caps %s minion attack before 10 active seconds', (tier, openingMultiplier, laterMultiplier) => {
    expect(minionAttackMultiplier(tier, 0)).toBe(openingMultiplier);
    expect(minionAttackMultiplier(tier, 9.999)).toBe(openingMultiplier);
    expect(minionAttackMultiplier(tier, 10)).toBe(laterMultiplier);
  });

  it('applies DDA on top of the grace cap and leaves boss combat stats independent of grace', () => {
    expect(combatStatsForLoop('knight', 1, 'demon', 2, 9.999)).toEqual({ atk: 18, maxHp: 140 });
    expect(combatStatsForLoop('knight', 1, 'demon', -2, 9.999)).toEqual({ atk: 14, maxHp: 140 });
    expect(combatStatsForLoop('knight', 1, 'demon', 2, 10)).toEqual({ atk: 43, maxHp: 140 });
    expect(combatStatsForLoop('boss', 1, 'demon', 2, 0)).toEqual(combatStatsForLoop('boss', 1, 'demon', 2, 10));
  });

  it('only shows the affordability hint once per Normal+ run', () => {
    const run = createRunState(defaultMeta());
    expect(shouldShowForgeHint({ ...run, gold: 20 }, false)).toBe(false);
    expect(shouldShowForgeHint({ ...run, tier: 'normal', gold: 39 }, false)).toBe(false);
    expect(shouldShowForgeHint({ ...run, tier: 'normal', gold: 40 }, false)).toBe(true);
    expect(shouldShowForgeHint({ ...run, tier: 'hard', gold: 40 }, true)).toBe(false);
    expect(shouldShowForgeHint({ ...run, tier: 'demon', gold: 500, armorTier: 4, weaponTier: 4 }, false)).toBe(false);
  });
});
