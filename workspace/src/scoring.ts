import { formatNumber } from "./i18n";

export function formatScorePopup(scoreGained: number): string {
  return `+${formatNumber(scoreGained)}`;
}

export function isNewRecord(score: number, bestScore: number): boolean {
  return score === bestScore && score > 0;
}
