import { OVERDRIVE_T, SURGE_T } from './difficulty.ts';
import { rushStartAt } from './progression.ts';
import { BOSSES, bossLength, phaseIndexAt, type BossDef } from './bossScript.ts';

export type StageLook = 'night' | 'dusk' | 'storm';

export interface StageDef {
  /** 1-based stage number (also the save key). */
  n: number;
  /** Difficulty clock (seconds) the stage starts at. All speeds, wave kinds and rushes read this clock. */
  clockStart: number;
  /** Ramp length before the boss, seconds. */
  rampLen: number;
  boss: BossDef;
  look: StageLook;
  /** Share (0..1) of ramp and boss clouds turned into swaying clouds / thunder columns. */
  clouds: { drift: number; bolt: number };
  /** Star coins for the first clear / every later clear. */
  firstClearCoins: number;
  replayCoins: number;
}

export const STAGES: readonly StageDef[] = [
  { n: 1, clockStart: 0, rampLen: 55, boss: BOSSES.stormling, look: 'night', clouds: { drift: 0, bolt: 0 }, firstClearCoins: 30, replayCoins: 8 },
  { n: 2, clockStart: 76, rampLen: 60, boss: BOSSES.gloomWhale, look: 'dusk', clouds: { drift: 0.25, bolt: 0 }, firstClearCoins: 60, replayCoins: 12 },
  { n: 3, clockStart: 150, rampLen: 55, boss: BOSSES.thunderTitan, look: 'storm', clouds: { drift: 0.25, bolt: 0.12 }, firstClearCoins: 100, replayCoins: 16 },
];

export const bossStartClock = (s: StageDef): number => s.clockStart + s.rampLen;
export const stageEndClock = (s: StageDef): number => bossStartClock(s) + bossLength(s.boss);
export const stageLength = (s: StageDef): number => s.rampLen + bossLength(s.boss);

export function stageByNumber(n: number): StageDef {
  return STAGES.find((s) => s.n === n) ?? STAGES[0]!;
}

export type StagePhase =
  | { kind: 'ramp'; local: number; toBoss: number; frac: number }
  | { kind: 'boss'; bossT: number; phase: number; bossFrac: number; remaining: number }
  | { kind: 'clear' };

/** Where the run is at difficulty clock `clock`. */
export function phaseAt(s: StageDef, clock: number): StagePhase {
  const local = Math.max(0, clock - s.clockStart);
  if (local < s.rampLen) return { kind: 'ramp', local, toBoss: s.rampLen - local, frac: local / s.rampLen };
  const len = bossLength(s.boss);
  const bossT = local - s.rampLen;
  if (bossT >= len) return { kind: 'clear' };
  return { kind: 'boss', bossT, phase: phaseIndexAt(s.boss, bossT), bossFrac: bossT / len, remaining: len - bossT };
}

/** Fraction (0..1) of the whole stage done at `clock`. */
export function stageFraction(s: StageDef, clock: number): number {
  return Math.min(1, Math.max(0, (clock - s.clockStart) / stageLength(s)));
}

export interface SpeedEvent { kind: 'rush' | 'overdrive' | 'surge'; at: number }

/** Every rush, Overdrive and surge start in [from, to). Uses the same constants the run clock uses. */
export function eventsBetween(from: number, to: number): SpeedEvent[] {
  const out: SpeedEvent[] = [];
  for (let i = 0; rushStartAt(i) < to; i++) {
    const at = rushStartAt(i);
    if (at >= from) out.push({ kind: at >= SURGE_T ? 'surge' : 'rush', at });
  }
  if (OVERDRIVE_T >= from && OVERDRIVE_T < to) out.push({ kind: 'overdrive', at: OVERDRIVE_T });
  return out.sort((a, b) => a.at - b.at);
}
