import { describe, expect, it } from 'vitest';
import { goalLabel, hpSegments, hudState, lootText } from './stageHud.ts';
import { mulberry32 } from './rng.ts';
import { buildStagePlan } from './stagePlan.ts';
import { STAGES } from './stages.ts';

const plan = buildStagePlan(STAGES[0]!, mulberry32(1));
const t = (k: string): string => ({
  'goal.boss': 'Boss in {n} s', 'goal.bossHp': '{boss}  HP {hp}/{max}',
  'loot.stars': 'Stars {n}', 'loot.shields': 'Shields {n}/{max}', 'support.bomb': 'BOMB', 'support.slow': 'SLOW',
})[k] ?? k;

describe('hudState', () => {
  it('collect: a filling bar and whole seconds to the boss', () => {
    expect(hudState(plan, { hp: 5, max: 5 }, 0)).toEqual({ mode: 'collect', frac: 0, seconds: 20 });
    expect(hudState(plan, { hp: 5, max: 5 }, 12.5)).toEqual({ mode: 'collect', frac: 0.625, seconds: 8 });
  });
  it('boss: HP segments and the move being thrown (-1 between moves and during the BOSS banner)', () => {
    expect(hudState(plan, { hp: 5, max: 5 }, 20.5)).toEqual({ mode: 'boss', hp: 5, max: 5, move: -1 });
    expect(hudState(plan, { hp: 4, max: 5 }, plan.moves[1]!.throwAt + 0.1)).toEqual({ mode: 'boss', hp: 4, max: 5, move: 1 });
    expect(hudState(plan, { hp: 4, max: 5 }, plan.moves[0]!.clearAt + 0.1)).toEqual({ mode: 'boss', hp: 4, max: 5, move: -1 });
  });
});

describe('goalLabel', () => {
  it('collect: "Boss in N s"; boss: name and HP', () => {
    expect(goalLabel(t, { mode: 'collect', frac: 0.5, seconds: 10 }, 'Stormling')).toBe('Boss in 10 s');
    expect(goalLabel(t, { mode: 'boss', hp: 3, max: 5, move: 1 }, 'Stormling')).toBe('Stormling  HP 3/5');
  });
});

describe('lootText', () => {
  it('stars and shields always, supports only while held', () => {
    expect(lootText(t, { stars: 12, shields: 1, shieldMax: 2, bomb: false, slow: false })).toBe('Stars 12   Shields 1/2');
    expect(lootText(t, { stars: 0, shields: 0, shieldMax: 1, bomb: true, slow: true })).toBe('Stars 0   Shields 0/1   BOMB   SLOW');
  });
});

describe('hpSegments', () => {
  it('one rounded segment per HP, filled from the left, gaps between', () => {
    const s = hpSegments(5, 3, 300, 4);
    expect(s).toHaveLength(5);
    expect(s.map((x) => x.filled)).toEqual([true, true, true, false, false]);
    expect(s[0]!.x).toBe(0);
    expect(s[0]!.w).toBeCloseTo((300 - 4 * 4) / 5, 9);
    expect(s[4]!.x + s[4]!.w).toBeCloseTo(300, 9);
  });
  it('0 HP is all empty; HP above max is clamped', () => {
    expect(hpSegments(3, 0, 90, 3).every((x) => !x.filled)).toBe(true);
    expect(hpSegments(3, 9, 90, 3).every((x) => x.filled)).toBe(true);
  });
});
