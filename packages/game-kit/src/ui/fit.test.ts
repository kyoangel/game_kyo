import { describe, expect, it } from 'vitest';
import { fitScale, summaryColumnWidth } from './fit.ts';

describe('fitScale', () => {
  it('is 1 when the text already fits', () => {
    expect(fitScale(300, 400)).toBe(1);
  });
  it('shrinks the text to the column width', () => {
    expect(fitScale(800, 400)).toBe(0.5);
  });
  it('ignores unusable sizes', () => {
    expect(fitScale(0, 400)).toBe(1);
    expect(fitScale(300, 0)).toBe(1);
    expect(fitScale(Number.NaN, 400)).toBe(1);
  });
});

describe('summaryColumnWidth', () => {
  it('landscape: the left column (46% of the canvas); portrait: 90%', () => {
    expect(summaryColumnWidth(1440, true)).toBeCloseTo(662.4);
    expect(summaryColumnWidth(720, false)).toBeCloseTo(648);
  });
});
