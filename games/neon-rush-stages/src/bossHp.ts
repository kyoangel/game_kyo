/** Boss HP = number of moves. A survived move breaks `damage` segments (1, or 2 with Counter Chomp). */
export class BossFight {
  readonly max: number;
  private readonly dmg = new Map<number, number>();

  constructor(max: number) {
    this.max = Math.max(1, Math.floor(max));
  }

  /** Marks move `index` survived; later reports of the same move are ignored. Returns true when it was new. */
  clear(index: number, damage = 1): boolean {
    if (this.dmg.has(index)) return false;
    this.dmg.set(index, Math.max(1, Math.floor(damage)));
    return true;
  }

  has(index: number): boolean {
    return this.dmg.has(index);
  }

  get survived(): number {
    return this.dmg.size;
  }

  get hp(): number {
    let d = 0;
    for (const v of this.dmg.values()) d += v;
    return Math.max(0, this.max - d);
  }

  get won(): boolean {
    return this.hp === 0;
  }
}

/** Structural `plan` type on purpose: stays independent of `stagePlan.ts`. Indices of the moves whose last block has passed the plane's line by time `t`. */
export function dueClears(plan: { moves: ReadonlyArray<{ index: number; clearAt: number }> }, t: number): number[] {
  return plan.moves.filter((m) => m.clearAt <= t).map((m) => m.index);
}
