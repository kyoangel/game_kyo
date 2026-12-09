import { planWave, type Plan, type Spawn, type WaveKind } from './waves.ts';

/** Authored attack patterns. The five wave kinds are the existing generators; `pincer` and `fence` are boss-only. */
export type PatternId = WaveKind | 'pincer' | 'fence';
export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan';
export interface BossDef { id: BossId }

export interface PatternPlan extends Plan { wall: boolean }

/** Seconds between the two walls of a pincer. */
export const PINCER_DT = 0.9;
export const FENCE_ROWS = 3;
export const FENCE_DT = 0.55;
export const FENCE_W = 48;
export const FENCE_H = 100;
export const FENCE_STEP = 160;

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
  stormling: { id: 'stormling' },
  gloomWhale: { id: 'gloomWhale' },
  thunderTitan: { id: 'thunderTitan' },
};
