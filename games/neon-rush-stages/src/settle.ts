import { SKINS } from './economy.ts';
import { applyRun, rankMultiplier, type ApplyResult, type MissionState } from './missions.ts';
import {
  nextLossStreak, runCoins, updateAssist,
  type AssistState, type CoinResult,
} from './progression.ts';
import type { RunState } from './runState.ts';
import { applyStageOutcome, clearCoins, type StageResult, type StageSave } from './stageSave.ts';
import { stageByNumber } from './stages.ts';
import { maxLevel, nextCost, UPGRADE_IDS, type Workshop } from './workshop.ts';

export interface Saved {
  coins: number; lossStreak: number; assist: AssistState;
  stages: StageSave;
  missions: MissionState; workshop: Workshop; ownedSkins: string[];
}

export interface Goal { kind: 'workshop' | 'skin'; id: string; level: number; cost: number }

export function nearGoal(workshop: Workshop, ownedSkins: readonly string[]): Goal | null {
  const cheapest = (list: Goal[]): Goal | null =>
    list.reduce<Goal | null>((best, g) => (best === null || g.cost < best.cost ? g : best), null);
  const rows: Goal[] = [];
  for (const id of UPGRADE_IDS) {
    const cost = nextCost(workshop[id], maxLevel(id));
    if (cost !== null) rows.push({ kind: 'workshop', id, level: workshop[id] + 1, cost });
  }
  if (rows.length > 0) return cheapest(rows);
  const skins: Goal[] = SKINS.filter((s) => !ownedSkins.includes(s.id)).map((s) => ({ kind: 'skin', id: s.id, level: 0, cost: s.cost }));
  return cheapest(skins);
}

export interface Settled {
  coin: CoinResult;
  /** Star coins for clearing the stage (first clear, replay, medal steps); 0 on a death. */
  stageCoins: number;
  /** Star coins from completed missions (20 x tier each). */
  missionCoins: number;
  coinsAfter: number;
  lossStreak: number; assist: AssistState;
  stages: StageResult;
  missions: ApplyResult;
  goal: Goal | null;
  goalFrom: number; goalTo: number;
}

export function settleRun(run: RunState, saved: Saved, rng: () => number): Settled {
  const stage = stageByNumber(run.stage);
  const cleared = run.outcome === 'clear';
  const lossStreak = nextLossStreak(saved.lossStreak, run.seconds);
  const coin = runCoins({
    seconds: run.seconds, stars: run.stars, lossStreak,
    rankMultiplier: rankMultiplier(saved.missions.rank),
  });
  const stages = applyStageOutcome(saved.stages, { stage: run.stage, cleared, shieldBlocks: run.stats.shieldBlocks });
  const stageCoins = cleared ? clearCoins(stage, stages.previousTier, stages.tier) : 0;
  // The assist retires for good once stage 1 has ever been cleared.
  const assist = updateAssist(saved.assist, { seconds: run.seconds, stage1Cleared: (stages.save.medals[1] ?? 0) > 0 });
  const missions = applyRun(saved.missions, run.stats, rng);
  const missionCoins = missions.coinsGained;
  const coinsAfter = saved.coins + coin.coins + stageCoins + missionCoins;
  return {
    coin, stageCoins, missionCoins, coinsAfter, lossStreak, assist, stages, missions,
    goal: nearGoal(saved.workshop, saved.ownedSkins),
    goalFrom: saved.coins, goalTo: coinsAfter,
  };
}
