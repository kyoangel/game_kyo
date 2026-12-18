export const TIER_IDS = ['easy', 'beginner', 'normal', 'hard', 'demon'] as const;
export type TierId = typeof TIER_IDS[number];
export const DEFAULT_TIER: TierId = 'beginner';

interface TierSpec {
  skulls: number;
  minionAtkMult: number;
  minionHpMult: number;
  bossAtkMult: number;
  bossHpMult: number;
  armorMult: number;
  lockLines: readonly number[];
  parryRequired: boolean;
  gate: { first: number; perLoop: number; cap: number };
  startClock: number;
  killBonus: number;
  levelUpHealPct: number;
  vampiricMult: number;
  fountainHealPct: number;
  fountainCooldown: number;
  padCostMult: number;
  waveSizeMult: number;
  knightShareMult: number;
  mercy: { threshold: number; cooldownMult: number; meleeMult: number } | null;
  shardMult: number;
  unlockAfter: TierId | null;
  forgeHint: boolean;
}

const FULL_MERCY = { threshold: 0.35, cooldownMult: 1.35, meleeMult: 0.8 };
const HARD_LOCK_LINES = [0.66, 0.33] as const;

export const TIERS: Readonly<Record<TierId, TierSpec>> = {
  easy: {
    skulls: 0, minionAtkMult: 0.6, minionHpMult: 0.8, bossAtkMult: 0.6, bossHpMult: 0.7,
    armorMult: 0.30, lockLines: [], parryRequired: false, gate: { first: 42, perLoop: 4, cap: 58 },
    levelUpHealPct: 25, vampiricMult: 1, fountainHealPct: 100, fountainCooldown: 6, padCostMult: 0.8,
    startClock: 40, killBonus: 1.2, waveSizeMult: 0.8, knightShareMult: 0.5,
    mercy: { ...FULL_MERCY, threshold: 0.5 }, shardMult: 0.6, unlockAfter: null, forgeHint: false,
  },
  beginner: {
    skulls: 1, minionAtkMult: 1, minionHpMult: 1, bossAtkMult: 1.2, bossHpMult: 1,
    armorMult: 0.12, lockLines: [], parryRequired: false, gate: { first: 66, perLoop: 5, cap: 88 },
    levelUpHealPct: 25, vampiricMult: 1, fountainHealPct: 100, fountainCooldown: 6, padCostMult: 1,
    startClock: 35, killBonus: 1, waveSizeMult: 1, knightShareMult: 1,
    mercy: FULL_MERCY, shardMult: 0.85, unlockAfter: null, forgeHint: false,
  },
  normal: {
    skulls: 2, minionAtkMult: 1.7, minionHpMult: 1.25, bossAtkMult: 1.25, bossHpMult: 1.1,
    armorMult: 0.08, lockLines: [], parryRequired: false, gate: { first: 92, perLoop: 6, cap: 118 },
    levelUpHealPct: 0, vampiricMult: 0.09, fountainHealPct: 50, fountainCooldown: 15, padCostMult: 2.5,
    startClock: 30, killBonus: 0.8, waveSizeMult: 1.1, knightShareMult: 1.25,
    mercy: FULL_MERCY, shardMult: 1, unlockAfter: null, forgeHint: true,
  },
  hard: {
    skulls: 3, minionAtkMult: 1.9, minionHpMult: 1.5, bossAtkMult: 1.45, bossHpMult: 1.5,
    armorMult: 0.10, lockLines: HARD_LOCK_LINES, parryRequired: true, gate: { first: 112, perLoop: 7, cap: 142 },
    levelUpHealPct: 0, vampiricMult: 0.075, fountainHealPct: 30, fountainCooldown: 20, padCostMult: 2,
    startClock: 28, killBonus: 0.7, waveSizeMult: 1.2, knightShareMult: 1.25,
    mercy: { threshold: FULL_MERCY.threshold, cooldownMult: 1, meleeMult: 0.9 },
    shardMult: 1.4, unlockAfter: 'normal', forgeHint: true,
  },
  demon: {
    skulls: 4, minionAtkMult: 2.4, minionHpMult: 1.8, bossAtkMult: 1.75, bossHpMult: 1.6,
    armorMult: 0, lockLines: [], parryRequired: true, gate: { first: 126, perLoop: 8, cap: 156 },
    levelUpHealPct: 0, vampiricMult: 0.065, fountainHealPct: 20, fountainCooldown: 25, padCostMult: 2.5,
    startClock: 25, killBonus: 0.6, waveSizeMult: 1.3, knightShareMult: 1.5,
    mercy: null, shardMult: 2.4, unlockAfter: 'hard', forgeHint: true,
  },
};

export const PARRY_WINDOWS_MS: Readonly<Record<TierId, number>> = {
  easy: 260, beginner: 220, normal: 160, hard: 120, demon: 90,
};
export const PARRY_LOCKOUT_MS = 450;
export const PARRY_RELEASE_HOLD_MS = 200;
export const PARRY_EARLY_MS = 700;
export const PARRY_LATE_MS = 250;
export const PARRY_FOCUS_MS = 60;
export const CHRONO_BREAK_CHAIN_GAP_MS = 6_000;
export const CHRONO_BREAK_SECONDS = 2.5;
export const CHRONO_BREAK_ENEMY_SPEED = 0.35;
export const GUARD_MOVE_MULT = 0.6;
export const GUARD_DAMAGE_MULT = 0.35;
export const PARRY_STUN_SECONDS = 1.2;
export const PARRY_PUNISH_MULT = 3;

const MAX_DDA_STEP = 2;
const ATK_PER_STEP = 0.06;
const WAVE_PER_STEP = 0.05;
const COOLDOWN_PER_STEP = 0.04;
const START_GRACE_SECONDS = 10;
const START_GRACE_MINION_ATK_CAP = 1.0;
const MIN_LOSS_SECONDS = 15;
const MIN_LOSS_QUOTA_SHARE = 0.25;
const DOMINANT_WIN_HP = 0.5;
export const FAN_INTERVAL = 3.5;
export const FAN_CHARGE_TIME = 0.45;
// Allow for maximum mercy, the slowest DDA step, and one simulation frame.
const FAN_CHARGE_LEAD = 0.75;

export function isTierId(value: unknown): value is TierId {
  return TIER_IDS.some((tier) => tier === value);
}

export function isTierUnlocked(tier: TierId, clearedTiers: readonly TierId[]): boolean {
  const requirement = TIERS[tier].unlockAfter;
  return requirement === null || clearedTiers.includes(requirement);
}

export function clampDdaStep(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(-MAX_DDA_STEP, Math.min(MAX_DDA_STEP, Math.trunc(value))) || 0;
}

export function defaultDdaSteps(): Record<TierId, number> {
  return { easy: 0, beginner: 0, normal: 0, hard: 0, demon: 0 };
}

export function sanitizeDdaSteps(raw: unknown): Record<TierId, number> {
  const steps = defaultDdaSteps();
  if (raw && typeof raw === 'object') {
    const saved = raw as Partial<Record<TierId, unknown>>;
    for (const tier of TIER_IDS) steps[tier] = clampDdaStep(saved[tier]);
  }
  return steps;
}

export function ddaMultipliers(step: number) {
  const bounded = clampDdaStep(step);
  return {
    atk: 1 + ATK_PER_STEP * bounded,
    wave: 1 + WAVE_PER_STEP * bounded,
    cooldown: 1 - COOLDOWN_PER_STEP * bounded,
  };
}

export function minionAttackMultiplier(tier: TierId, activeSeconds: number): number {
  const base = TIERS[tier].minionAtkMult;
  return activeSeconds < START_GRACE_SECONDS ? Math.min(base, START_GRACE_MINION_ATK_CAP) : base;
}

export function vampiricHealAmount(maxHp: number, percent: number, tier: TierId): number {
  return Math.max(0, Math.round(maxHp * percent * TIERS[tier].vampiricMult / 100));
}

export interface DdaOutcome {
  reason: 'victory' | 'defeat' | 'timeUp' | 'quit' | 'restart';
  activeSeconds: number;
  kills: number;
  quota: number;
  reachedBoss: boolean;
  hpRatio: number;
}

export function nextDdaStep(step: number, outcome: DdaOutcome): number {
  let change = 0;
  if (outcome.reason === 'victory') {
    change = Number(outcome.hpRatio >= DOMINANT_WIN_HP);
  } else if (outcome.reason === 'defeat' || outcome.reason === 'timeUp') {
    const progressed = outcome.reachedBoss || outcome.kills >= outcome.quota * MIN_LOSS_QUOTA_SHARE;
    change = outcome.activeSeconds >= MIN_LOSS_SECONDS && progressed ? -1 : 0;
  }
  return clampDdaStep(clampDdaStep(step) + change);
}

export function stepFanTimer(elapsed: number, dt: number, staggered: boolean): number {
  return staggered ? elapsed : Math.min(FAN_INTERVAL, elapsed + dt);
}

export function fanIsDue(elapsed: number): boolean {
  return elapsed >= FAN_INTERVAL;
}

export function fanChargeIsDue(elapsed: number): boolean {
  return elapsed >= FAN_INTERVAL - FAN_CHARGE_LEAD;
}
