export type RetryKey = 'nextStage' | 'playAgain';

/** Label of the always-present retry button: "Next stage" after a clear that has a next stage, else "Play again". */
export function retryButtonKey(outcome: 'clear' | 'fail', stage: number, stageCount: number): RetryKey {
  return outcome === 'clear' && stage < stageCount ? 'nextStage' : 'playAgain';
}

export interface ResultsRows {
  rank: number; summary: number; hook1: number; hook2: number; goal: number; bar: number; x2: number; boost: number; retry: number;
}

/** Y of every row of the game's results column. `top` comes from the kit (`ctx.top`), `h` is the canvas height. */
export function resultsRows(land: boolean, top: number, h: number): ResultsRows {
  if (land) {
    return { rank: 60, summary: top + 8, hook1: top + 40, hook2: top + 70, goal: top + 100, bar: top + 130, x2: top + 190, boost: Math.round(top + 330), retry: Math.round(top + 560) };
  }
  return { rank: 60, summary: top - 24, hook1: top + 14, hook2: top + 44, goal: top + 92, bar: top + 122, x2: top + 190, boost: Math.round(h * 0.745), retry: Math.round(h * 0.84) };
}
