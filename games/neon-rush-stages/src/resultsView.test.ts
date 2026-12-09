import { describe, expect, it } from 'vitest';
import { retryButtonKey } from './resultsView.ts';

describe('retryButtonKey', () => {
  it('a clear of a stage that has a next stage reads "Next stage"', () => {
    expect(retryButtonKey('clear', 1, 2)).toBe('nextStage');
  });
  it('a clear of the last stage replays it', () => {
    expect(retryButtonKey('clear', 2, 2)).toBe('playAgain');
  });
  it('a fail is always "Play again"', () => {
    expect(retryButtonKey('fail', 1, 2)).toBe('playAgain');
  });
});
