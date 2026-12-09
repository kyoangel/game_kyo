export type RetryKey = 'nextStage' | 'playAgain';

/** Label of the always-present retry button: "Next stage" after a clear that has a next stage, else "Play again". */
export function retryButtonKey(outcome: 'clear' | 'fail', stage: number, stageCount: number): RetryKey {
  return outcome === 'clear' && stage < stageCount ? 'nextStage' : 'playAgain';
}
