import { BEATS_PER_BAR, TEMPO_MAP } from '../tuning.ts';

/** Precomputed tempo segments: each starts on a bar boundary. */
interface Segment {
  t0: number;
  bar0: number;
  bpm: number;
  barLen: number;
}

const SEGMENTS: Segment[] = (() => {
  const out: Segment[] = [];
  let bar0 = 0;
  for (let i = 0; i < TEMPO_MAP.length; i++) {
    const [t0, bpm] = TEMPO_MAP[i]!;
    const barLen = (60 / bpm) * BEATS_PER_BAR;
    if (i > 0) {
      const prev = out[i - 1]!;
      bar0 = prev.bar0 + Math.round((t0 - prev.t0) / prev.barLen);
    }
    out.push({ t0, bar0, bpm, barLen });
  }
  return out;
})();

function segAtTime(t: number): Segment {
  let s = SEGMENTS[0]!;
  for (const seg of SEGMENTS) if (t >= seg.t0 - 1e-9) s = seg;
  return s;
}

function segAtBar(i: number): Segment {
  let s = SEGMENTS[0]!;
  for (const seg of SEGMENTS) if (i >= seg.bar0) s = seg;
  return s;
}

export function bpmAt(t: number): number {
  return segAtTime(t).bpm;
}

export function barLength(t: number): number {
  return segAtTime(t).barLen;
}

export function eighthLength(t: number): number {
  return segAtTime(t).barLen / (BEATS_PER_BAR * 2);
}

export function barStart(i: number): number {
  const s = segAtBar(i);
  return s.t0 + (i - s.bar0) * s.barLen;
}

export function barAt(t: number): number {
  const s = segAtTime(t);
  return s.bar0 + Math.floor((t - s.t0) / s.barLen + 1e-9);
}

/** True when t lies on the 8th-note grid (within eps seconds). */
export function isOnGrid(t: number, eps = 1e-6): boolean {
  const b = barAt(t);
  const step = barLength(barStart(b)) / (BEATS_PER_BAR * 2);
  const k = (t - barStart(b)) / step;
  return Math.abs(k - Math.round(k)) * step < eps;
}

/** Next grid point at or after t, with `perBeat` subdivisions per beat (2 = 8ths, 4 = 16ths). */
export function nextSubdivision(t: number, perBeat: number): number {
  const b = barAt(t);
  const t0 = barStart(b);
  const step = barLength(t0) / (BEATS_PER_BAR * perBeat);
  return t0 + Math.ceil((t - t0) / step - 1e-9) * step;
}
