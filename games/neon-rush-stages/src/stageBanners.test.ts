import { describe, expect, it } from 'vitest';
import { WARN_LEAD } from './countdown.ts';
import { eventsBetween, STAGES, bossStartClock, stageEndClock } from './stages.ts';
import { bannerAt, musicModeFor } from './stageBanners.ts';

describe('bannerAt', () => {
  const s1 = STAGES[0]!;
  it('stage banner at the start, boss banner when the boss enters, phase banners at the phase changes', () => {
    expect(bannerAt(s1, 0)).toEqual({ kind: 'stage' });
    expect(bannerAt(s1, 1.99)).toEqual({ kind: 'stage' });
    expect(bannerAt(s1, 2)).toBeNull();
    expect(bannerAt(s1, 55)).toEqual({ kind: 'boss' });
    expect(bannerAt(s1, 58)).toBeNull();
    expect(bannerAt(s1, 65)).toEqual({ kind: 'phase', phase: 1 });
    expect(bannerAt(s1, 75.5)).toEqual({ kind: 'phase', phase: 2 });
    expect(bannerAt(s1, 85)).toEqual({ kind: 'clear' });
    expect(bannerAt(s1, 87)).toBeNull();
  });
  it('no banner window overlaps a rush / Overdrive / surge warning in any stage', () => {
    for (const s of STAGES) {
      const events = eventsBetween(s.clockStart, stageEndClock(s) + 10);
      for (let t = s.clockStart; t < stageEndClock(s) + 2.5; t += 0.05) {
        if (bannerAt(s, t) === null) continue;
        for (const e of events) {
          const warning = t >= e.at - WARN_LEAD && t < e.at + 0.8;
          expect(warning, `stage ${s.n} banner at ${t.toFixed(2)} vs ${e.kind} ${e.at}`).toBe(false);
        }
      }
    }
  });
  it('the boss banner starts exactly when the boss does', () => {
    for (const s of STAGES) expect(bannerAt(s, bossStartClock(s))).toEqual({ kind: 'boss' });
  });
});

describe('musicModeFor', () => {
  it('Chomp beats everything; Overdrive from 120 s; the boss plays the Rush loop before that', () => {
    expect(musicModeFor({ chomping: true, clock: 10, inBoss: true })).toBe('chomp');
    expect(musicModeFor({ chomping: false, clock: 130, inBoss: true })).toBe('overdrive');
    expect(musicModeFor({ chomping: false, clock: 60, inBoss: true })).toBe('rush');
    expect(musicModeFor({ chomping: false, clock: 46, inBoss: false })).toBe('rush');
    expect(musicModeFor({ chomping: false, clock: 20, inBoss: false })).toBe('normal');
  });
});
