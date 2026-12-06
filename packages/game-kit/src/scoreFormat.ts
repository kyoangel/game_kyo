/** How a game's run result is measured: points (default), survival time in whole seconds, or campaign progress (stage*100 + percent). */
export type ScoreFormat = 'points' | 'time' | 'progress';

export function formatScore(value: number, format: ScoreFormat | undefined): string {
  const n = Math.max(0, format === 'time' ? Math.floor(value) : Math.round(value));
  if (format !== 'time') return String(n);
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

/** Storage key of the best result. Time bests get their own key so an old points best is never read as seconds. */
export function bestKeyFor(slug: string, format: ScoreFormat | undefined): string {
  if (format === 'time') return `${slug}:bestTime`;
  if (format === 'progress') return `${slug}:bestProgress`;
  return `${slug}:best`;
}
