import { dailyWharf, EMPTY_MISSIONS, isDate, missionsFor, type MissionKind, type MissionProgress } from './daily.ts';
import { MEDALS, medalFor, type Medal, type Wharf } from './shift.ts';
import { TUNING, UPGRADE_LINES, type Level, type Loadout, type UpgradeLine } from './tuning.ts';

export interface WharfRecord {
  score: number;
  medal: Medal;
}

interface DayProgress {
  daily?: WharfRecord;
  missions?: MissionProgress;
}

export interface Progress {
  stamps: number;
  shifts: number;
  levels: Loadout;
  expressWharf: boolean;
  introSeen: boolean;
  records: Record<Wharf, WharfRecord>;
  allTimeBest: number;
  history: Record<string, DayProgress>;
}

export type UpgradeId = UpgradeLine;
export const EXPRESS_COST = TUNING.expressWharfCost;
/** Market targets of 0.3.x: a medal earned against them survives the 0.4.0 retuning. */
const LEGACY_MARKET_TARGETS = { bronze: 85, silver: 105, gold: 140 };
const HISTORY_DAYS = 14;

function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function level(value: unknown, fallback: Level = 0): Level {
  return value === 0 || value === 1 || value === 2 || value === 3 ? value : fallback;
}

function betterMedal(first: Medal, second: Medal): Medal {
  return MEDALS.indexOf(first) > MEDALS.indexOf(second) ? first : second;
}

function readRecord(value: unknown, wharf: Wharf): WharfRecord {
  const data = fields(value);
  const score = count(data.score);
  const stored = MEDALS.find((medal) => medal === data.medal) ?? 'none';
  return { score, medal: betterMedal(stored, medalFor(score, TUNING.targets[wharf])) };
}

function trimHistory(history: Progress['history']): Progress['history'] {
  return Object.fromEntries(Object.entries(history).sort(([a], [b]) => b.localeCompare(a)).slice(0, HISTORY_DAYS));
}

/** A clock moved back past a full history would be trimmed at once, so it must never pay. */
export function isExpired(history: Progress['history'], date: string): boolean {
  const dates = Object.keys(history);
  return dates.length >= HISTORY_DAYS && dates.every((saved) => saved > date);
}

function readHistory(value: unknown): Progress['history'] {
  const history: Progress['history'] = {};
  for (const [date, raw] of Object.entries(fields(value))) {
    if (!isDate(date)) continue;
    const data = fields(raw);
    const entry: DayProgress = {};
    const daily = fields(data.daily);
    if (typeof daily.score === 'number' && daily.score === count(daily.score)) {
      entry.daily = readRecord(daily, dailyWharf(date));
    }
    const missions = fields(data.missions);
    if (Object.keys(missions).length) {
      entry.missions = { ...EMPTY_MISSIONS };
      for (const kind of Object.keys(EMPTY_MISSIONS) as MissionKind[]) entry.missions[kind] = count(missions[kind]);
    }
    if (entry.daily || entry.missions) history[date] = entry;
  }
  return trimHistory(history);
}

export function readProgress(value: unknown, oldBest = 0): Progress {
  const data = fields(value);
  const levels = fields(data.levels);
  const expressWharf = data.expressWharf === true;
  const records = fields(data.records);
  const market = readRecord(records.market, 'market');
  const express = readRecord(records.express, 'express');
  // A Round 4 save already accounted for the kit best when its records were initialized.
  const legacy = 'records' in data || 'allTimeBest' in data ? 0 : count(oldBest);
  if (!expressWharf && legacy > 0) {
    market.score = legacy;
    market.medal = betterMedal(medalFor(legacy, LEGACY_MARKET_TARGETS), medalFor(legacy, TUNING.targets.market));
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
    history: readHistory(data.history),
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
        medal: betterMedal(medal, current.medal),
      },
    },
  };
}

interface ShiftStats {
  score: number;
  delivered: number;
  fullFerries: number;
  bestStreak: number;
}

export function finishShift(progress: Progress, wharf: Wharf, stats: ShiftStats, date: string, dailyDate?: string) {
  const { score, delivered, fullFerries, bestStreak } = stats;
  const medal = medalFor(score, TUNING.targets[wharf]);
  const history = { ...progress.history };
  const daily = dailyDate === undefined ? undefined : history[dailyDate]?.daily;
  const practice = dailyDate !== undefined && (daily !== undefined || isExpired(progress.history, dailyDate));
  const shiftStamps = practice ? 0 : score;
  const next = dailyDate === undefined
    ? awardShift(progress, wharf, score, medal)
    : { ...progress, stamps: progress.stamps + shiftStamps, shifts: progress.shifts + 1 };

  if (dailyDate !== undefined) {
    history[dailyDate] = {
      ...history[dailyDate],
      daily: { score: Math.max(score, daily?.score ?? 0), medal: betterMedal(medal, daily?.medal ?? 'none') },
    };
  }
  const before = history[date]?.missions ?? EMPTY_MISSIONS;
  const missions: MissionProgress = {
    deliver: before.deliver + delivered,
    fill: before.fill + fullFerries,
    daily: Math.max(before.daily, Number(dailyDate === date)),
    silver: Math.max(before.silver, Number(score >= TUNING.targets[wharf].silver)),
    score: Math.max(before.score, score),
    streak: Math.max(before.streak, bestStreak),
  };
  const completed = isExpired(progress.history, date) ? [] : missionsFor(date).filter(({ kind, target }) => before[kind] < target && missions[kind] >= target);
  const missionStamps = completed.reduce((sum, { reward }) => sum + reward, 0);
  history[date] = { ...history[date], missions };
  return {
    progress: { ...next, stamps: next.stamps + missionStamps, history: trimHistory(history) },
    date, dailyDate, practice, shiftStamps, missionStamps, completed: completed.map(({ id }) => id),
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
