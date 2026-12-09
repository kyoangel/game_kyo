import type { MusicMode } from '@gf/game-kit';
import type { PatternId } from './bossScript.ts';
import { OVERDRIVE_T } from './difficulty.ts';
import type { StagePlan } from './stagePlan.ts';

export const STAGE_BANNER_SECONDS = 2;
/** The STAGE CLEAR banner and the pause before the results open after the last HP segment breaks. */
export const CLEAR_BANNER_SECONDS = 2;

export type StageBanner = { kind: 'stage' } | { kind: 'boss' } | { kind: 'move'; index: number; pattern: PatternId };

/** Which big centre banner (if any) is due at stage time `t`. Windows are disjoint (tested). The win banner is shown by the scene. */
export function bannerAt(plan: StagePlan, t: number): StageBanner | null {
  if (t >= 0 && t < STAGE_BANNER_SECONDS) return { kind: 'stage' };
  const first = plan.moves[0];
  if (first && t >= plan.collectEnd && t < first.bannerAt) return { kind: 'boss' };
  for (const m of plan.moves) {
    if (t >= m.bannerAt && t < m.throwAt) return { kind: 'move', index: m.index, pattern: m.def.pattern };
  }
  return null;
}

/** Chomp first, then Overdrive speeds, then the boss fight plays the Rush loop (no new audio). */
export function musicModeFor(i: { chomping: boolean; clock: number; inBoss: boolean }): MusicMode {
  if (i.chomping) return 'chomp';
  if (i.clock >= OVERDRIVE_T) return 'overdrive';
  if (i.inBoss) return 'rush';
  return 'normal';
}
