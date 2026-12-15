export interface MedalTargets {
  readonly bronze: number;
  readonly silver: number;
  readonly gold: number;
  readonly platinum?: number;
}

export const UPGRADE_LINES = ['gangway', 'boarding', 'shelter'] as const;
export type UpgradeLine = typeof UPGRADE_LINES[number];
export type Level = 0 | 1 | 2 | 3;
export type Loadout = Readonly<Record<UpgradeLine, Level>>;
export const BASE_LOADOUT: Loadout = { gangway: 0, boarding: 0, shelter: 0 };

export const TUNING = {
  runMs: 100_000,
  rushMs: 80_000,
  tickMs: 20,
  upgrades: {
    gangway: { values: [560, 430, 300, 200], costs: [90, 210, 360] },
    boarding: { values: [760, 660, 580, 500], costs: [140, 300, 480], lanes: [1, 2, 2, 2] },
    shelter: { values: [8, 10, 12, 14], costs: [110, 240, 400] },
  },
  generatorAttempts: 40,
  fullBonus: 5,
  departureFeedbackMs: 1000,
  rushWarningMs: 5000,
  parkedPosition: 0.5,
  expressWharfCost: 80,
  plannerBand: {
    market: { base: 138, gangway: [0, 3, 6, 9], boarding: [0, 4, 9, 14], shelter: [0, 8, 14, 22], radius: 19 },
    express: { base: 136, gangway: [0, 3, 6, 9], boarding: [0, 4, 9, 14], shelter: [0, 8, 14, 22], radius: 19 },
  },
  targets: {
    market: { bronze: 92, silver: 104, gold: 144, platinum: 161 },
    express: { bronze: 89, silver: 101, gold: 143, platinum: 157 },
  },
} as const;
