import { bossLength } from './bossScript.ts';
import { phaseAt, stageFraction, type StageDef } from './stages.ts';

export interface BarState {
  /** ramp: fills up to the boss. boss: drains like a boss health bar while you survive. clear: empty. */
  mode: 'ramp' | 'boss' | 'clear';
  /** 0..1 fill of the bar. */
  frac: number;
  /** Whole seconds left: to the boss (ramp) or to the win (boss). */
  seconds: number;
  /** Boss phase 0..2 (-1 during the ramp). */
  phase: number;
  /** Boss phase boundaries as fractions of the full bar (drawn as notches). Empty during the ramp. */
  ticks: number[];
}

export function barState(s: StageDef, clock: number): BarState {
  const p = phaseAt(s, clock);
  if (p.kind === 'ramp') return { mode: 'ramp', frac: p.frac, seconds: Math.ceil(p.toBoss), phase: -1, ticks: [] };
  if (p.kind === 'clear') return { mode: 'clear', frac: 0, seconds: 0, phase: 2, ticks: [] };
  const total = bossLength(s.boss);
  const [, b, c] = s.boss.phases.map((x) => x.len) as [number, number, number];
  return { mode: 'boss', frac: 1 - p.bossFrac, seconds: Math.ceil(p.remaining), phase: p.phase, ticks: [(b + c) / total, c / total] };
}

/**
 * Score handed to the kit. Progress through the campaign: (stages cleared) * 100 + percent into the current stage.
 * A clear of stage n is exactly n * 100; a death is clamped to 1..99 so it can never be mistaken for a clear.
 */
export function progressScore(s: StageDef, outcome: 'clear' | 'fail', clock: number): number {
  if (outcome === 'clear') return s.n * 100;
  const pct = Math.floor(stageFraction(s, clock) * 100);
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

export interface StageResultsText { title: string; scoreLabel: string; score: string; best: string }

/** Texts the kit's results overlay uses instead of "Game Over / Time / Best time" (kit `resultsText` hook, Task 19). */
export function stageResultsText(t: (key: string) => string, score: number, best: number): StageResultsText {
  const d = decodeProgress(score);
  return {
    title: d.cleared ? t('resultTitleClear') : t('resultTitleFail').replace('{n}', String(d.stage)),
    scoreLabel: t('progressLabel'),
    score: progressText(t, score),
    best: `${t('progressBest')}: ${best > 0 ? progressText(t, best) : '-'}`,
  };
}
