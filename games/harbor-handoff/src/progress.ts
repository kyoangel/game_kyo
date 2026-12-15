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
