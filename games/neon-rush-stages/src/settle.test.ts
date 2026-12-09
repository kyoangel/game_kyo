import { describe, expect, it } from 'vitest';
import { DEFAULT_ASSIST } from './progression.ts';
import { emptyStats, type MissionState } from './missions.ts';
import { emptyWorkshop, type Workshop } from './workshop.ts';
import type { RunState } from './runState.ts';
import { defaultStageSave } from './stageSave.ts';
import { nearGoal, settleRun, type Saved } from './settle.ts';

const rng = () => 0.5;
const maxed = (): Workshop => ({ shield: 5, shieldStack: 5, startShield: 5, magnet: 5, luck: 5, grazeCharge: 3 });
const ms = (o: Partial<MissionState> = {}): MissionState => ({
  active: [
    { id: 'runs', tier: 1, progress: 0 },
    { id: 'counterChomp', tier: 1, progress: 0 },
    { id: 'starsCollect', tier: 1, progress: 0 },
  ],
  stars: 0, rank: 1, completedCount: 0, ...o,
});
const saved = (o: Partial<Saved> = {}): Saved => ({
  coins: 20, lossStreak: 0, assist: { ...DEFAULT_ASSIST }, stages: defaultStageSave(),
  missions: ms(), workshop: emptyWorkshop(), ownedSkins: ['cyan'], ...o,
});
const run = (o: Partial<RunState> = {}, st: Partial<RunState['stats']> = {}): RunState => ({
  stage: 1, outcome: 'fail', clock: 0, seconds: 0, stars: 0, movesSurvived: 0, movesTotal: 5, hpLeft: 5, hpMax: 5,
  stats: { ...emptyStats(), runs: 1, ...st }, ...o,
});

describe('nearGoal', () => {
  it('fresh workshop -> shield level 1 at 15', () => {
    expect(nearGoal(emptyWorkshop(), ['cyan'])).toEqual({ kind: 'workshop', id: 'shield', level: 1, cost: 15 });
  });
  it('picks the cheapest row, ties by order', () => {
    const w = { ...emptyWorkshop(), shield: 2 };
    expect(nearGoal(w, ['cyan'])).toEqual({ kind: 'workshop', id: 'shieldStack', level: 1, cost: 15 });
    expect(nearGoal({ ...w, shieldStack: 1 }, ['cyan'])).toEqual({ kind: 'workshop', id: 'startShield', level: 1, cost: 15 });
  });
  it('all maxed -> cheapest locked skin', () => {
    expect(nearGoal(maxed(), ['cyan'])).toEqual({ kind: 'skin', id: 'lime', level: 0, cost: 30 });
  });
  it('everything owned -> null', () => {
    expect(nearGoal(maxed(), ['cyan', 'lime', 'orb', 'tri', 'diamond', 'hex', 'star', 'prism'])).toBeNull();
  });
});

describe('settleRun', () => {
  it('first short death: floor loses to base, stage stays selected, no stage coins', () => {
    const s = settleRun(run({ clock: 12, seconds: 12, stars: 3 }), saved(), rng);
    expect(s.lossStreak).toBe(1);
    expect(s.coin.coins).toBe(5);
    expect(s.stageCoins).toBe(0);
    expect(s.coinsAfter).toBe(25);
    expect(s.assist.active).toBe(false);
    expect(s.stages.save).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
  });
  it('second near-instant death activates the assist and applies the coin floor', () => {
    const s = settleRun(run({ clock: 3, seconds: 3 }), saved({
      lossStreak: 1, assist: { zeroStreak: 1, noBronzeStreak: 1, active: false, retired: false },
    }), rng);
    expect(s.assist.active).toBe(true);
    expect(s.coin).toMatchObject({ coins: 4, floorApplied: true });
  });
  it('clearing stage 1 pays the first-clear bonus, unlocks stage 2 and retires the assist for good', () => {
    const s = settleRun(
      run({ outcome: 'clear', clock: 85, seconds: 85, stars: 2 }, { shieldBlocks: 0, bossReached: 1, bossCleared: 1 }),
      saved({ assist: { zeroStreak: 0, noBronzeStreak: 2, active: true, retired: false } }), rng,
    );
    expect(s.stages).toMatchObject({ firstClear: true, unlockedNext: 2, tier: 3 });
    expect(s.stageCoins).toBe(50);
    expect(s.coin.base).toBe(2 + 17);
    expect(s.assist).toMatchObject({ retired: true, active: false });
    expect(s.coinsAfter).toBe(20 + s.coin.coins + 50 + s.missionCoins);
  });
  it('a replay clear pays the small replay amount', () => {
    const st = { ...defaultStageSave(), unlocked: 2, selected: 1, medals: { 1: 3 as const } };
    const s = settleRun(run({ outcome: 'clear', clock: 85, seconds: 85 }, { shieldBlocks: 3 }), saved({ stages: st }), rng);
    expect(s.stageCoins).toBe(8);
    expect(s.stages.firstClear).toBe(false);
  });
  it('mission completion flows through; the multiplier uses the pre-run rank', () => {
    const st = ms({ stars: 4, rank: 1, active: [
      { id: 'starsCollect', tier: 2, progress: 0 },
      { id: 'counterChomp', tier: 3, progress: 0 },
      { id: 'runs', tier: 3, progress: 0 },
    ] });
    const s = settleRun(run({ clock: 40, seconds: 40, stars: 6 }, { stars: 6, collectStars: 20 }), saved({ missions: st }), rng);
    expect(s.missions.completed.map((m) => m.id)).toEqual(['starsCollect']);
    expect(s.missions.rankAfter).toBe(2);
    expect(s.coin.multiplier).toBe(1);
    expect(s.missionCoins).toBe(40);
  });
  it('a boss mission completes from the run stats', () => {
    const st = ms({ active: [
      { id: 'movesTotal', tier: 1, progress: 0 },
      { id: 'bossClear', tier: 1, progress: 0 },
      { id: 'runs', tier: 3, progress: 0 },
    ] });
    const s = settleRun(run({ outcome: 'clear', clock: 85, seconds: 85 }, { movesSurvived: 10, bossCleared: 1 }), saved({ missions: st }), rng);
    expect(s.missions.completed.map((m) => m.id).sort()).toEqual(['bossClear', 'movesTotal']);
  });
  it('goal bar balances', () => {
    const s = settleRun(run({ clock: 15, seconds: 15, stars: 3 }), saved({ coins: 10 }), rng);
    expect(s.goalFrom).toBe(10);
    expect(s.goalTo).toBe(16);
    expect(s.goal).toEqual({ kind: 'workshop', id: 'shield', level: 1, cost: 15 });
  });
});
