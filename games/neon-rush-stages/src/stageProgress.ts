import type { StageDef } from './stages.ts';

/**
 * Score handed to the kit. Progress through the campaign: (stages cleared) * 100 + percent of the boss's moves survived.
 * A clear of stage n is exactly n * 100; a death is clamped to 1..99 so it can never be mistaken for a clear.
 */
export function progressScore(s: StageDef, outcome: 'clear' | 'fail', movesSurvived: number): number {
  if (outcome === 'clear') return s.n * 100;
  const pct = Math.floor((Math.max(0, movesSurvived) * 100) / Math.max(1, s.moves.length));
  return (s.n - 1) * 100 + Math.min(99, Math.max(1, pct));
}

export interface DecodedProgress { stage: number; pct: number; cleared: boolean }

export function decodeProgress(score: number): DecodedProgress {
  const n = Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
  if (n > 0 && n % 100 === 0) return { stage: n / 100, pct: 100, cleared: true };
  return { stage: Math.floor(n / 100) + 1, pct: n % 100, cleared: false };
}

/** `t` resolves `progressCleared` ("Stage {n} cleared") and `progressAt` ("Stage {n} - {p}%"). */
export function progressText(t: (key: string) => string, score: number): string {
  const d = decodeProgress(score);
  const key = d.cleared ? 'progressCleared' : 'progressAt';
  return t(key).replace('{n}', String(d.stage)).replace('{p}', String(d.pct));
}

export interface ResultRun { stage: number; outcome: 'clear' | 'fail'; movesSurvived: number; movesTotal: number }
export interface StageResultsText { title: string; scoreLabel: string; score: string; best: string }

/** Texts the kit's results overlay uses instead of "Game Over / Time / Best time" (kit `resultsText` hook). One headline only. */
export function stageResultsText(t: (key: string) => string, score: number, best: number, run?: ResultRun): StageResultsText {
  const d = decodeProgress(score);
  const n = String(d.stage);
  let title: string;
  if (d.cleared) title = t('resultTitleClear').replace('{n}', n);
  else if (run) title = t('resultTitleMoves').replace('{n}', n).replace('{k}', String(run.movesSurvived)).replace('{m}', String(run.movesTotal));
  else title = t('resultTitleFail').replace('{n}', n);
  return {
    title,
    scoreLabel: t('progressLabel'),
    score: progressText(t, score),
    best: `${t('progressBest')}: ${best > 0 ? progressText(t, best) : '-'}`,
  };
}
