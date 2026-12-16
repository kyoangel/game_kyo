import { describe, expect, it } from 'vitest';
import {
  BARS, BPM, PASS_STEPS, STEP_SECONDS, chordAt, createEventPlanner, departureCue, eventPitches, notesAt, stepTime, stepsToSchedule,
} from './score.ts';

const major = [0, 2, 4, 5, 7, 9, 10];
const pentatonic = [0, 2, 5, 7, 9];
const events = ['board', 'first', 'latch', 'full', 'departFull', 'depart', 'click'] as const;

describe('harbor score', () => {
  it('stays at 76 BPM for the complete 24-bar F-major progression', () => {
    expect(BPM).toBe(76);
    expect(BARS).toBe(24);
    expect(PASS_STEPS * STEP_SECONDS).toBeCloseTo(75.79, 2);
    expect(Array.from({ length: BARS }, (_, bar) => chordAt(bar * 16).name)).toEqual([
      'Fmaj9', 'Dm9', 'Bbmaj7', 'C9sus', 'Fmaj9', 'Am7', 'Bbmaj7', 'C9sus',
      'Dm9', 'Am7', 'Bbmaj7', 'Fmaj9', 'Gm9', 'C9sus', 'Fmaj9', 'Fmaj9',
      'Bbmaj7', 'Am7', 'Gm9', 'Fmaj9', 'Bbmaj7', 'Am7', 'Gm9', 'C9sus',
    ]);
    for (let step = 0; step < 12 * PASS_STEPS; step++) {
      for (const note of notesAt(step)) {
        expect(Math.abs(note.offset)).toBeLessThanOrEqual(0.012);
        expect(note.velocity).toBeGreaterThanOrEqual(0.9);
        expect(note.velocity).toBeLessThanOrEqual(1.1);
        if (note.pitch === undefined) {
          expect(note.part).toBe('sea');
          continue;
        }
        expect(major).toContain(note.pitch % 12);
        if (note.part === 'melody') {
          expect(pentatonic).toContain(note.pitch % 12);
          expect(note.pitch).toBeGreaterThanOrEqual(65);
          expect(note.pitch).toBeLessThanOrEqual(74);
        }
      }
    }
  });

  it('varies at least four passes deterministically, beyond timing and velocity', () => {
    const pass = (n: number) => Array.from({ length: PASS_STEPS }, (_, step) =>
      notesAt(n * PASS_STEPS + step).map(({ part, pitch }) => [part, pitch]));
    expect(new Set([0, 1, 2, 3].map((n) => JSON.stringify(pass(n)))).size).toBe(4);
    expect(pass(2)).toEqual(pass(2));
    expect(Array.from({ length: PASS_STEPS }, (_, step) => notesAt(PASS_STEPS + step)))
      .toEqual(Array.from({ length: PASS_STEPS }, (_, step) => notesAt(PASS_STEPS + step)));
  });

  it('keeps the step grid and harmony across the loop boundary', () => {
    const origin = 4;
    const boundary = stepTime(origin, PASS_STEPS);
    const steps = stepsToSchedule(origin, PASS_STEPS - 1, boundary - STEP_SECONDS - 0.01, boundary + 0.01);
    expect(steps).toEqual([PASS_STEPS - 1, PASS_STEPS]);
    expect(boundary - stepTime(origin, PASS_STEPS - 1)).toBeCloseTo(STEP_SECONDS);
    expect(chordAt(PASS_STEPS)).toBe(chordAt(0));
  });

  it('voices all events on chord tones in every bar and makes boarding walk up and down', () => {
    for (let step = 0; step < PASS_STEPS; step += 16) {
      for (const event of events) {
        for (let count = 1; count <= 30; count++) {
          const pitches = eventPitches(event, step, count);
          expect(pitches.length).toBeGreaterThan(0);
          for (const pitch of pitches) expect(chordAt(step).tones).toContain(pitch % 12);
          if (event === 'board') {
            expect(pitches[0]).toBeGreaterThanOrEqual(72);
            expect(pitches[0]).toBeLessThanOrEqual(84);
          }
          if (event === 'first') expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
        }
      }
      const walk = Array.from({ length: 12 }, (_, i) => eventPitches('board', step, i + 1)[0]!);
      expect(walk.some((pitch, i) => i > 0 && pitch > walk[i - 1]!)).toBe(true);
      expect(walk.some((pitch, i) => i > 0 && pitch < walk[i - 1]!)).toBe(true);
    }
  });

  it('never rings two notes a semitone or a minor ninth apart', () => {
    for (let pass = 0; pass < 4; pass++) {
      for (let bar = 0; bar < BARS; bar++) {
        const start = pass * PASS_STEPS + bar * 16;
        const song = Array.from({ length: 16 }, (_, i) => notesAt(start + i)).flat().flatMap((note) => note.pitch ?? []);
        const played = events.flatMap((event) => [1, 2, 3, 4, 5].flatMap((count) => eventPitches(event, start, count)));
        const notes = new Set([...song, ...played]);
        const clashes = [...notes].filter((pitch) => notes.has(pitch + 1) || notes.has(pitch + 13));
        expect(clashes, `pass ${pass} bar ${bar}`).toEqual([]);
      }
    }
  });

  it('quantizes using the chord at playback and drops extra boardings in the same eighth', () => {
    const origin = 1;
    const plan = createEventPlanner(origin);
    const time = (step: number) => stepTime(origin, step);
    const first = plan('first', time(15.9));
    expect(first).toEqual({ event: 'first', time: time(16), pitches: eventPitches('first', 16, 1) });
    expect(plan('board', time(16.1), 2)).toBeNull();
    expect(plan('board', time(17.1), 3)).toEqual({ event: 'board', time: time(18), pitches: eventPitches('board', 18, 3) });
    expect(plan('board', time(17.2), 4)).toBeNull();
    expect(plan('full', time(18.1))?.time).toBe(time(20));
    expect(plan('departFull', time(18.1))?.time).toBe(time(20));
    expect(plan('depart', time(18.1))?.time).toBe(time(20));
    expect(plan('latch', time(18.1))?.time).toBe(time(18.1));
    expect(plan('click', time(18.1))?.time).toBe(time(18.1));
  });
});

describe('departure horn', () => {
  it('uses one keys tone nearest F3 in every bar, with the plain note for other departures', () => {
    for (let step = 0; step < PASS_STEPS; step += 16) {
      const { keys } = chordAt(step);
      const nearest = [53, 52, 51, 50, 49, 48].find((pitch) => keys.includes(pitch % 12));
      expect(nearest).toBeDefined();
      expect(eventPitches('departFull', step, 1)).toEqual([nearest]);
      expect(eventPitches('depart', step, 1)).toEqual([
        [53, 54, 55, 56, 57, 58, 59, 60].find((pitch) => keys.includes(pitch % 12)),
      ]);
    }
  });

  it('falls back just inside four seconds and allows a horn at the limit', () => {
    expect(departureCue('departFull', 8.999, 5)).toBe('depart');
    expect(departureCue('departFull', 9, 5)).toBe('departFull');
    expect(departureCue('depart', 9, 5)).toBe('depart');
  });

  it('measures from scheduled horn onsets and leaves the cooldown alone on fallback', () => {
    const origin = 1;
    const plan = createEventPlanner(origin);
    const time = (step: number) => stepTime(origin, step);
    expect(plan('departFull', time(1.9))).toEqual({ event: 'departFull', time: time(2), pitches: eventPitches('departFull', 2, 1) });
    expect(plan('departFull', time(20.1))).toEqual({ event: 'depart', time: time(22), pitches: eventPitches('depart', 22, 1) });
    expect(plan('departFull', time(22.1))).toEqual({ event: 'departFull', time: time(24), pitches: eventPitches('departFull', 24, 1) });
  });
});
