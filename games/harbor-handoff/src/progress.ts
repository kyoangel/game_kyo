import { medalFor, type Medal, type Wharf } from './shift.ts';
import { TUNING, UPGRADE_LINES, type Level, type Loadout, type UpgradeLine } from './tuning.ts';

export interface WharfRecord {
  score: number;
  medal: Medal;
}

export interface Progress {
  stamps: number;
  shifts: number;
  levels: Loadout;
  expressWharf: boolean;
  introSeen: boolean;
  records: Record<Wharf, WharfRecord>;
  allTimeBest: number;
}

export type UpgradeId = UpgradeLine;
export const EXPRESS_COST = TUNING.expressWharfCost;
/** Market targets of 0.3.x: a medal earned against them survives the 0.4.0 retuning. */
const LEGACY_MARKET_TARGETS = { bronze: 85, silver: 105, gold: 140 };
const MEDALS = ['none', 'bronze', 'silver', 'gold'] as const;

function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function level(value: unknown, fallback: Level = 0): Level {
  return value === 0 || value === 1 || value === 2 || value === 3 ? value : fallback;
}

function readRecord(value: unknown): WharfRecord {
  const data = fields(value);
  return { score: count(data.score), medal: MEDALS.find((medal) => medal === data.medal) ?? 'none' };
}

export function readProgress(value: unknown, oldBest = 0): Progress {
  const data = fields(value);
  const levels = fields(data.levels);
  const expressWharf = data.expressWharf === true;
  const records = fields(data.records);
  const market = readRecord(records.market);
  const express = readRecord(records.express);
  // A Round 4 save already accounted for the kit best when its records were initialized.
  const legacy = 'records' in data || 'allTimeBest' in data ? 0 : count(oldBest);
  if (!expressWharf && legacy > 0) {
    market.score = legacy;
    market.medal = medalFor(legacy, LEGACY_MARKET_TARGETS);
  }
  return {
    stamps: count(data.stamps),
    shifts: count(data.shifts),
    levels: {
      gangway: Math.max(level(levels.gangway), data.fastSlide === true ? 2 : 0) as Level,
      boarding: level(levels.boarding),
      shelter: level(levels.shelter),
    },
    expressWharf,
    introSeen: data.introSeen === true,
    records: { market, express },
    allTimeBest: expressWharf && legacy > 0 ? legacy : count(data.allTimeBest),
  };
}

export function awardShift(progress: Progress, wharf: Wharf, score: number, medal: Medal): Progress {
  const current = progress.records[wharf];
  return {
    ...progress,
    stamps: progress.stamps + score,
    shifts: progress.shifts + 1,
    allTimeBest: progress.allTimeBest > 0 ? Math.max(progress.allTimeBest, score) : 0,
    records: {
      ...progress.records,
      [wharf]: {
        score: Math.max(score, current.score),
        medal: MEDALS.indexOf(medal) > MEDALS.indexOf(current.medal) ? medal : current.medal,
      },
    },
  };
}

export function buyUpgrade(progress: Progress, id: UpgradeId): Progress {
  const current = progress.levels[id];
  if (current === 3) return progress;
  const cost = TUNING.upgrades[id].costs[current];
  if (progress.stamps < cost) return progress;
  return {
    ...progress,
    stamps: progress.stamps - cost,
    levels: { ...progress.levels, [id]: current + 1 },
  };
}

export function buyWharf(progress: Progress): Progress {
  if (progress.expressWharf || progress.stamps < EXPRESS_COST) return progress;
  return { ...progress, stamps: progress.stamps - EXPRESS_COST, expressWharf: true };
}

export interface UpgradeCard {
  id: UpgradeId | 'expressWharf';
  name: string;
  metric: string;
  level?: Level;
  cost: number | null;
  state: 'affordable' | 'locked' | 'max';
  stateLabel: string;
  canBuy: boolean;
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
}

function purchaseState(stamps: number, cost: number | null): Pick<UpgradeCard, 'state' | 'stateLabel' | 'canBuy'> {
  if (cost === null) return { state: 'max', stateLabel: 'Max', canBuy: false };
  if (stamps >= cost) return { state: 'affordable', stateLabel: 'Affordable', canBuy: true };
  return { state: 'locked', stateLabel: `Need ${cost - stamps} more`, canBuy: false };
}

const UPGRADE_NAMES = {
  gangway: 'Faster gangway',
  boarding: 'Two-lane boarding',
  shelter: 'Bigger shelter',
} satisfies Record<UpgradeLine, string>;

function effect(id: UpgradeLine, level: Level): string {
  const current = TUNING.upgrades[id].values[level];
  if (level === 3) {
    if (id === 'gangway') return `Slide ${seconds(current)}`;
    if (id === 'boarding') return `${TUNING.upgrades.boarding.lanes[level]} lanes, ${seconds(current)}/person`;
    return `Holds ${current} per dock · fills ${current}-seat ferries`;
  }
  const next = TUNING.upgrades[id].values[level + 1]!;
  if (id === 'gangway') return `Slide ${seconds(current)} → ${seconds(next)}`;
  if (id === 'boarding') {
    const lanes = TUNING.upgrades.boarding.lanes;
    const laneText = level === 0 ? `${lanes[0]} → ${lanes[1]} lanes` : `${lanes[level]} lanes`;
    return `${laneText}, ${seconds(current)} → ${seconds(next)}`;
  }
  return `Holds ${current} → ${next} per dock · fills ${next}-seat ferries`;
}

export function describeUpgradeCards(progress: Progress): UpgradeCard[] {
  const cards: UpgradeCard[] = UPGRADE_LINES.map((id) => {
    const level = progress.levels[id];
    const cost = level === 3 ? null : TUNING.upgrades[id].costs[level];
    return { id, name: UPGRADE_NAMES[id], metric: effect(id, level), level, cost, ...purchaseState(progress.stamps, cost) };
  });
  if (!progress.expressWharf) {
    cards.push({
      id: 'expressWharf', name: 'Express Wharf', metric: 'Shared ▲ queue · 4-seat express ferries',
      cost: EXPRESS_COST, ...purchaseState(progress.stamps, EXPRESS_COST),
    });
  }
  return cards;
}
