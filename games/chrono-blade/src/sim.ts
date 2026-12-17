export type BiomeId = 'meadow' | 'tundra' | 'caldera';
export type WeaponId = 'sunblade' | 'twin-daggers' | 'crimson-greatsword';
export type BlessingId =
  | 'whirlwind'
  | 'thunder-dash'
  | 'fireball-parry'
  | 'vampiric-edge'
  | 'twin-echo'
  | 'chrono-freeze';
export type UpgradeKey = 'hourglass' | 'whetstone' | 'vitality' | 'greed' | 'swiftness';

export interface WeaponSpec {
  id: WeaponId;
  unlockCost: number;
  atkMult: number;
  cleaveArcDeg: number;
  cleaveRange: number;
  swingInterval: number;
  dashCooldown: number;
  moveSpeedMult: number;
  knockbackMult: number;
  feverGainMult: number;
  parryBonusMs: number;
  accentColor: number;
}

export const WEAPONS: readonly WeaponSpec[] = [
  {
    id: 'sunblade',
    unlockCost: 0,
    atkMult: 1.0,
    cleaveArcDeg: 140,
    cleaveRange: 112,
    swingInterval: 0.36,
    dashCooldown: 1.55,
    moveSpeedMult: 1.0,
    knockbackMult: 1.0,
    feverGainMult: 1.0,
    parryBonusMs: 0,
    accentColor: 0xffd95a,
  },
  {
    id: 'twin-daggers',
    unlockCost: 120,
    atkMult: 0.72,
    cleaveArcDeg: 120,
    cleaveRange: 92,
    swingInterval: 0.22,
    dashCooldown: 1.15,
    moveSpeedMult: 1.18,
    knockbackMult: 0.72,
    feverGainMult: 1.35,
    parryBonusMs: 0,
    accentColor: 0x42f5ff,
  },
  {
    id: 'crimson-greatsword',
    unlockCost: 250,
    atkMult: 1.72,
    cleaveArcDeg: 190,
    cleaveRange: 142,
    swingInterval: 0.54,
    dashCooldown: 1.8,
    moveSpeedMult: 0.94,
    knockbackMult: 1.6,
    feverGainMult: 1.15,
    parryBonusMs: 50,
    accentColor: 0xff4d6d,
  },
];

export const BLESSING_IDS: readonly BlessingId[] = [
  'whirlwind',
  'thunder-dash',
  'fireball-parry',
  'vampiric-edge',
  'twin-echo',
  'chrono-freeze',
];

export const UPGRADE_KEYS: readonly UpgradeKey[] = ['hourglass', 'whetstone', 'vitality', 'greed', 'swiftness'];
export const UPGRADE_COSTS: readonly number[] = [25, 55, 100, 165, 250];
export const MAX_UPGRADE_RANK = UPGRADE_COSTS.length;

export const GATE_QUOTA = 40;
const GATE_QUOTA_PER_LOOP = 5;
const MAX_GATE_QUOTA = 60;
export const WAVE_FIRST = 10;
export const WAVE_INTERVAL = 9;
export const WAVE_WARNING_TIME = 1.5;
export const MAX_LIVE_ENEMIES = 22;
export const CLOCK_MAX = 45;
export const KILL_TIME_BONUS = 1;
export const PARRY_TIME_BONUS = 2;
export const CRYSTAL_TIME_BONUS = 3;
export const BOSS_HP_MULT = 4.5;
export const BOSS_ENTRY_FLOOR = 20;
const BOSS_ENTRY_BONUS = 8;

export const FORGE_COSTS: readonly number[] = [18, 38, 70, 120];
export const FORGE_ATK_BONUS: readonly number[] = [5, 7, 10, 14];
export const ANVIL_COSTS: readonly number[] = [16, 34, 64, 110];
export const ANVIL_HP_BONUS: readonly number[] = [22, 32, 45, 65];

export interface MetaSave {
  shards: number;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  highestLoop: number;
  selectedLoop: number;
  upgrades: Record<UpgradeKey, number>;
}

export interface RunSummary {
  won: boolean;
  reason: 'victory' | 'defeat' | 'timeUp';
  loop: number;
  biome: BiomeId;
  level: number;
  kills: number;
  parries: number;
  bossDmgPct: number;
  shardsEarned: number;
  timeLeft: number;
}

export interface RunState {
  phase: 'overworld' | 'blessing' | 'boss' | 'victory' | 'defeat';
  loop: number;
  biome: BiomeId;
  timeLeft: number;
  inVillage: boolean;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  hp: number;
  maxHp: number;
  weaponTier: number;
  armorTier: number;
  fever: number;
  feverTimer: number;
  blessings: Partial<Record<BlessingId, number>>;
  stats: { kills: number; parries: number; maxCombo: number; bossDmgPct: number };
}

export interface ComputedHeroStats {
  atk: number;
  maxHp: number;
  dmgReduction: number;
  moveSpeed: number;
  cleaveRange: number;
  cleaveArcDeg: number;
  swingInterval: number;
  dashCooldown: number;
  goldMult: number;
  weapon: WeaponSpec;
}

export interface BossState {
  hp: number;
  maxHp: number;
  atk: number;
  stagger: number;
  staggerTimer: number;
  enraged: boolean;
}

export function defaultMeta(): MetaSave {
  return {
    shards: 0,
    unlockedWeapons: ['sunblade'],
    equippedWeapon: 'sunblade',
    highestLoop: 1,
    selectedLoop: 1,
    upgrades: { hourglass: 0, whetstone: 0, vitality: 0, greed: 0, swiftness: 0 },
  };
}

export function sanitizeMeta(raw: unknown): MetaSave {
  const base = defaultMeta();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<MetaSave>;
  const unlocked: WeaponId[] = Array.isArray(r.unlockedWeapons)
    ? r.unlockedWeapons.filter((w): w is WeaponId => WEAPONS.some((s) => s.id === w))
    : ['sunblade'];
  if (!unlocked.includes('sunblade')) unlocked.unshift('sunblade');
  const equipped = r.equippedWeapon && unlocked.includes(r.equippedWeapon) ? r.equippedWeapon : 'sunblade';
  const highestLoop = Math.max(1, Math.floor(Number(r.highestLoop) || 1));
  const selectedLoop = Math.min(highestLoop, Math.max(1, Math.floor(Number(r.selectedLoop) || highestLoop)));
  const upgrades = { ...base.upgrades };
  if (r.upgrades && typeof r.upgrades === 'object') {
    for (const k of UPGRADE_KEYS) {
      const v = Number((r.upgrades as Record<string, unknown>)[k]) || 0;
      upgrades[k] = Math.max(0, Math.min(MAX_UPGRADE_RANK, Math.floor(v)));
    }
  }
  return {
    shards: Math.max(0, Math.floor(Number(r.shards) || 0)),
    unlockedWeapons: unlocked,
    equippedWeapon: equipped,
    highestLoop,
    selectedLoop,
    upgrades,
  };
}

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0]!;
}

export function biomeForLoop(loop: number): BiomeId {
  const biomes: readonly BiomeId[] = ['meadow', 'tundra', 'caldera'];
  return biomes[(Math.max(1, Math.floor(loop)) - 1) % biomes.length]!;
}

export function gateQuotaForLoop(loop: number): number {
  return Math.min(MAX_GATE_QUOTA, GATE_QUOTA + Math.max(0, Math.floor(loop) - 1) * GATE_QUOTA_PER_LOOP);
}

export function waveSpawnTime(waveIndex: number): number {
  return WAVE_FIRST + waveIndex * WAVE_INTERVAL;
}

export function waveSpawnCount(waveIndex: number, liveEnemies: number): number {
  const waveSize = 5 + Math.floor(waveIndex / 2);
  return Math.min(waveSize, Math.max(0, MAX_LIVE_ENEMIES - liveEnemies));
}

export function xpForLevel(level: number): number {
  return Math.round(24 + (level - 1) * 18 + Math.pow(level - 1, 1.25) * 6);
}

export function createRunState(save: MetaSave): RunState {
  const loop = Math.max(1, save.selectedLoop);
  const startMaxHp = 100 + save.upgrades.vitality * 20;
  return {
    phase: 'overworld',
    loop,
    biome: biomeForLoop(loop),
    timeLeft: Math.min(CLOCK_MAX, 30 + save.upgrades.hourglass * 3),
    inVillage: false,
    level: 1,
    xp: 0,
    xpNext: xpForLevel(1),
    gold: 0,
    hp: startMaxHp,
    maxHp: startMaxHp,
    weaponTier: 0,
    armorTier: 0,
    fever: 0,
    feverTimer: 0,
    blessings: {},
    stats: { kills: 0, parries: 0, maxCombo: 0, bossDmgPct: 0 },
  };
}

export function addRunTime(run: RunState, seconds: number): void {
  run.timeLeft = Math.min(CLOCK_MAX, run.timeLeft + seconds);
}

export function bossEntryTime(timeLeft: number, clockMax = CLOCK_MAX): number {
  return Math.max(BOSS_ENTRY_FLOOR, Math.min(clockMax, timeLeft + BOSS_ENTRY_BONUS));
}

export function recordEnemyDefeat(run: RunState): void {
  run.stats.kills += 1;
  addRunTime(run, KILL_TIME_BONUS);
}

export function computeHeroStats(run: RunState, save: MetaSave): ComputedHeroStats {
  const weapon = getWeaponSpec(save.equippedWeapon);
  const feverOn = run.feverTimer > 0;
  let forgeAtk = 0;
  for (let i = 0; i < run.weaponTier; i++) forgeAtk += FORGE_ATK_BONUS[i] ?? 0;
  let anvilHp = 0;
  for (let i = 0; i < run.armorTier; i++) anvilHp += ANVIL_HP_BONUS[i] ?? 0;

  const baseAtk = 14 + (run.level - 1) * 4 + forgeAtk;
  const atk = Math.round(baseAtk * (1 + save.upgrades.whetstone * 0.15) * weapon.atkMult);
  const maxHp = 100 + (run.level - 1) * 12 + save.upgrades.vitality * 20 + anvilHp;
  const dmgReduction = Math.min(0.45, run.armorTier * 0.06);

  const speedMult = (1 + save.upgrades.swiftness * 0.08) * weapon.moveSpeedMult * (feverOn ? 1.35 : 1);
  const dashCdMult = (1 - save.upgrades.swiftness * 0.08) * (run.blessings['thunder-dash'] ? 0.8 : 1);
  const cleaveRange = Math.round(weapon.cleaveRange * (feverOn ? 1.4 : 1));
  const swingInterval = Math.max(0.14, weapon.swingInterval * (feverOn ? 0.76 : 1));

  return {
    atk,
    maxHp,
    dmgReduction,
    moveSpeed: Math.round(280 * speedMult),
    cleaveRange,
    cleaveArcDeg: weapon.cleaveArcDeg,
    swingInterval,
    dashCooldown: Math.max(0.55, weapon.dashCooldown * dashCdMult),
    goldMult: 1 + save.upgrades.greed * 0.2,
    weapon,
  };
}

export function computeCleaveDamage(
  stats: ComputedHeroStats,
  opts: { isDash?: boolean; isCrit?: boolean; bossStaggered?: boolean; feverActive?: boolean } = {},
): number {
  let mult = 1;
  if (opts.isDash) mult *= 1.85;
  if (opts.isCrit) mult *= 1.45;
  if (opts.feverActive) mult *= 1.25;
  if (opts.bossStaggered) mult *= 2.0;
  return Math.max(1, Math.round(stats.atk * mult));
}

export function addFever(run: RunState, amount: number, weapon: WeaponSpec): boolean {
  if (run.feverTimer > 0) return false;
  run.fever = Math.min(100, run.fever + amount * weapon.feverGainMult);
  if (run.fever >= 100) {
    run.fever = 100;
    run.feverTimer = 6.0;
    return true;
  }
  return false;
}

export function stepFever(run: RunState, dt: number, idleSec: number): void {
  if (run.feverTimer > 0) {
    run.feverTimer = Math.max(0, run.feverTimer - dt);
    if (run.feverTimer === 0) run.fever = 0;
  } else if (idleSec > 2.2 && run.fever > 0) {
    run.fever = Math.max(0, run.fever - 14 * dt);
  }
}

export function padUpgradeCost(kind: 'forge' | 'anvil', currentTier: number): number | null {
  const table = kind === 'forge' ? FORGE_COSTS : ANVIL_COSTS;
  return currentTier >= table.length ? null : table[currentTier]!;
}

export function applyPadUpgrade(run: RunState, save: MetaSave, kind: 'forge' | 'anvil'): { ok: boolean; bonusText: string } {
  const tier = kind === 'forge' ? run.weaponTier : run.armorTier;
  const cost = padUpgradeCost(kind, tier);
  if (cost === null || run.gold < cost) return { ok: false, bonusText: '' };
  run.gold -= cost;
  if (kind === 'forge') {
    const gain = FORGE_ATK_BONUS[tier]!;
    run.weaponTier += 1;
    return { ok: true, bonusText: `+${gain} ATK!` };
  }
  const gain = ANVIL_HP_BONUS[tier]!;
  run.armorTier += 1;
  const nextStats = computeHeroStats(run, save);
  run.maxHp = nextStats.maxHp;
  run.hp = Math.min(run.maxHp, run.hp + gain);
  return { ok: true, bonusText: `+${gain} HP & DEF!` };
}

export function grantXpAndGold(
  run: RunState,
  save: MetaSave,
  xpRaw: number,
  goldRaw: number,
): { levelsGained: number; triggerBlessing: boolean; timeBonus: number } {
  const stats = computeHeroStats(run, save);
  run.gold += Math.round(goldRaw * stats.goldMult);
  run.xp += xpRaw;
  let levelsGained = 0;
  let triggerBlessing = false;
  let timeBonus = 0;
  while (run.xp >= run.xpNext) {
    run.xp -= run.xpNext;
    run.level += 1;
    run.xpNext = xpForLevel(run.level);
    levelsGained += 1;
    const nextStats = computeHeroStats(run, save);
    run.maxHp = nextStats.maxHp;
    run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.25));
    if (run.level === 3 || run.level === 6) triggerBlessing = true;
    if (run.blessings['chrono-freeze']) {
      addRunTime(run, 2);
      timeBonus += 2.0;
    }
  }
  return { levelsGained, triggerBlessing, timeBonus };
}

export function rollBlessingChoices(run: RunState, rng: () => number = Math.random): BlessingId[] {
  const pool = BLESSING_IDS.filter((id) => !run.blessings[id]);
  const source = pool.length >= 3 ? [...pool] : [...BLESSING_IDS];
  const out: BlessingId[] = [];
  while (out.length < 3 && source.length > 0) {
    const idx = Math.floor(rng() * source.length);
    out.push(source.splice(idx, 1)[0]!);
  }
  return out;
}

export function createBossState(loop: number): BossState {
  const scale = Math.pow(1.45, Math.max(0, loop - 1));
  const maxHp = Math.round(Math.round(320 * scale) * BOSS_HP_MULT);
  const atk = Math.round(16 * Math.pow(1.25, Math.max(0, loop - 1)));
  return { hp: maxHp, maxHp, atk, stagger: 0, staggerTimer: 0, enraged: false };
}

export function applyBossDamage(
  boss: BossState,
  dmg: number,
  staggerGain: number,
): { defeated: boolean; newlyStaggered: boolean; newlyEnraged: boolean } {
  boss.hp = Math.max(0, boss.hp - Math.max(1, Math.round(dmg)));
  let newlyStaggered = false;
  if (boss.staggerTimer <= 0 && staggerGain > 0 && boss.hp > 0) {
    boss.stagger = Math.min(100, boss.stagger + staggerGain);
    if (boss.stagger >= 100) {
      boss.stagger = 0;
      boss.staggerTimer = 3.0;
      newlyStaggered = true;
    }
  }
  let newlyEnraged = false;
  if (!boss.enraged && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
    boss.enraged = true;
    newlyEnraged = true;
  }
  return { defeated: boss.hp <= 0, newlyStaggered, newlyEnraged };
}

export function calculateRunShards(run: RunState, save: MetaSave, won: boolean): number {
  const greedMult = 1 + save.upgrades.greed * 0.2;
  const loopMult = 1 + (run.loop - 1) * 0.4;
  const base =
    run.stats.kills * 1.5 +
    run.level * 5 +
    Math.floor(run.stats.bossDmgPct * 35) +
    (won ? 45 + Math.floor(run.timeLeft * 1.5) : 0);
  return Math.max(8, Math.round(base * greedMult * loopMult));
}

export function purchaseCampUpgrade(save: MetaSave, key: UpgradeKey): MetaSave | null {
  const rank = save.upgrades[key];
  if (rank >= MAX_UPGRADE_RANK) return null;
  const cost = UPGRADE_COSTS[rank]!;
  if (save.shards < cost) return null;
  return {
    ...save,
    shards: save.shards - cost,
    upgrades: { ...save.upgrades, [key]: rank + 1 },
  };
}

export function unlockOrEquipWeapon(save: MetaSave, id: WeaponId): MetaSave | null {
  const spec = getWeaponSpec(id);
  if (save.unlockedWeapons.includes(id)) {
    return save.equippedWeapon === id ? null : { ...save, equippedWeapon: id };
  }
  if (save.shards < spec.unlockCost) return null;
  return {
    ...save,
    shards: save.shards - spec.unlockCost,
    unlockedWeapons: [...save.unlockedWeapons, id],
    equippedWeapon: id,
  };
}
