import { BOSSES, type BossDef, type PatternId } from './bossScript.ts';
import type { MoveDef } from './moves.ts';

export type StageLook = 'night' | 'dusk' | 'storm';

export interface StageDef {
  /** 1-based stage number (also the save key). */
  n: number;
  look: StageLook;
  boss: BossDef;
  /** Difficulty clock of the collect phase: sets the speed of its traps and pickups. */
  collectClock: number;
  collectSeconds: number;
  /** The boss's moves in order. The boss has one HP segment per move. */
  moves: readonly MoveDef[];
  /** Share (0..1) of boss-move clouds turned into swaying clouds / thunder columns. */
  clouds: { drift: number; bolt: number };
  /** Star coins for the first clear / every later clear. */
  firstClearCoins: number;
  replayCoins: number;
}

/** Moves with clocks spread evenly from `lo` to `hi` ("move clocks 20-40" in the spec). */
export function moveRamp(patterns: readonly PatternId[], lo: number, hi: number): MoveDef[] {
  const n = patterns.length;
  return patterns.map((pattern, i) => ({ pattern, clock: n === 1 ? lo : Math.round(lo + ((hi - lo) * i) / (n - 1)) }));
}

export const STAGES: readonly StageDef[] = [
  {
    n: 1, look: 'night', boss: BOSSES.stormling, collectClock: 20, collectSeconds: 20,
    moves: moveRamp(['rain', 'wall', 'stairs', 'zigzag', 'wall'], 20, 40),
    clouds: { drift: 0, bolt: 0 }, firstClearCoins: 30, replayCoins: 8,
  },
  {
    n: 2, look: 'night', boss: BOSSES.stormling, collectClock: 20, collectSeconds: 20,
    moves: moveRamp(['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy'], 35, 60),
    clouds: { drift: 0, bolt: 0 }, firstClearCoins: 60, replayCoins: 12,
  },
];

export function stageByNumber(n: number): StageDef {
  return STAGES.find((s) => s.n === n) ?? STAGES[0]!;
}
