import { GEM_TIERS } from '../tuning.ts';

/** A kill drops its mass in value as the fewest gems of tiers 20 / 5 / 1 (spec §3.7). */
export function killSplit(value: number): number[] {
  const out: number[] = [];
  let v = Math.max(0, Math.round(value));
  for (const t of GEM_TIERS) {
    while (v >= t) {
      out.push(t);
      v -= t;
    }
  }
  return out;
}

/** A burst drops m x 2 value in <= 2 gems. */
export function burstSplit(mass: number): number[] {
  const v = Math.max(1, Math.round(mass * 2));
  if (v <= 2) return [v];
  const a = Math.ceil(v / 2);
  return [a, v - a];
}

/** 0 = cyan, 1 = blue, 2 = gold. */
export function tierOf(value: number): 0 | 1 | 2 {
  return value >= GEM_TIERS[0] ? 2 : value >= GEM_TIERS[1] ? 1 : 0;
}
