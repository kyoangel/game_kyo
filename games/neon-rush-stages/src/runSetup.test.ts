import { describe, expect, it } from 'vitest';
import { buildRunConfig } from './runSetup.ts';
import { DEFAULT_ASSIST } from './progression.ts';
import { STAGES } from './stages.ts';
import { emptyWorkshop } from './workshop.ts';

const ws = (o: Partial<ReturnType<typeof emptyWorkshop>> = {}) => ({ ...emptyWorkshop(), ...o });
const base = { workshop: ws(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: () => 0.5 };

describe('buildRunConfig', () => {
  it('defaults: stage 1, 2 s stage banner, no multipliers, no start shield, one shield drop', () => {
    expect(buildRunConfig(base)).toMatchObject({
      stage: 1, grace: 2, assisted: false, speedMul: 1, intervalMul: 1,
      shieldLevel: 0, shieldCapacity: 1, startShieldHits: 0, shieldDrops: 1, magnetRadius: 0, luckLevel: 0,
    });
  });
  it('has no clock-based fields any more (the stage model owns the timeline)', () => {
    const c = buildRunConfig(base) as unknown as Record<string, unknown>;
    expect('startT' in c).toBe(false);
    expect('rushIdx' in c).toBe(false);
    expect('firstShieldAt' in c).toBe(false);
  });
  it('Shield Drop level feeds the collect-phase shield count (1 + level)', () => {
    expect(buildRunConfig({ ...base, workshop: ws({ shield: 3 }) }).shieldDrops).toBe(4);
  });
  it('Boss Aid grants one free shield, without stacking on the assist or a start-shield roll', () => {
    expect(buildRunConfig({ ...base, bossAid: true }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: true, assist: { ...DEFAULT_ASSIST, active: true } }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: false }).startShieldHits).toBe(0);
  });
  it('workshop levels feed the getters; capacity comes from Shield Capacity (shieldStack) only', () => {
    const c = buildRunConfig({ ...base, workshop: ws({ shield: 5, magnet: 3, luck: 1 }) });
    expect(c).toMatchObject({ shieldCapacity: 1, magnetRadius: 220, luckLevel: 1 });
    expect(buildRunConfig({ ...base, workshop: ws({ shieldStack: 4 }) }).shieldCapacity).toBe(5);
  });
  it('start shield is a chance roll against the rng and grants exactly 1 shield', () => {
    const lv2 = ws({ startShield: 2 });
    expect(buildRunConfig({ ...base, workshop: lv2, rng: () => 0.39 }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, workshop: lv2, rng: () => 0.4 }).startShieldHits).toBe(0);
    expect(buildRunConfig({ ...base, workshop: ws({ startShield: 5, shieldStack: 5 }), rng: () => 0.99 }).startShieldHits).toBe(1);
  });
  it('assist: shield held at start (no stacking), 0.85x speed, 1.25x interval', () => {
    const c = buildRunConfig({ ...base, assist: { ...DEFAULT_ASSIST, active: true }, workshop: ws({ startShield: 5, shieldStack: 3 }) });
    expect(c).toMatchObject({ assisted: true, speedMul: 0.85, intervalMul: 1.25, startShieldHits: 1 });
  });
  it('boosts: add start shields up to capacity, enable shrink scale and arm Counter Chomp', () => {
    const c = buildRunConfig({
      ...base,
      workshop: ws({ shieldStack: 2 }),
      boosts: { shields: 4, shrink: true, chomp: true },
    });
    expect(c.startShieldHits).toBe(3); // bought shields clamped to shieldCapacity(2) = 3
    expect(c.playerScale).toBeCloseTo(0.7, 9);
    expect(c.chompArmed).toBe(true);
  });
  it('free start shield stacks on top of maxed purchased shields (never wastes coins)', () => {
    const c = buildRunConfig({
      ...base,
      workshop: ws({ shieldStack: 4, startShield: 5 }),
      boosts: { shields: 5, shrink: false, chomp: false },
    });
    expect(c.shieldCapacity).toBe(5);
    expect(c.startShieldHits).toBe(6);
  });
});
