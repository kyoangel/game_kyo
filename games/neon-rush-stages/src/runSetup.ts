import { emptyBoosts, SHRINK_SCALE, type RunBoosts } from './boosts.ts';
import { ASSIST_INTERVAL_MUL, ASSIST_SPEED_MUL, type AssistState } from './progression.ts';
import type { StageDef } from './stages.ts';
import {
  grazeNeeded, magnetRadius, shieldCapacity, shieldDropCount, startShieldChance, type Workshop,
} from './workshop.ts';

export const MAGNET_SPEED = 900;
/** Seconds the "STAGE n" banner shows at the start of a run. */
export const GRACE_SECONDS = 2.0;

export interface RunConfig {
  /** Stage number being played. */
  stage: number;
  grace: number;
  assisted: boolean; speedMul: number; intervalMul: number;
  shieldLevel: number; shieldCapacity: number; startShieldHits: number;
  /** Shields the collect phase drops (Shield Drop: 1 + level). */
  shieldDrops: number;
  magnetRadius: number; luckLevel: number;
  playerScale: number;
  /** Counter Chomp boost bought for this run. */
  chompArmed: boolean;
  /** Near misses per graze shield (Graze Charger). */
  grazeNeed: number;
}

/** `bossAid`: failed this stage 3 times in a row, start with one free shield (`bossAid()` in stageSave.ts). */
export function buildRunConfig(i: { workshop: Workshop; assist: AssistState; stage: StageDef; rng: () => number; boosts?: RunBoosts; bossAid?: boolean }): RunConfig {
  const { workshop: w, assist, stage, rng } = i;
  const boosts = i.boosts ?? emptyBoosts();
  const assisted = assist.active;
  const capacity = shieldCapacity(w.shieldStack);
  let freeStartShield = 0;
  if (assisted || i.bossAid === true) freeStartShield = 1;
  else if (w.startShield > 0 && rng() < startShieldChance(w.startShield)) freeStartShield = 1;
  const boughtShields = Math.min(capacity, Math.max(0, Math.floor(boosts.shields)));
  // Free start shield stacks on top of purchased shields so buying up to capacity never wastes coins;
  // in-run pickups are still capped by shieldCapacity.
  const startShieldHits = freeStartShield + boughtShields;
  return {
    stage: stage.n, grace: GRACE_SECONDS,
    assisted, speedMul: assisted ? ASSIST_SPEED_MUL : 1, intervalMul: assisted ? ASSIST_INTERVAL_MUL : 1,
    shieldLevel: w.shield, shieldCapacity: capacity, startShieldHits,
    shieldDrops: shieldDropCount(w.shield),
    magnetRadius: magnetRadius(w.magnet),
    luckLevel: w.luck,
    playerScale: boosts.shrink ? SHRINK_SCALE : 1,
    chompArmed: boosts.chomp,
    grazeNeed: grazeNeeded(w.grazeCharge),
  };
}
