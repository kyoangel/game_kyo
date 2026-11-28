import { describe, expect, it } from 'vitest';
import {
  ARMOR_CATALOG,
  armorAscendCost,
  effectiveArmorStats,
  effectiveShieldStats,
  effectiveWeaponStats,
  ENDGAME_ARMOR_COST,
  ENDGAME_SHIELD_COST,
  ENDGAME_WEAPON_COST,
  MAX_POLISH_LV,
  SHIELD_CATALOG,
  shieldAscendCost,
  WEAPON_CATALOG,
  weaponAscendCost,
} from './gear.ts';
import {
  activeHeroCharacter,
  activeMasterSkin,
  activeShieldFor,
  ascendArmor,
  ascendShield,
  ascendWeapon,
  buyOrEquipArmor,
  buyOrEquipShield,
  buyOrEquipWeapon,
  buyUpgrade,
  computeCrystalReward,
  computeScore,
  defaultMeta,
  isArmorUnlocked,
  isBossRushUnlocked,
  isGoddessHeroUnlocked,
  isMasterSkinUnlocked,
  isPrinceHeroUnlocked,
  isShieldUnlocked,
  isWeaponUnlocked,
  markGoddessIntroSeen,
  rebuyLastBoosts,
  recordBossRushClear,
  recordStageClear,
  resolveHeroAppearance,
  sanitizeMeta,
  selectArmorSkin,
  selectHeroCharacter,
  selectStageLoop,
  selectWeaponSkin,
  shouldShowGoddessUnlockPopup,
  toggleAutoRebuyBoosts,
  toggleMasterSkin,
  togglePreRunBoost,
  unlockArmorSkin,
  unlockWeaponSkin,
  UPGRADES,
  upgradeCost,
  type MetaSave,
} from './meta.ts';
import {
  applyPrinceKillGrowth,
  bossBonusDamageMult,
  buyBattleElixir,
  buyInnHeal,
  canEasilyBeatBoss,
  createHeroStats,
  grantRewards,
  makeBossRushEnemy,
  makeEnemy,
  polishArmor,
  polishWeapon,
  prepareBossRushHero,
  resolveBossDashHit,
  resolveBumpClash,
  totalAtk,
  totalDef,
} from './systems.ts';

describe('chrono-rush meta progression, gear & skins', () => {
  it('sanitizes corrupt save data safely', () => {
    const clean = sanitizeMeta({ crystals: -50, loop: 0, ranks: { atk: 99, spd: 'bad' }, equippedWeapon: 'invalid' });
    expect(clean.crystals).toBe(0);
    expect(clean.loop).toBe(1);
    expect(clean.ranks.atk).toBe(10);
    expect(clean.ranks.spd).toBe(0);
    expect(clean.equippedWeapon).toBe('wood');
    expect(clean.equippedArmor).toBe('tunic');
  });

  it('buys upgrades when crystals are sufficient and rejects when broke', () => {
    const spec = UPGRADES[0];
    const cost = upgradeCost(spec, 0);
    const poor = defaultMeta();
    expect(buyUpgrade(poor, 'atk')).toBeNull();

    const rich = { ...poor, crystals: cost + 5 };
    const next = buyUpgrade(rich, 'atk');
    expect(next).not.toBeNull();
    expect(next!.ranks.atk).toBe(1);
    expect(next!.crystals).toBe(5);
  });

  it('unlocks and equips gear in camp, and transmogs skins only after unlocking', () => {
    let meta = { ...defaultMeta(), crystals: 100 };
    // Before skin unlock: looks match equipped gear
    expect(resolveHeroAppearance(meta)).toEqual({ weaponLook: 'wood', armorLook: 'tunic', shieldLook: null });
    // Cannot select locked skin
    expect(selectWeaponSkin(meta, 'wood')).toBeNull();

    // Buy & equip iron sword and leather armor
    meta = buyOrEquipWeapon(meta, 'iron')!;
    meta = buyOrEquipArmor(meta, 'leather')!;
    expect(meta.equippedWeapon).toBe('iron');
    expect(meta.equippedArmor).toBe('leather');
    expect(resolveHeroAppearance(meta)).toEqual({ weaponLook: 'iron', armorLook: 'leather', shieldLook: null });

    // Unlock wood & tunic skins via LV MAX polish, then transmog onto iron/leather!
    meta = unlockWeaponSkin(meta, 'wood').meta;
    meta = unlockArmorSkin(meta, 'tunic').meta;
    meta = selectWeaponSkin(meta, 'wood')!;
    meta = selectArmorSkin(meta, 'tunic')!;
    expect(resolveHeroAppearance(meta)).toEqual({ weaponLook: 'wood', armorLook: 'tunic', shieldLook: null });
  });

  it('activates shields only with 1-handed weapons and locks them with 2-handed weapons', () => {
    let meta = { ...defaultMeta(), crystals: 300, maxUnlockedLoop: 6 };
    meta = buyOrEquipShield(meta, 'buckler')!;
    expect(activeShieldFor(meta)).toBe('buckler');
    const hero1H = createHeroStats(meta);
    expect(hero1H.shieldId).toBe('buckler');

    // Switch to 2H Sunfire Claymore -> shield becomes inactive!
    meta = buyOrEquipWeapon(meta, 'crimson')!;
    expect(activeShieldFor(meta)).toBeNull();
    const hero2H = createHeroStats(meta);
    expect(hero2H.shieldId).toBeNull();
    expect(hero2H.critChance).toBeGreaterThan(hero1H.critChance);
  });

  it('stage-gates armory purchases: first 2 gear in Stages 1-5, then +1 tier every 5 stages', () => {
    const rich = { ...defaultMeta(), crystals: 9999, maxUnlockedLoop: 5 };
    // Stages 1-5: wood & iron weapons, tunic & leather armors, buckler shield are unlocked
    expect(isWeaponUnlocked(rich, 'iron')).toBe(true);
    expect(isArmorUnlocked(rich, 'leather')).toBe(true);
    expect(isShieldUnlocked(rich, 'buckler')).toBe(true);
    expect(buyOrEquipWeapon(rich, 'iron')).not.toBeNull();
    expect(buyOrEquipArmor(rich, 'leather')).not.toBeNull();
    expect(buyOrEquipShield(rich, 'buckler')).not.toBeNull();

    // Crimson / Steel / Kite are locked until Stage 6 (after clearing Stage 5)
    expect(isWeaponUnlocked(rich, 'crimson')).toBe(false);
    expect(isArmorUnlocked(rich, 'steel')).toBe(false);
    expect(isShieldUnlocked(rich, 'kite')).toBe(false);
    expect(buyOrEquipWeapon(rich, 'crimson')).toBeNull();
    expect(buyOrEquipArmor(rich, 'steel')).toBeNull();
    expect(buyOrEquipShield(rich, 'kite')).toBeNull();

    // Every 5 stages unlocks the next chapter's gear tier
    const ch2 = { ...rich, maxUnlockedLoop: 6 };
    expect(buyOrEquipWeapon(ch2, 'crimson')).not.toBeNull();
    expect(buyOrEquipArmor(ch2, 'steel')).not.toBeNull();
    expect(buyOrEquipShield(ch2, 'kite')).not.toBeNull();
    expect(buyOrEquipWeapon(ch2, 'frost')).toBeNull();

    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 11 }, 'frost')).toBe(true);
    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 11 }, 'thunder')).toBe(false);
    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 16 }, 'thunder')).toBe(true);
    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 21 }, 'void')).toBe(true);
    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 25 }, 'excalibur')).toBe(false);
    expect(isWeaponUnlocked({ ...rich, maxUnlockedLoop: 26 }, 'excalibur')).toBe(true);
    expect(isArmorUnlocked({ ...rich, maxUnlockedLoop: 26 }, 'aegis')).toBe(true);
    expect(isShieldUnlocked({ ...rich, maxUnlockedLoop: 26 }, 'aegisShield')).toBe(true);

    // Already-owned gear from an older save remains equippable even if maxUnlockedLoop < unlockLoop
    const legacy = { ...defaultMeta(), ownedWeapons: ['wood', 'excalibur'] as MetaSave['ownedWeapons'], maxUnlockedLoop: 1 };
    expect(buyOrEquipWeapon(legacy, 'excalibur')?.equippedWeapon).toBe('excalibur');
  });

  it('toggles pre-run boosts only after Hard Mode (Loop 26) and records S/A/B medals without losing frontier progress', () => {
    let meta = { ...defaultMeta(), crystals: 200 };
    // Locked before Loop 26
    expect(togglePreRunBoost(meta, 'chronoDust')).toBeNull();
    expect(isGoddessHeroUnlocked(meta)).toBe(false);
    expect(selectHeroCharacter(meta, 'goddess')).toBeNull();
    expect(activeHeroCharacter(meta)).toBe('hero');

    // Unlocked at Loop 26 (Hard Mode + Fallen Goddess playable heroine!)
    meta = { ...meta, maxUnlockedLoop: 26, loop: 26 };
    expect(isGoddessHeroUnlocked(meta)).toBe(true);
    expect(shouldShowGoddessUnlockPopup(meta)).toBe(true);
    expect(shouldShowGoddessUnlockPopup(markGoddessIntroSeen(meta))).toBe(false);
    const asGoddess = selectHeroCharacter(meta, 'goddess')!;
    expect(activeHeroCharacter(asGoddess)).toBe('goddess');
    const goddessStats = createHeroStats(asGoddess);
    const heroStats = createHeroStats(meta);
    expect(goddessStats.runDurationSec).toBe(heroStats.runDurationSec + 10);
    expect(goddessStats.villagePausesClock).toBe(false);
    expect(heroStats.villagePausesClock).toBe(true);
    expect(activeHeroCharacter(selectHeroCharacter(asGoddess, 'hero')!)).toBe('hero');
    meta = togglePreRunBoost(meta, 'chronoDust')!;
    expect(meta.crystals).toBe(150);
    // Toggle OFF refunds full 50 crystals!
    meta = togglePreRunBoost(meta, 'chronoDust')!;
    expect(meta.crystals).toBe(200);
    expect(meta.activeBoosts).toEqual([]);

    meta = togglePreRunBoost(meta, 'chronoDust')!;
    meta = togglePreRunBoost(meta, 'slayerOil')!;
    const hero = createHeroStats(meta);
    expect(hero.runDurationSec).toBe(38);
    expect(hero.shrineBossBonus).toBeCloseTo(0.35, 5);

    // Clear Loop 1 with 14s left -> S medal, unlocks Loop 2
    let fresh = defaultMeta();
    fresh = recordStageClear(fresh, 1, 14.2);
    expect(fresh.maxUnlockedLoop).toBe(2);
    expect(fresh.loop).toBe(2);
    expect(fresh.stageRecords['1']).toEqual({ medal: 'S', bestTimeLeft: 14.2 });

    // Select Loop 1 to replay and clear with worse time -> keeps S medal and maxUnlockedLoop=2
    fresh = selectStageLoop(fresh, 1)!;
    expect(fresh.loop).toBe(1);
    fresh = recordStageClear(fresh, 1, 4.0);
    expect(fresh.maxUnlockedLoop).toBe(2);
    expect(fresh.stageRecords['1'].medal).toBe('S');
    expect(fresh.stageRecords['1'].bestTimeLeft).toBe(14.2);
  });

  it('scales crystal rewards with greed charm and boss clear', () => {
    const base = computeCrystalReward({ level: 5, kills: 10, bossHpRatio: 0, bossSlain: true, loop: 1 }, defaultMeta().ranks);
    const boosted = computeCrystalReward(
      { level: 5, kills: 10, bossHpRatio: 0, bossSlain: true, loop: 1 },
      { ...defaultMeta().ranks, gold: 4 },
    );
    expect(boosted).toBeGreaterThan(base * 1.4);
    expect(computeScore({ level: 5, kills: 10, bossHpRatio: 0, bossSlain: true, loop: 1, timeLeft: 4 })).toBeGreaterThan(2000);
  });
});

describe('chrono-rush bump combat, blacksmith polish & paid inn heal', () => {
  it('one-shots weak slimes with zero damage taken', () => {
    const meta = { ...defaultMeta(), ranks: { ...defaultMeta().ranks, atk: 5 } };
    const hero = createHeroStats(meta);
    const slime = makeEnemy('slime', 1);
    const res = resolveBumpClash(hero, slime.hp, slime);
    expect(res.oneShot).toBe(true);
    expect(res.enemyDefeated).toBe(true);
    expect(res.heroDamageTaken).toBe(0);
  });

  it('levels up hero and increases stats', () => {
    const hero = createHeroStats(defaultMeta());
    const initAtk = hero.atk;
    const { levelsGained } = grantRewards(hero, 50, 30);
    expect(levelsGained).toBeGreaterThanOrEqual(2);
    expect(hero.atk).toBeGreaterThan(initAtk);
    // Traveler Tunic grants +15% Gold -> 30 * 1.15 = 35
    expect(hero.gold).toBe(35);
  });

  it('deals exact hero ATK damage per bump against 0-DEF mobs (no multi-hit instant kill)', () => {
    const meta = { ...defaultMeta(), ranks: { ...defaultMeta().ranks, atk: 7 } }; // 11 + 21 = 32 ATK
    const hero = createHeroStats(meta);
    hero.atk = 33;
    const goblin = { ...makeEnemy('goblin', 1), hp: 68 };
    expect(goblin.def).toBe(0);

    // Non-crit bump: 33 ATK deals exact 33 damage, leaving 35 HP
    const hit1 = resolveBumpClash(hero, goblin.hp, goblin, () => 0.99);
    expect(hit1.oneShot).toBe(false);
    expect(hit1.enemyDefeated).toBe(false);
    expect(hit1.enemyDamageDealt).toBe(33);
    expect(hit1.remainingEnemyHp).toBe(35);

    // Overworld Dash-Slash deals 1.5x damage (33 * 1.5 = 50) and takes 0 contact counter-damage
    const dashHit = resolveBumpClash(hero, goblin.hp, goblin, () => 0.99, true);
    expect(dashHit.enemyDamageDealt).toBe(50);
    expect(dashHit.remainingEnemyHp).toBe(18);
    expect(dashHit.heroDamageTaken).toBe(0);
  });

  it('ascends any owned gear to endgame stats only after all gear in that category is owned', () => {
    for (const w of WEAPON_CATALOG) {
      expect(w.unlockCost + weaponAscendCost(w.id)).toBe(ENDGAME_WEAPON_COST);
    }
    for (const a of ARMOR_CATALOG) {
      expect(a.unlockCost + armorAscendCost(a.id)).toBe(ENDGAME_ARMOR_COST);
    }
    for (const s of SHIELD_CATALOG) {
      expect(s.unlockCost + shieldAscendCost(s.id)).toBe(ENDGAME_SHIELD_COST);
    }

    // Locked before owning all gear in category
    let meta = { ...defaultMeta(), crystals: 3000 };
    expect(ascendWeapon(meta, 'wood')).toBeNull();
    expect(ascendArmor(meta, 'tunic')).toBeNull();

    // Unlocked once all weapons/armors/shields are owned
    meta = {
      ...meta,
      ownedWeapons: WEAPON_CATALOG.map((w) => w.id),
      ownedArmors: ARMOR_CATALOG.map((a) => a.id),
      ownedShields: SHIELD_CATALOG.map((s) => s.id),
    };
    meta = ascendWeapon(meta, 'wood')!;
    expect(meta.crystals).toBe(3000 - ENDGAME_WEAPON_COST);
    expect(effectiveWeaponStats('wood', true)).toEqual(effectiveWeaponStats('excalibur', false));

    meta = ascendArmor(meta, 'tunic')!;
    expect(effectiveArmorStats('tunic', true)).toEqual(effectiveArmorStats('aegis', false));

    meta = ascendShield(meta, 'buckler')!;
    expect(effectiveShieldStats('buckler', true)).toEqual(effectiveShieldStats('aegisShield', false));
  });

  it('polishes weapon and armor up to LV MAX and charges gold for inn heal', () => {
    const hero = createHeroStats(defaultMeta());
    hero.gold = 999;
    let hitMaxW = false;
    for (let i = 0; i < MAX_POLISH_LV; i++) {
      const r = polishWeapon(hero);
      expect(r.ok).toBe(true);
      hitMaxW = r.hitMax;
    }
    expect(hitMaxW).toBe(true);
    expect(polishWeapon(hero).ok).toBe(false);
    expect(totalAtk(hero)).toBeGreaterThan(hero.atk);

    let hitMaxA = false;
    for (let i = 0; i < MAX_POLISH_LV; i++) {
      const r = polishArmor(hero);
      expect(r.ok).toBe(true);
      hitMaxA = r.hitMax;
    }
    expect(hitMaxA).toBe(true);
    expect(totalDef(hero)).toBeGreaterThan(hero.def);

    // Paid inn heal: rejects at full HP, heals when damaged
    expect(buyInnHeal(hero)).toBe(false);
    hero.hp = 10;
    const beforeGold = hero.gold;
    expect(buyInnHeal(hero)).toBe(true);
    expect(hero.hp).toBe(hero.maxHp);
    expect(hero.gold).toBeLessThan(beforeGold);

    // Battle Elixir gold sink scales Boss DMG multiplier and caps at 4 purchases per run
    hero.gold = 9999;
    expect(buyBattleElixir(hero, 1)).toBe(true);
    expect(buyBattleElixir(hero, 1)).toBe(true);
    expect(bossBonusDamageMult(hero)).toBeCloseTo(1.3, 5);
    expect(buyBattleElixir(hero, 1)).toBe(true);
    expect(buyBattleElixir(hero, 1)).toBe(true);
    expect(buyBattleElixir(hero, 1)).toBe(false);
    expect(bossBonusDamageMult(hero)).toBeCloseTo(1.6, 5);
  });

  it('deals 1.5x crit damage with 0 contact damage when dash-slashing the boss', () => {
    const hero = createHeroStats({ ...defaultMeta(), ranks: { ...defaultMeta().ranks, atk: 6, def: 4 } });
    const boss = makeEnemy('demonLord', 1);
    const normal = resolveBossDashHit(hero, boss.hp, boss, false, 0, () => 0.99);
    const dash = resolveBossDashHit(hero, boss.hp, boss, true, 0, () => 0.99);
    expect(dash.dmgToBoss).toBeGreaterThan(normal.dmgToBoss);
    expect(dash.dmgToHero).toBe(0);
    expect(normal.dmgToHero).toBeGreaterThan(0);

    // Deterministic crit + evasion check on non-dash contact
    const lucky = resolveBossDashHit(hero, boss.hp, boss, false, 0, () => 0.0);
    expect(lucky.critTriggered).toBe(true);
    expect(lucky.evaded).toBe(true);
    expect(lucky.dmgToHero).toBe(0);

    // Void Scythe lifesteal is capped at 6% Max HP per boss hit (no immortal face-tanking)
    const voidHero = createHeroStats({
      ...defaultMeta(),
      maxUnlockedLoop: 50,
      ownedWeapons: ['wood', 'void'],
      equippedWeapon: 'void',
      ranks: { ...defaultMeta().ranks, atk: 10, def: 10 },
    });
    prepareBossRushHero(voidHero);
    const bigBoss = makeBossRushEnemy(5);
    const voidHit = resolveBossDashHit(voidHero, bigBoss.hp, bigBoss, true, 5, () => 0.0);
    expect(voidHit.lifestealHealed).toBeGreaterThan(0);
    expect(voidHit.lifestealHealed).toBeLessThanOrEqual(Math.round(voidHero.maxHp * 0.06));

    // Thunder Axe triggers bonus lightning bolt damage on boss dash-slashes
    const thunderHero = createHeroStats({
      ...defaultMeta(),
      maxUnlockedLoop: 50,
      ownedWeapons: ['wood', 'thunder'],
      equippedWeapon: 'thunder',
      ranks: { ...defaultMeta().ranks, atk: 10 },
    });
    prepareBossRushHero(thunderHero);
    const thunderHit = resolveBossDashHit(thunderHero, bigBoss.hp, bigBoss, true, 2, () => 0.99);
    expect(thunderHit.lightningDmg).toBeGreaterThan(0);
  });

  it('flags canEasilyBeatBoss false at level 1 and true when well-geared', () => {
    const boss = makeEnemy('demonLord', 1);
    const lv1 = createHeroStats(defaultMeta());
    expect(canEasilyBeatBoss(lv1, boss.hp, boss)).toBe(false);

    const geared = createHeroStats({
      ...defaultMeta(),
      equippedWeapon: 'excalibur',
      equippedArmor: 'dragon',
      ranks: { ...defaultMeta().ranks, atk: 5, def: 5, startLv: 5 },
    });
    expect(canEasilyBeatBoss(geared, boss.hp, boss)).toBe(true);
  });

  it('unlocks Boss Rush after clearing Stage 50 without creating Stage 51, tracks best streak, and prepares LV25 MAX-polish hero', () => {
    const locked = { ...defaultMeta(), loop: 50, maxUnlockedLoop: 50 };
    expect(isBossRushUnlocked(locked)).toBe(false);

    const unlocked = recordStageClear(locked, 50, 10);
    expect(unlocked.maxUnlockedLoop).toBe(50);
    expect(unlocked.loop).toBe(50);
    expect(isBossRushUnlocked(unlocked)).toBe(true);

    const first = recordBossRushClear(unlocked, 6);
    expect(first.isNewBest).toBe(true);
    expect(first.meta.bossRushBestSlain).toBe(6);

    const lower = recordBossRushClear(first.meta, 4);
    expect(lower.isNewBest).toBe(false);
    expect(lower.meta.bossRushBestSlain).toBe(6);

    const hero = createHeroStats({ ...unlocked, activeBoosts: ['chronoDust', 'slayerOil'] }, { ignoreBoosts: true });
    expect(hero.shrineBossBonus).toBe(0);
    expect(hero.runDurationSec).toBe(30);
    prepareBossRushHero(hero);
    expect(hero.level).toBe(25);
    expect(hero.weaponPolishLv).toBe(MAX_POLISH_LV);
    expect(hero.armorPolishLv).toBe(MAX_POLISH_LV);
    expect(hero.hp).toBe(hero.maxHp);

    const w1 = makeBossRushEnemy(1);
    const w5 = makeBossRushEnemy(5);
    const w30 = makeBossRushEnemy(30);
    expect(w5.hp).toBeGreaterThan(w1.hp);
    expect(w5.atk).toBeGreaterThan(w1.atk);
    // Boss Rush HP stays capped at 22,000 so high waves stay skill-based instead of impossible HP sponges
    expect(w30.hp).toBeLessThanOrEqual(22000);

    // Auto-rebuy last boosts defaults ON, buys affordable boosts, and respects toggle OFF
    const hardMeta: MetaSave = {
      ...defaultMeta(),
      maxUnlockedLoop: 26,
      crystals: 120,
      lastRunBoosts: ['speedPact', 'chronoDust', 'slayerOil'],
    };
    expect(hardMeta.autoRebuyBoosts).toBe(true);
    const rebought = rebuyLastBoosts(hardMeta);
    expect(rebought.rebought).toEqual(['speedPact', 'chronoDust']); // 100 crystals spent, 20 left
    expect(rebought.meta.crystals).toBe(20);
    expect(rebought.meta.activeBoosts).toEqual(['speedPact', 'chronoDust']);

    const disabled = toggleAutoRebuyBoosts(hardMeta);
    expect(disabled.autoRebuyBoosts).toBe(false);
    expect(rebuyLastBoosts(disabled).rebought).toEqual([]);
  });

  it('unlocks Demon Prince (Alucard Jr.) after Stage 50 with glass-cannon stats, double jump, village block & kill-forging', () => {
    const locked = { ...defaultMeta(), loop: 50, maxUnlockedLoop: 50 };
    expect(isPrinceHeroUnlocked(locked)).toBe(false);
    expect(selectHeroCharacter(locked, 'prince')).toBeNull();

    const unlocked = recordStageClear(locked, 50, 12);
    expect(isPrinceHeroUnlocked(unlocked)).toBe(true);
    const asPrince = selectHeroCharacter(unlocked, 'prince')!;
    expect(activeHeroCharacter(asPrince)).toBe('prince');

    const baseHero = createHeroStats(unlocked);
    const princeHero = createHeroStats(asPrince);
    expect(totalAtk(princeHero)).toBeGreaterThan(totalAtk(baseHero));
    expect(princeHero.dashCooldownMs).toBeLessThan(baseHero.dashCooldownMs);
    expect(princeHero.maxHp).toBeLessThan(baseHero.maxHp);
    expect(princeHero.maxArenaJumps).toBe(2);
    expect(princeHero.canEnterVillage).toBe(false);

    // Every 3 kills polishes weapon & armor (+1 up to LV 5 at 15 kills); every 5 kills grants +10% Boss DMG (up to +40% at 20 kills)
    for (let k = 1; k <= 20; k++) {
      applyPrinceKillGrowth(princeHero, k);
    }
    expect(princeHero.weaponPolishLv).toBe(MAX_POLISH_LV);
    expect(princeHero.armorPolishLv).toBe(MAX_POLISH_LV);
    expect(bossBonusDamageMult(princeHero)).toBeCloseTo(1.4, 5);
  });

  it('unlocks Master Form toggle only after owning all weapons/armors AND unlocking all skins', () => {
    const partial = {
      ...defaultMeta(),
      ownedWeapons: WEAPON_CATALOG.map((w) => w.id),
      ownedArmors: ARMOR_CATALOG.map((a) => a.id),
      unlockedWeaponSkins: WEAPON_CATALOG.map((w) => w.id),
      unlockedArmorSkins: [],
    };
    expect(isMasterSkinUnlocked(partial)).toBe(false);
    expect(toggleMasterSkin(partial)).toBeNull();
    expect(activeMasterSkin({ ...partial, useMasterSkin: true })).toBe(false);

    const complete = {
      ...partial,
      unlockedArmorSkins: ARMOR_CATALOG.map((a) => a.id),
    };
    expect(isMasterSkinUnlocked(complete)).toBe(true);
    const turnedOn = toggleMasterSkin(complete)!;
    expect(activeMasterSkin(turnedOn)).toBe(true);
    const turnedOff = toggleMasterSkin(turnedOn)!;
    expect(activeMasterSkin(turnedOff)).toBe(false);
  });
});
