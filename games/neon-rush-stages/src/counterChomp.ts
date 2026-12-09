/** Counter Chomp (boost id `chomp`): the first boss move is eaten and deals 2 HP. */
export const COUNTER_CHOMP_MIN_S = 3;
export const COUNTER_CHOMP_LEAD = 0.3;
export const COUNTER_CHOMP_DAMAGE = 2;

/**
 * When the plane turns Chomp (sim time `from`) and for how long (real seconds): from 0.3 s before the move's first block
 * reaches the plane until 0.6 s after its last one, never under 3 s. `rate` < 1 (Slow) stretches the real seconds.
 */
export function counterChompWindow(m: { firstArrival: number; lastArrival: number }, rate = 1): { from: number; seconds: number } {
  const span = m.lastArrival - m.firstArrival + COUNTER_CHOMP_LEAD + 0.6;
  return { from: m.firstArrival - COUNTER_CHOMP_LEAD, seconds: Math.max(COUNTER_CHOMP_MIN_S, span) / (rate > 0 ? rate : 1) };
}
