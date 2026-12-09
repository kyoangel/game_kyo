import type { RunStats } from './missions.ts';

/** Registry key the play scene writes before game over, for the results hook. */
export const RUN_STATE_KEY = 'dd:run';

export interface RunState {
  /** Stage number played. */
  stage: number;
  /** clear: the boss lost all its HP. fail: a fatal hit (or End run). */
  outcome: 'clear' | 'fail';
  /** Stage seconds at the end (whole seconds). */
  clock: number;
  /** Real seconds of this try, floor(stage time). Earns coins. */
  seconds: number;
  /** Stars picked up or eaten this try (banked to the Shop wallet at results). */
  stars: number;
  /** Boss moves survived / in the fight, boss HP segments left / at the start. */
  movesSurvived: number;
  movesTotal: number;
  hpLeft: number;
  hpMax: number;
  /** stats.runs = 1; bossReached / bossCleared / flawless are 0 or 1. */
  stats: RunStats;
}
