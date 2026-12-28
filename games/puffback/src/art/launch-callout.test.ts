import { describe, expect, it } from 'vitest';
import { launchCalloutY } from './launch-callout.ts';

describe('launch callout', () => {
  it('stays clear of the prompt throughout its scale and motion in both layouts', () => {
    for (const portrait of [true, false]) {
      const prompt = portrait ? { top: 253, bottom: 361 } : { top: 476, bottom: 574 };
      for (const height of [54, 75, 88]) {
        for (const travel of [0, 15, 60]) {
          const y = launchCalloutY(prompt, height, portrait, travel);
          if (portrait) expect(y - height / 2).toBeGreaterThan(prompt.bottom);
          else expect(y + height / 2).toBeLessThan(prompt.top);
        }
      }
    }
  });
});
