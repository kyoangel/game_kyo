import { fallSpeed, overdrive } from './difficulty.ts';
import { firstDeadEnd } from './fairness.ts';
import { PLAYER_Y } from './layout.ts';
import { planPattern, type PatternId } from './bossScript.ts';
import { applyStageClouds, type CloudShares } from './stageClouds.ts';
import { SPAWN_Y, type Spawn } from './waves.ts';

/** Reference fall speed (px/s): `fallSpeed(0)`. A block falls at `BASE_SPEED * speedMul * assistMul`. */
export const BASE_SPEED = 260;
/** Slow support factor (spec: next move at 0.6x). Re-exported by `supports.ts`. */
export const SLOW_FACTOR_DEFAULT = 0.6;

/** Fall speed (px/s) of a phase at difficulty clock `clock`: the old curve plus the Overdrive bonus, never rush or surge. */
export function stageSpeed(clock: number): number {
  return fallSpeed(clock) * (1 + 0.3 * overdrive(clock));
}
export const speedFactor = (clock: number): number => stageSpeed(clock) / BASE_SPEED;

/** Seconds from spawn to the plane's line for a block with this speed multiplier (`assist` = global speed multiplier). */
export function travelTime(speedMul: number): number {
  return (PLAYER_Y - SPAWN_Y) / (BASE_SPEED * speedMul);
}
export function arrivalAt(s: { at: number; speedMul: number }, assist = 1): number {
  return s.at + travelTime(s.speedMul * assist);
}

export interface MoveDef { pattern: PatternId; clock: number }

/** i18n key of a move's name banner (en: Drizzle, Downpour, Thunder Wall, Stair Storm, Zigzag Bolt, Double Wall, Bolt Fence). */
export const MOVE_NAME_KEYS: Record<PatternId, string> = {
  rain: 'move.rain', rainHeavy: 'move.rainHeavy', wall: 'move.wall', stairs: 'move.stairs',
  zigzag: 'move.zigzag', pincer: 'move.pincer', fence: 'move.fence',
};

export interface MoveOpts { speedMul?: number; intervalMul?: number; clouds?: CloudShares }
export interface PlannedPattern {
  /** Times relative to the move's first possible spawn (0). */
  spawns: Spawn[];
  duration: number;
  gapX?: number;
  /** When the first / last block reaches the plane's line (relative times, assist speed included). */
  firstArrival: number;
  lastArrival: number;
}

/** Drops the spawn that arrives closest to each dead end until a path exists (authored patterns almost never need it). */
export function pruneMove(spawns: Spawn[], width: number, assist: number): Spawn[] {
  const cur = spawns.slice();
  for (let guard = 0; guard < 64 && cur.length > 1; guard++) {
    const end = Math.max(...cur.map((s) => arrivalAt(s, assist))) + 1;
    const d = firstDeadEnd(cur, width, 0, end, { speedMul: assist, constantSpeed: BASE_SPEED });
    if (d === null) return cur;
    let best = 0;
    let bestD = Infinity;
    cur.forEach((s, i) => {
      const dd = Math.abs(arrivalAt(s, assist) - d);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    cur.splice(best, 1);
  }
  return cur;
}

/** One move: the pattern planned at the move's clock, constant-speed, clouds applied, walls untouched, pruned if needed. */
export function planMove(def: MoveDef, rng: () => number, width: number, prevGapX: number | undefined, opts: MoveOpts = {}): PlannedPattern {
  const assist = opts.speedMul ?? 1;
  const bp = planPattern(def.pattern, def.clock, rng, width, prevGapX, opts.intervalMul ?? 1);
  const k = speedFactor(def.clock);
  let spawns: Spawn[] = bp.spawns.map((s) => ({ ...s, speedMul: s.speedMul * k }));
  if (opts.clouds) spawns = applyStageClouds(spawns, bp.wall, opts.clouds);
  if (!bp.wall) spawns = pruneMove(spawns, width, assist);
  const arrivals = spawns.map((s) => arrivalAt(s, assist));
  return {
    spawns, duration: bp.duration, ...(bp.gapX !== undefined ? { gapX: bp.gapX } : {}),
    firstArrival: Math.min(...arrivals), lastArrival: Math.max(...arrivals),
  };
}

/** Slow: stretch the times from `from` by 1/factor and slow every block by `factor`: same geometry, more time to react. */
export function dilate(spawns: readonly Spawn[], from: number, factor: number): Spawn[] {
  return spawns.map((s) => ({ ...s, at: from + (s.at - from) / factor, speedMul: s.speedMul * factor }));
}
