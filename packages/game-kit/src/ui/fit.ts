/** Scale (<= 1) that makes content `width` px wide fit `max` px; 1 when it already fits or a size is unusable. */
export function fitScale(width: number, max: number): number {
  if (!(width > 0) || !(max > 0)) return 1;
  return Math.min(1, max / width);
}

/** Width of the column the results summary lives in: landscape = the left column (46% of the canvas), portrait = 90%. */
export function summaryColumnWidth(canvasWidth: number, landscape: boolean): number {
  return canvasWidth * (landscape ? 0.46 : 0.9);
}
