import { ROUTE_SYMBOLS, WHARVES, type WharfConfig } from './shift.ts';
import { TUNING } from './tuning.ts';

export interface Progress {
  stamps: number;
  shifts: number;
  fastSlide: boolean;
  expressWharf: boolean;
  introSeen: boolean;
}

const SLIDE_SAVINGS_PCT = Math.round((1 - TUNING.fastSlideMs / TUNING.baseSlideMs) * 100);

export const UPGRADES = [
  {
    id: 'fastSlide',
    title: 'Faster gangway',
    description: `Spend ${SLIDE_SAVINGS_PCT}% less time sliding between docks.`,
    cost: TUNING.fastSlideCost,
    available: true,
  },
  { id: 'twoLanes', title: 'Two-lane boarding', description: 'Board two people at a time.', cost: null, available: false },
  { id: 'shelter', title: 'Bigger shelter', description: 'Give waiting crowds more room.', cost: null, available: false },
] as const;
export type UpgradeId = typeof UPGRADES[number]['id'];
export const EXPRESS_COST = TUNING.expressWharfCost;

export type UpgradeCardState = 'affordable' | 'locked' | 'installed' | 'coming-soon';

export interface UpgradeCard {
  id: UpgradeId | 'expressWharf';
  kind: 'upgrade' | 'wharf';
  name: string;
  benefit: string;
  metric: string;
  cost: number | null;
  state: UpgradeCardState;
  stateLabel: string;
  canBuy: boolean;
}

export interface UpgradeTuningOverrides {
  baseSlideMs?: number;
  fastSlideMs?: number;
  boardMs?: number;
  fastSlideCost?: number;
  expressWharfCost?: number;
  expressWharf?: WharfConfig;
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
}

function purchaseState(installed: boolean, stamps: number, cost: number, installedLabel = 'Installed'): {
  state: UpgradeCardState;
  stateLabel: string;
  canBuy: boolean;
} {
  if (installed) return { state: 'installed', stateLabel: installedLabel, canBuy: false };
  if (stamps >= cost) return { state: 'affordable', stateLabel: 'Affordable', canBuy: true };
  return { state: 'locked', stateLabel: `Need ${cost - stamps} more`, canBuy: false };
}

export function describeUpgradeCards(progress: Progress, overrides: UpgradeTuningOverrides = {}): UpgradeCard[] {
  const baseSlideMs = overrides.baseSlideMs ?? TUNING.baseSlideMs;
  const fastSlideMs = overrides.fastSlideMs ?? TUNING.fastSlideMs;
  const boardMs = overrides.boardMs ?? TUNING.boardMs;
  const fastSlideCost = overrides.fastSlideCost ?? TUNING.fastSlideCost;
  const expressWharfCost = overrides.expressWharfCost ?? TUNING.expressWharfCost;
  const expressConfig = overrides.expressWharf ?? WHARVES.express;

  const sharedPool = expressConfig.sharedPools[0];
  const sharedSymbol = sharedPool ? ROUTE_SYMBOLS[sharedPool.route] : ROUTE_SYMBOLS.triangle;
  const expressSeats = expressConfig.sailings.reduce((min, s) => Math.min(min, s.seats), Number.POSITIVE_INFINITY);

  const fastStatus = purchaseState(progress.fastSlide, progress.stamps, fastSlideCost, 'Installed');
  const expressStatus = purchaseState(progress.expressWharf, progress.stamps, expressWharfCost, 'Unlocked');

  return [
    {
      id: 'fastSlide',
      kind: 'upgrade',
      name: 'Faster gangway',
      benefit: 'Reach the next ferry sooner and leave fewer people behind.',
      metric: `Slide ${seconds(baseSlideMs)} → ${seconds(fastSlideMs)}`,
      cost: fastSlideCost,
      ...fastStatus,
    },
    {
      id: 'expressWharf',
      kind: 'wharf',
      name: expressConfig.name,
      benefit: 'A new, faster-paced wharf with its own medals.',
      metric: `Shared ${sharedSymbol} queue · ${expressSeats}-seat express ferries`,
      cost: expressWharfCost,
      ...expressStatus,
    },
    {
      id: 'twoLanes',
      kind: 'upgrade',
      name: 'Two-lane boarding',
      benefit: 'Board two passengers at once.',
      metric: `1 → 2 lanes (${seconds(boardMs)}/person)`,
      cost: null,
      state: 'coming-soon',
      stateLabel: 'Coming soon',
      canBuy: false,
    },
    {
      id: 'shelter',
      kind: 'upgrade',
      name: 'Bigger shelter',
      benefit: 'Give waiting crowds more room.',
      metric: 'Standard → Expanded shelter',
      cost: null,
      state: 'coming-soon',
      stateLabel: 'Coming soon',
      canBuy: false,
    },
  ];
}

export function readProgress(value: unknown): Progress {
  const data = value && typeof value === 'object' ? value as Partial<Progress> : {};
  const count = (n: unknown): number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0;
  return {
    stamps: count(data.stamps),
    shifts: count(data.shifts),
    fastSlide: data.fastSlide === true,
    expressWharf: data.expressWharf === true,
    introSeen: data.introSeen === true,
  };
}

export function awardShift(progress: Progress, delivered: number): Progress {
  return { ...progress, stamps: progress.stamps + delivered, shifts: progress.shifts + 1 };
}

export function buyUpgrade(progress: Progress, id: UpgradeId): Progress {
  const upgrade = UPGRADES.find((item) => item.id === id);
  if (!upgrade?.available || progress.fastSlide || progress.stamps < upgrade.cost) return progress;
  return { ...progress, stamps: progress.stamps - upgrade.cost, fastSlide: true };
}

export function buyWharf(progress: Progress): Progress {
  if (progress.expressWharf || progress.stamps < EXPRESS_COST) return progress;
  return { ...progress, stamps: progress.stamps - EXPRESS_COST, expressWharf: true };
}
