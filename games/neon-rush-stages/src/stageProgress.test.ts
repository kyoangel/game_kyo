import { describe, expect, it } from 'vitest';
import { barState, decodeProgress, progressScore, progressText, stageResultsText } from './stageProgress.ts';
import { STAGES, bossStartClock } from './stages.ts';

const s1 = STAGES[0]!;
const s2 = STAGES[1]!;

describe('barState', () => {
  it('ramp: fills toward the boss and counts the seconds left', () => {
    expect(barState(s1, 0)).toEqual({ mode: 'ramp', frac: 0, seconds: 55, phase: -1, ticks: [] });
    expect(barState(s1, 27.5)).toMatchObject({ mode: 'ramp', frac: 0.5, seconds: 28 });
  });
  it('boss: starts full, drains while you survive, shows the phase and two notches', () => {
    const b0 = barState(s1, bossStartClock(s1));
    expect(b0).toMatchObject({ mode: 'boss', frac: 1, seconds: 30, phase: 0 });
    expect(b0.ticks).toHaveLength(2);
    expect(b0.ticks[0]).toBeCloseTo(2 / 3, 9);
    expect(b0.ticks[1]).toBeCloseTo(1 / 3, 9);
    expect(barState(s1, bossStartClock(s1) + 15)).toMatchObject({ frac: 0.5, seconds: 15, phase: 1 });
    expect(barState(s1, bossStartClock(s1) + 29.5)).toMatchObject({ phase: 2, seconds: 1 });
  });
  it('clear: empty bar', () => {
    expect(barState(s1, 85)).toMatchObject({ mode: 'clear', frac: 0, seconds: 0 });
  });
  it('uses stage-local time for later stages', () => {
    expect(barState(s2, s2.clockStart)).toMatchObject({ mode: 'ramp', frac: 0, seconds: 60 });
  });
});

describe('progress score', () => {
  it('a clear of stage n is exactly n * 100', () => {
    expect(progressScore(s1, 'clear', 85)).toBe(100);
    expect(progressScore(s2, 'clear', 172)).toBe(200);
  });
  it('a death is (n-1)*100 + percent into the stage, clamped to 1..99', () => {
    expect(progressScore(s1, 'fail', 0)).toBe(1);
    expect(progressScore(s1, 'fail', 42.5)).toBe(50);
    expect(progressScore(s1, 'fail', 84.9)).toBe(99);
    expect(progressScore(s2, 'fail', s2.clockStart + 48)).toBe(100 + 50);
  });
  it('later stages always outscore earlier ones, and a clear outscores a death in the same stage', () => {
    expect(progressScore(s2, 'fail', s2.clockStart)).toBeGreaterThan(progressScore(s1, 'clear', 85) - 1);
    expect(progressScore(s1, 'clear', 85)).toBeGreaterThan(progressScore(s1, 'fail', 84.9));
  });
  it('decodes both shapes and survives garbage', () => {
    expect(decodeProgress(100)).toEqual({ stage: 1, pct: 100, cleared: true });
    expect(decodeProgress(150)).toEqual({ stage: 2, pct: 50, cleared: false });
    expect(decodeProgress(7)).toEqual({ stage: 1, pct: 7, cleared: false });
    expect(decodeProgress(Number.NaN)).toEqual({ stage: 1, pct: 0, cleared: false });
    expect(decodeProgress(-3)).toEqual({ stage: 1, pct: 0, cleared: false });
  });
  it('formats through i18n templates', () => {
    const t = (k: string): string => ({ progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%' } as Record<string, string>)[k] ?? k;
    expect(progressText(t, 200)).toBe('Stage 2 cleared');
    expect(progressText(t, 163)).toBe('Stage 2 - 63%');
  });
});

describe('stageResultsText', () => {
  const t = (k: string): string => ({
    progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%', resultTitleClear: 'Stage clear!',
    progressLabel: 'Progress', progressBest: 'Best',
  } as Record<string, string>)[k] ?? k;
  it('a clear gets its own title; a death names the stage', () => {
    expect(stageResultsText(t, 100, 100)).toEqual({ title: 'Stage clear!', scoreLabel: 'Progress', score: 'Stage 1 cleared', best: 'Best: Stage 1 cleared' });
    const died = stageResultsText(t, 163, 250);
    expect(died.title).toBe('resultTitleFail');
    expect(died).toMatchObject({ score: 'Stage 2 - 63%', best: 'Best: Stage 3 - 50%' });
  });
  it('shows a dash when there is no best yet', () => {
    expect(stageResultsText(t, 7, 0).best).toBe('Best: -');
  });
});

describe('stageResultsText title', () => {
  const t = (k: string): string => ({ resultTitleClear: 'Stage clear!', resultTitleFail: 'Stage {n}', progressLabel: 'Progress', progressBest: 'Best', progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%' })[k] ?? k;
  it('a clear has the clear title, a fail names the stage (one headline, never blank)', () => {
    expect(stageResultsText(t, 100, 100).title).toBe('Stage clear!');
    expect(stageResultsText(t, 163, 163).title).toBe('Stage 2');
  });
});
