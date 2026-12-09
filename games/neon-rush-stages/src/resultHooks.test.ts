import { describe, expect, it } from 'vitest';
import { resultHooks, resultSummary } from './resultHooks.ts';

const t = (k: string): string => ({
  'loot.stars': 'Stars {n}', resultMoves: 'Moves {n}/{m}', resultHp: 'Boss HP left {n}',
  'hook.oneMore': 'Survive 1 more move to win', 'hook.moreMoves': 'Survive {n} more moves to win', 'hook.shieldCap': 'Shield Capacity Lv{lv} = one more life',
})[k] ?? k;

describe('resultSummary', () => {
  it('a fail shows stars, moves and the boss HP left', () => {
    expect(resultSummary(t, { outcome: 'fail', stars: 24, movesSurvived: 3, movesTotal: 5, hpLeft: 2 })).toBe('Stars 24 · Moves 3/5 · Boss HP left 2');
  });
  it('a clear drops the HP part', () => {
    expect(resultSummary(t, { outcome: 'clear', stars: 30, movesSurvived: 5, movesTotal: 5, hpLeft: 0 })).toBe('Stars 30 · Moves 5/5');
  });
});

describe('resultHooks (at most 2)', () => {
  it('one HP left: "Survive 1 more move to win", then the Shield Capacity hook', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 4, hpLeft: 1, shieldStackLevel: 1 })).toEqual([
      'Survive 1 more move to win', 'Shield Capacity Lv2 = one more life',
    ]);
  });
  it('two HP left names the number; three or more left shows no move hook', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 3, hpLeft: 2, shieldStackLevel: 5 })).toEqual(['Survive 2 more moves to win']);
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 1, hpLeft: 4, shieldStackLevel: 0 })).toEqual(['Shield Capacity Lv1 = one more life']);
  });
  it('no move hook when no move was survived; none at all after a clear or with a maxed capacity and far from the win', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 0, hpLeft: 1, shieldStackLevel: 5 })).toEqual([]);
    expect(resultHooks(t, { outcome: 'clear', movesSurvived: 5, hpLeft: 0, shieldStackLevel: 0 })).toEqual([]);
  });
});
