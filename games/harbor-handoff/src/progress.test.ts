import { describe, expect, it } from 'vitest';
import {
  awardShift,
  buyUpgrade,
  buyWharf,
  describeUpgradeCards,
  EXPRESS_COST,
  readProgress,
  UPGRADES,
} from './progress.ts';
import { medalFor } from './shift.ts';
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

  it('preserves 0.1.0 saves with stamps, unlocks, shifts, and introSeen intact', () => {
    const v010Save = { stamps: 76, shifts: 3, fastSlide: true, expressWharf: true, introSeen: true };
    expect(readProgress(v010Save)).toEqual(v010Save);
  });

  it('does not change stamps earned based on medal tier', () => {
    const base = readProgress({ stamps: 10, shifts: 1 });
    for (const delivered of [0, TUNING.targets.market.bronze, TUNING.targets.market.silver, TUNING.targets.market.gold]) {
      const medal = medalFor(delivered, TUNING.targets.market);
      const next = awardShift(base, delivered);
      expect(next.stamps).toBe(10 + delivered);
      expect(medal).toBeDefined();
    }
  });

  it('derives upgrade card numbers, Express Wharf changes, and states from TUNING and WHARVES', () => {
    const needMore = describeUpgradeCards(readProgress({ stamps: 30 }));
    const fast = needMore.find((c) => c.id === 'fastSlide')!;
    const express = needMore.find((c) => c.id === 'expressWharf')!;
    const comingSoon = needMore.filter((c) => c.state === 'coming-soon');

    expect(fast.name).toBe('Faster gangway');
    expect(fast.metric).toBe('Slide 0.56 s → 0.30 s');
    expect(fast.cost).toBe(TUNING.fastSlideCost);
    expect(fast.state).toBe('locked');
    expect(fast.stateLabel).toBe(`Need ${TUNING.fastSlideCost - 30} more`);
    expect(fast.canBuy).toBe(false);

    expect(express.name).toBe('Express Wharf');
    expect(express.metric).toContain('Shared ▲ queue');
    expect(express.metric).toContain('4-seat express ferries');
    expect(express.cost).toBe(TUNING.expressWharfCost);
    expect(express.state).toBe('locked');
    expect(express.stateLabel).toBe(`Need ${TUNING.expressWharfCost - 30} more`);
    expect(express.canBuy).toBe(false);

    expect(comingSoon).toHaveLength(2);
    expect(comingSoon.every((c) => c.stateLabel === 'Coming soon' && !c.canBuy)).toBe(true);

    // Affordable and installed states
    const affordable = describeUpgradeCards(readProgress({ stamps: 90, fastSlide: true }));
    expect(affordable.find((c) => c.id === 'fastSlide')).toMatchObject({ state: 'installed', stateLabel: 'Installed', canBuy: false });
    expect(affordable.find((c) => c.id === 'expressWharf')).toMatchObject({ state: 'affordable', stateLabel: 'Affordable', canBuy: true });

    // Overrides prove numbers derive from TUNING rather than hard-coded copy
    const custom = describeUpgradeCards(readProgress({ stamps: 50 }), {
      baseSlideMs: 800,
      fastSlideMs: 400,
      boardMs: 500,
      fastSlideCost: 42,
      expressWharfCost: 65,
    });
    expect(custom.find((c) => c.id === 'fastSlide')).toMatchObject({
      metric: 'Slide 0.80 s → 0.40 s',
      cost: 42,
      state: 'affordable',
      stateLabel: 'Affordable',
    });
    expect(custom.find((c) => c.id === 'expressWharf')).toMatchObject({
      cost: 65,
      state: 'locked',
      stateLabel: 'Need 15 more',
    });
  });
});
