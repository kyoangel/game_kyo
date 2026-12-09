import { PLAYER_Y } from './layout.ts';
import { BASE_SPEED, speedFactor, travelTime } from './moves.ts';
import { blockHeight, type Spawn } from './waves.ts';

export type CollectKind = 'star' | 'shield' | 'bomb' | 'slow';
export interface CollectItem { at: number; x: number; kind: CollectKind }
export interface CollectPlan { items: CollectItem[]; traps: Spawn[] }

export const STAR_COUNT = 30;
export const TRAP_FIRST = 5;
export const TRAP_EVERY = 4;
export const TRAP_W = 120;
/** No pickup spawns in the last seconds of the phase (they would arrive during the BOSS banner). */
export const COLLECT_TAIL = 1.2;
/** Pickups fall at this share of the block speed (as in the endless game). */
export const PICKUP_SPEED = 0.9;
export const PICKUP_SPAWN_Y = -30;
const EDGE = 60;
const KEEP_OUT = 60;
const KEEP_OUT_T = 0.6;
/** Support drop timing: first at SUPPORT_FIRST s, each further one SUPPORT_STEP s later, plus up to SUPPORT_SPREAD s of jitter. */
const SUPPORT_FIRST = 3;
const SUPPORT_STEP = 7;
const SUPPORT_SPREAD = 3;

/** Chance of a second support in a collect phase: 12% per Luck level, max 60%. */
export const supportChance = (luck: number): number => Math.min(0.6, 0.12 * Math.max(0, Math.floor(luck)));

/** Seconds at which a pickup spawned at `at` reaches the plane's line (`factor` = `speedFactor(clock)`). */
export const pickupArrival = (at: number, factor: number): number =>
  at + (PLAYER_Y - PICKUP_SPAWN_Y) / (BASE_SPEED * factor * PICKUP_SPEED);

export interface CollectInput {
  rng: () => number; width: number; seconds: number; clock: number;
  /** Luck level (workshop). */
  luck: number;
  /** Shields dropped in this phase (= `1 + Shield Drop level`). */
  shieldDrops: number;
}

export function planCollect(i: CollectInput): CollectPlan {
  const f = speedFactor(i.clock);
  const rng = i.rng;
  const traps: Spawn[] = [];
  const half = TRAP_W / 2 + 20;
  for (let at = TRAP_FIRST; at <= i.seconds - 2; at += TRAP_EVERY) {
    traps.push({ at, x: half + rng() * (i.width - 2 * half), w: TRAP_W, h: blockHeight(TRAP_W), speedMul: f });
  }
  const clear = (x: number, at: number): boolean =>
    traps.every((tr) => Math.abs(pickupArrival(at, f) - (tr.at + travelTime(f))) > KEEP_OUT_T || Math.abs(x - tr.x) > TRAP_W / 2 + KEEP_OUT);
  const pickX = (at: number, near?: number): number => {
    for (let n = 0; n < 8; n++) {
      const raw = EDGE + rng() * (i.width - 2 * EDGE);
      const x = near === undefined ? raw : Math.min(i.width - EDGE, Math.max(EDGE, near + (raw - i.width / 2) * 0.4));
      if (clear(x, at)) return x;
    }
    for (let x = EDGE; x <= i.width - EDGE; x += 40) if (clear(x, at)) return x;
    return EDGE;
  };

  const items: CollectItem[] = [];
  const t0 = 0.6;
  const t1 = i.seconds - COLLECT_TAIL;
  let sx = i.width / 2;
  for (let k = 0; k < STAR_COUNT; k++) {
    const at = Math.min(t1, Math.max(0, t0 + ((t1 - t0) * (k + 0.5)) / STAR_COUNT + (rng() - 0.5) * 0.12));
    sx = pickX(at, sx);
    items.push({ at, x: sx, kind: 'star' });
  }
  const shields = Math.max(0, Math.floor(i.shieldDrops));
  for (let k = 0; k < shields; k++) {
    const at = 2 + ((t1 - 3) * (k + 0.5)) / shields;
    items.push({ at, x: pickX(at), kind: 'shield' });
  }
  const kinds: Array<'bomb' | 'slow'> = rng() < 0.5 ? ['bomb', 'slow'] : ['slow', 'bomb'];
  const supports = 1 + (rng() < supportChance(i.luck) ? 1 : 0);
  for (let k = 0; k < supports; k++) {
    const at = Math.min(t1 - 1, SUPPORT_FIRST + k * SUPPORT_STEP + rng() * SUPPORT_SPREAD);
    items.push({ at, x: pickX(at), kind: kinds[k]! });
  }
  items.sort((a, b) => a.at - b.at);
  return { items, traps };
}
