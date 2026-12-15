export interface MedalTargets {
  readonly bronze: number;
  readonly silver: number;
  readonly gold: number;
}

export const TUNING = {
  runMs: 100_000,
  rushMs: 80_000,
  tickMs: 20,
  boardMs: 760,
  baseSlideMs: 560,
  fastSlideMs: 300,
  parkedPosition: 0.5,
  urgentSeconds: 5,
  fastSlideCost: 55,
  expressWharfCost: 80,
  targets: {
    market: { bronze: 60, silver: 80, gold: 100 },
    express: { bronze: 55, silver: 75, gold: 95 },
  },
} as const;
