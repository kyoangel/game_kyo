import { describe, expect, it } from 'vitest';
import { bestKeyFor, formatScore } from './scoreFormat.ts';

describe('formatScore', () => {
  it('points are plain integers', () => {
    expect(formatScore(1234, 'points')).toBe('1234');
    expect(formatScore(12.7, undefined)).toBe('13');
  });
  it('time is m:ss of whole seconds', () => {
    expect(formatScore(0, 'time')).toBe('0:00');
    expect(formatScore(9, 'time')).toBe('0:09');
    expect(formatScore(75.9, 'time')).toBe('1:15');
    expect(formatScore(600, 'time')).toBe('10:00');
  });
});

describe('bestKeyFor', () => {
  it('points keep the original key; time uses its own so an old points best is never read as seconds', () => {
    expect(bestKeyFor('dodge-drop', 'points')).toBe('dodge-drop:best');
    expect(bestKeyFor('dodge-drop', undefined)).toBe('dodge-drop:best');
    expect(bestKeyFor('dodge-drop', 'time')).toBe('dodge-drop:bestTime');
  });
});

describe('progress format', () => {
  it('shows a plain integer (the game supplies the real text through resultsText)', () => {
    expect(formatScore(163, 'progress')).toBe('163');
  });
  it('has its own best key, so a time or points best is never read as progress', () => {
    expect(bestKeyFor('neon-rush-stages', 'progress')).toBe('neon-rush-stages:bestProgress');
    expect(bestKeyFor('dodge-drop', 'time')).toBe('dodge-drop:bestTime');
    expect(bestKeyFor('dodge-drop', undefined)).toBe('dodge-drop:best');
  });
});
