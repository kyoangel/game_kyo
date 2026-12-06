import { describe, expect, it } from 'vitest';
import {
  BOSS_AID_FAILS, applyStageOutcome, bossAid, clearCoins, defaultStageSave, medalTier, sanitizeStageSave,
} from './stageSave.ts';
import { STAGES } from './stages.ts';

describe('sanitizeStageSave', () => {
  it('garbage becomes a fresh save: only stage 1 unlocked', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}]) expect(sanitizeStageSave(raw)).toEqual(defaultStageSave());
  });
  it('clamps and drops invalid fields', () => {
    const s = sanitizeStageSave({ v: 1, unlocked: 99, selected: -4, medals: { 1: 3, 2: 9, 7: 2, x: 1 }, fails: { 1: -2, 2: 5.9 } });
    expect(s.unlocked).toBe(3);
    expect(s.selected).toBe(1);
    expect(s.medals).toEqual({ 1: 3, 2: 3 });
    expect(s.fails).toEqual({ 2: 5 });
  });
  it('a cleared stage always unlocks the next one, even when `unlocked` is stale', () => {
    expect(sanitizeStageSave({ unlocked: 1, medals: { 1: 1 } }).unlocked).toBe(2);
    expect(sanitizeStageSave({ unlocked: 1, medals: { 3: 1 } }).unlocked).toBe(3);
  });
  it('selected never points at a locked stage', () => {
    expect(sanitizeStageSave({ unlocked: 2, selected: 3 }).selected).toBe(2);
  });
  it('round-trips through JSON', () => {
    const s = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: true, shieldBlocks: 0 }).save;
    expect(sanitizeStageSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('medalTier', () => {
  it('gold with no shield used up, silver with one, bronze otherwise', () => {
    expect([0, 1, 2, 5].map(medalTier)).toEqual([3, 2, 1, 1]);
  });
});

describe('applyStageOutcome', () => {
  it('dying keeps you on the same stage (free restart) and counts the fail', () => {
    const r = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: false, shieldBlocks: 0 });
    expect(r.save).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
    expect(r.firstClear).toBe(false);
    expect(r.unlockedNext).toBeNull();
  });
  it('dying on stage 2 after a stage-1 clear restarts stage 2, never stage 1', () => {
    const cleared = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: true, shieldBlocks: 0 }).save;
    expect(cleared.selected).toBe(2);
    const died = applyStageOutcome(cleared, { stage: 2, cleared: false, shieldBlocks: 0 });
    expect(died.save.selected).toBe(2);
    expect(died.save.unlocked).toBe(2);
  });
  it('the first clear unlocks the next stage, selects it, sets the medal and resets the fail count', () => {
    const failed = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: false, shieldBlocks: 0 }).save;
    const r = applyStageOutcome(failed, { stage: 1, cleared: true, shieldBlocks: 1 });
    expect(r).toMatchObject({ firstClear: true, unlockedNext: 2, tier: 2, previousTier: 0 });
    expect(r.save).toMatchObject({ unlocked: 2, selected: 2, medals: { 1: 2 } });
    expect(r.save.fails).toEqual({});
  });
  it('a replay never lowers the medal and unlocks nothing new', () => {
    const base = { ...defaultStageSave(), unlocked: 2, selected: 1, medals: { 1: 3 as const } };
    const r = applyStageOutcome(base, { stage: 1, cleared: true, shieldBlocks: 4 });
    expect(r.save.medals[1]).toBe(3);
    expect(r.firstClear).toBe(false);
    expect(r.unlockedNext).toBeNull();
    expect(r.save.selected).toBe(2);
  });
  it('clearing the last stage keeps you on it (nothing further to unlock)', () => {
    const base = { ...defaultStageSave(), unlocked: 3, selected: 3 };
    const r = applyStageOutcome(base, { stage: 3, cleared: true, shieldBlocks: 0 });
    expect(r.save.selected).toBe(3);
    expect(r.unlockedNext).toBeNull();
  });
  it('does not mutate its input', () => {
    const base = defaultStageSave();
    applyStageOutcome(base, { stage: 1, cleared: true, shieldBlocks: 0 });
    expect(base).toEqual(defaultStageSave());
  });
});

describe('bossAid', () => {
  it(`switches on after ${BOSS_AID_FAILS} deaths in a row on the same stage`, () => {
    let s = defaultStageSave();
    const flags: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      s = applyStageOutcome(s, { stage: 1, cleared: false, shieldBlocks: 0 }).save;
      flags.push(bossAid(s, 1));
    }
    expect(flags).toEqual([false, false, true, true]);
    expect(bossAid(s, 2)).toBe(false);
  });
});

describe('clearCoins', () => {
  const s1 = STAGES[0]!;
  it('first clear pays the stage bonus plus 10 per medal step above bronze', () => {
    expect(clearCoins(s1, 0, 1)).toBe(30);
    expect(clearCoins(s1, 0, 3)).toBe(50);
  });
  it('replays pay the small amount, plus 10 per medal tier improved', () => {
    expect(clearCoins(s1, 3, 1)).toBe(8);
    expect(clearCoins(s1, 1, 3)).toBe(8 + 20);
  });
});
