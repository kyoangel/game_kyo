import { describe, expect, it } from 'vitest';
import { decodeProgress, progressScore, progressText, stageResultsText } from './stageProgress.ts';
import { STAGES } from './stages.ts';

const [s1, s2] = [STAGES[0]!, STAGES[1]!];
const t = (k: string): string => ({
  resultTitleClear: 'Stage {n} clear!', resultTitleMoves: 'Stage {n} - {k}/{m} moves', resultTitleFail: 'Stage {n}',
  progressLabel: 'Progress', progressBest: 'Best', progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%',
})[k] ?? k;

describe('progressScore', () => {
  it('a clear of stage n is exactly n * 100', () => {
    expect(progressScore(s1, 'clear', 5)).toBe(100);
    expect(progressScore(s2, 'clear', 6)).toBe(200);
  });
  it('a fail is the stage base plus the share of moves survived, clamped to 1..99', () => {
    expect(progressScore(s1, 'fail', 3)).toBe(60);
    expect(progressScore(s2, 'fail', 3)).toBe(150);
    expect(progressScore(s1, 'fail', 0)).toBe(1);
    expect(progressScore(s1, 'fail', 99)).toBe(99);
  });
  it('a later stage always scores higher than any fail of an earlier one', () => {
    expect(progressScore(s2, 'fail', 0)).toBeGreaterThan(progressScore(s1, 'clear', 5) - 1);
  });
});

describe('decodeProgress / progressText', () => {
  it('round-trips clears and fails', () => {
    expect(decodeProgress(200)).toEqual({ stage: 2, pct: 100, cleared: true });
    expect(decodeProgress(160)).toEqual({ stage: 2, pct: 60, cleared: false });
    expect(progressText(t, 160)).toBe('Stage 2 - 60%');
    expect(progressText(t, 200)).toBe('Stage 2 cleared');
  });
});

describe('stageResultsText (one headline)', () => {
  it('a clear: "Stage N clear!"', () => {
    expect(stageResultsText(t, 100, 100, { stage: 1, outcome: 'clear', movesSurvived: 5, movesTotal: 5 }).title).toBe('Stage 1 clear!');
    expect(stageResultsText(t, 200, 200).title).toBe('Stage 2 clear!');
  });
  it('a fail with its run: "Stage N - k/m moves"; without a run it still names the stage', () => {
    expect(stageResultsText(t, 160, 160, { stage: 2, outcome: 'fail', movesSurvived: 3, movesTotal: 6 }).title).toBe('Stage 2 - 3/6 moves');
    expect(stageResultsText(t, 163, 163).title).toBe('Stage 2');
  });
  it('score, label and best use the progress texts', () => {
    const r = stageResultsText(t, 160, 100);
    expect([r.scoreLabel, r.score, r.best]).toEqual(['Progress', 'Stage 2 - 60%', 'Best: Stage 1 cleared']);
    expect(stageResultsText(t, 160, 0).best).toBe('Best: -');
  });
});
