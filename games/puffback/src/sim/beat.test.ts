import { describe, expect, it } from 'vitest';
import { barAt, barLength, barStart, bpmAt, eighthLength, isOnGrid, nextSubdivision } from './beat.ts';
import { BOSS_BULK } from '../tuning.ts';

describe('beat grid', () => {
  it('starts at 120 BPM with 2 s bars and 0.25 s eighths', () => {
    expect(bpmAt(0)).toBe(120);
    expect(barLength(0)).toBeCloseTo(2);
    expect(eighthLength(0)).toBeCloseTo(0.25);
    expect(barStart(1)).toBeCloseTo(2);
  });
  it('changes tempo only on bar boundaries of the tempo map', () => {
    expect(BOSS_BULK.at).toBe(120);
    expect(bpmAt(119.9)).toBe(120);
    expect(bpmAt(120)).toBe(128);
    expect(barStart(60)).toBeCloseTo(120);
    expect(barStart(61)).toBeCloseTo(120 + 60 / 128 * 4);
    expect(bpmAt(600)).toBe(144);
    expect(barStart(60 + 112)).toBeCloseTo(330);
  });
  it('barAt inverts barStart', () => {
    for (const i of [0, 1, 50, 74, 75, 80, 171, 200, 300]) {
      expect(barAt(barStart(i) + 1e-6)).toBe(i);
      expect(barAt(barStart(i + 1) - 1e-6)).toBe(i);
    }
  });
  it('isOnGrid accepts 8th-note times and rejects others', () => {
    expect(isOnGrid(0)).toBe(true);
    expect(isOnGrid(0.75)).toBe(true);
    expect(isOnGrid(0.8)).toBe(false);
    expect(isOnGrid(120 + 60 / 128 / 2 * 3)).toBe(true);
    expect(isOnGrid(120 + 0.25)).toBe(false);
  });
  it('nextSubdivision rounds up to the next 16th (<= 125 ms at 120 BPM)', () => {
    expect(nextSubdivision(0.01, 4)).toBeCloseTo(0.125);
    expect(nextSubdivision(0.125, 4)).toBeCloseTo(0.125);
    expect(nextSubdivision(1.9, 4)).toBeCloseTo(2);
  });
});
