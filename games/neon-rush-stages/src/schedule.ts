import { fallSpeed, speedBoost } from './difficulty.ts';
import { firstDeadEnd, PLAYER_Y, type Scheduled } from './fairness.ts';
import { patternFor, phaseIndexAt, planPattern } from './bossScript.ts';
import { applyStageClouds } from './stageClouds.ts';
import { bossStartClock, stageEndClock, type StageDef } from './stages.ts';
import { planWave, SPAWN_Y, waveKindAt, type Plan, type WaveKind } from './waves.ts';

export type { Scheduled };

const START = 0.4;
export const START_GRACE = 2.0;

export interface DifficultyOptions {
  speedMul?: number;
  intervalMul?: number;
  startT?: number;
  /** Stage mode: waves stop at the boss, the boss script runs, then nothing more is planned. */
  stage?: StageDef;
}
/** Waves are planned this far beyond `untilT`; those spawns stay removable until emitted. */
const LOOKAHEAD = 5;
/** Validation window: history simulated before the first new spawn, and after the last. */
const LOOKBACK = 8;
const LOOKFORWARD = 8;
/** Single-removal candidates tried per prune step; keeps dense rows fast. */
const MAX_TRIES = 8;

interface Entry extends Scheduled {
  wall: boolean;
}

export class SpawnScheduler {
  private planEnd: number;
  private fillerNext = false;
  private gapX: number | undefined;
  private committed: Scheduled[] = [];
  private buffer: Entry[] = [];
  private bossPhase = -1;
  private bossStep = 0;

  private readonly rng: () => number;
  private readonly width: number;
  private readonly validate: boolean;
  private readonly opts: DifficultyOptions;

  constructor(rng: () => number, width: number, validate = true, opts: DifficultyOptions = {}) {
    this.rng = rng;
    this.width = width;
    this.validate = validate;
    this.opts = opts;
    const startT = opts.startT ?? 0;
    this.planEnd = startT > 0 ? startT + START_GRACE : START;
  }

  /**
   * Plans waves until `planEnd >= untilT + LOOKAHEAD` and returns the spawns with `at < untilT`.
   * Spawns after untilT stay in an internal buffer where a later wave's validation may drop them.
   */
  planUntil(untilT: number): Scheduled[] {
    while (this.planEnd < untilT + LOOKAHEAD) this.planOne();
    const out: Scheduled[] = [];
    const keep: Entry[] = [];
    for (const e of this.buffer) {
      if (e.at < untilT) {
        out.push({
          at: e.at, x: e.x, w: e.w, h: e.h, speedMul: e.speedMul,
          ...(e.drift ? { drift: e.drift } : {}), ...(e.bolt ? { bolt: true as const } : {}),
        });
      }
      else keep.push(e);
    }
    this.buffer = keep;
    out.sort((a, b) => a.at - b.at);
    this.committed.push(...out);
    return out;
  }

  /**
   * Adds a one-off spawn (the anti-camping aimed block) if the field stays survivable with it.
   * Accepted spawns count as committed, so later waves are validated against them. Not re-emitted by planUntil.
   */
  inject(sp: Scheduled): boolean {
    const fromT = Math.max(0, sp.at - LOOKBACK);
    const toT = sp.at + LOOKFORWARD;
    const history = this.committed.filter((c) => c.at > fromT - 12);
    const dead = firstDeadEnd([...history, ...this.buffer, sp], this.width, fromT, toT, {
      speedMul: this.opts.speedMul ?? 1,
    });
    if (dead !== null) return false;
    this.committed.push({ at: sp.at, x: sp.x, w: sp.w, h: sp.h, speedMul: sp.speedMul });
    return true;
  }

  private planOne(): void {
    const stage = this.opts.stage;
    let plan: Plan;
    let isWall: boolean;
    let limit = Infinity;
    if (stage && this.planEnd >= stageEndClock(stage)) {
      this.planEnd = Infinity; // stage over: nothing more is planned
      return;
    }
    if (stage && this.planEnd >= bossStartClock(stage)) {
      const bossT = this.planEnd - bossStartClock(stage);
      const pi = phaseIndexAt(stage.boss, bossT);
      if (pi !== this.bossPhase) {
        this.bossPhase = pi;
        this.bossStep = 0;
        const rest = stage.boss.phases[pi]!.rest;
        if (rest > 0) {
          this.planEnd += rest;
          return;
        }
      }
      const id = patternFor(stage.boss, pi, this.bossStep++);
      const bp = planPattern(id, this.planEnd, this.rng, this.width, this.gapX, this.opts.intervalMul ?? 1);
      plan = { ...bp, spawns: bp.spawns.map((sp) => ({ ...sp, speedMul: sp.speedMul * stage.boss.speedMul })) };
      isWall = bp.wall;
      limit = stageEndClock(stage);
    } else {
      let kind: WaveKind = this.fillerNext ? 'rain' : waveKindAt(this.planEnd);
      if (this.fillerNext) this.fillerNext = false;
      else if (kind !== 'rain' && kind !== 'rainHeavy') this.fillerNext = true;
      plan = planWave(kind, this.planEnd, this.rng, this.width, this.gapX, this.opts.intervalMul ?? 1);
      isWall = kind === 'wall';
      if (stage) limit = bossStartClock(stage);
    }
    if (plan.gapX !== undefined) this.gapX = plan.gapX;
    const start = this.planEnd;
    const abs = plan.spawns.map((sp) => ({ ...sp, at: start + sp.at })).filter((sp) => sp.at < limit);
    const shaped = stage ? applyStageClouds(abs, isWall, stage.clouds) : abs;
    const fresh: Entry[] = shaped.map((sp) => ({ ...sp, wall: isWall }));
    this.planEnd = Math.min(start + plan.duration, limit);
    this.buffer.push(...fresh);
    if (this.validate && fresh.length > 0) this.prune(fresh);
  }

  /** Drops non-wall buffered blocks until the window around `fresh` has a survivable path. */
  private prune(fresh: Entry[]): void {
    const first = Math.min(...fresh.map((e) => e.at));
    const last = Math.max(...fresh.map((e) => e.at));
    const fromT = Math.max(0, first - LOOKBACK);
    const toT = last + LOOKFORWARD;
    const history = this.committed.filter((c) => c.at > fromT - 12);
    const dead = (): number | null => firstDeadEnd([...history, ...this.buffer], this.width, fromT, toT, {
        speedMul: this.opts.speedMul ?? 1,
      });
    let d = dead();
    while (d !== null) {
      const cands = this.buffer.filter((e) => !e.wall).sort((a, b) => b.at - a.at);
      if (cands.length === 0) return; // only walls left; nothing legal to drop
      let removed: Entry | null = null;
      // Blocks that reach the player's row around the dead end are the likely culprits: try those first.
      const speed = fallSpeed(d) * speedBoost(d) * (this.opts.speedMul ?? 1);
      const hitAt = (e: Entry): number => e.at + (PLAYER_Y - SPAWN_Y) / (speed * e.speedMul);
      const near = cands.filter((e) => e.at <= d!).sort((a, b) => Math.abs(hitAt(a) - d!) - Math.abs(hitAt(b) - d!));
      const order = (near.length > 0 ? near : cands).slice(0, MAX_TRIES);
      for (const c of order) {
        this.buffer.splice(this.buffer.indexOf(c), 1);
        const nd = dead();
        if (nd === null || nd > d) {
          removed = c;
          d = nd;
          break;
        }
        this.buffer.push(c);
      }
      if (!removed) {
        // no single removal helps yet: drop the likeliest culprit and re-check
        const c = order[0]!;
        this.buffer.splice(this.buffer.indexOf(c), 1);
        d = dead();
      }
    }
  }
}
