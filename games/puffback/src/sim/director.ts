import {
  CRATES_FROM, ESCALATION, FIRST_ARRIVAL, HURT_R, IRON_FROM, JUNK, JUNK_HIT_SCALE, LATE_FROM,
  LATE_SPEEDUP_PER_MIN, SAFE_PLAYER_SPEED, TRIO_OFFSETS, type JunkKind,
} from '../tuning.ts';
import { barLength, barStart } from './beat.ts';
import { firstDeadEnd, type Block } from './fairness.ts';
import { fallSpeed, type Field } from './field.ts';
import { mulberry32, shuffle, type Rng } from './rng.ts';

export type ArrivalKind = 'trio' | 'pebble' | 'crate' | 'iron' | 'gems';

/** One scheduled arrival: the moment `t` it crosses the band top is on the 8th-note grid. */
export interface Arrival {
  t: number;
  spawnT: number;
  lane: number;
  x: number;
  kind: ArrivalKind;
  /** Fall speed (px/s). */
  speed: number;
}

/** Junk pieces of an arrival: x offsets and their kind. */
export function piecesOf(a: Arrival): Array<{ dx: number; kind: JunkKind }> {
  if (a.kind === 'trio') return TRIO_OFFSETS.map((dx) => ({ dx, kind: 'pebble' as const }));
  if (a.kind === 'gems') return [];
  return [{ dx: 0, kind: a.kind }];
}

/** Escalation curve (spec §3.8), linearly interpolated between rows. */
export function escalation(t: number): { rate: number; fallTime: number; speedMul: number } {
  const rows = ESCALATION;
  let rate = rows[rows.length - 1]![1];
  let fallTime = rows[rows.length - 1]![2];
  for (let i = 0; i < rows.length - 1; i++) {
    const [ta, ra, fa] = rows[i]!;
    const [tb, rb, fb] = rows[i + 1]!;
    if (t < tb) {
      const k = Math.max(0, (t - ta) / (tb - ta));
      rate = ra + (rb - ra) * k;
      fallTime = fa + (fb - fa) * k;
      break;
    }
  }
  const speedMul = t > LATE_FROM ? 1 + (LATE_SPEEDUP_PER_MIN * (t - LATE_FROM)) / 60 : 1;
  return { rate, fallTime, speedMul };
}

/**
 * Pattern library: 8th-note slots per bar. Slots 0/4 (beats 1, 3) = kick = heavy; 2/6 (beats 2, 4) = snare =
 * pebble trio; odd slots = hats = single pebbles. Density rises by filling more slots, never by leaving the grid.
 */
export const PATTERNS: ReadonlyArray<readonly number[]> = [
  [2, 6],
  [0, 2, 6],
  [2, 4, 6],
  [0, 2, 4, 6],
  [0, 2, 5, 6],
  [0, 2, 4, 6, 7],
  [0, 2, 3, 4, 6],
  [0, 1, 2, 4, 6, 7],
  [0, 2, 3, 4, 5, 6, 7],
  [0, 1, 2, 3, 4, 5, 6, 7],
];

const SAFETY = 4;
const VALIDATE_BACK = 2.5;
const VALIDATE_FWD = 1.2;

/** Blocking rectangles at Puffo's resting row for the fairness validator (all junk solid, puff ignored). */
export function blocksFor(arrivals: Arrival[], f: Field): Block[] {
  const out: Block[] = [];
  for (const a of arrivals) {
    const pieces = piecesOf(a);
    if (pieces.length === 0) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let r = 0;
    for (const p of pieces) {
      const pr = (JUNK[p.kind].size * JUNK_HIT_SCALE) / 2;
      r = Math.max(r, pr);
      minX = Math.min(minX, a.x + p.dx - pr);
      maxX = Math.max(maxX, a.x + p.dx + pr);
    }
    const reach = r + HURT_R;
    const dy = f.restY - f.bandTop;
    out.push({
      x0: minX - HURT_R - SAFETY,
      x1: maxX + HURT_R + SAFETY,
      t0: a.t + (dy - reach) / a.speed,
      t1: a.t + (dy + reach) / a.speed,
    });
  }
  return out;
}

export class Director {
  readonly arrivals: Arrival[] = [];
  private readonly rng: Rng;
  private readonly field: Field;
  private nextBar = 0;
  private carry = 0;
  private blocks: Block[] = [];

  constructor(seed: number, field: Field) {
    this.rng = mulberry32(seed ^ 0x5eed);
    this.field = field;
  }

  /** Schedules whole bars until every arrival up to `t` is known. Returns arrivals added by this call. */
  scheduleUntil(t: number): Arrival[] {
    const before = this.arrivals.length;
    while (barStart(this.nextBar) <= t) this.genBar(this.nextBar++);
    return this.arrivals.slice(before);
  }

  private make(t: number, lane: number, kind: ArrivalKind): Arrival {
    const f = this.field;
    const e = escalation(t);
    const spec = kind === 'trio' || kind === 'gems' ? 1 : JUNK[kind].speedMul;
    const speed = fallSpeed(f, e.fallTime) * spec * e.speedMul;
    return { t, spawnT: t - (f.bandTop - f.spawnY) / speed, lane, x: f.laneX(lane), kind, speed };
  }

  private kindForSlot(slot: number, t: number): ArrivalKind {
    if (slot === 2 || slot === 6) return 'trio';
    if (slot === 0 || slot === 4) {
      if (t < CRATES_FROM) return 'pebble';
      if (t >= IRON_FROM && this.rng() < 0.3) return 'iron';
      return 'crate';
    }
    return 'pebble';
  }

  private fair(extra: Arrival[], from: number, to: number): boolean {
    const recent = this.blocks.filter((b) => b.t1 >= from);
    const all = recent.concat(blocksFor(extra, this.field));
    return firstDeadEnd(all, this.field.playerSpan, from, to, SAFE_PLAYER_SPEED) === null;
  }

  private commit(list: Arrival[]): void {
    for (const a of list) this.arrivals.push(a);
    this.blocks = this.blocks.filter((b) => b.t1 >= barStart(this.nextBar) - VALIDATE_BACK - 4);
    this.blocks.push(...blocksFor(list, this.field));
  }

  private genBar(b: number): void {
    const f = this.field;
    const t0 = barStart(b);
    const L = barLength(t0);
    const e8 = L / 8;
    const mid = Math.floor(f.lanes / 2);
    const events: Array<{ t: number; kind: ArrivalKind; lane?: number }> = [];

    if (b === 0) {
      // Storyboard §4: C+0.25 gem sprinkle beside Puffo, first trio in Puffo's lane at the first grid point >= 0.6 s.
      const first = Math.ceil(FIRST_ARRIVAL / e8 - 1e-9);
      events.push({ t: t0 + first * e8, kind: 'trio', lane: mid });
      events.push({ t: t0 + 6 * e8, kind: 'trio' });
    } else {
      const want = escalation(t0 + L / 2).rate * L + this.carry;
      let best = PATTERNS[0]!;
      let bestErr = Infinity;
      for (const p of shuffle(this.rng, PATTERNS.slice())) {
        const err = Math.abs(p.length - want);
        if (err < bestErr) {
          best = p;
          bestErr = err;
        }
      }
      this.carry = want - best.length;
      for (const slot of best) events.push({ t: t0 + slot * e8, kind: this.kindForSlot(slot, t0 + slot * e8) });
    }

    const from = t0 - VALIDATE_BACK;
    const to = t0 + L + VALIDATE_FWD;
    const lanes = [...Array(f.lanes).keys()];
    let placed: Arrival[] | null = null;
    for (let attempt = 0; attempt < 10 && !placed; attempt++) {
      const list: Arrival[] = [];
      let prevLane = -9;
      for (const ev of events) {
        let lane = ev.lane ?? Math.floor(this.rng() * f.lanes);
        if (ev.lane === undefined && Math.abs(lane - prevLane) < 1) lane = (lane + 2 + Math.floor(this.rng() * (f.lanes - 3))) % f.lanes;
        prevLane = lane;
        list.push(this.make(ev.t, lane, ev.kind));
      }
      if (this.fair(list, from, to)) placed = list;
    }
    if (!placed) {
      // Greedy fallback: place one by one; an event with no fair lane is dropped (never breaks fairness).
      placed = [];
      for (const ev of events) {
        for (const lane of ev.lane !== undefined ? [ev.lane] : shuffle(this.rng, lanes)) {
          const cand = this.make(ev.t, lane, ev.kind);
          if (this.fair([...placed, cand], from, to)) {
            placed.push(cand);
            break;
          }
        }
      }
    }

    // Hat sprinkle: gems beside a hazard lane on a free off-beat 8th (risk next to reward, R28).
    const used = new Set(placed.map((a) => Math.round((a.t - t0) / e8)));
    const free = [1, 3, 5, 7].filter((s) => !used.has(s));
    const sprinkle: Arrival[] = [];
    if (b === 0) sprinkle.push(this.make(t0 + e8, mid + 1, 'gems'));
    else if (free.length > 0 && placed.length > 0) {
      const ref = placed[Math.floor(this.rng() * placed.length)]!;
      const side = this.rng() < 0.5 ? -1 : 1;
      let lane = ref.lane + side;
      if (lane < 0 || lane >= f.lanes) lane = ref.lane - side;
      sprinkle.push(this.make(t0 + free[Math.floor(this.rng() * free.length)]! * e8, lane, 'gems'));
    }
    const all = [...sprinkle, ...placed].sort((a, c) => a.t - c.t);
    this.commit(all);
  }
}

