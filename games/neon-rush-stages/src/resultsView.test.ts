import { describe, expect, it } from 'vitest';
import { resultsRows, retryButtonKey } from './resultsView.ts';

describe('retryButtonKey', () => {
  it('a clear of a stage that has a next stage reads "Next stage"', () => {
    expect(retryButtonKey('clear', 1, 2)).toBe('nextStage');
  });
  it('a clear of the last stage replays it', () => {
    expect(retryButtonKey('clear', 2, 2)).toBe('playAgain');
  });
  it('a fail is always "Play again"', () => {
    expect(retryButtonKey('fail', 1, 2)).toBe('playAgain');
  });
});

describe('resultsRows', () => {
  const cases = [
    { name: 'portrait 720x1280', land: false, top: 640, h: 1280 },
    { name: 'landscape 1440x810', land: true, top: 81, h: 810 },
  ];
  for (const c of cases) {
    it(`${c.name}: rows run top to bottom with room between them and stay on the canvas`, () => {
      const r = resultsRows(c.land, c.top, c.h);
      const order = [r.summary, r.hook1, r.hook2, r.goal, r.bar, r.x2, r.boost, r.retry];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(r.hook1 - r.summary).toBeGreaterThanOrEqual(28);
      expect(r.hook2 - r.hook1).toBeGreaterThanOrEqual(28);
      expect(r.goal - r.hook2).toBeGreaterThanOrEqual(26);
      expect(r.x2 - r.bar).toBeGreaterThanOrEqual(50);
      expect(r.retry - r.boost).toBeGreaterThanOrEqual(c.land ? 200 : 100);
      expect(r.retry + 44).toBeLessThanOrEqual(c.h);
      expect(r.rank).toBeLessThan(r.summary);
    });
  }
});
