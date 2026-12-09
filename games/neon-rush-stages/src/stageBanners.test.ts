import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng.ts';
import { buildStagePlan } from './stagePlan.ts';
import { bannerAt, CLEAR_BANNER_SECONDS, musicModeFor, STAGE_BANNER_SECONDS } from './stageBanners.ts';
import { STAGES } from './stages.ts';

const plan = buildStagePlan(STAGES[0]!, mulberry32(1));

describe('bannerAt', () => {
  it('stage banner for the first 2 s, nothing while collecting', () => {
    expect(STAGE_BANNER_SECONDS).toBe(2);
    expect(bannerAt(plan, 0)).toEqual({ kind: 'stage' });
    expect(bannerAt(plan, 1.99)).toEqual({ kind: 'stage' });
    expect(bannerAt(plan, 2)).toBeNull();
    expect(bannerAt(plan, 19.99)).toBeNull();
  });
  it('BOSS! banner from the end of the collect phase until the first move banner', () => {
    expect(bannerAt(plan, 20)).toEqual({ kind: 'boss' });
    expect(bannerAt(plan, plan.moves[0]!.bannerAt - 0.01)).toEqual({ kind: 'boss' });
  });
  it('every move has a 0.8 s named banner; the live part and the rest show none', () => {
    for (const m of plan.moves) {
      expect(bannerAt(plan, m.bannerAt)).toEqual({ kind: 'move', index: m.index, pattern: m.def.pattern });
      expect(bannerAt(plan, m.throwAt - 0.01)).toEqual({ kind: 'move', index: m.index, pattern: m.def.pattern });
      expect(bannerAt(plan, m.throwAt)).toBeNull();
      expect(bannerAt(plan, m.clearAt)).toBeNull();
    }
    expect(bannerAt(plan, plan.end + 1)).toBeNull();
  });
  it('banner windows never overlap each other', () => {
    for (let t = 0; t < plan.end + 2; t += 0.05) {
      const kinds = [bannerAt(plan, t)].filter((b) => b !== null);
      expect(kinds.length).toBeLessThanOrEqual(1);
    }
    expect(CLEAR_BANNER_SECONDS).toBe(2);
  });
});

describe('musicModeFor', () => {
  it('chomp wins, then Overdrive speeds (clock >= 120), then the boss fight plays the Rush loop', () => {
    expect(musicModeFor({ chomping: true, clock: 150, inBoss: true })).toBe('chomp');
    expect(musicModeFor({ chomping: false, clock: 120, inBoss: true })).toBe('overdrive');
    expect(musicModeFor({ chomping: false, clock: 40, inBoss: true })).toBe('rush');
  });
  it('the collect phase and rests play the normal loop; a clock of 45 is not a rush any more', () => {
    expect(musicModeFor({ chomping: false, clock: 20, inBoss: false })).toBe('normal');
    expect(musicModeFor({ chomping: false, clock: 46, inBoss: false })).toBe('normal');
  });
});
