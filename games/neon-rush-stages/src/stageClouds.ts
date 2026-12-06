import type { Spawn } from './waves.ts';

export const DRIFT_AMP = 70;
export const DRIFT_HZ = 0.35;
export const BOLT_W = 56;
export const BOLT_H = 120;

/** Pure hash of integers to [0, 1): keeps stage clouds reproducible without touching the run's RNG stream. */
export function hashRoll(a: number, salt: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(salt | 0, 0x9e3779b1), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export interface CloudShares { drift: number; bolt: number }

/**
 * Turns a share of the non-wall clouds of a stage into swaying clouds or thunder columns. Never adds or removes
 * a spawn, keeps `at`, and a bolt is always narrower than the cloud it replaces (never a bigger hazard).
 */
export function applyStageClouds(spawns: Spawn[], isWall: boolean, shares: CloudShares): Spawn[] {
  if (isWall || (shares.drift <= 0 && shares.bolt <= 0)) return spawns;
  return spawns.map((s) => {
    if (s.bolt || s.drift) return s;
    const key = Math.round(s.at * 1000) * 31 + Math.round(s.x);
    const r = hashRoll(key, 1);
    if (r < shares.bolt && s.w >= BOLT_W) return { ...s, w: BOLT_W, h: BOLT_H, bolt: true as const };
    if (r < shares.bolt + shares.drift) {
      return { ...s, drift: { amp: DRIFT_AMP, hz: DRIFT_HZ, phase: hashRoll(key, 2) * Math.PI * 2 } };
    }
    return s;
  });
}
