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
  fullBonus: 5,
  departureFeedbackMs: 1000,
  rushWarningMs: 5000,
  baseSlideMs: 560,
  fastSlideMs: 300,
  parkedPosition: 0.5,
  fastSlideCost: 55,
  expressWharfCost: 80,
  targets: {
    market: { bronze: 85, silver: 105, gold: 140 },
    express: { bronze: 85, silver: 115, gold: 145 },
  },
} as const;
