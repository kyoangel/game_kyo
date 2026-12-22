import {
  CHRONO_BREAK_CHAIN_GAP_MS, CHRONO_BREAK_ENEMY_SPEED, CHRONO_BREAK_SECONDS,
  GUARD_DAMAGE_MULT, PARRY_EARLY_MS, PARRY_FOCUS_MS, PARRY_WINDOWS_MS,
  clampDdaStep, ddaMultipliers, DEFAULT_TIER, defaultDdaSteps, isTierId, isTierUnlocked,
  minionAttackMultiplier, sanitizeDdaSteps, TIERS, type TierId,
} from './difficulty.ts';

export type BiomeId = 'meadow' | 'tundra' | 'caldera';
export type EnemyKind = 'slime' | 'goblin' | 'knight';
export type WeaponId = 'sunblade' | 'twin-daggers' | 'crimson-greatsword';
export type SkillId = 'whirlwind' | 'parry-mastery' | 'thunder-iai';
// Legacy root-level browser tests import the old draft shape. Gameplay never reads this empty view.
export type BlessingId = 'whirlwind' | 'thunder-dash' | 'twin-echo';
export const BLESSING_IDS: readonly BlessingId[] = [];
export const MAX_BLESSING_RANK = 1;
export type UpgradeKey = 'hourglass' | 'whetstone' | 'vitality' | 'greed' | 'swiftness';
export type BossPrep = 'parryFocus' | 'swiftStep' | 'timeShield';

export interface WeaponSpec {
  id: WeaponId;
  unlockCost: number;
  atkMult: number;
  cleaveArcDeg: number;
  cleaveRange: number;
  swingInterval: number;
  moveSpeedMult: number;
  knockbackMult: number;
  feverGainMult: number;
  accentColor: number;
}

export const WEAPONS: readonly WeaponSpec[] = [
  {
    id: 'sunblade',
    unlockCost: 0,
    atkMult: 1.0,
    cleaveArcDeg: 140,
    cleaveRange: 112,
    swingInterval: 1.08,
    moveSpeedMult: 1.0,
    knockbackMult: 1.0,
    feverGainMult: 1.0,
    accentColor: 0xffd95a,
  },
  {
    id: 'twin-daggers',
    unlockCost: 120,
    atkMult: 0.72,
    cleaveArcDeg: 120,
    cleaveRange: 92,
    swingInterval: 0.68,
    moveSpeedMult: 1.18,
    knockbackMult: 0.72,
    feverGainMult: 1.35,
    accentColor: 0x42f5ff,
  },
  {
    id: 'crimson-greatsword',
    unlockCost: 250,
    atkMult: 1.72,
    cleaveArcDeg: 190,
    cleaveRange: 142,
    swingInterval: 1.6,
    moveSpeedMult: 0.94,
    knockbackMult: 1.6,
    feverGainMult: 1.15,
    accentColor: 0xff4d6d,
  },
];

export const MINI_BOSSES = [
  { skill: 'whirlwind', kind: 'slime', quotaShare: 0.14, hpMult: 10, color: 0x5ef096 },
  { skill: 'parry-mastery', kind: 'goblin', quotaShare: 0.38, hpMult: 7, color: 0x42f5ff },
  { skill: 'thunder-iai', kind: 'knight', quotaShare: 0.65, hpMult: 6, color: 0xffd95a },
] as const satisfies readonly { skill: SkillId; kind: EnemyKind; quotaShare: number; hpMult: number; color: number }[];
export type MiniBossSpec = typeof MINI_BOSSES[number];
export const SKILL_EFFECTS = {
  whirlwind: { rangeBonus: 38 },
  'thunder-iai': { bolts: 3, attackMultiplier: 1.2 },
  'parry-mastery': { windowMs: 55, stagger: 78 },
} as const;
export const MINI_BOSS_TIME_BONUS = 6;
export const HERO_BASE_SPEED = 235;
export const HERO_LEVEL_SPEED = 7;
export const HERO_LEVEL_SPEED_CAP = 56;
export const ENEMY_MOVE_SPEED: Readonly<Record<EnemyKind, number>> = { slime: 170, goblin: 145, knight: 95 };
export const CONTACT_RADIUS = 34;
export const CONTACT_DAMAGE_MULT = 0.35;
export const CONTACT_IFRAME_MS = 1000;
export const CONTACT_STRIKE_GRACE_MS = 600;

export function minionContactDamage({
  distance, atk, iaiActive, invulnTimer, contactInvulnerable, stunTimer, lungeTimer, strikeSpent, strikeGrace,
}: {
  distance: number; atk: number; iaiActive: boolean; invulnTimer: number; contactInvulnerable: boolean;
  stunTimer: number; lungeTimer: number; strikeSpent: boolean; strikeGrace: boolean;
}): number {
  if (distance > CONTACT_RADIUS || iaiActive || invulnTimer > 0 || contactInvulnerable
    || stunTimer > 0 || (lungeTimer > 0 && !strikeSpent) || strikeGrace) return 0;
  return Math.round(atk * CONTACT_DAMAGE_MULT);
}

export function nextMiniBoss(quota: number, kills: number, spawned: number, hasLivingMiniBoss: boolean): MiniBossSpec | undefined {
  const candidate = MINI_BOSSES[spawned];
  return quota > 0 && !hasLivingMiniBoss && candidate && kills >= Math.ceil(quota * candidate.quotaShare) ? candidate : undefined;
}

export function grantSkill(run: RunState, skill: SkillId): boolean {
  if (run.skills.includes(skill)) return false;
  run.skills.push(skill);
  return true;
}

export const UPGRADE_KEYS: readonly UpgradeKey[] = ['hourglass', 'whetstone', 'vitality', 'greed', 'swiftness'];
export const UPGRADE_COSTS: readonly number[] = [40, 75, 120, 180, 260];
export const MAX_UPGRADE_RANK = UPGRADE_COSTS.length;

export const WAVE_BUILD_SECONDS = 7;
export const WAVE_PEAK_SECONDS = 4;
export const WAVE_HARVEST_SECONDS = 4;
export const WAVE_CYCLE_SECONDS = WAVE_BUILD_SECONDS + WAVE_PEAK_SECONDS + WAVE_HARVEST_SECONDS;
export const WAVE_BUILD_SPACING = 0.8;
export const WAVE_WARNING_TIME = 0.45;
export const PEAK_ENCIRCLE_RADIUS = 300;
export const PEAK_ELITE_HP_MULT = 1.6;
export const PEAK_BONUS_GOLD_MULT = 0.15;
export const PEAK_BONUS_SECONDS = 2;
export const MINION_STRIKE_RADIUS = 32;
export const MINION_ATTACKS = {
  slime: { windup: 0.5, speed: 350, duration: 0.24, startRange: 100, recovery: 1.6, color: 0xffd95a },
  goblin: { windup: 0.42, speed: 385, duration: 0.23, startRange: 106, recovery: 1.45, color: 0xffa54c },
  knight: { windup: 0.45, speed: 420, duration: 0.3, startRange: 146, recovery: 1.3, color: 0xff465f },
} as const;
export const DASH_SECONDS = 0.18;
export const DASH_COOLDOWN_SECONDS = 3;
export const TAP_COOLDOWN_SECONDS = 1;
export const GUARD_HOLD_MS = 200;
export const DASH_SLASH_RADIUS = 200;
export const FULL_CIRCLE_RADIANS = 2 * Math.PI;
export const GOBLIN_THROW = {
  every: 3, maxLive: 4, windup: 0.7, startRange: 245, recovery: 2.4,
  speed: 240, reflectedSpeed: 360, lifetime: 1.5, hitRadius: 24, color: 0xfca960,
} as const;
export const IAI_WINDOW_MS = 140;
export const IAI_INVULNERABILITY_MS = 500;
export const IAI_DAMAGE_MULT = 2;
const BOSS_PARRY_STUN_COOLDOWN_MS = 6000;
const BOSS_REPEAT_PERFECT_WINDOW_MS = 15000;
const BOSS_REPEAT_PERFECT_STUN_MS = 500;
const BOSS_METER_STUN_MS = 800;
const BOSS_STUN_METER_MAX = 100;
const BOSS_TIMED_IAI_STUN_GAIN = 50;
const BOSS_PERFECT_GUARD_STUN_GAIN = 35;
const BOSS_STUN_METER_DECAY_PER_SECOND = 8;
export const MAX_LIVE_ENEMIES = 22;
export const CLOCK_MAX = 45;
export const PARRY_TIME_BONUS = 2;
export const CRYSTAL_TIME_BONUS = 3;
export const COUNTER_WINDOW_MS = 2000;
export const PERFECT_COUNTER_WINDOW_MS = 2500;
export const BOSS_PERFECT_STUN_MS = 1000;
export const TUNING = { padPulseRadius: 160, padPulseKnockback: 120, padPulseStunSeconds: 0.3, padInvulnerabilitySeconds: 0.6, plazaSpawnRadius: 350, plazaSpawnDensity: 0.5, shockwaveRadius: 140, shockwaveStunSeconds: 0.6 } as const;
export const BOSS_HP_MULT = 3;
const NO_REFLECT_DELAY = 8;
const NO_REFLECT_RAMP = 10;
const NO_REFLECT_COOLDOWN_MULT = 0.75;
const NO_REFLECT_MELEE_DAMAGE_MULT = 1.35;
const TIME_SURPLUS_THRESHOLD = 40;
const TIME_SURPLUS_COOLDOWN_SCALE = 200;
const TIME_SURPLUS_COOLDOWN_FLOOR = 0.65;
const TIME_SURPLUS_FIREBALL_SPEED_SCALE = 140;
const TIME_SURPLUS_FIREBALL_SPEED_CAP = 0.35;
const BOSS_COOLDOWN_MIN = 0.55;
const BOSS_COOLDOWN_MAX = 1.4;
export const BOSS_STAGGER_DAMAGE_CAP = 0.30;
export const BOSS_STUNNED_DAMAGE_FLOOR = 0.25;
const BOSS_STAGGER_DAMAGE_MULT = 2;
const BOSS_STAGGER_BY_HIT = { cleave: 2, dash: 3, lightning: 2, 'reflected-fireball': 50, 'parried-strike': 40 } as const;
export type BossHitSource = keyof typeof BOSS_STAGGER_BY_HIT;
export const BOSS_TIME_BASE = 45;
export const BOSS_CLOCK_MAX = 90;
export const BOSS_PREP_SPEED_BONUS = 15;
export const BOSS_PREP_SHIELD_RECHARGE = 6;

const BASE_COMBAT_STATS = {
  slime: { atk: 7, hp: 22 },
  goblin: { atk: 11, hp: 42 },
  knight: { atk: 16, hp: 78 },
  boss: { atk: 16, hp: 320 },
} as const;
const ENEMY_CURVE = { earlyAtk: 0.30, lateAtk: 0.18, earlyHp: 0.50, lateHp: 0.151 };
const BOSS_CURVE = { earlyAtk: 0.33, lateAtk: 0.18, earlyHp: 0.56, lateHp: 0.62 };

export const FORGE_COSTS: readonly number[] = [18, 38, 70, 120];
export const FORGE_ATK_BONUS: readonly number[] = [5, 7, 10, 14];
export const ANVIL_COSTS: readonly number[] = [16, 34, 64, 110];
export const ANVIL_HP_BONUS: readonly number[] = [22, 32, 45, 65];

export interface MetaSave {
  difficulty: TierId;
  ddaSteps: Record<TierId, number>;
  clearedTiers: TierId[];
  shards: number;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  highestLoop: number;
  selectedLoop: number;
  upgrades: Record<UpgradeKey, number>;
}

export interface RunSummary {
  tier: TierId;
  quota: number;
  reachedBoss: boolean;
  hpRatio: number;
  won: boolean;
  reason: 'victory' | 'defeat' | 'timeUp';
  loop: number;
  biome: BiomeId;
  level: number;
  kills: number;
  parries: number;
  perfectParries: number;
  iais: number;
  counterWindows: number;
  counterConsumed: number;
  bossStuns: number;
  shockwaves: number;
  blocks: number;
  chronoBreaks: number;
  perfectRate: number;
  skills: SkillId[];
  armorBreaks: number;
  longestNoHitSeconds: number;
  bossDmgPct: number;
  bossHpPct?: number;
  killsToGate?: number;
  shardsEarned: number;
  timeLeft: number;
  activeSeconds: number;
}

export interface RunState {
  tier: TierId;
  step: number;
  phase: 'overworld' | 'bossPrep' | 'boss' | 'victory' | 'defeat';
  bossPrep: BossPrep | null;
  loop: number;
  biome: BiomeId;
  timeLeft: number;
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
  skills: SkillId[];
  readonly blessings: Partial<Record<BlessingId, number>>;
  stats: {
    kills: number;
    contactDamage: number;
    parries: number;
    perfectParries: number;
    iais: number;
    counterWindows: number;
    counterConsumed: number;
    bossStuns: number;
    shockwaves: number;
    blocks: number;
    chronoBreaks: number;
    parryableHitsTaken: number;
    armorBreaks: number;
    longestNoHitSeconds: number;
    lastDamageAt: number;
    maxCombo: number;
    bossDmgPct: number;
  };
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
  staggerDamageTaken: number;
  enraged: boolean;
  nextLockLine: number;
  lockArmed: boolean;
  parryStunMeter: number;
  parryStunTimer: number;
  lastParryStunMs: number;
}

// During a counter window, reflected fireballs deal 1.5x damage and leave the window available for the next cleave.
export function counterWindowUntil(nowMs: number, perfect = false): number { return nowMs + (perfect ? PERFECT_COUNTER_WINDOW_MS : COUNTER_WINDOW_MS); }
export function counterWindowActive(untilMs: number, nowMs: number): boolean { return nowMs < untilMs; }
export function reflectedFireballDamage(baseDamage: number, counterActive: boolean): number { return Math.round(baseDamage * (counterActive ? 1.5 : 1)); }
export function shockwaveAffects(distance: number): boolean { return distance <= TUNING.shockwaveRadius; }
export function shockwaveDamage(cleaveDamage: number): number { return Math.round(cleaveDamage * 0.4); }
export function bossStunAltitude(boss: BossState, altitude: number): number {
  return boss.parryStunTimer > 0 || boss.staggerTimer > 0 ? 0 : altitude;
}

export function parryStunDuration(boss: BossState, nowMs: number, perfect: boolean): number {
  if (nowMs - boss.lastParryStunMs < BOSS_PARRY_STUN_COOLDOWN_MS) return 0;
  if (!perfect) return BOSS_METER_STUN_MS;
  return nowMs - boss.lastParryStunMs <= BOSS_REPEAT_PERFECT_WINDOW_MS
    ? BOSS_REPEAT_PERFECT_STUN_MS : BOSS_PERFECT_STUN_MS;
}
export function addBossParryStun(boss: BossState, nowMs: number, perfect: boolean): { boss: BossState; stunned: boolean } {
  const next = { ...boss };
  const gain = perfect ? BOSS_PERFECT_GUARD_STUN_GAIN : BOSS_TIMED_IAI_STUN_GAIN;
  next.parryStunMeter = Math.min(BOSS_STUN_METER_MAX, next.parryStunMeter + gain);
  if (!perfect && next.parryStunMeter < BOSS_STUN_METER_MAX) return { boss: next, stunned: false };
  const duration = parryStunDuration(next, nowMs, perfect);
  if (duration === 0) return { boss: next, stunned: false };
  next.parryStunMeter = 0;
  next.parryStunTimer = duration / 1000;
  next.lastParryStunMs = nowMs;
  return { boss: next, stunned: true };
}
export function stepBossParryStun(boss: BossState, dt: number, decaySeconds: number): BossState {
  return {
    ...boss,
    parryStunTimer: Math.max(0, boss.parryStunTimer - dt),
    parryStunMeter: Math.max(0, boss.parryStunMeter - BOSS_STUN_METER_DECAY_PER_SECOND * decaySeconds),
  };
}

export function defaultMeta(): MetaSave {
  return {
    difficulty: DEFAULT_TIER,
    ddaSteps: defaultDdaSteps(),
    clearedTiers: [],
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
  const clearedTiers = Array.isArray(r.clearedTiers) ? [...new Set(r.clearedTiers.filter(isTierId))] : [];
  const difficulty = isTierId(r.difficulty) && isTierUnlocked(r.difficulty, clearedTiers)
    ? r.difficulty
    : DEFAULT_TIER;
  return {
    difficulty,
    ddaSteps: sanitizeDdaSteps(r.ddaSteps),
    clearedTiers,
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

export function gateQuotaForLoop(loop: number, tier = DEFAULT_TIER): number {
  const { first, perLoop, cap } = TIERS[tier].gate;
  return Math.min(cap, first + Math.max(0, Math.floor(loop) - 1) * perLoop);
}

export function wavePhaseAt(elapsed: number): 'build' | 'peak' | 'harvest' {
  const cycleTime = elapsed % WAVE_CYCLE_SECONDS;
  if (cycleTime < WAVE_BUILD_SECONDS) return 'build';
  return cycleTime < WAVE_BUILD_SECONDS + WAVE_PEAK_SECONDS ? 'peak' : 'harvest';
}

export function waveBuildSpacing(tier: TierId): number {
  return WAVE_BUILD_SPACING / TIERS[tier].waveSizeMult;
}

export function waveSpawnCount(waveIndex: number, liveEnemies: number, tier = DEFAULT_TIER, step = 0): number {
  const baseSize = 5 + Math.floor(waveIndex / 2);
  const waveSize = Math.round(baseSize * TIERS[tier].waveSizeMult * ddaMultipliers(step).wave);
  return Math.min(waveSize, Math.max(0, MAX_LIVE_ENEMIES - liveEnemies));
}

export function peakPack(tier: TierId) {
  if (tier === 'easy' || tier === 'beginner') return { slimes: 6, elite: false };
  return { slimes: tier === 'normal' ? 7 : 8, elite: true };
}

export function knightTelegraphSeconds(tier: TierId): number {
  return tier === 'easy' || tier === 'beginner' ? 0.65 : MINION_ATTACKS.knight.windup;
}

// Carry fractional knights across waves so small waves still honor the share modifier.
export function waveEnemyKinds(waveIndex: number, count: number, tier: TierId, knightCarry: number) {
  const baselineKnights = waveIndex >= 2 ? Math.floor((count + 2) / 4) : 0;
  const budget = baselineKnights * TIERS[tier].knightShareMult + knightCarry;
  const knights = Math.floor(budget);
  const kinds = Array.from({ length: count }, (_, i): EnemyKind => {
    const knight = knights === baselineKnights
      ? knights > 0 && i % 4 === 1
      : Math.floor((i + 2) * knights / count) > Math.floor((i + 1) * knights / count);
    return knight ? 'knight' : i % 2 === 0 ? 'slime' : 'goblin';
  });
  return { kinds, knightCarry: budget - knights };
}

export function xpForLevel(level: number): number {
  return Math.round(24 + (level - 1) * 18 + Math.pow(level - 1, 1.25) * 6);
}

export function createRunState(save: MetaSave): RunState {
  const loop = Math.max(1, save.selectedLoop);
  const startMaxHp = 100 + save.upgrades.vitality * 20;
  return {
    tier: save.difficulty,
    step: clampDdaStep(save.ddaSteps[save.difficulty]),
    phase: 'overworld',
    bossPrep: null,
    loop,
    biome: biomeForLoop(loop),
    timeLeft: Math.min(CLOCK_MAX, TIERS[save.difficulty].startClock + save.upgrades.hourglass * 3),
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
    skills: [],
    blessings: {},
    stats: { kills: 0, contactDamage: 0, parries: 0, perfectParries: 0, iais: 0, counterWindows: 0, counterConsumed: 0, bossStuns: 0, shockwaves: 0, blocks: 0, chronoBreaks: 0, parryableHitsTaken: 0, armorBreaks: 0, longestNoHitSeconds: 0, lastDamageAt: 0, maxCombo: 0, bossDmgPct: 0 },
  };
}

export function longestNoHitSeconds(stats: RunState['stats'], activeSeconds: number): number {
  return Math.max(stats.longestNoHitSeconds, activeSeconds - stats.lastDamageAt);
}

export function recordHeroDamage(stats: RunState['stats'], activeSeconds: number): RunState['stats'] {
  return { ...stats, longestNoHitSeconds: longestNoHitSeconds(stats, activeSeconds), lastDamageAt: activeSeconds };
}

export function recordBossHit(stats: RunState['stats'], boss: BossState, newlyStaggered: boolean): RunState['stats'] {
  return { ...stats, bossDmgPct: 1 - boss.hp / boss.maxHp, armorBreaks: stats.armorBreaks + Number(newlyStaggered) };
}

export function addRunTime(run: RunState, seconds: number): void {
  const clockMax = run.phase === 'boss' ? BOSS_CLOCK_MAX : CLOCK_MAX;
  run.timeLeft = Math.min(clockMax, run.timeLeft + seconds);
}

export function bossClockOnEntry(left: number): { base: number; left: number; total: number } {
  return { base: BOSS_TIME_BASE, left, total: Math.min(BOSS_CLOCK_MAX, BOSS_TIME_BASE + left) };
}

export function recordEnemyDefeat(run: RunState): void {
  run.stats.kills += 1;
  addRunTime(run, TIERS[run.tier].killBonus);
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

  const prepSpeed = run.phase === 'boss' && run.bossPrep === 'swiftStep' ? 1 + BOSS_PREP_SPEED_BONUS / 100 : 1;
  const speedMult = (1 + save.upgrades.swiftness * 0.08) * weapon.moveSpeedMult * (feverOn ? 1.35 : 1) * prepSpeed;
  const levelSpeed = Math.min(HERO_LEVEL_SPEED_CAP, Math.max(0, run.level - 1) * HERO_LEVEL_SPEED);
  const dashCdMult = 1 - save.upgrades.swiftness * 0.08;
  const cleaveRange = Math.round(weapon.cleaveRange * (feverOn ? 1.4 : 1));
  const swingInterval = Math.max(0.14, weapon.swingInterval * (feverOn ? 0.76 : 1));

  return {
    atk,
    maxHp,
    dmgReduction,
    moveSpeed: Math.round((HERO_BASE_SPEED + levelSpeed) * speedMult),
    cleaveRange,
    cleaveArcDeg: weapon.cleaveArcDeg,
    swingInterval,
    dashCooldown: DASH_COOLDOWN_SECONDS * dashCdMult,
    goldMult: 1 + save.upgrades.greed * 0.2,
    weapon,
  };
}

export function computeCleaveDamage(
  stats: ComputedHeroStats,
  opts: { isDash?: boolean; isIai?: boolean; isCrit?: boolean; feverActive?: boolean } = {},
): number {
  let mult = 1;
  if (opts.isDash) mult *= 1.85;
  if (opts.isIai) mult *= IAI_DAMAGE_MULT;
  if (opts.isCrit) mult *= 1.45;
  if (opts.feverActive) mult *= 1.25;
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

export function fountainRecovery(run: Pick<RunState, 'tier' | 'hp' | 'maxHp'>) {
  const { fountainHealPct, fountainCooldown } = TIERS[run.tier];
  return {
    healed: Math.min(run.maxHp - run.hp, Math.round(run.maxHp * fountainHealPct / 100)),
    cooldown: fountainCooldown,
    fullHeal: fountainHealPct === 100,
  };
}

export function padUpgradeCost(kind: 'forge' | 'anvil', rank: number, tier: TierId): number | null {
  const table = kind === 'forge' ? FORGE_COSTS : ANVIL_COSTS;
  const baseCost = table[rank];
  return baseCost === undefined ? null : Math.round(baseCost * TIERS[tier].padCostMult);
}

export function shouldShowForgeHint(run: RunState, alreadyShown: boolean): boolean {
  if (alreadyShown || !TIERS[run.tier].forgeHint) return false;
  return [padUpgradeCost('forge', run.weaponTier, run.tier), padUpgradeCost('anvil', run.armorTier, run.tier)]
    .some((cost) => cost !== null && run.gold >= cost);
}

export function applyPadUpgrade(run: RunState, save: MetaSave, kind: 'forge' | 'anvil'): { ok: boolean; gain: number } {
  const tier = kind === 'forge' ? run.weaponTier : run.armorTier;
  const cost = padUpgradeCost(kind, tier, run.tier);
  if (cost === null || run.gold < cost) return { ok: false, gain: 0 };
  run.gold -= cost;
  if (kind === 'forge') {
    const gain = FORGE_ATK_BONUS[tier]!;
    run.weaponTier += 1;
    return { ok: true, gain };
  }
  const gain = ANVIL_HP_BONUS[tier]!;
  run.armorTier += 1;
  const nextStats = computeHeroStats(run, save);
  run.maxHp = nextStats.maxHp;
  run.hp = Math.min(run.maxHp, run.hp + gain);
  return { ok: true, gain };
}

export function grantXpAndGold(
  run: RunState,
  save: MetaSave,
  xpRaw: number,
  goldRaw: number,
): { levelsGained: number } {
  const stats = computeHeroStats(run, save);
  run.gold += Math.round(goldRaw * stats.goldMult);
  run.xp += xpRaw;
  let levelsGained = 0;
  while (run.xp >= run.xpNext) {
    run.xp -= run.xpNext;
    run.level += 1;
    run.xpNext = xpForLevel(run.level);
    levelsGained += 1;
    const nextStats = computeHeroStats(run, save);
    run.maxHp = nextStats.maxHp;
    run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * TIERS[run.tier].levelUpHealPct / 100));
  }
  return { levelsGained };
}

export function combatStatsForLoop(
  kind: EnemyKind | 'boss', loop: number, tier = DEFAULT_TIER, step = 0, activeSeconds = Infinity,
): { atk: number; maxHp: number } {
  const steps = Math.max(0, Math.floor(loop) - 1);
  const earlySteps = Math.min(2, steps);
  const lateSteps = steps - earlySteps;
  const base = BASE_COMBAT_STATS[kind];
  const curve = kind === 'boss' ? BOSS_CURVE : ENEMY_CURVE;
  const atkScale = 1 + earlySteps * curve.earlyAtk + lateSteps * curve.lateAtk;
  const hpScale = 1 + earlySteps * curve.earlyHp + lateSteps * curve.lateHp;
  const hpMult = kind === 'boss' ? BOSS_HP_MULT : 1;
  const spec = TIERS[tier];
  const tierAtk = kind === 'boss' ? spec.bossAtkMult : minionAttackMultiplier(tier, activeSeconds);
  const tierHp = kind === 'boss' ? spec.bossHpMult : spec.minionHpMult;
  return {
    atk: Math.round(Math.round(base.atk * atkScale) * tierAtk * ddaMultipliers(step).atk),
    maxHp: Math.round(Math.round(base.hp * hpScale) * hpMult * tierHp),
  };
}

export function createBossState(loop: number, tier = DEFAULT_TIER, step = 0): BossState {
  const { atk, maxHp } = combatStatsForLoop('boss', loop, tier, step);
  return { hp: maxHp, maxHp, atk, stagger: 0, staggerTimer: 0, staggerDamageTaken: 0, enraged: false, nextLockLine: 0, lockArmed: false, parryStunMeter: 0, parryStunTimer: 0, lastParryStunMs: -Infinity };
}

export function bossDifficulty({ sinceReflect, timeLeft, hpRatio }: { sinceReflect: number; timeLeft: number; hpRatio: number }, tier = DEFAULT_TIER, step = 0): {
  armorMult: number;
  cooldownMult: number;
  meleeDamageMult: number;
  fireballSpeedMult: number;
} {
  const noReflectPressure = Math.min(1, Math.max(0, (sinceReflect - NO_REFLECT_DELAY) / NO_REFLECT_RAMP));
  const timeSurplus = Math.max(0, timeLeft - TIME_SURPLUS_THRESHOLD);
  const mercy = TIERS[tier].mercy;
  const hpMercy = mercy && hpRatio <= mercy.threshold ? mercy : null;
  const noReflectCooldown = 1 + noReflectPressure * (NO_REFLECT_COOLDOWN_MULT - 1);
  const timeSurplusCooldown = Math.max(TIME_SURPLUS_COOLDOWN_FLOOR, 1 - timeSurplus / TIME_SURPLUS_COOLDOWN_SCALE);
  const cooldown = noReflectCooldown * timeSurplusCooldown * (hpMercy?.cooldownMult ?? 1);
  const noReflectMeleeDamage = 1 + noReflectPressure * (NO_REFLECT_MELEE_DAMAGE_MULT - 1);
  return {
    armorMult: TIERS[tier].armorMult,
    cooldownMult: Math.min(BOSS_COOLDOWN_MAX, Math.max(BOSS_COOLDOWN_MIN, cooldown)) * ddaMultipliers(step).cooldown,
    meleeDamageMult: noReflectMeleeDamage * (hpMercy?.meleeMult ?? 1),
    fireballSpeedMult: 1 + Math.min(TIME_SURPLUS_FIREBALL_SPEED_CAP, timeSurplus / TIME_SURPLUS_FIREBALL_SPEED_SCALE),
  };
}

export function stepBossAiTimer(timer: number, dt: number, enraged: boolean, cooldownMult: number): number {
  return timer - dt * (enraged ? 1.28 : 1) / cooldownMult;
}

export type DashTechnique = 'dash' | 'iai';

export interface GuardState {
  guardHeld: boolean;
  lastPressMs: number;
  lastWindowOpenMs: number;
  iaiArmed: boolean;
}

export function initialGuard(): GuardState {
  return { guardHeld: false, lastPressMs: -Infinity, lastWindowOpenMs: -Infinity, iaiArmed: false };
}

export function pressGuard(state: GuardState, nowMs: number): GuardState {
  if (state.guardHeld) return state;
  return {
    guardHeld: true,
    lastPressMs: nowMs,
    lastWindowOpenMs: nowMs,
    iaiArmed: true,
  };
}

export function releaseGuard(state: GuardState, keepParryWindow = false): GuardState {
  return { ...disarmGuardTiming(state), guardHeld: false, lastWindowOpenMs: keepParryWindow ? state.lastWindowOpenMs : -Infinity };
}

export function disarmGuardTiming(state: GuardState): GuardState {
  return { ...state, lastWindowOpenMs: -Infinity, iaiArmed: false };
}

export function guardHoldActive(state: GuardState, nowMs: number): boolean {
  return state.guardHeld && nowMs - state.lastPressMs >= GUARD_HOLD_MS;
}

export function releaseTechnique(state: GuardState, leadMs: number | null, nowMs: number): DashTechnique | 'tap' | null {
  if (!state.guardHeld) return null;
  if (!guardHoldActive(state, nowMs)) return 'tap';
  return state.iaiArmed && leadMs !== null && leadMs >= 0 && leadMs <= IAI_WINDOW_MS ? 'iai' : 'dash';
}

export function dashSlashHits(dx: number, dy: number, range: number = DASH_SLASH_RADIUS, targetRadius = 0): boolean {
  return Math.hypot(dx, dy) <= range + targetRadius;
}

export function parryWindowMs(tier: TierId, masteryOwned = false, prep: BossPrep | null = null): number {
  return PARRY_WINDOWS_MS[tier] + (masteryOwned ? SKILL_EFFECTS['parry-mastery'].windowMs : 0)
    + (prep === 'parryFocus' ? PARRY_FOCUS_MS : 0);
}

export interface IncomingHitTiming {
  impactMs: number;
  lastWindowOpenMs: number;
  windowMs: number;
  guardHeld: boolean;
}

export type GuardOutcome = 'parry' | 'block' | 'hit';

export function classifyIncomingHit({ impactMs, lastWindowOpenMs, windowMs, guardHeld }: IncomingHitTiming): GuardOutcome {
  const elapsed = impactMs - lastWindowOpenMs;
  if (elapsed >= 0 && elapsed <= windowMs) return 'parry';
  return guardHeld ? 'block' : 'hit';
}

export function guardDamage(damage: number, outcome: GuardOutcome): number {
  if (outcome === 'parry') return 0;
  return damage * (outcome === 'block' ? GUARD_DAMAGE_MULT : 1);
}

export function blockEarlyByMs(timing: IncomingHitTiming, lastPressMs: number): number | undefined {
  const sincePress = timing.impactMs - lastPressMs;
  if (sincePress <= timing.windowMs || sincePress > PARRY_EARLY_MS || classifyIncomingHit(timing) !== 'block') return undefined;
  return sincePress - timing.windowMs;
}

export function chronoBreakChainTarget(tier: TierId): number {
  return tier === 'easy' || tier === 'beginner' ? 2 : 3;
}

export function liveParryChain(chain: number, lastParryMs: number, nowMs: number): number {
  return nowMs - lastParryMs <= CHRONO_BREAK_CHAIN_GAP_MS ? chain : 0;
}

export function chronoBreakActive(expiresMs: number, nowMs: number): boolean {
  return nowMs < expiresMs;
}

export function chronoBreakEnd(nowMs: number): number {
  return nowMs + CHRONO_BREAK_SECONDS * 1000;
}

export function enemyTimeScale(expiresMs: number, nowMs: number): number {
  return chronoBreakActive(expiresMs, nowMs) ? CHRONO_BREAK_ENEMY_SPEED : 1;
}

export function perfectRate({ parries, blocks, parryableHitsTaken }: Pick<RunState['stats'], 'parries' | 'blocks' | 'parryableHitsTaken'>): number {
  const total = parries + blocks + parryableHitsTaken;
  return total === 0 ? 0 : parries / total;
}

/** Time to the near edge of the target along the projectile's current velocity. */
export function timeToContactMs(dx: number, dy: number, vx: number, vy: number, radius: number): number | null {
  if (dx * dx + dy * dy <= radius * radius) return 0;
  const speed = Math.hypot(vx, vy);
  if (speed === 0) return null;
  const along = (dx * vx + dy * vy) / speed;
  const cross = (dx * vy - dy * vx) / speed;
  if (along < 0 || Math.abs(cross) > radius) return null;
  return (along - Math.sqrt(radius * radius - cross * cross)) / speed * 1000;
}

export function strikeTimingMs(
  dx: number, dy: number, vx: number, vy: number, radius: number, windup: number, active: number,
): number | null {
  if (active <= 0) return null;
  const travel = timeToContactMs(dx, dy, vx, vy, radius);
  if (travel === null || travel > active * 1000) return null;
  return windup * 1000 + travel;
}

export function minionStrikeConnects(
  { lungeTimer, stunTimer, strikeSpent }: { lungeTimer: number; stunTimer: number; strikeSpent: boolean },
  distance: number,
): boolean {
  return lungeTimer > 0 && stunTimer <= 0 && !strikeSpent && distance <= MINION_STRIKE_RADIUS;
}

export function bossStaggerGain(tier: TierId, hit: BossHitSource, masteryOwned = false): number {
  if (hit === 'reflected-fireball') {
    return masteryOwned ? SKILL_EFFECTS['parry-mastery'].stagger : BOSS_STAGGER_BY_HIT[hit];
  }
  return TIERS[tier].parryRequired && hit !== 'parried-strike' ? 0 : BOSS_STAGGER_BY_HIT[hit];
}

export function applyBossDamage(
  current: BossState,
  dmg: number,
  hit: BossHitSource,
  masteryOwned = false,
  tier = DEFAULT_TIER,
) {
  const boss = { ...current };
  const staggered = boss.staggerTimer > 0;
  const armorMult = TIERS[tier].armorMult;
  const stunned = staggered || boss.parryStunTimer > 0;
  const floorMult = stunned ? Math.max(BOSS_STUNNED_DAMAGE_FLOOR, armorMult) : armorMult;
  const budget = staggered
    ? Math.max(0, Math.floor(boss.maxHp * BOSS_STAGGER_DAMAGE_CAP) - boss.staggerDamageTaken)
    : 0;
  const raw = Math.max(0, dmg);
  const doubledDamage = Math.min(budget, Math.round(raw * BOSS_STAGGER_DAMAGE_MULT));
  const scaledDamage = raw * floorMult;
  const floorDamage = scaledDamage > 0
    ? Math.max(1, stunned ? Math.ceil(scaledDamage) : Math.round(scaledDamage))
    : 0;
  const remainingRaw = Math.max(0, raw - doubledDamage / BOSS_STAGGER_DAMAGE_MULT);
  const requestedDamage = Math.min(boss.hp,
    Math.max(floorDamage, doubledDamage + Math.round(remainingRaw * floorMult)));

  const lines = TIERS[tier].lockLines;
  let targetHp = boss.hp - requestedDamage;
  for (let i = boss.nextLockLine; i < lines.length; i++) {
    const lineHp = Math.ceil(boss.maxHp * lines[i]!);
    if (targetHp >= lineHp) break;
    if (!boss.lockArmed) {
      targetHp = lineHp;
      break;
    }
    boss.nextLockLine++;
    boss.lockArmed = false;
  }
  const damage = boss.hp - targetHp;
  boss.hp = targetHp;
  if (staggered) boss.staggerDamageTaken += Math.min(damage, doubledDamage);
  let newlyStaggered = false;
  if (!staggered && boss.hp > 0) {
    boss.stagger = Math.min(100, boss.stagger + bossStaggerGain(tier, hit, masteryOwned));
    if (boss.stagger >= 100) {
      boss.stagger = 0;
      boss.staggerTimer = 3.0;
      boss.staggerDamageTaken = 0;
      boss.lockArmed = boss.nextLockLine < lines.length;
      newlyStaggered = true;
    }
  }
  const newlyEnraged = !boss.enraged && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5;
  if (newlyEnraged) boss.enraged = true;
  return { boss, damage, armorBlocked: damage < requestedDamage, defeated: boss.hp <= 0, newlyStaggered, newlyEnraged };
}

const SHARDS_PER_WIN_SECOND = 0.5;

export function calculateRunShards(run: RunState, save: MetaSave, won: boolean): number {
  const greedMult = 1 + save.upgrades.greed * 0.2;
  const loopMult = 1 + (run.loop - 1) * 0.4;
  const base =
    Math.min(run.stats.kills, gateQuotaForLoop(run.loop, run.tier)) * 0.75 +
    run.level * 5 +
    Math.floor(run.stats.bossDmgPct * 20) +
    (won ? 15 + run.timeLeft * SHARDS_PER_WIN_SECOND : 0);
  return Math.max(8, Math.round(base * greedMult * loopMult * TIERS[run.tier].shardMult));
}

export function summarizeRun(
  run: RunState, save: MetaSave, reason: RunSummary['reason'], activeSeconds: number, boss?: BossState,
): RunSummary {
  const won = reason === 'victory';
  const progress = run.phase === 'boss' && boss
    ? { bossHpPct: Math.round(100 * boss.hp / boss.maxHp) }
    : { killsToGate: Math.max(0, gateQuotaForLoop(run.loop, run.tier) - run.stats.kills) };
  return {
    tier: run.tier,
    quota: gateQuotaForLoop(run.loop, run.tier),
    reachedBoss: boss !== undefined,
    hpRatio: run.hp / run.maxHp,
    won,
    reason,
    loop: run.loop,
    biome: run.biome,
    level: run.level,
    kills: run.stats.kills,
    parries: run.stats.parries,
    perfectParries: run.stats.perfectParries,
    iais: run.stats.iais,
    counterWindows: run.stats.counterWindows,
    counterConsumed: run.stats.counterConsumed,
    bossStuns: run.stats.bossStuns,
    shockwaves: run.stats.shockwaves,
    blocks: run.stats.blocks,
    chronoBreaks: run.stats.chronoBreaks,
    perfectRate: perfectRate(run.stats),
    skills: [...run.skills],
    armorBreaks: run.stats.armorBreaks,
    longestNoHitSeconds: longestNoHitSeconds(run.stats, activeSeconds),
    bossDmgPct: run.stats.bossDmgPct,
    shardsEarned: calculateRunShards(run, save, won),
    timeLeft: run.timeLeft,
    activeSeconds,
    ...progress,
  };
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
