import { describe, expect, it } from 'vitest';
import { diagnoseDefeat } from './balance.ts';
import { CHAPTERS, formatChapterTitle, getBossRushStage, getChapterForLoop, getCycleForLoop, getLoopForCycleCell, resolveObstacleCollision } from './chapters.ts';
import { ARMOR_CATALOG, MAX_POLISH_LV, WEAPON_CATALOG } from './gear.ts';
import { computeCrystalReward, defaultMeta, type MetaSave } from './meta.ts';
import { bossFireballDamage, createHeroStats, grantXp, makeEnemy, resolveBossDashHit, resolveBumpClash } from './systems.ts';

function simulateBossFight(meta: MetaSave, loop: number, targetLevel: number, polishLv: number) {
  const hero = createHeroStats(meta);
  while (hero.level < targetLevel) {
    grantXp(hero, hero.xpToNext);
  }
  hero.hp = hero.maxHp;
  hero.weaponPolishLv = polishLv;
  hero.armorPolishLv = polishLv;

  const boss = makeEnemy('demonLord', loop);
  let bossHp = boss.hp;
  let hits = 0;
  let survived = true;
  while (bossHp > 0 && hits < 25) {
    const res = resolveBossDashHit(hero, bossHp, boss, true, hits, () => 0.99);
    bossHp = res.remainingBossHp;
    hero.hp = Math.max(0, hero.hp - res.dmgToHero);
    hits += 1;
    if (!res.heroSurvived) {
      survived = false;
      break;
    }
  }
  return { defeated: bossHp <= 0, survived, hits, hpLeft: hero.hp, bossHp: boss.hp };
}

describe('chrono-rush 3 chapters (Loop 1..15) balance & structure', () => {
  const weapons = WEAPON_CATALOG.map((w) => w.id);
  const armors = ARMOR_CATALOG.map((a) => a.id);

  it('interleaves all 5 distinct worlds across Loops 1..25 (1/6/11/16/21 = Ch.1, 2/7/12/17/22 = Ch.2...) and uses True Mode on cycle 2+', () => {
    // Loops 1..5 showcase all 5 distinct worlds & bosses immediately (Evo I)
    expect(getChapterForLoop(1)).toMatchObject({ chapter: { id: 'chrono-quest' }, roman: 'I', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(2)).toMatchObject({ chapter: { id: 'frost-chronicle' }, roman: 'I', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(3)).toMatchObject({ chapter: { id: 'inferno-saga' }, roman: 'I', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(4)).toMatchObject({ chapter: { id: 'cyber-neon' }, roman: 'I', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(5)).toMatchObject({ chapter: { id: 'celestial-fall' }, roman: 'I', isTrueMode: false, isFinale: false });
    // Every +5 loops escalates the same world/boss to Evo II..V
    expect(getChapterForLoop(6)).toMatchObject({ chapter: { id: 'chrono-quest' }, roman: 'II', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(7)).toMatchObject({ chapter: { id: 'frost-chronicle' }, roman: 'II', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(11)).toMatchObject({ chapter: { id: 'chrono-quest' }, roman: 'III', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(16)).toMatchObject({ chapter: { id: 'chrono-quest' }, roman: 'IV', isTrueMode: false, isFinale: false });
    expect(getChapterForLoop(21)).toMatchObject({ chapter: { id: 'chrono-quest' }, roman: 'V', isTrueMode: false, isFinale: true });
    expect(getChapterForLoop(22)).toMatchObject({ chapter: { id: 'frost-chronicle' }, roman: 'V', isTrueMode: false, isFinale: true });
    expect(getChapterForLoop(25)).toMatchObject({ chapter: { id: 'celestial-fall' }, roman: 'V', isTrueMode: false, isFinale: true });
    // Cycle 2+ (Hard / True Mode) prefixes chapter with "真・" / "TRUE " and resets Roman numerals to I..V!
    expect(getChapterForLoop(26)).toMatchObject({ chapter: { id: 'chrono-quest' }, chapterNumber: 6, roman: 'I', isTrueMode: true, isFinale: false });
    expect(getChapterForLoop(27)).toMatchObject({ chapter: { id: 'frost-chronicle' }, chapterNumber: 7, roman: 'I', isTrueMode: true, isFinale: false });
    expect(getChapterForLoop(46)).toMatchObject({ chapter: { id: 'chrono-quest' }, chapterNumber: 6, roman: 'V', isTrueMode: true, isFinale: true });
    expect(getChapterForLoop(50)).toMatchObject({ chapter: { id: 'celestial-fall' }, chapterNumber: 10, roman: 'V', isTrueMode: true, isFinale: true });
    expect(getChapterForLoop(51)).toMatchObject({ chapter: { id: 'chrono-quest' }, chapterNumber: 11, roman: 'I', isTrueMode: true, isFinale: false });
    expect(formatChapterTitle('時光勇者傳', false, '真・')).toBe('時光勇者傳');
    expect(formatChapterTitle('時光勇者傳', true, '真・')).toBe('真・時光勇者傳');

    // CH.5 (Celestial Fall) upper risk path is genuinely packed with high-XP mobs
    const ch5 = CHAPTERS.find((c) => c.id === 'celestial-fall')!;
    const upperRiskMobs = ch5.enemySpawns.filter((s) => s.y < 260);
    expect(upperRiskMobs.length).toBeGreaterThanOrEqual(6);

    // Boss Rush cycles through all 5 bosses and escalates Evo tier every 5 waves
    expect(getBossRushStage(1)).toMatchObject({ chapter: { bossKind: 'demon' }, episodeIndex: 1, isFinale: false });
    expect(getBossRushStage(5)).toMatchObject({ chapter: { bossKind: 'voidSeraph' }, episodeIndex: 1, isFinale: true });
    expect(getBossRushStage(6)).toMatchObject({ chapter: { bossKind: 'demon' }, episodeIndex: 2, isTrueMode: true });

    // Camp cycle paging helpers map seamlessly between loop numbers and (cycle, chapterOffset, ep) cells
    expect(getCycleForLoop(1)).toBe(0);
    expect(getCycleForLoop(25)).toBe(0);
    expect(getCycleForLoop(26)).toBe(1);
    expect(getCycleForLoop(50)).toBe(1);
    expect(getCycleForLoop(51)).toBe(2);
    expect(getLoopForCycleCell(0, 0, 1)).toBe(1);
    expect(getLoopForCycleCell(0, 0, 2)).toBe(6);
    expect(getLoopForCycleCell(0, 1, 1)).toBe(2);
    expect(getLoopForCycleCell(0, 1, 2)).toBe(7);
    expect(getLoopForCycleCell(0, 4, 5)).toBe(25);
    expect(getLoopForCycleCell(1, 0, 1)).toBe(26);
    expect(getLoopForCycleCell(1, 4, 5)).toBe(50);
    expect(getLoopForCycleCell(2, 0, 1)).toBe(51);
  });

  it('pushes hero cleanly outside solid obstacles and canyon barriers', () => {
    const out = resolveObstacleCollision(110, 100, 18, [{ x: 100, y: 100, kind: 'tree-green', radius: 26 }]);
    expect(Math.hypot(out.x - 100, out.y - 100)).toBeGreaterThanOrEqual(43.9);

    const canyon = resolveObstacleCollision(650, 420, 18, [], [{ x: 560, y: 410, w: 800, h: 140, style: 'glacierCanyon' }]);
    expect(canyon.y).toBeLessThanOrEqual(410 - 18);
  });

  it('keeps Loop 1..15 cleanly beatable without unfair one-shots as player progresses', () => {
    for (let loop = 1; loop <= 15; loop++) {
      const tierIdx = Math.min(weapons.length - 1, Math.floor(((loop - 1) * weapons.length) / 15));
      const skinsCount = Math.min(weapons.length, Math.floor((loop * weapons.length) / 15));
      const meta: MetaSave = {
        ...defaultMeta(),
        loop,
        equippedWeapon: weapons[tierIdx],
        equippedArmor: armors[tierIdx],
        equippedShield: loop >= 3 ? 'kite' : null,
        ownedWeapons: weapons.slice(0, tierIdx + 1),
        ownedArmors: armors.slice(0, tierIdx + 1),
        ownedShields: loop >= 3 ? ['buckler', 'kite'] : [],
        unlockedWeaponSkins: weapons.slice(0, skinsCount),
        unlockedArmorSkins: armors.slice(0, skinsCount),
        ranks: {
          atk: Math.min(10, Math.ceil((loop * 10) / 15)),
          def: Math.min(10, Math.ceil((loop * 10) / 15)),
          spd: Math.min(8, Math.ceil((loop * 8) / 15)),
          xp: Math.min(8, Math.ceil((loop * 8) / 15)),
          gold: Math.min(8, Math.ceil((loop * 8) / 15)),
          startLv: Math.min(5, Math.floor((loop * 5) / 15)),
          time: Math.min(5, Math.floor((loop * 5) / 15)),
          crit: Math.min(8, Math.floor((loop * 8) / 15)),
          eva: Math.min(8, Math.floor((loop * 8) / 15)),
        },
      };

      const targetLv = 8 + loop;
      const polishLv = Math.min(MAX_POLISH_LV, 2 + Math.floor(loop / 3));
      const res = simulateBossFight(meta, loop, targetLv, polishLv);
      expect(res.defeated, `Loop ${loop} should be beatable`).toBe(true);
      expect(res.survived, `Loop ${loop} hero should survive boss counter-hits`).toBe(true);
      expect(res.hits, `Loop ${loop} should finish in <= 12 dash-slashes`).toBeLessThanOrEqual(12);
    }
  });

  it('keeps Stages 1..25 smoothly survivable using only stage-unlocked gear at each chapter', () => {
    for (let loop = 1; loop <= 25; loop++) {
      const unlockedWeapons = WEAPON_CATALOG.filter((w) => w.unlockLoop <= loop);
      const unlockedArmors = ARMOR_CATALOG.filter((a) => a.unlockLoop <= loop);
      const w = unlockedWeapons[unlockedWeapons.length - 1];
      const a = unlockedArmors[unlockedArmors.length - 1];
      const meta: MetaSave = {
        ...defaultMeta(),
        loop,
        maxUnlockedLoop: loop,
        equippedWeapon: w.id,
        equippedArmor: a.id,
        equippedShield: loop >= 11 ? 'mirror' : loop >= 6 ? 'kite' : 'buckler',
        ownedWeapons: unlockedWeapons.map((x) => x.id),
        ownedArmors: unlockedArmors.map((x) => x.id),
        ownedShields: loop >= 11 ? ['buckler', 'kite', 'mirror'] : loop >= 6 ? ['buckler', 'kite'] : ['buckler'],
        unlockedWeaponSkins: unlockedWeapons.slice(0, Math.max(0, unlockedWeapons.length - 1)).map((x) => x.id),
        unlockedArmorSkins: unlockedArmors.slice(0, Math.max(0, unlockedArmors.length - 1)).map((x) => x.id),
        ranks: {
          atk: Math.min(10, Math.ceil((loop * 10) / 25)),
          def: Math.min(10, Math.ceil((loop * 10) / 25)),
          spd: Math.min(8, Math.ceil((loop * 8) / 25)),
          xp: Math.min(8, Math.ceil((loop * 8) / 25)),
          gold: Math.min(8, Math.ceil((loop * 8) / 25)),
          startLv: Math.min(5, Math.floor((loop * 5) / 25)),
          time: Math.min(5, Math.floor((loop * 5) / 25)),
          crit: Math.min(8, Math.floor((loop * 8) / 25)),
          eva: Math.min(8, Math.floor((loop * 8) / 25)),
        },
      };
      const targetLv = 6 + loop;
      const polishLv = Math.min(MAX_POLISH_LV, 1 + Math.floor(loop / 4));
      const res = simulateBossFight(meta, loop, targetLv, polishLv);
      expect(res.defeated, `Stage ${loop} with ${w.id}/${a.id} should be beatable`).toBe(true);
      expect(res.survived, `Stage ${loop} with ${w.id}/${a.id} should not get burst down`).toBe(true);
    }
  });

  it('keeps Loop 5 overworld mobs one-shottable with early-mid gear and Dash-Slash', () => {
    const meta5: MetaSave = {
      ...defaultMeta(),
      loop: 5,
      equippedWeapon: 'crimson',
      ownedWeapons: ['wood', 'iron', 'crimson'],
      ranks: { ...defaultMeta().ranks, atk: 2 },
    };
    const hero = createHeroStats(meta5);
    const slime5 = makeEnemy('slime', 5);
    const goblin5 = makeEnemy('goblin', 5);

    // At LV 1 with Sunfire Claymore, Zone-1 Slimes are cleanly one-shot without even dashing
    expect(resolveBumpClash(hero, slime5.hp, slime5, () => 0.99, false).oneShot).toBe(true);
    // After 1 village weapon polish + 2 levels, Dash-Slash cleanly one-shots Zone-2 Rich Slimes!
    hero.weaponPolishLv = 1;
    grantXp(hero, hero.xpToNext * 2);
    expect(resolveBumpClash(hero, goblin5.hp, goblin5, () => 0.99, true).oneShot).toBe(true);
  });

  it('keeps Loops 1..5 friendly for new players (Loop 1 fresh, Loop 2 <LV10 + LV3 polish, 3-zone Slime rewards)', () => {
    // Loop 1: brand-new player (LV 5, starter Oak Blade, 2 Sharpen ranks, 0 camp upgrades) beats Boss 1!
    const loop1Res = simulateBossFight(defaultMeta(), 1, 5, 2);
    expect(loop1Res.defeated).toBe(true);
    expect(loop1Res.survived).toBe(true);

    // Loop 2: player under LV 10 (LV 8) with LV 3 weapon polish beats Boss 2!
    const loop2Res = simulateBossFight({ ...defaultMeta(), loop: 2 }, 2, 8, 3);
    expect(loop2Res.defeated).toBe(true);
    expect(loop2Res.survived).toBe(true);

    // Loops 1..5: all 3 zones stay Slime-easy while XP ramp up closer to the castle
    const z1 = makeEnemy('slime', 3);
    const z2 = makeEnemy('goblin', 3);
    const z3 = makeEnemy('skeleton', 3);
    expect(z2.hp).toBeLessThan(z1.hp * 2);
    expect(z3.hp).toBeLessThan(z1.hp * 2.2);
    expect(z2.xp).toBeGreaterThan(z1.xp * 2);
    expect(z3.xp).toBeGreaterThan(z2.xp * 2);
  });

  it('keeps Loop 25 and Loop 50 genuinely dangerous yet fairly beatable for a maxed-out endgame hero', () => {
    const maxedMeta: MetaSave = {
      ...defaultMeta(),
      loop: 50,
      maxUnlockedLoop: 50,
      equippedWeapon: 'excalibur',
      equippedArmor: 'aegis',
      equippedShield: 'aegisShield',
      ownedWeapons: weapons,
      ownedArmors: armors,
      ownedShields: ['buckler', 'kite', 'mirror', 'aegisShield'],
      unlockedWeaponSkins: weapons,
      unlockedArmorSkins: armors,
      activeBoosts: ['slayerOil'],
      ranks: { atk: 10, def: 10, spd: 8, xp: 8, gold: 8, startLv: 5, time: 5, crit: 8, eva: 8 },
    };
    const hero25 = createHeroStats(maxedMeta);
    hero25.weaponPolishLv = MAX_POLISH_LV;
    hero25.armorPolishLv = MAX_POLISH_LV;

    const boss25 = makeEnemy('demonLord', 25);
    const boss50 = makeEnemy('demonLord', 50);
    // Boss ATK ramps smoothly across Stages 1..25 without a sudden cliff at Stage 6
    const boss5 = makeEnemy('demonLord', 5);
    const boss6 = makeEnemy('demonLord', 6);
    expect(boss6.atk).toBeGreaterThan(boss5.atk);
    expect(boss6.atk).toBeLessThan(boss5.atk * 1.35);
    // Boss fireballs still deal meaningful piercing damage at Loop 25 and Loop 50!
    expect(bossFireballDamage(hero25, boss25)).toBeGreaterThanOrEqual(65);
    expect(bossFireballDamage(hero25, boss50)).toBeGreaterThanOrEqual(95);
    // Loop 50 Boss HP is substantial yet genuinely beatable by a maxed hero!
    expect(boss50.hp).toBeGreaterThan(boss25.hp * 1.5);
    for (const stage of [25, 50]) {
      const fight = simulateBossFight(maxedMeta, stage, 24, MAX_POLISH_LV);
      expect(fight, `Stage ${stage}`).toMatchObject({ defeated: true, survived: true });
      expect(fight.hits, `Stage ${stage}`).toBeGreaterThanOrEqual(8);
    }
  });

  it('keeps comparable clear rewards within 25% of v1.1 with the old talent ranks', () => {
    for (const [loop, level, kills, timeLeft, rank] of [[1, 6, 10, 13, 0], [5, 9, 7, 10, 0], [10, 11, 5, 10, 2], [25, 7, 2, 14, 5], [50, 9, 2, 20, 8]]) {
      const legacy = Math.round((level * 0.5 + kills * 0.3 + 15 + Math.round(Math.sqrt(loop) * 8)) * (1 + rank * 0.12));
      const current = computeCrystalReward({ level, kills, loop, timeLeft, bossSlain: true, bossHpRatio: 0 });
      expect(current / legacy).toBeGreaterThanOrEqual(0.75);
      expect(current / legacy).toBeLessThanOrEqual(1.25);
    }
  });

  it('provides specific actionable coaching hints on defeat or timeout', () => {
    expect(
      diagnoseDefeat({
        reason: 'defeated',
        bossHpRatio: 0.4,
        weaponPolishLv: 4,
        armorPolishLv: 4,
        ownedWeaponsCount: 3,
        ownedArmorsCount: 1,
        unlockedSkinsCount: 2,
        atkRank: 5,
        defRank: 2,
        spdRank: 2,
        timeRank: 1,
      }),
    ).toBe('tip.buyArmor');

    const firstLoss = {
      reason: 'defeated' as const, bossHpRatio: 0.4, weaponPolishLv: 3, armorPolishLv: 1, ownedWeaponsCount: 1,
      ownedArmorsCount: 1, unlockedSkinsCount: 0, atkRank: 0, defRank: 0, spdRank: 0, timeRank: 0,
    };
    expect(diagnoseDefeat(firstLoss)).toBe('tip.fortify');
    expect(diagnoseDefeat({ ...firstLoss, weaponPolishLv: 1 })).toBe('tip.polishGear');

    expect(
      diagnoseDefeat({
        reason: 'victory',
        bossHpRatio: 0,
        weaponPolishLv: 5,
        armorPolishLv: 5,
        ownedWeaponsCount: 7,
        ownedArmorsCount: 7,
        unlockedSkinsCount: 14,
        atkRank: 10,
        defRank: 10,
        spdRank: 8,
        timeRank: 5,
      }),
    ).toBeNull();
  });
});
