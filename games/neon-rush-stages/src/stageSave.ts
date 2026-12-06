import { STAGES, type StageDef } from './stages.ts';

export type MedalTier = 0 | 1 | 2 | 3;
export const MEDAL_IDS = ['', 'bronze', 'silver', 'gold'] as const;

export interface StageSave {
  v: 1;
  /** Highest unlocked stage number. */
  unlocked: number;
  /** Stage the next run starts at (always unlocked): where you died, or the next stage after a clear. */
  selected: number;
  /** Best medal tier per stage number; 0 = not cleared yet. */
  medals: Record<number, MedalTier>;
  /** Consecutive deaths per stage since its last clear (feeds Boss Aid). */
  fails: Record<number, number>;
}

export const BOSS_AID_FAILS = 3;
export const MEDAL_STEP_COINS = 10;

export function defaultStageSave(): StageSave {
  return { v: 1, unlocked: 1, selected: 1, medals: {}, fails: {} };
}

const MAX = STAGES.length;
const int = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fallback;

export function sanitizeStageSave(raw: unknown): StageSave {
  const out = defaultStageSave();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const medals = rec(o.medals);
  const fails = rec(o.fails);
  for (let n = 1; n <= MAX; n++) {
    const m = int(medals[n], 0, 3, 0);
    if (m > 0) out.medals[n] = m as MedalTier;
    const f = int(fails[n], 0, 99, 0);
    if (f > 0) out.fails[n] = f;
  }
  let unlocked = int(o.unlocked, 1, MAX, 1);
  // A stage cleared always unlocks the next one, even if the saved `unlocked` is stale.
  for (const k of Object.keys(out.medals)) unlocked = Math.max(unlocked, Math.min(MAX, Number(k) + 1));
  out.unlocked = unlocked;
  out.selected = int(o.selected, 1, unlocked, Math.min(unlocked, 1));
  return out;
}

/** Medal for a clear: Gold = no shield used up, Silver = one, Bronze = the rest. */
export function medalTier(shieldBlocks: number): MedalTier {
  return shieldBlocks <= 0 ? 3 : shieldBlocks === 1 ? 2 : 1;
}

export interface StageOutcome { stage: number; cleared: boolean; shieldBlocks: number }
export interface StageResult {
  save: StageSave;
  firstClear: boolean;
  /** Stage number unlocked by this clear, or null. */
  unlockedNext: number | null;
  tier: MedalTier;
  previousTier: MedalTier;
}

export function applyStageOutcome(prev: StageSave, o: StageOutcome): StageResult {
  const save: StageSave = { v: 1, unlocked: prev.unlocked, selected: prev.selected, medals: { ...prev.medals }, fails: { ...prev.fails } };
  const previousTier = prev.medals[o.stage] ?? 0;
  if (!o.cleared) {
    save.fails[o.stage] = (prev.fails[o.stage] ?? 0) + 1;
    save.selected = o.stage;
    return { save, firstClear: false, unlockedNext: null, tier: 0, previousTier };
  }
  const tier = medalTier(o.shieldBlocks);
  save.medals[o.stage] = Math.max(previousTier, tier) as MedalTier;
  delete save.fails[o.stage];
  const next = o.stage + 1;
  let unlockedNext: number | null = null;
  if (next <= MAX && next > save.unlocked) {
    save.unlocked = next;
    unlockedNext = next;
  }
  save.selected = next <= MAX ? next : o.stage;
  return { save, firstClear: previousTier === 0, unlockedNext, tier, previousTier };
}

/** Failed the same stage BOSS_AID_FAILS times in a row: the next try starts with a free shield. */
export function bossAid(save: StageSave, stage: number): boolean {
  return (save.fails[stage] ?? 0) >= BOSS_AID_FAILS;
}

/** Star coins for a clear: first clear pays the stage bonus plus a step per extra medal tier; later clears pay the replay amount plus a step per improvement. */
export function clearCoins(s: StageDef, previousTier: MedalTier, tier: MedalTier): number {
  if (previousTier === 0) return s.firstClearCoins + MEDAL_STEP_COINS * (tier - 1);
  return s.replayCoins + (tier > previousTier ? MEDAL_STEP_COINS * (tier - previousTier) : 0);
}
