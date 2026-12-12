/**
 * PUFFBACK movement 1 (spec §6.2): "sunny chiptune-pop", C major, 120 BPM, 16 bars A-A'-B-A''.
 * Rendered offline by `scripts/render-puffback-music.ts` into time-aligned stems (drums, bass, arp, pad, lead, bell,
 * boss). Notes are [step16 in bar, length in 16ths, MIDI]. The lead is motif-based: the A motif (E-G-A, G-E-D) is
 * stated, sequenced over G, varied over Am/F, answered in A', contrasted in B (long high notes over Am-F-Dm-G) and
 * restated in A'' with a rising ending that turns the loop around.
 */
export const BPM = 120;
export const BARS = 16;
export const STEPS = 16;
export const KEY = 'C major';
export const SCALE = [0, 2, 4, 5, 7, 9, 11] as const;

export interface Chord {
  name: string;
  /** Bass root (MIDI, octave 2). */
  root: number;
  /** Pad voicing (MIDI, smooth voice leading). */
  pad: number[];
  /** Chord tones for the arp/bell/boss riff (pitch classes, root first). */
  tones: number[];
  /** The chord's pentatonic (pitch classes, all inside the key) for melodic SFX. */
  penta: number[];
}

const CH: Record<string, Chord> = {
  C: { name: 'C', root: 36, pad: [55, 60, 64, 71], tones: [0, 4, 7, 11], penta: [0, 2, 4, 7, 9] },
  G: { name: 'G', root: 43, pad: [55, 59, 62, 69], tones: [7, 11, 2, 9], penta: [7, 9, 11, 2, 4] },
  Am: { name: 'Am', root: 45, pad: [57, 60, 64, 67], tones: [9, 0, 4, 7], penta: [9, 0, 2, 4, 7] },
  F: { name: 'F', root: 41, pad: [53, 57, 60, 64], tones: [5, 9, 0, 4], penta: [5, 7, 9, 0, 2] },
  Dm: { name: 'Dm', root: 38, pad: [53, 57, 60, 62], tones: [2, 5, 9, 0], penta: [2, 5, 7, 9, 0] },
};

/** Bar -> chord; bar 15 is F for two beats then G (split at step 8). */
export const PROGRESSION: Array<[string, string?]> = [
  ['C'], ['G'], ['Am'], ['F'],
  ['C'], ['G'], ['F'], ['G'],
  ['Am'], ['F'], ['Dm'], ['G'],
  ['C'], ['G'], ['Am'], ['F', 'G'],
];

export function chordAt(bar: number, step: number): Chord {
  const [a, b] = PROGRESSION[bar % BARS]!;
  return CH[b && step >= 8 ? b : a]!;
}

type N = [number, number, number];
/** The lead melody, per bar. */
export const LEAD: N[][] = [
  // A: the motif
  [[0, 2, 76], [2, 2, 79], [4, 4, 81], [8, 2, 79], [10, 2, 76], [12, 4, 74]],
  [[0, 2, 74], [2, 2, 79], [4, 4, 83], [8, 2, 81], [10, 2, 79], [12, 4, 74]],
  [[0, 2, 72], [2, 2, 76], [4, 4, 81], [8, 2, 79], [10, 2, 76], [12, 2, 72], [14, 2, 74]],
  [[0, 2, 69], [2, 2, 72], [4, 4, 77], [8, 2, 76], [10, 2, 74], [12, 4, 72]],
  // A': the answer (leaps up, half cadence on G)
  [[0, 2, 76], [2, 2, 79], [4, 4, 81], [8, 2, 79], [10, 2, 76], [12, 2, 79], [14, 2, 84]],
  [[0, 4, 83], [4, 2, 81], [6, 2, 79], [8, 4, 74], [12, 4, 79]],
  [[0, 2, 81], [2, 2, 79], [4, 2, 77], [6, 2, 76], [8, 4, 77], [12, 4, 81]],
  [[0, 6, 79], [8, 2, 71], [10, 2, 72], [12, 4, 74]],
  // B: contrast, long high notes
  [[0, 4, 84], [4, 2, 83], [6, 2, 81], [8, 8, 76]],
  [[0, 4, 77], [4, 2, 81], [6, 2, 84], [8, 8, 81]],
  [[0, 2, 74], [2, 2, 77], [4, 2, 81], [6, 2, 86], [8, 2, 84], [10, 2, 81], [12, 4, 77]],
  [[0, 4, 79], [4, 2, 77], [6, 2, 76], [8, 2, 74], [10, 2, 71], [12, 4, 74]],
  // A'': the motif returns, rising ending turns the loop
  [[0, 2, 76], [2, 2, 79], [4, 4, 81], [8, 2, 79], [10, 2, 76], [12, 4, 74]],
  [[0, 2, 74], [2, 2, 79], [4, 4, 83], [8, 2, 81], [10, 2, 83], [12, 4, 86]],
  [[0, 4, 84], [4, 2, 83], [6, 2, 81], [8, 2, 79], [10, 2, 76], [12, 4, 72]],
  [[0, 2, 81], [2, 2, 79], [4, 2, 77], [6, 2, 76], [8, 4, 74], [12, 2, 71], [14, 2, 74]],
];

/** B4 bell counter-melody: two answering pings per bar from the chord, an octave above the lead's register. */
export function bellNotes(bar: number): N[] {
  const out: N[] = [];
  for (const [step, idx] of [[6, 2], [14, 1]] as const) {
    const c = chordAt(bar, step);
    const pc = c.tones[(idx + (bar % 2)) % c.tones.length]!;
    out.push([step, 4, 84 + ((pc - 0 + 12) % 12)]);
  }
  return out;
}

/** Bass: root pulse with octave pops and a fifth walk (chiptune pop). */
export function bassNotes(bar: number): N[] {
  const out: N[] = [];
  const pat: Array<[number, number, number]> = [[0, 3, 0], [3, 1, 0], [4, 2, 12], [6, 2, 0], [8, 3, 7], [11, 1, 0], [12, 2, 12], [14, 2, 7]];
  for (const [s, l, iv] of pat) {
    const c = chordAt(bar, s);
    // the fifth of each chord is in the key (G's fifth D, Dm's fifth A ...)
    out.push([s, l, c.root + iv]);
  }
  return out;
}

/** Arp: 16th chord-tone arpeggio, up then down, two octaves, a pulse-wave sparkle. */
export function arpNotes(bar: number): N[] {
  const out: N[] = [];
  const order = [0, 1, 2, 3, 2, 1, 2, 3];
  for (let s = 0; s < 16; s++) {
    const c = chordAt(bar, s);
    const pc = c.tones[order[s % 8]!]!;
    const oct = s >= 8 && bar % 2 === 1 ? 84 : 72;
    let m = oct + ((pc - (c.tones[0]! % 12) + 12) % 12) + (c.tones[0]! % 12);
    if (m > 95) m -= 12;
    out.push([s, 1, m]);
  }
  return out;
}

/** Pad: the chord voicing held for the bar (re-struck at the split in bar 15). */
export function padNotes(bar: number): N[] {
  const [, b] = PROGRESSION[bar % BARS]!;
  if (b) return [...chordAt(bar, 0).pad.map((m): N => [0, 8, m]), ...chordAt(bar, 8).pad.map((m): N => [8, 8, m])];
  return chordAt(bar, 0).pad.map((m): N => [0, 16, m]);
}

/** Boss lead (replaces the lead during a boss): a driving 8th-note riff on chord tones with a pickup at the bar end. */
export function bossNotes(bar: number): N[] {
  const out: N[] = [];
  const shape = [0, 0, 2, 4, 2, 1, 2, 4];
  for (let i = 0; i < 8; i++) {
    const s = i * 2;
    const c = chordAt(bar, s);
    const base = 60 + (c.tones[0]! % 12);
    const lift = shape[i]! === 4 ? 12 : 0;
    const pc = c.tones[shape[i]! % 4]!;
    let m = base + ((pc - (c.tones[0]! % 12) + 12) % 12) + lift;
    if (m > 84) m -= 12;
    out.push([s, i === 7 && bar % 4 === 3 ? 1 : 2, m]);
  }
  if (bar % 4 === 3) {
    const c = chordAt(bar, 15);
    out.push([15, 1, 72 + (c.tones[1]! % 12)]);
  }
  return out;
}

export type Hit = 'kick' | 'snare' | 'hat' | 'ohat' | 'crash' | 'clap' | 'swell';
/** Drums: kick on 1 and 3 (+ a syncopated push), snare/clap on 2 and 4, 8th hats with 16th ghosts, crash per phrase, fills. */
export function drumHits(bar: number): Array<[number, Hit, number]> {
  const out: Array<[number, Hit, number]> = [];
  const kicks = bar % 2 === 0 ? [0, 8, 10] : [0, 6, 8];
  for (const s of kicks) out.push([s, 'kick', s === 0 ? 1 : 0.85]);
  for (const s of [4, 12]) {
    out.push([s, 'snare', 1]);
    out.push([s, 'clap', 0.7]);
  }
  for (let s = 0; s < 16; s += 2) out.push([s, 'hat', s % 4 === 2 ? 0.8 : 0.5]);
  for (const s of [3, 11]) out.push([s, 'hat', 0.25]);
  out.push([14, 'ohat', 0.6]);
  if (bar % 4 === 0) out.push([0, 'crash', bar % 8 === 0 ? 1 : 0.6]);
  if (bar % 8 === 7) {
    // a snare fill into the next phrase
    for (const [s, v] of [[13, 0.5], [14, 0.7], [15, 0.9]] as const) out.push([s, 'snare', v]);
  }
  // a reverse-cymbal swell over the last beat into the loop point (and softer into the B section)
  if (bar === 15) out.push([12, 'swell', 1]);
  if (bar === 7) out.push([12, 'swell', 0.6]);
  return out;
}
