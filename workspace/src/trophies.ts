import { formatNumber, t } from "./i18n";
import { storage, readObject } from "./storage";
import { type GameGrid } from "./grid";

// ── Public types ──────────────────────────────────────────────────────────────

export interface TrophyDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: "numbers" | "combos" | "scores" | "play" | "cumulative" | "special";
}

export interface TrophyStatus {
  def: TrophyDef;
  unlocked: boolean;
  unlockedAt: number | null;
}

export type TrophyCheckEvent =
  | { type: "slide"; grid: GameGrid; comboCount: number }
  | { type: "gameOver"; score: number };

export interface ModalGroup {
  label: string;
  type: "tiered" | "single";
  tiers?: TrophyStatus[];
  single?: TrophyStatus;
  progressValue?: number;
  progressCeiling?: number;
  thresholds?: number[];
  thresholdDisplays?: string[];
  beyondDiamond?: boolean;
  progressDisplay?: string;
  beyondDisplay?: string;
  beyondSubDisplay?: string;
}

export interface ModalSection {
  categoryLabel: string;
  category: TrophyDef["category"];
  groups: ModalGroup[];
}

// ── Internal types ────────────────────────────────────────────────────────────

interface GameStats {
  playCount: number;
  maxCombo: number;
  maxNum1: number; maxNum2: number; maxNum3: number;
  maxNum4: number; maxNum5: number; maxNum6: number;
  maxNum7: number; maxNum8: number; maxNum9: number;
  score100Count: number;
  score300Count: number;
  score500Count: number;
  score1000Count: number;
  totalScore: number;
}

interface CheckPayload {
  event: TrophyCheckEvent;
  stats: GameStats;
}

interface TrophyRule extends TrophyDef {
  check: (payload: CheckPayload) => boolean;
}

// ── Storage ───────────────────────────────────────────────────────────────────

const TROPHY_KEY = "mathMerge10Trophies";
const STATS_KEY  = "mathMerge10Stats";

const EMPTY_STATS: GameStats = {
  playCount: 0, maxCombo: 0,
  maxNum1: 0, maxNum2: 0, maxNum3: 0, maxNum4: 0, maxNum5: 0,
  maxNum6: 0, maxNum7: 0, maxNum8: 0, maxNum9: 0,
  score100Count: 0, score300Count: 0, score500Count: 0, score1000Count: 0,
  totalScore: 0,
};

function loadUnlocked(): Record<string, number> {
  return readObject(TROPHY_KEY) as Record<string, number>;
}

function loadStats(): GameStats {
  return { ...EMPTY_STATS, ...readObject(STATS_KEY) } as GameStats;
}

function saveStats(stats: GameStats): void {
  storage.setItem(STATS_KEY, JSON.stringify(stats));
}

// ── Grid helpers ──────────────────────────────────────────────────────────────

function countValue(grid: GameGrid, value: number): number {
  return grid.flat().filter((c) => c === value).length;
}

function countNonNull(grid: GameGrid): number {
  return grid.flat().filter((c) => c !== null).length;
}

// ── Trophy definition generators ─────────────────────────────────────────────

const NUM_NAMES = [t("number1"), t("number2"), t("number3"), t("number4"), t("number5"), t("number6"), t("number7"), t("number8"), t("number9")];

function numTrophies(value: number): TrophyRule[] {
  const n = NUM_NAMES[value - 1];
  const tiers: Array<[string, string, string, number]> = [
    ["bronze", "🥉", t("numberBronze", { n }), 6],
    ["silver", "🥈", t("numberSilver", { n }), 10],
    ["gold",   "🥇", t("numberGold", { n }), 14],
    ["diamond","💎", t("numberDiamond", { n }), 16],
  ];
  return tiers.map(([tier, icon, name, threshold]) => ({
    id: `num_${value}_${tier}`, name, icon,
    category: "numbers" as const,
    description: t("numberTrophyDesc", { n: threshold, value }),
    check: ({ event }) => event.type === "slide" && countValue(event.grid, value) >= threshold,
  }));
}

function scoreTrophies(
  score: number,
  thresholds: [number, number, number, number],
  label: string,
  getCount: (stats: GameStats) => number,
): TrophyRule[] {
  const tiers: Array<[string, string, string, number]> = [
    ["bronze", "🥉", t("scoreBronze", { label }), thresholds[0]],
    ["silver", "🥈", t("scoreSilver", { label }), thresholds[1]],
    ["gold",   "🥇", t("scoreGold", { label }), thresholds[2]],
    ["diamond","💎", t("scoreDiamond", { label }), thresholds[3]],
  ];
  return tiers.map(([tier, icon, name, threshold]) => ({
    id: `score_${score}_${tier}`, name, icon,
    category: "scores" as const,
    description: t(threshold === 1 ? "scoreTrophyDescOne" : "scoreTrophyDesc", { score: formatNumber(score), n: formatNumber(threshold) }),
    check: ({ stats }) => getCount(stats) >= threshold,
  }));
}

// ── Trophy definitions (67 total) ────────────────────────────────────────────

const TROPHY_DEFS: TrophyRule[] = [
  // Number trophies (36) — thresholds 6/10/14/16
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(numTrophies),

  // Chain trophies (4) — maxCombo based, thresholds 2/3/5/8
  { id: "combo_bronze",  name: t("comboBronze"), icon: "🥉", category: "combos" as const,
    description: t("comboTrophyDesc", { n: 2 }), check: ({ stats }) => stats.maxCombo >= 2 },
  { id: "combo_silver",  name: t("comboSilver"), icon: "🥈", category: "combos" as const,
    description: t("comboTrophyDesc", { n: 3 }), check: ({ stats }) => stats.maxCombo >= 3 },
  { id: "combo_gold",    name: t("comboGold"), icon: "🥇", category: "combos" as const,
    description: t("comboTrophyDesc", { n: 5 }), check: ({ stats }) => stats.maxCombo >= 5 },
  { id: "combo_diamond", name: t("comboDiamond"), icon: "💎", category: "combos" as const,
    description: t("comboTrophyDesc", { n: 8 }), check: ({ stats }) => stats.maxCombo >= 8 },

  // Score milestones (16) — unchanged
  ...scoreTrophies(100,  [1, 5, 20, 50], t("score100"), (s) => s.score100Count),
  ...scoreTrophies(300,  [1, 3, 10, 25], t("score300"), (s) => s.score300Count),
  ...scoreTrophies(500,  [1, 2, 5,  15], t("score500"), (s) => s.score500Count),
  ...scoreTrophies(1000, [1, 2, 5,  10], t("score1000"), (s) => s.score1000Count),

  // Games played (4) — unchanged
  { id: "play_bronze",  name: t("playBronze"), icon: "🥉", category: "play" as const,
    description: t("playTrophyDesc", { n: formatNumber(10) }),  check: ({ stats }) => stats.playCount >= 10 },
  { id: "play_silver",  name: t("playSilver"), icon: "🥈", category: "play" as const,
    description: t("playTrophyDesc", { n: formatNumber(50) }),  check: ({ stats }) => stats.playCount >= 50 },
  { id: "play_gold",    name: t("playGold"), icon: "🥇", category: "play" as const,
    description: t("playTrophyDesc", { n: formatNumber(100) }), check: ({ stats }) => stats.playCount >= 100 },
  { id: "play_diamond", name: t("playDiamond"), icon: "💎", category: "play" as const,
    description: t("playTrophyDesc", { n: formatNumber(500) }), check: ({ stats }) => stats.playCount >= 500 },

  // Total score (4) — NEW
  { id: "score_total_bronze",  name: t("totalBronze"),   icon: "🥉", category: "cumulative" as const,
    description: t("totalTrophyDesc", { n: "1,000" }),    check: ({ stats }) => stats.totalScore >= 1000 },
  { id: "score_total_silver",  name: t("totalSilver"),   icon: "🥈", category: "cumulative" as const,
    description: t("totalTrophyDesc", { n: "10,000" }),   check: ({ stats }) => stats.totalScore >= 10000 },
  { id: "score_total_gold",    name: t("totalGold"),   icon: "🥇", category: "cumulative" as const,
    description: t("totalTrophyDesc", { n: "50,000" }),   check: ({ stats }) => stats.totalScore >= 50000 },
  { id: "score_total_diamond", name: t("totalDiamond"), icon: "💎", category: "cumulative" as const,
    description: t("totalTrophyDesc", { n: "200,000" }),  check: ({ stats }) => stats.totalScore >= 200000 },

  // Special trophies (3) — unchanged
  { id: "zero_score",  name: t("zeroScore"), icon: "🕊️", category: "special" as const,
    description: t("zeroScoreDesc"),
    check: ({ event }) => event.type === "gameOver" && event.score === 0 },
  { id: "board_clear", name: t("boardClear"), icon: "✨", category: "special" as const,
    description: t("boardClearDesc"),
    check: ({ event }) => event.type === "slide" && countNonNull(event.grid) === 0  },
  { id: "almost_full", name: t("almostFull"), icon: "💥", category: "special" as const,
    description: t("almostFullDesc"),
    check: ({ event }) => event.type === "slide" && countNonNull(event.grid) == 16 },
];

// ── Public API ────────────────────────────────────────────────────────────────

export function checkTrophies(event: TrophyCheckEvent): string[] {
  const stats = loadStats();

  if (event.type === "slide") {
    stats.maxCombo = Math.max(stats.maxCombo, event.comboCount);
    stats.maxNum1  = Math.max(stats.maxNum1,  countValue(event.grid, 1));
    stats.maxNum2  = Math.max(stats.maxNum2,  countValue(event.grid, 2));
    stats.maxNum3  = Math.max(stats.maxNum3,  countValue(event.grid, 3));
    stats.maxNum4  = Math.max(stats.maxNum4,  countValue(event.grid, 4));
    stats.maxNum5  = Math.max(stats.maxNum5,  countValue(event.grid, 5));
    stats.maxNum6  = Math.max(stats.maxNum6,  countValue(event.grid, 6));
    stats.maxNum7  = Math.max(stats.maxNum7,  countValue(event.grid, 7));
    stats.maxNum8  = Math.max(stats.maxNum8,  countValue(event.grid, 8));
    stats.maxNum9  = Math.max(stats.maxNum9,  countValue(event.grid, 9));
  } else {
    stats.playCount++;
    stats.totalScore += event.score;
    if (event.score >= 100)  stats.score100Count++;
    if (event.score >= 300)  stats.score300Count++;
    if (event.score >= 500)  stats.score500Count++;
    if (event.score >= 1000) stats.score1000Count++;
  }

  saveStats(stats);

  const unlocked = loadUnlocked();
  const newlyUnlocked: string[] = [];
  const payload: CheckPayload = { event, stats };

  for (const def of TROPHY_DEFS) {
    if (unlocked[def.id] !== undefined) continue;
    if (def.check(payload)) {
      unlocked[def.id] = Date.now();
      newlyUnlocked.push(def.id);
    }
  }

  if (newlyUnlocked.length > 0) storage.setItem(TROPHY_KEY, JSON.stringify(unlocked));
  return newlyUnlocked;
}

export function loadTrophyStatuses(): TrophyStatus[] {
  const unlocked = loadUnlocked();
  return TROPHY_DEFS.map((def) => ({
    def,
    unlocked: def.id in unlocked,
    unlockedAt: unlocked[def.id] ?? null,
  }));
}

export function getTrophyDef(id: string): TrophyDef | undefined {
  return TROPHY_DEFS.find((d) => d.id === id);
}

export function loadModalData(): ModalSection[] {
  const gs = loadStats();
  const unlocked = loadUnlocked();

  function makeStatus(id: string): TrophyStatus {
    const def = TROPHY_DEFS.find((d) => d.id === id)!;
    return { def, unlocked: id in unlocked, unlockedAt: unlocked[id] ?? null };
  }

  function firstLockedIdx(tierIds: string[]): number {
    return tierIds.findIndex((id) => !(id in unlocked));
  }

  function nextThreshold(tierIds: string[], rawThresholds: number[]): number {
    const idx = firstLockedIdx(tierIds);
    return idx === -1 ? rawThresholds[rawThresholds.length - 1] : rawThresholds[idx];
  }

  // ── Number trophies ──
  const maxNums = [gs.maxNum1, gs.maxNum2, gs.maxNum3, gs.maxNum4, gs.maxNum5, gs.maxNum6, gs.maxNum7, gs.maxNum8, gs.maxNum9];
  const numRawThresholds = [6, 10, 14, 16];
  const numberGroups: ModalGroup[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => {
    const tierIds = ["bronze", "silver", "gold", "diamond"].map((t) => `num_${v}_${t}`);
    const maxV = maxNums[v - 1];
    const allDone = tierIds.every((id) => id in unlocked);
    const next = nextThreshold(tierIds, numRawThresholds);
    return {
      label: t("numberGroup", { n: v }),
      type: "tiered",
      tiers: tierIds.map(makeStatus),
      progressValue: maxV,
      progressCeiling: 16,
      thresholds: numRawThresholds,
      thresholdDisplays: numRawThresholds.map((n) => `×${n}`),
      beyondDiamond: false,
      progressDisplay: allDone ? t("numberBest", { n: maxV }) : t("numberGoal", { n: maxV, goal: next }),
    } as ModalGroup;
  });

  // ── Chain trophies ──
  const comboTierIds = ["bronze", "silver", "gold", "diamond"].map((t) => `combo_${t}`);
  const comboThresholds = [2, 3, 5, 8];
  const allComboDone = comboTierIds.every((id) => id in unlocked);
  const nextCombo = nextThreshold(comboTierIds, comboThresholds);
  const comboGroup: ModalGroup = {
    label: t("comboGroup"),
    type: "tiered",
    tiers: comboTierIds.map(makeStatus),
    progressValue: gs.maxCombo,
    progressCeiling: 8,
    thresholds: comboThresholds,
    thresholdDisplays: comboThresholds.map((n) => `×${n}`),
    beyondDiamond: false,
    progressDisplay: allComboDone ? `×${gs.maxCombo}` : t("comboGoal", { n: gs.maxCombo, goal: nextCombo }),
  };

  // ── Score milestones ──
  const scoreMilestoneGroups: ModalGroup[] = (
    [
      { score: 100,  thresholds: [1, 5, 20, 50] as [number,number,number,number], count: gs.score100Count },
      { score: 300,  thresholds: [1, 3, 10, 25] as [number,number,number,number], count: gs.score300Count },
      { score: 500,  thresholds: [1, 2, 5,  15] as [number,number,number,number], count: gs.score500Count },
      { score: 1000, thresholds: [1, 2, 5,  10] as [number,number,number,number], count: gs.score1000Count },
    ]
  ).map(({ score, thresholds, count }) => {
    const tierIds = ["bronze", "silver", "gold", "diamond"].map((t) => `score_${score}_${t}`);
    const allDone = tierIds.every((id) => id in unlocked);
    const next = nextThreshold(tierIds, [...thresholds]);
    const countText = formatNumber(count);
    return {
      label: t("scoreGroup", { n: formatNumber(score) }),
      type: "tiered",
      tiers: tierIds.map(makeStatus),
      progressValue: count,
      progressCeiling: thresholds[3],
      thresholds: [...thresholds],
      thresholdDisplays: [...thresholds].map((n) => t("scoreTier", { n: formatNumber(n) })),
      beyondDiamond: false,
      progressDisplay: allDone
        ? t(count === 1 ? "scoreTimesOne" : "scoreTimes", { n: countText })
        : t(count === 1 ? "scoreTimesGoalOne" : "scoreTimesGoal", { n: countText, goal: formatNumber(next) }),
    } as ModalGroup;
  });

  // ── Games played ──
  const playTierIds = ["bronze", "silver", "gold", "diamond"].map((t) => `play_${t}`);
  const playThresholds = [10, 50, 100, 500];
  const allPlayDone = playTierIds.every((id) => id in unlocked);
  const nextPlay = nextThreshold(playTierIds, playThresholds);
  const playThresholdDisplays = playThresholds.map((n) => t("playTier", { n: formatNumber(n) }));
  const playCountText = formatNumber(gs.playCount);
  const gamesBeyondDiamond = gs.playCount - playThresholds[playThresholds.length - 1];
  const playCountGroup: ModalGroup = allPlayDone
    ? {
        label: t("playGroup"),
        type: "tiered",
        tiers: playTierIds.map(makeStatus),
        progressValue: gs.playCount,
        progressCeiling: 500,
        thresholds: playThresholds,
        thresholdDisplays: playThresholdDisplays,
        beyondDiamond: true,
        beyondDisplay: t("playBeyond", { n: playCountText }),
        beyondSubDisplay: t(gamesBeyondDiamond === 1 ? "playBeyondDetailOne" : "playBeyondDetail", {
          n: formatNumber(gamesBeyondDiamond),
        }),
      }
    : {
        label: t("playGroup"),
        type: "tiered",
        tiers: playTierIds.map(makeStatus),
        progressValue: gs.playCount,
        progressCeiling: 500,
        thresholds: playThresholds,
        thresholdDisplays: playThresholdDisplays,
        beyondDiamond: false,
        progressDisplay: t(gs.playCount === 1 ? "playGoalOne" : "playGoal", {
          n: playCountText, goal: formatNumber(nextPlay),
        }),
      };

  // ── Total score ──
  const totalTierIds = ["bronze", "silver", "gold", "diamond"].map((t) => `score_total_${t}`);
  const totalThresholds = [1000, 10000, 50000, 200000];
  const allTotalDone = totalTierIds.every((id) => id in unlocked);
  const nextTotal = nextThreshold(totalTierIds, totalThresholds);
  const cumulativeGroup: ModalGroup = allTotalDone
    ? {
        label: t("totalGroup"),
        type: "tiered",
        tiers: totalTierIds.map(makeStatus),
        progressValue: gs.totalScore,
        progressCeiling: 200000,
        thresholds: totalThresholds,
        thresholdDisplays: totalThresholds.map((n) => formatNumber(n, true)),
        beyondDiamond: true,
        beyondDisplay: t("totalBeyond", { n: formatNumber(gs.totalScore, true) }),
        beyondSubDisplay: t("totalBeyondDetail", { n: formatNumber(gs.totalScore - 200000, true) }),
      }
    : {
        label: t("totalGroup"),
        type: "tiered",
        tiers: totalTierIds.map(makeStatus),
        progressValue: gs.totalScore,
        progressCeiling: 200000,
        thresholds: totalThresholds,
        thresholdDisplays: totalThresholds.map((n) => formatNumber(n, true)),
        beyondDiamond: false,
        progressDisplay: t("totalGoal", { n: formatNumber(gs.totalScore, true), goal: formatNumber(nextTotal, true) }),
      };

  return [
    { categoryLabel: t("numberCategory"),  category: "numbers",    groups: numberGroups },
    { categoryLabel: t("comboCategory"),  category: "combos",     groups: [comboGroup] },
    { categoryLabel: t("scoreCategory"), category: "scores",    groups: scoreMilestoneGroups },
    { categoryLabel: t("playCategory"),  category: "play",       groups: [playCountGroup] },
    { categoryLabel: t("totalCategory"),  category: "cumulative", groups: [cumulativeGroup] },
    { categoryLabel: t("specialCategory"),  category: "special",    groups: [
      { label: t("boardClear"), type: "single", single: makeStatus("board_clear") },
      { label: t("zeroScore"), type: "single", single: makeStatus("zero_score") },
      { label: t("almostFull"), type: "single", single: makeStatus("almost_full") },
    ]},
  ];
}
