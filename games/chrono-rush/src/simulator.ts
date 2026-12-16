import { getChapterForLoop } from './chapters.ts';
import { buyStallItem, claimMonsterSeconds, STALL_ITEMS } from './economy.ts';
import {
  buyOrEquipArmor, buyOrEquipWeapon, buyUpgrade, computeCrystalReward,
  defaultMeta, recordStageClear, selectHeroCharacter, togglePreRunBoost, type MetaSave,
} from './meta.ts';
import { bossFireballDamage, createHeroStats, grantXp, makeEnemy, resolveBossDashHit, resolveBumpClash, totalDef } from './systems.ts';

export type Bot = 'rusher' | 'hunter' | 'planner' | 'hoarder' | 'shopper';

export function simulateRun(stage: number, bot: Bot, meta = defaultMeta(), dodgeQuality = 0.82, retry = 0) {
  const { chapter, episodeIndex } = getChapterForLoop(stage);
  const hero = createHeroStats(meta);
  const boss = makeEnemy('demonLord', stage);
  let remaining = boss.hp;
  let timeLeft = hero.runDurationSec;
  let x = chapter.villages[0].x + 100;
  let y = chapter.villages[0].y;
  let kills = 0;
  const usedSpawns = new Map<(typeof chapter.enemySpawns)[number], { timeClaimed: boolean }>();
  let purchases = 0;
  let pickedTime = false;
  let seed = 212 + stage;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  const timePickup = chapter.pois?.find((p) => p.kind === 'timeCrystal');
  const routeTime = (target: { x: number; y: number }) => {
    if (!timePickup || pickedTime || timeLeft <= 1) return;
    const extra = Math.hypot(timePickup.x - x, timePickup.y - y)
      + Math.hypot(target.x - timePickup.x, target.y - timePickup.y) - Math.hypot(target.x - x, target.y - y);
    if (extra > hero.moveSpeed * 1.4 || Math.hypot(timePickup.x - x, timePickup.y - y) > hero.moveSpeed * timeLeft) return;
    travel(timePickup, 36);
    timeLeft += 4;
    pickedTime = true;
  };

  // Route distance includes a small allowance for steering around scenery.
  function travel(target: { x: number; y: number }, radius = 0): void {
    const distance = Math.hypot(target.x - x, target.y - y);
    timeLeft -= Math.max(0, distance - radius) * 1.08 / (hero.moveSpeed * (bot === 'rusher' ? 1 : 1.16));
    x = target.x;
    y = target.y;
  }

  function buy(item: 'weapon' | 'armor' | 'heal' | 'elixir'): void {
    timeLeft -= 0.18;
    const purchase = buyStallItem(hero, item, timeLeft);
    timeLeft = purchase.timeLeft;
    if (!purchase.reason) purchases++;
  }

  function fight(spawn: (typeof chapter.enemySpawns)[number]): boolean {
    travel(spawn, 34);
    const enemy = makeEnemy(spawn.id, stage);
    let hp = enemy.hp;
    while (hp > 0 && timeLeft > 0 && hero.hp > 0) {
      const dash = hp === enemy.hp || enemy.atk > hero.def + hero.hp * 0.25;
      if (dash && hp !== enemy.hp) timeLeft -= hero.dashCooldownMs / 1000;
      const clash = resolveBumpClash(hero, hp, enemy, rng, dash);
      hp = clash.remainingEnemyHp;
      timeLeft -= hp > 0 ? 0.42 : 0.12;
      hero.hp = Math.min(hero.maxHp, hero.hp - clash.heroDamageTaken + clash.lifestealHealed);
    }
    if (timeLeft <= 0 || hero.hp <= 0) return false;
    kills++;
    grantXp(hero, enemy.xp);
    let reward = usedSpawns.get(spawn);
    if (!reward) {
      reward = { timeClaimed: false };
      usedSpawns.set(spawn, reward);
    }
    timeLeft += claimMonsterSeconds(reward, enemy.zone, hero.secondsMultiplier);
    return true;
  }

  if (bot !== 'rusher') {
    const ordered = [...chapter.enemySpawns].sort((a, b) => a.x - b.x);
    const stall = chapter.villages.find((v) => v.x > 500) ?? chapter.villages[0];
    let target = bot === 'hoarder' ? ordered : ordered.filter((_, i) => i % 2 === 0);
    if (bot === 'planner' && stage >= 6) {
      const approach = ordered.filter((spawn) => spawn.x < stall.x)
        .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y));
      const exit = ordered.filter((spawn) => spawn.x >= stall.x)
        .sort((a, b) => Math.abs(a.y - 480) - Math.abs(b.y - 480));
      target = [...approach.slice(0, 3), ...exit.slice(0, 4)].sort((a, b) => a.x - b.x);
    }
    let bought = false;
    for (const spawn of target) {
      if ((bot === 'planner' || bot === 'shopper') && !bought && (spawn.x >= stall.x || (stage >= 6 && kills >= 3))) {
        travel(spawn.x >= stall.x - 120 ? stall : chapter.villages[0], 64);
        const count = stage < 16 ? 2 : retry >= 2 || stage >= 43 ? 4 : 3;
        for (let i = 0; i < count; i++) buy('weapon');
        if (stage >= 10) buy('elixir');
        if (stage >= 21) buy('elixir');
        if (hero.hp < hero.maxHp * 0.8) buy('heal');
        if (stage >= 16 && hero.hp < hero.maxHp * 0.85) buy('armor');
        if (bot === 'shopper') {
          for (const item of STALL_ITEMS) {
            for (let i = 0; i < 5; i++) {
              const before = purchases;
              buy(item);
              if (purchases === before) break;
            }
          }
        }
        bought = true;
      }
      if (bot === 'planner' && stage >= 6) routeTime(spawn);
      if (!fight(spawn)) break;
    }
    if (bot === 'hoarder') {
      for (const spawn of ordered.concat(ordered).slice(0, 30)) {
        if (timeLeft <= 0 || hero.hp <= 0 || !fight(spawn)) break;
      }
    }
  }

  if ((bot === 'planner' || bot === 'shopper') && timeLeft > 0 && hero.hp > 0) {
    const shrine = chapter.pois?.find((p) => p.kind === 'powerShrine');
    if (shrine && (stage === 1 || (stage >= 10 && Math.hypot(shrine.x - x, shrine.y - y) < 450))) {
      travel(shrine, 36);
      hero.shrineBossBonus += 0.25;
    }
  }
  travel({ x: 1690, y: 480 }, 72);
  timeLeft -= 710 / (hero.moveSpeed * 1.15);
  let combo = 0;
  let elapsed = 0;
  let nextShot = 0.9;
  let nextDash = 0;
  while (remaining > 0 && timeLeft > 0 && hero.hp > 0) {
    const contact = Math.max(boss.atk * 0.2, boss.atk - totalDef(hero));
    const canTrade = contact < hero.hp * 0.12 && stage > 1;
    const dash = bot !== 'rusher' && (!canTrade || elapsed + 0.58 >= nextDash);
    const interval = dash ? Math.max(0.54, nextDash - elapsed) : 0.73;
    elapsed += interval;
    timeLeft -= interval;
    if (timeLeft <= 0) break;
    if (elapsed >= nextShot) {
      nextShot += Math.max(1.5, 2.7 - (stage - 1) * 0.018);
      if (bot === 'rusher' || rng() >= dodgeQuality) {
        if (hero.bossBarrierHits > 0) hero.bossBarrierHits--;
        else {
          hero.hp -= bossFireballDamage(hero, boss) * (episodeIndex >= 5 ? 2 : 1);
          combo = 0;
        }
      }
    }
    if (hero.hp <= 0) break;
    if (dash) nextDash = elapsed + hero.dashCooldownMs / 1000;
    const hit = resolveBossDashHit(hero, remaining, boss, dash, combo++, rng);
    remaining = hit.remainingBossHp;
    hero.hp = Math.min(hero.maxHp, hero.hp - hit.dmgToHero + hit.lifestealHealed);
  }

  const won = remaining === 0 && hero.hp > 0;
  timeLeft = Math.max(0, timeLeft);
  const bossHpRatio = remaining / boss.hp;
  const crystals = computeCrystalReward({ level: hero.level, kills: kills + Number(won), bossHpRatio, bossSlain: won, loop: stage, timeLeft });
  return { stage, bot, won, timeLeft, crystals, kills, purchases, bossHp: boss.hp, bossHpRatio, level: hero.level, hp: hero.hp, weapon: hero.weaponId, armor: hero.armorId, start: hero.runDurationSec, campCrystals: meta.crystals };
}

export function simulateCampaign() {
  let meta = defaultMeta();
  const runs = [];
  for (let stage = 1; stage <= 50; stage++) {
    if (stage >= 40 && meta.crystals >= 68) {
      meta = togglePreRunBoost(meta, 'chronoDust') ?? meta;
      meta = togglePreRunBoost(meta, 'slayerOil') ?? meta;
      if (stage >= 43) meta = togglePreRunBoost(meta, 'speedPact') ?? meta;
    }
    const dodge = stage >= 16 ? 0.91 : 0.82;
    let run = simulateRun(stage, 'planner', meta, dodge);
    let extraRuns = 0;
    while (!run.won && stage >= 10 && extraRuns < 3) {
      meta = prepare({ ...meta, activeBoosts: [], crystals: meta.crystals + run.crystals }, stage - 1);
      if (stage >= 16) meta = togglePreRunBoost(meta, 'chronoDust') ?? meta;
      if (stage >= 21) meta = togglePreRunBoost(meta, 'slayerOil') ?? meta;
      extraRuns++;
      run = simulateRun(stage, 'planner', meta, dodge, extraRuns);
    }
    const hunter = simulateRun(stage, 'hunter', meta, dodge);
    const shopper = simulateRun(stage, 'shopper', meta, dodge);
    const hoarder = simulateRun(stage, 'hoarder', meta, dodge);
    runs.push({ ...run, hunter, shopper, hoarder, extraRuns });
    if (!run.won) break;
    meta = prepare(recordStageClear({ ...meta, activeBoosts: [], crystals: meta.crystals + run.crystals }, stage, run.timeLeft), stage);
  }
  return runs;
}

function prepare(meta: MetaSave, stage: number): MetaSave {
  if (stage === 1) meta = buyUpgrade(meta, 'atk') ?? meta;
  if (stage >= 2 && meta.equippedWeapon === 'wood') meta = buyOrEquipWeapon(meta, 'iron') ?? meta;
  if (stage >= 3 && meta.equippedArmor === 'tunic') meta = buyOrEquipArmor(meta, 'leather') ?? meta;
  if (stage >= 5 && meta.equippedWeapon === 'iron') meta = buyOrEquipWeapon(meta, 'crimson') ?? meta;
  if (stage >= 8 && stage < 13 && meta.equippedArmor === 'leather') meta = buyOrEquipArmor(meta, 'steel') ?? meta;
  if (stage >= 15 && meta.equippedWeapon === 'crimson') meta = buyOrEquipWeapon(meta, 'thunder') ?? meta;
  if (stage >= 16 && meta.equippedArmor !== 'frostRobe' && meta.equippedArmor !== 'aegis' && meta.equippedWeapon === 'thunder') {
    meta = buyOrEquipArmor(meta, 'frostRobe') ?? meta;
  }
  if (stage === 25) meta = selectHeroCharacter(meta, 'goddess') ?? meta;
  if (stage >= 5 && meta.ranks.time < (stage < 10 ? 3 : 5)) meta = buyUpgrade(meta, 'time') ?? meta;
  if (stage < 5) meta = buyUpgrade(meta, meta.ranks.atk <= meta.ranks.def ? 'atk' : 'def') ?? meta;
  return meta;
}
