import { bossStartClock, stageEndClock, type StageDef } from './stages.ts';
import { OVERDRIVE_T, isSurge } from './difficulty.ts';
import { isRush } from './waves.ts';
import type { MusicMode } from '@gf/game-kit';

export const STAGE_BANNER_SECONDS = 2;
export const BOSS_BANNER_SECONDS = 2;
export const PHASE_BANNER_SECONDS = 1.2;
export const CLEAR_BANNER_SECONDS = 2;

export type StageBanner = { kind: 'stage' } | { kind: 'boss' } | { kind: 'phase'; phase: 1 | 2 } | { kind: 'clear' };

/** Which big centre banner (if any) is due at `clock`. Windows are disjoint and never overlap a rush warning (tested). */
export function bannerAt(s: StageDef, clock: number): StageBanner | null {
  const local = clock - s.clockStart;
  if (local >= 0 && local < STAGE_BANNER_SECONDS) return { kind: 'stage' };
  const b0 = bossStartClock(s);
  if (clock >= b0 && clock < b0 + BOSS_BANNER_SECONDS) return { kind: 'boss' };
  let start = b0;
  for (let i = 0; i < 3; i++) {
    if (i > 0 && clock >= start && clock < start + PHASE_BANNER_SECONDS) return { kind: 'phase', phase: i as 1 | 2 };
    start += s.boss.phases[i]!.len;
  }
  if (clock >= stageEndClock(s) && clock < stageEndClock(s) + CLEAR_BANNER_SECONDS) return { kind: 'clear' };
  return null;
}

/** Same rule as the endless game's musicMode, plus: the boss fight plays the Rush loop (no new audio). */
export function musicModeFor(i: { chomping: boolean; clock: number; inBoss: boolean }): MusicMode {
  if (i.chomping) return 'chomp';
  if (i.clock >= OVERDRIVE_T) return 'overdrive';
  if (isRush(i.clock) || isSurge(i.clock) || i.inBoss) return 'rush';
  return 'normal';
}
