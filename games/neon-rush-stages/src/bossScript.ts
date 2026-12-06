import { planWave, type Plan, type Spawn, type WaveKind } from './waves.ts';

/** Authored attack patterns. The five wave kinds are the existing generators; `pincer` and `fence` are boss-only. */
export type PatternId = WaveKind | 'pincer' | 'fence';
export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan';

export interface BossPhase {
  /** Phase length in seconds. */
  len: number;
  /** Calm seconds at the start of the phase (the phase banner and the new look show here). */
  rest: number;
  /** Patterns used in order, cycling, for the whole phase. */
  patterns: readonly PatternId[];
}
export interface BossDef {
  id: BossId;
  /** Multiplies every boss spawn's speedMul (first boss is gentler). */
  speedMul: number;
  phases: readonly [BossPhase, BossPhase, BossPhase];
}

export interface PatternPlan extends Plan { wall: boolean }

/** Seconds between the two walls of a pincer. */
export const PINCER_DT = 0.9;
export const FENCE_ROWS = 3;
export const FENCE_DT = 0.55;
export const FENCE_W = 48;
export const FENCE_H = 100;
export const FENCE_STEP = 160;

export function bossLength(b: BossDef): number {
  return b.phases.reduce((a, p) => a + p.len, 0);
}

/** Phase index (0..2) at boss time `bossT`; past the end it stays on the last phase. */
export function phaseIndexAt(b: BossDef, bossT: number): number {
  let end = 0;
  for (let i = 0; i < b.phases.length; i++) {
    end += b.phases[i]!.len;
    if (bossT < end) return i;
  }
  return b.phases.length - 1;
}

export function patternFor(b: BossDef, phase: number, step: number): PatternId {
  const list = b.phases[phase]!.patterns;
  return list[step % list.length]!;
}

/** Picket fence: rows of narrow thunder columns, every other row shifted by half a step, so every lane stays open. */
function fence(t0: number, width: number): PatternPlan {
  void t0;
  const spawns: Spawn[] = [];
  for (let r = 0; r < FENCE_ROWS; r++) {
    const off = r % 2 === 1 ? FENCE_STEP / 2 : 0;
    for (let x = FENCE_W / 2 + 4 + off; x <= width - FENCE_W / 2 - 4; x += FENCE_STEP) {
      spawns.push({ at: r * FENCE_DT, x, w: FENCE_W, h: FENCE_H, speedMul: 1, bolt: true });
    }
  }
  return { spawns, duration: (FENCE_ROWS - 1) * FENCE_DT + 0.6, wall: false };
}

export function planPattern(
  id: PatternId, t: number, rng: () => number, width: number, prevGapX: number | undefined, intervalMul: number,
): PatternPlan {
  switch (id) {
    case 'wall': return { ...planWave('wall', t, rng, width, prevGapX, intervalMul), wall: true };
    case 'pincer': {
      const a = planWave('wall', t, rng, width, prevGapX, intervalMul);
      const b = planWave('wall', t, rng, width, a.gapX, intervalMul);
      const spawns = [...a.spawns, ...b.spawns.map((s) => ({ ...s, at: s.at + PINCER_DT }))];
      return { spawns, duration: PINCER_DT + b.duration, gapX: b.gapX, wall: true };
    }
    case 'fence': return fence(t, width);
    default: return { ...planWave(id, t, rng, width, prevGapX, intervalMul), wall: false };
  }
}

export const BOSSES: Record<BossId, BossDef> = {
  stormling: {
    id: 'stormling', speedMul: 0.85,
    phases: [
      { len: 10, rest: 0, patterns: ['rain', 'stairs', 'rain'] },
      { len: 10, rest: 1.2, patterns: ['wall', 'zigzag', 'wall'] },
      { len: 10, rest: 1.2, patterns: ['pincer', 'rainHeavy', 'wall'] },
    ],
  },
  gloomWhale: {
    id: 'gloomWhale', speedMul: 0.9,
    phases: [
      { len: 12, rest: 0, patterns: ['rainHeavy', 'stairs'] },
      { len: 12, rest: 1.2, patterns: ['wall', 'pincer', 'zigzag'] },
      { len: 12, rest: 1.2, patterns: ['pincer', 'stairs', 'pincer', 'rainHeavy'] },
    ],
  },
  thunderTitan: {
    id: 'thunderTitan', speedMul: 0.85,
    phases: [
      { len: 15, rest: 0, patterns: ['fence', 'wall', 'fence'] },
      { len: 15, rest: 1.2, patterns: ['pincer', 'fence', 'wall'] },
      { len: 15, rest: 1.2, patterns: ['pincer', 'fence', 'pincer', 'rainHeavy'] },
    ],
  },
};
