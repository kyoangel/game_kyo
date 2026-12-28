import { describe, expect, it } from 'vitest';
import { resultsPlacement } from './results-layout.ts';

describe('results placement', () => {
  it('leaves room for the HUD and fits the full landscape card with the lobby button', () => {
    const { y, scale } = resultsPlacement(720, 72, 652);
    expect(y - 326 * scale).toBeGreaterThan(72);
    expect(y + 326 * scale).toBeLessThan(720);
    expect(scale).toBeGreaterThan(0.9);
  });

  it('keeps the portrait card centred at full size', () => {
    expect(resultsPlacement(1280, 96, 652)).toEqual({ y: 640, scale: 1 });
  });
});
