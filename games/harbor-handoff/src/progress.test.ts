import { describe, expect, it } from 'vitest';
import { awardShift, buyUpgrade, buyWharf, EXPRESS_COST, readProgress, UPGRADES } from './progress.ts';
import { TUNING } from './tuning.ts';

describe('harbor progress', () => {
  it('earns one stamp per delivery and advances the shift count after a completed shift', () => {
    const progress = awardShift(readProgress(null), 12);
    expect(progress).toEqual({ stamps: 12, shifts: 1, fastSlide: false, expressWharf: false, introSeen: false });
  });

  it('purchases the faster slide once, charges its tuning cost, and leaves the other upgrades locked', () => {
    const start = awardShift(readProgress(null), TUNING.fastSlideCost + 12);
    const bought = buyUpgrade(start, 'fastSlide');
    expect(bought).toMatchObject({ stamps: 12, fastSlide: true });
    expect(buyUpgrade(bought, 'fastSlide')).toBe(bought);
    for (const upgrade of UPGRADES.filter((item) => !item.available)) {
      expect(buyUpgrade(bought, upgrade.id)).toBe(bought);
    }
  });

  it('unlocks Express Wharf only after earning enough stamps', () => {
    const progress = readProgress({ stamps: EXPRESS_COST - 1 });
    expect(buyWharf(progress)).toBe(progress);
    const unlocked = buyWharf(awardShift(progress, 1));
    expect(unlocked).toMatchObject({ stamps: 0, expressWharf: true });
    expect(buyWharf(unlocked)).toBe(unlocked);
  });

  it('prices unlocks so one decent shift buys at most one unlock', () => {
    // Even a very strong 100 s shift at ~750-800 ms/person delivers <= 105 stamps.
    const decentShiftStamps = 75;
    expect(decentShiftStamps).toBeGreaterThanOrEqual(TUNING.fastSlideCost);
    expect(TUNING.fastSlideCost + TUNING.expressWharfCost).toBeGreaterThan(105);
    const afterShift = awardShift(readProgress(null), decentShiftStamps);
    const afterFirstBuy = buyUpgrade(afterShift, 'fastSlide');
    expect(afterFirstBuy.fastSlide).toBe(true);
    expect(buyWharf(afterFirstBuy)).toBe(afterFirstBuy);
  });

  it('falls back for corrupt fields and restores saved fields independently', () => {
    expect(readProgress({ stamps: -7, shifts: '5', introSeen: 1, fastSlide: true, expressWharf: true }))
      .toEqual({ stamps: 0, shifts: 0, fastSlide: true, expressWharf: true, introSeen: false });
  });
});
