/** Keep the results card between the HUD and the bottom edge, retaining full size where it fits. */
export function resultsPlacement(height: number, strip: number, cardHeight: number): { y: number; scale: number } {
  const top = strip + 8;
  const bottom = height - 12;
  const scale = Math.min(1, (bottom - top) / cardHeight);
  const halfCard = cardHeight * scale / 2;
  return { y: Math.max(top + halfCard, Math.min(height / 2, bottom - halfCard)), scale };
}
