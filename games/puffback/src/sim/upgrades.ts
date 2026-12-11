import {
  BIG_PUFF_STEP, MASS_CAP, ORBIT_BASE_S, ORBIT_MAX_S, ORBIT_PER_MASS_S, OVERPUFF_COOLDOWN, OVERPUFF_RADIUS,
  PUFF_COOLDOWN, PUFF_COOLDOWN_FLOOR, PUFF_RADIUS, QUICK_PUFF_STEP, STICKY_CAP_STEP, STICKY_ORBIT_STEP, UPGRADE_MAX_LEVEL,
} from '../tuning.ts';
import type { Rng } from './rng.ts';

/** Upgrades 1-8 of spec §3.7 plus #9 Magnet Belly (needed by the curated first offer). Every damage upgrade amplifies batting (§3.0). */
export type UpgradeId = 'pea' | 'bigpuff' | 'quickpuff' | 'sticky' | 'heavy' | 'spiky' | 'thunder' | 'mines' | 'magnet';

export interface UpgradeDef {
  id: UpgradeId;
  /** Behaviour changer (B). */
  behaviour: boolean;
  weight: number;
}

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'pea', behaviour: true, weight: 0.6 },
  { id: 'bigpuff', behaviour: false, weight: 1 },
  { id: 'quickpuff', behaviour: false, weight: 1 },
  { id: 'sticky', behaviour: true, weight: 1 },
  { id: 'heavy', behaviour: true, weight: 1 },
  { id: 'spiky', behaviour: true, weight: 1 },
  { id: 'thunder', behaviour: true, weight: 1 },
  { id: 'mines', behaviour: true, weight: 1 },
  { id: 'magnet', behaviour: false, weight: 0.8 },
];

export const FIRST_OFFER: readonly UpgradeId[] = ['bigpuff', 'sticky', 'magnet'];

export type Levels = Record<UpgradeId, number>;

export function emptyLevels(): Levels {
  const lv = {} as Levels;
  for (const u of UPGRADES) lv[u.id] = 0;
  return lv;
}

/** 3-of-N weighted offer without repeats; the first offer (index 0) is curated and never has Pea Shooter. */
export function makeOffer(rng: Rng, lv: Levels, index: number): UpgradeId[] {
  if (index === 0 && FIRST_OFFER.every((id) => lv[id] < UPGRADE_MAX_LEVEL)) return FIRST_OFFER.slice();
  const pool = UPGRADES.filter((u) => lv[u.id] < UPGRADE_MAX_LEVEL && !(index === 0 && u.id === 'pea'));
  const out: UpgradeId[] = [];
  while (out.length < 3 && pool.length > 0) {
    const total = pool.reduce((a, u) => a + u.weight, 0);
    let r = rng() * total;
    let k = 0;
    for (; k < pool.length - 1; k++) {
      r -= pool[k]!.weight;
      if (r < 0) break;
    }
    out.push(pool[k]!.id);
    pool.splice(k, 1);
  }
  return out;
}

export function puffRadius(lv: Levels, overpuff: boolean): number {
  return PUFF_RADIUS * (1 + BIG_PUFF_STEP * lv.bigpuff) * (overpuff ? OVERPUFF_RADIUS : 1);
}

export function puffCooldown(lv: Levels, overpuff: boolean): number {
  const c = PUFF_COOLDOWN * (1 - QUICK_PUFF_STEP * lv.quickpuff) * (overpuff ? OVERPUFF_COOLDOWN : 1);
  return Math.max(PUFF_COOLDOWN_FLOOR, c);
}

export function massCap(lv: Levels): number {
  return MASS_CAP + STICKY_CAP_STEP * lv.sticky;
}

export function orbitTime(mass: number, lv: Levels): number {
  const extra = STICKY_ORBIT_STEP * lv.sticky;
  return Math.min(ORBIT_MAX_S + extra, ORBIT_BASE_S + ORBIT_PER_MASS_S * mass + extra);
}

export function orbitMax(lv: Levels): number {
  return ORBIT_MAX_S + STICKY_ORBIT_STEP * lv.sticky;
}
