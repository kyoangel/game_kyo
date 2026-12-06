import type { RunStats } from './missions.ts';

/** Registry key the play scene writes before game over, for the results hook. */
export const RUN_STATE_KEY = 'dd:run';

export interface RunState {
  /** Stage number played. */
  stage: number;
  /** clear: the boss script ran to its end. fail: a fatal hit (or End run). */
  outcome: 'clear' | 'fail';
  /** Difficulty clock at the end (whole seconds). */
  clock: number;
  /** Real seconds survived this try: floor(clock - stage.clockStart). Earns coins. */
  seconds: number;
  stars: number;
  /** stats.runs = 1; bossReached / bossCleared are 0 or 1. */
  stats: RunStats;
}
