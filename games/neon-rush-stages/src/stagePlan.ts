/**
 * Static stage timeline. The whole run (collect items and traps, then every move with absolute banner / throw /
 * arrival / clear times) is planned up front from a seed; nothing here depends on play. Slow is a runtime sim-rate
 * applied by the scene (see `supports.ts`), so the plan's times stay fixed.
 */
import { planCollect, type CollectItem, type CollectPlan } from './collect.ts';
import { planMove, type MoveDef } from './moves.ts';
import type { StageDef } from './stages.ts';
import type { Spawn } from './waves.ts';

/** BOSS! banner before the first move, move-name banner, rest after a survived move, margin after the last block's arrival. */
export const BOSS_INTRO_S = 1.5;
export const MOVE_BANNER_S = 0.8;
export const MOVE_REST_S = 1.0;
export const CLEAR_MARGIN = 0.25;

/** A spawn handed out by the cursor: `move` is the move index, or -1 for a collect-phase trap. */
export interface TaggedSpawn extends Spawn { move: number }

export interface PlannedMove {
  index: number;
  def: MoveDef;
  /** Name banner starts / first block spawns (absolute stage seconds). */
  bannerAt: number;
  throwAt: number;
  /** When the first / last block reaches the plane's line. */
  firstArrival: number;
  lastArrival: number;
  /** The move is survived at this time (its last block has passed the plane's line). */
  clearAt: number;
  /** Absolute `at`. */
  spawns: Spawn[];
}

export interface PlanOpts { width?: number; speedMul?: number; intervalMul?: number; luck?: number; shieldDrops?: number }

export interface StagePlan {
  stage: StageDef;
  collect: CollectPlan;
  collectEnd: number;
  moves: PlannedMove[];
  /** Clear time of the last move. */
  end: number;
}

export function buildStagePlan(stage: StageDef, rng: () => number, o: PlanOpts = {}): StagePlan {
  const width = o.width ?? 720;
  const assist = o.speedMul ?? 1;
  const collect = planCollect({
    rng, width, seconds: stage.collectSeconds, clock: stage.collectClock, luck: o.luck ?? 0, shieldDrops: o.shieldDrops ?? 1,
  });
  const moves: PlannedMove[] = [];
  let bannerAt = stage.collectSeconds + BOSS_INTRO_S;
  let gapX: number | undefined;
  stage.moves.forEach((def, index) => {
    const p = planMove(def, rng, width, gapX, { speedMul: assist, intervalMul: o.intervalMul ?? 1, clouds: stage.clouds });
    gapX = p.gapX ?? gapX;
    const throwAt = bannerAt + MOVE_BANNER_S;
    const clearAt = throwAt + p.lastArrival + CLEAR_MARGIN;
    moves.push({
      index, def, bannerAt, throwAt,
      firstArrival: throwAt + p.firstArrival, lastArrival: throwAt + p.lastArrival, clearAt,
      spawns: p.spawns.map((s) => ({ ...s, at: s.at + throwAt })),
    });
    bannerAt = clearAt + MOVE_REST_S;
  });
  return { stage, collect, collectEnd: stage.collectSeconds, moves, end: moves[moves.length - 1]?.clearAt ?? stage.collectSeconds };
}

export type StagePhase =
  | { kind: 'collect'; left: number; frac: number }
  | { kind: 'intro'; left: number }
  | { kind: 'move'; index: number; live: boolean }
  | { kind: 'rest'; index: number }
  | { kind: 'done' };

/** Where the run is at stage time `t` (time structure only: a win is decided by the boss HP, not by time). */
export function stagePhaseAt(plan: StagePlan, t: number): StagePhase {
  if (t < plan.collectEnd) return { kind: 'collect', left: plan.collectEnd - t, frac: t / plan.collectEnd };
  const first = plan.moves[0];
  if (!first || t < first.bannerAt) return { kind: 'intro', left: (first?.bannerAt ?? plan.collectEnd) - t };
  for (const m of plan.moves) {
    if (t >= m.clearAt) continue;
    return t >= m.bannerAt ? { kind: 'move', index: m.index, live: t >= m.throwAt } : { kind: 'rest', index: m.index - 1 };
  }
  return { kind: 'done' };
}

/** Difficulty clock for speed-related cosmetics (flame, music, streaks): collect clock, then the current / last move's clock. */
export function clockAt(plan: StagePlan, t: number): number {
  const p = stagePhaseAt(plan, t);
  if (p.kind === 'collect' || p.kind === 'intro') return plan.stage.collectClock;
  if (p.kind === 'move' || p.kind === 'rest') return plan.moves[p.index]!.def.clock;
  return plan.moves[plan.moves.length - 1]?.def.clock ?? plan.stage.collectClock;
}

/** Hands the plan's spawns and collect items out once each, in time order, as the scene's lookahead advances. */
export class PlanCursor {
  private readonly spawns: TaggedSpawn[];
  private readonly items: CollectItem[];
  private si = 0;
  private ii = 0;

  constructor(plan: StagePlan) {
    const all: TaggedSpawn[] = [
      ...plan.collect.traps.map((s) => ({ ...s, move: -1 })),
      ...plan.moves.flatMap((m) => m.spawns.map((s) => ({ ...s, move: m.index }))),
    ];
    this.spawns = all.sort((a, b) => a.at - b.at);
    this.items = [...plan.collect.items].sort((a, b) => a.at - b.at);
  }

  /** Everything not handed out yet with `at < untilT`. */
  drain(untilT: number): { spawns: TaggedSpawn[]; items: CollectItem[] } {
    const spawns: TaggedSpawn[] = [];
    const items: CollectItem[] = [];
    while (this.si < this.spawns.length && this.spawns[this.si]!.at < untilT) spawns.push(this.spawns[this.si++]!);
    while (this.ii < this.items.length && this.items[this.ii]!.at < untilT) items.push(this.items[this.ii++]!);
    return { spawns, items };
  }
}
