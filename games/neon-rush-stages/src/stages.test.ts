import { describe, expect, it } from 'vitest';
import { moveRamp, STAGES, stageByNumber } from './stages.ts';

describe('moveRamp', () => {
  it('spreads clocks evenly from the low to the high value', () => {
    expect(moveRamp(['rain', 'wall', 'stairs', 'zigzag', 'wall'], 20, 40).map((m) => m.clock)).toEqual([20, 25, 30, 35, 40]);
    expect(moveRamp(['rain', 'wall'], 10, 30).map((m) => m.clock)).toEqual([10, 30]);
    expect(moveRamp(['fence'], 99, 120)).toEqual([{ pattern: 'fence', clock: 99 }]);
  });
});

describe('stage table (Phase A: stages 1 and 2)', () => {
  it('has stages numbered 1..2', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2]);
  });
  it('every stage: 20 s collect at clock 20, a Night Sky look, no swaying clouds', () => {
    for (const s of STAGES) {
      expect([s.collectSeconds, s.collectClock, s.look]).toEqual([20, 20, 'night']);
      expect(s.clouds).toEqual({ drift: 0, bolt: 0 });
    }
  });
  it('stage 1: Stormling, 5 moves, clocks 20-40', () => {
    const s = STAGES[0]!;
    expect(s.boss.id).toBe('stormling');
    expect(s.moves.map((m) => m.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
    expect(s.moves.map((m) => m.clock)).toEqual([20, 25, 30, 35, 40]);
  });
  it('stage 2: Stormling, 6 moves, clocks 35-60', () => {
    const s = STAGES[1]!;
    expect(s.boss.id).toBe('stormling');
    expect(s.moves.map((m) => m.pattern)).toEqual(['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy']);
    expect(s.moves.map((m) => m.clock)).toEqual([35, 40, 45, 50, 55, 60]);
  });
  it('clocks never fall inside a stage, and a stage ends harder than it starts', () => {
    for (const s of STAGES) {
      const c = s.moves.map((m) => m.clock);
      expect(c).toEqual([...c].sort((a, b) => a - b));
      expect(c[c.length - 1]).toBeGreaterThan(c[0]!);
    }
  });
  it('first clear pays more than a replay, and both rise with the stage', () => {
    for (const s of STAGES) expect(s.firstClearCoins).toBeGreaterThan(s.replayCoins);
    expect(STAGES.map((s) => s.firstClearCoins)).toEqual([...STAGES.map((s) => s.firstClearCoins)].sort((a, b) => a - b));
  });
  it('stageByNumber falls back to stage 1 for unknown numbers', () => {
    expect(stageByNumber(2).n).toBe(2);
    expect(stageByNumber(99).n).toBe(1);
    expect(stageByNumber(Number.NaN).n).toBe(1);
  });
});
