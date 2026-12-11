/** Uniform-grid spatial hash for neighbour queries (separation steering, collisions). Buckets are reused per step. */
export class SpatialHash {
  private readonly cell: number;
  private readonly buckets = new Map<number, number[]>();
  private readonly used: number[][] = [];

  constructor(cell: number) {
    this.cell = cell;
  }

  private key(cx: number, cy: number): number {
    // Cells stay within +/- 2^15 for any run (< 1e6 px / 64).
    return (cx + 32768) * 65536 + (cy + 32768);
  }

  clear(): void {
    for (const b of this.used) b.length = 0;
    this.used.length = 0;
  }

  insert(id: number, x: number, y: number): void {
    const k = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell));
    let b = this.buckets.get(k);
    if (!b) {
      b = [];
      this.buckets.set(k, b);
    }
    if (b.length === 0) this.used.push(b);
    b.push(id);
  }

  /** Calls `fn` for every id in the cells overlapping the circle (a superset: callers do the exact test). */
  query(x: number, y: number, r: number, fn: (id: number) => void): void {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c);
    const x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c);
    const y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const b = this.buckets.get(this.key(cx, cy));
        if (!b) continue;
        for (let i = 0; i < b.length; i++) fn(b[i]!);
      }
    }
  }
}
