export const BPM = 76;
const BAR_STEPS = 16;
export const STEP_SECONDS = 60 / BPM / 4;

// `keys` are the chord tones without semitone neighbours: anything that rings together stays soft.
const chords = {
  Fmaj9: { tones: [5, 9, 0, 4, 7], keys: [5, 7, 9, 0], pad: [57, 60, 65, 67], bass: 41 },
  Dm9: { tones: [2, 5, 9, 0, 4], keys: [2, 5, 9, 0], pad: [57, 60, 62, 69], bass: 50 },
  Bbmaj7: { tones: [10, 2, 5, 9], keys: [2, 5, 9], pad: [57, 62, 65, 69], bass: 46 },
  C9sus: { tones: [0, 5, 7, 10, 2], keys: [0, 2, 7, 10], pad: [58, 62, 65, 67], bass: 48 },
  Am7: { tones: [9, 0, 4, 7], keys: [9, 0, 4, 7], pad: [57, 60, 64, 67], bass: 45 },
  Gm9: { tones: [7, 10, 2, 5, 9], keys: [7, 10, 2, 5], pad: [58, 62, 65, 67], bass: 43 },
} as const;

const progression = [
  'Fmaj9', 'Dm9', 'Bbmaj7', 'C9sus', 'Fmaj9', 'Am7', 'Bbmaj7', 'C9sus',
  'Dm9', 'Am7', 'Bbmaj7', 'Fmaj9', 'Gm9', 'C9sus', 'Fmaj9', 'Fmaj9',
  'Bbmaj7', 'Am7', 'Gm9', 'Fmaj9', 'Bbmaj7', 'Am7', 'Gm9', 'C9sus',
] as const;

export const BARS = progression.length;
export const PASS_STEPS = BARS * BAR_STEPS;

const harmony: readonly { name: keyof typeof chords; tones: readonly number[]; keys: readonly number[]; pad: readonly number[]; bass: number }[] =
  progression.map((name) => ({ name, ...chords[name] }));

export function chordAt(step: number) {
  return harmony[Math.floor(step / BAR_STEPS) % BARS]!;
}

// Each entry is [sixteenth, MIDI pitch, ringing time in seconds].
const melody: readonly (readonly (readonly [number, number, number])[])[] = [
  [[4, 69, 0.72], [10, 72, 0.86]], [[2, 74, 1.28]],
  [], [[6, 67, 0.78], [12, 65, 1.1]],
  [[4, 69, 0.7], [10, 72, 0.91]], [[4, 69, 1.26]],
  [[8, 69, 0.8]], [[2, 67, 1.36]],
  [[4, 74, 1.75]], [[8, 72, 1.38]],
  [[4, 69, 1.7]], [[2, 67, 1.68]],
  [[8, 74, 1.5]], [[6, 72, 1.55]],
  [[2, 69, 0.98], [10, 72, 1.26]], [[4, 67, 1.85]],
  [[4, 69, 0.68]], [[2, 72, 1.1], [10, 69, 0.95]],
  [[6, 74, 1.3]], [[4, 69, 0.86], [12, 67, 1.12]],
  [[4, 65, 0.91]], [[2, 69, 0.85], [10, 72, 1.02]],
  [[2, 74, 1.3], [10, 67, 1.14]], [],
];

const pianoPatterns = [[0, 4, 10, 14], [2, 6, 8, 14], [0, 6, 10, 12], [2, 4, 8, 12]] as const;
const pianoOrder = [0, 2, 1, 3, 2];
const melodyScale = [65, 67, 69, 72, 74];
const seaLengths = [11.8, 10.3, 12.6, 11.2, 12.2, 10.9];

export type Part = 'pad' | 'bass' | 'piano' | 'melody' | 'sea';
export interface Note {
  part: Part;
  pitch?: number;
  duration: number;
  offset: number;
  velocity: number;
}

function random(seed: number): number {
  let n = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

function inRange(tones: readonly number[], low: number, high: number): number[] {
  return Array.from({ length: high - low + 1 }, (_, i) => low + i)
    .filter((pitch) => tones.includes(pitch % 12));
}

export function notesAt(step: number): Note[] {
  const bar = Math.floor(step / BAR_STEPS) % BARS;
  const beat = step % BAR_STEPS;
  const pass = Math.floor(step / PASS_STEPS);
  const { keys, pad, bass } = chordAt(step);
  const notes: Note[] = [];

  function add(part: Part, duration: number, pitch?: number): void {
    const seed = step * 19 + notes.length * 3 + 41;
    notes.push({
      part, pitch, duration,
      offset: (random(seed) * 2 - 1) * 0.012,
      velocity: 0.9 + random(seed + 1) * 0.2,
    });
  }

  const secondBass = bar % 4 === 1 || bar % 4 === 2;
  if (beat === 0) {
    for (const pitch of pad) add('pad', BAR_STEPS * STEP_SECONDS, pitch);
    add('bass', secondBass ? 1.38 : 2.5, bass);
    if (bar % 4 === 0) add('sea', seaLengths[bar / 4]!);
  } else if (beat === 8 && secondBass) {
    const fifth = bass + 7;
    add('bass', 1.13, fifth > 52 ? bass : fifth);
  }

  const pattern = pianoPatterns[(bar + Math.floor(bar / 4)) % pianoPatterns.length]!;
  const variation = pass === 0 ? 0 : random(pass * 83 + bar + 401);
  const slot = pattern.findIndex((at) => at === beat);
  if ((slot >= 0 && !(slot === 2 && variation > 0.78))
    || (slot < 0 && beat === 14 && variation > 0.08 && variation < 0.26)) {
    const pitches = inRange(keys, 60, 72);
    const index = pianoOrder[slot < 0 ? 4 : slot]!;
    add('piano', 1.65 + random(step + 313) * 0.7, pitches[index % pitches.length]);
  }

  const restSection = pass > 0 && pass % 3 !== 0 ? Math.floor(random(pass + 89) * 3) : -1;
  if (Math.floor(bar / 8) !== restSection) {
    for (const [at, pitch, duration] of melody[bar]!) {
      if (at !== beat) continue;
      const alternatives = melodyScale.filter((candidate) => candidate !== pitch && keys.includes(candidate % 12));
      const changed = pass > 0 && alternatives.length > 0 && random(step + 137) < 0.17;
      add('melody', duration, changed ? alternatives[Math.floor(random(step + 181) * alternatives.length)] : pitch);
    }
  }
  return notes;
}

export function stepTime(origin: number, step: number): number {
  return origin + step * STEP_SECONDS;
}

export function stepsToSchedule(origin: number, next: number, now: number, until: number): number[] {
  const first = Math.max(next, Math.ceil((now - origin) / STEP_SECONDS - 1e-9));
  const steps: number[] = [];
  for (let step = first; stepTime(origin, step) < until; step++) steps.push(step);
  return steps;
}

export type HarborEvent = 'board' | 'first' | 'latch' | 'full' | 'departFull' | 'depart' | 'click';

export function eventPitches(event: HarborEvent, step: number, count: number): number[] {
  const { keys } = chordAt(step);
  switch (event) {
    case 'board': {
      const pitches = inRange(keys, 72, 84);
      const end = pitches.length - 1;
      const index = (Math.max(1, count) - 1) % (2 * end);
      return [pitches[index <= end ? index : 2 * end - index]!];
    }
    case 'first':
      return inRange(keys, 72, 84).slice(0, 3);
    case 'departFull':
      return [inRange(keys, 48, 53).at(-1)!];
    case 'full': {
      const root = inRange(keys, 62, 74).find((pitch) => keys.includes((pitch + 7) % 12))!;
      return [root, root + 7];
    }
    case 'depart':
    case 'latch':
    case 'click':
      return [inRange(keys, 53, 60)[0]!];
  }
}

const HORN_COOLDOWN_SECONDS = 4;

export function departureCue(event: 'depart' | 'departFull', time: number, lastHorn: number) {
  return time < lastHorn + HORN_COOLDOWN_SECONDS ? 'depart' : event;
}

export function createEventPlanner(origin: number) {
  let lastBoardingEighth = -1;
  let lastHorn = -Infinity;
  return (event: HarborEvent, now: number, count = 1): { event: HarborEvent; time: number; pitches: number[] } | null => {
    const current = Math.floor((now - origin) / STEP_SECONDS + 1e-9);
    if (event === 'click' || event === 'latch') {
      return { event, time: now, pitches: eventPitches(event, Math.max(0, current), count) };
    }
    const boarding = event === 'board' || event === 'first';
    const step = Math.max(0, boarding ? current + 1 : (Math.floor(current / 2) + 1) * 2);
    if (boarding) {
      const eighth = Math.floor(step / 2);
      if (eighth <= lastBoardingEighth) return null;
      lastBoardingEighth = eighth;
    }
    const time = stepTime(origin, step);
    const cue = event === 'departFull' ? departureCue(event, time, lastHorn) : event;
    if (cue === 'departFull') lastHorn = time;
    return { event: cue, time, pitches: eventPitches(cue, step, count) };
  };
}
