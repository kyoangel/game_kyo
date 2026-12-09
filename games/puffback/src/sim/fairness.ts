/**
 * Reachability validator (R09), idea ported from dodge-drop `firstDeadEnd` (copied, not imported).
 * Works on blocking rectangles in (x, t) at Puffo's row: each block is already widened by Puffo's half hurtbox,
 * so a cell is safe iff Puffo's centre may stand there. The player starts anywhere in the span at `fromT`
 * and moves at most `speed` px/s. Returns the first time no cell is reachable, or null.
 */
export interface Block {
  x0: number;
  x1: number;
  t0: number;
  t1: number;
}

const DT = 1 / 60;
const CELL = 6;

export function firstDeadEnd(
  blocks: Block[],
  span: { xMin: number; xMax: number },
  fromT: number,
  toT: number,
  speed = 520,
): number | null {
  const kStart = Math.max(0, Math.floor(fromT / DT));
  const kEnd = Math.floor(toT / DT);
  if (kEnd < kStart) return null;
  const n = Math.floor((span.xMax - span.xMin) / CELL) + 1;
  const steps = kEnd - kStart + 1;
  const perStep: number[][] = Array.from({ length: steps }, () => []);
  const lo: number[] = [];
  const hi: number[] = [];
  for (const b of blocks) {
    const ka = Math.max(kStart, Math.ceil(b.t0 / DT - 1e-9));
    const kb = Math.min(kEnd, Math.floor(b.t1 / DT + 1e-9));
    if (kb < ka) continue;
    const i0 = Math.max(0, Math.ceil((b.x0 - span.xMin) / CELL - 1e-9));
    const i1 = Math.min(n - 1, Math.floor((b.x1 - span.xMin) / CELL + 1e-9));
    if (i1 < i0) continue;
    const idx = lo.length;
    lo.push(i0);
    hi.push(i1);
    for (let k = ka; k <= kb; k++) perStep[k - kStart]!.push(idx);
  }
  const R = Math.max(1, Math.floor((speed * DT) / CELL));
  let cur = new Uint8Array(n).fill(1);
  let nxt = new Uint8Array(n);
  let full = true;
  for (let k = kStart; k <= kEnd; k++) {
    const blocked = perStep[k - kStart]!;
    if (blocked.length === 0 && full) continue;
    let last = -Infinity;
    for (let i = 0; i < n; i++) {
      if (cur[i]) last = i;
      nxt[i] = i - last <= R ? 1 : 0;
    }
    last = Infinity;
    for (let i = n - 1; i >= 0; i--) {
      if (cur[i]) last = i;
      if (last - i <= R) nxt[i] = 1;
    }
    for (const idx of blocked) nxt.fill(0, lo[idx]!, hi[idx]! + 1);
    let any = false;
    full = true;
    for (let i = 0; i < n; i++) {
      if (nxt[i]) any = true;
      else full = false;
    }
    if (!any) return k * DT;
    const tmp = cur;
    cur = nxt;
    nxt = tmp;
  }
  return null;
}
