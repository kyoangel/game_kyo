import { describe, expect, it } from 'vitest';
import { bossLength } from './bossScript.ts';
import { WARN_LEAD } from './countdown.ts';
import { STAGES, bossStartClock, eventsBetween, phaseAt, stageByNumber, stageEndClock, stageFraction, stageLength } from './stages.ts';

describe('stage table', () => {
  it('has 3 stages numbered 1..3 with rising start clocks', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(STAGES.map((s) => s.clockStart)).toEqual([0, 76, 150]);
  });
  it('every stage is about 1.5 minutes: ramp 55-60 s plus a 30-45 s boss', () => {
    for (const s of STAGES) {
      expect(s.rampLen).toBeGreaterThanOrEqual(55);
      expect(s.rampLen).toBeLessThanOrEqual(60);
      expect(bossLength(s.boss)).toBeGreaterThanOrEqual(30);
      expect(bossLength(s.boss)).toBeLessThanOrEqual(45);
      expect(stageLength(s)).toBeGreaterThanOrEqual(85);
      expect(stageLength(s)).toBeLessThanOrEqual(105);
    }
  });
  it('bosses grow: the last boss is the longest', () => {
    const lens = STAGES.map((s) => bossLength(s.boss));
    expect(lens[2]).toBeGreaterThanOrEqual(Math.max(...lens));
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

describe('phaseAt', () => {
  const s1 = STAGES[0]!;
  it('ramp, then boss with its phase index, then clear', () => {
    expect(phaseAt(s1, 0)).toMatchObject({ kind: 'ramp', toBoss: 55, frac: 0 });
    expect(phaseAt(s1, 27.5)).toMatchObject({ kind: 'ramp', frac: 0.5 });
    expect(phaseAt(s1, 55)).toMatchObject({ kind: 'boss', bossT: 0, phase: 0, remaining: 30 });
    expect(phaseAt(s1, 66)).toMatchObject({ kind: 'boss', phase: 1 });
    expect(phaseAt(s1, 80)).toMatchObject({ kind: 'boss', phase: 2 });
    expect(phaseAt(s1, 85)).toEqual({ kind: 'clear' });
  });
  it('uses the stage-local clock for later stages', () => {
    const s2 = STAGES[1]!;
    expect(phaseAt(s2, 76)).toMatchObject({ kind: 'ramp', local: 0 });
    expect(phaseAt(s2, bossStartClock(s2))).toMatchObject({ kind: 'boss', bossT: 0 });
    expect(phaseAt(s2, stageEndClock(s2))).toEqual({ kind: 'clear' });
  });
  it('stageFraction runs 0..1 over the whole stage and clamps', () => {
    expect(stageFraction(s1, 0)).toBe(0);
    expect(stageFraction(s1, 42.5)).toBeCloseTo(0.5, 9);
    expect(stageFraction(s1, 500)).toBe(1);
    expect(stageFraction(s1, -5)).toBe(0);
  });
});

describe('speed events line up with the stage design', () => {
  const near = (a: number, b: number, lead = WARN_LEAD): boolean => a >= b - lead;
  it('eventsBetween lists rush, Overdrive and surge starts', () => {
    expect(eventsBetween(0, 200)).toEqual([
      { kind: 'rush', at: 45 }, { kind: 'rush', at: 90 }, { kind: 'overdrive', at: 120 }, { kind: 'surge', at: 180 },
    ]);
    expect(eventsBetween(45, 46)).toEqual([{ kind: 'rush', at: 45 }]);
  });
  it('no countdown warning reaches into a boss of stage 1 or 2 (their bosses are quiet)', () => {
    for (const s of [STAGES[0]!, STAGES[1]!]) {
      const hits = eventsBetween(0, 400).filter((e) => e.at + 4 > bossStartClock(s) && near(stageEndClock(s), e.at));
      expect(hits, `stage ${s.n}`).toEqual([]);
    }
  });
  it('stage 3 boss deliberately holds two surges (authored beats at 210 and 240)', () => {
    const s3 = STAGES[2]!;
    expect(eventsBetween(bossStartClock(s3), stageEndClock(s3)).map((e) => e.at)).toEqual([210, 240]);
  });
  it('the ramps hold the intended events', () => {
    const [s1, s2, s3] = STAGES as [typeof STAGES[0], typeof STAGES[0], typeof STAGES[0]];
    expect(eventsBetween(s1.clockStart, bossStartClock(s1)).map((e) => e.at)).toEqual([45]);
    expect(eventsBetween(s2.clockStart, bossStartClock(s2)).map((e) => e.at)).toEqual([90, 120]);
    expect(eventsBetween(s3.clockStart, bossStartClock(s3)).map((e) => e.at)).toEqual([180]);
  });
  it('the 3-2-1 warning of a boss-start event never overlaps the 2 s boss banner window', () => {
    for (const s of STAGES) {
      for (const e of eventsBetween(bossStartClock(s), stageEndClock(s))) {
        expect(e.at - WARN_LEAD).toBeGreaterThanOrEqual(bossStartClock(s) + 2);
      }
    }
  });
});
