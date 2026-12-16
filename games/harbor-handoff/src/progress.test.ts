import { describe, expect, it } from 'vitest';
import { awardShift, buyUpgrade, buyWharf, describeUpgradeCards, readProgress } from './progress.ts';
import { BASE_LOADOUT, TUNING } from './tuning.ts';
import { createSay, en, type TextKey } from './strings.ts';

const say = createSay((key) => en[key as TextKey]);

describe('harbor progress', () => {
  it('buys each level in order and never charges after max', () => {
    let progress = readProgress({ stamps: 3000 });
    for (const line of ['gangway', 'boarding', 'shelter'] as const) {
      for (const [i, cost] of TUNING.upgrades[line].costs.entries()) {
        const next = buyUpgrade(progress, line);
        expect(next.levels[line]).toBe(i + 1);
        expect(next.stamps).toBe(progress.stamps - cost);
        progress = next;
      }
      expect(buyUpgrade(progress, line)).toBe(progress);
    }
    progress = buyWharf(progress);
    expect(3000 - progress.stamps).toBeGreaterThanOrEqual(1800);
    expect(3000 - progress.stamps).toBeLessThanOrEqual(2600);
    expect(buyWharf(progress)).toBe(progress);
  });

  it('awards one stamp per point, stores best score and medal independently, and tracks each wharf', () => {
    const stored = readProgress({ records: { market: { score: 110, medal: 'gold' } } });
    const market = awardShift(stored, 'market', 125, 'silver');
    const express = awardShift(market, 'express', 105, 'bronze');
    expect(express).toMatchObject({
      stamps: 230, shifts: 2,
      records: { market: { score: 125, medal: 'gold' }, express: { score: 105, medal: 'bronze' } },
    });
  });

  it('migrates fastSlide and seeds old best only if it is attributable to Market', () => {
    const old = { stamps: 76, shifts: 3, fastSlide: true, introSeen: true };
    expect(readProgress(old, 100)).toMatchObject({
      stamps: 76, shifts: 3, introSeen: true,
      levels: { gangway: 2, boarding: 0, shelter: 0 },
      records: { market: { score: 100 }, express: { score: 0, medal: 'none' } },
    });
    const unlocked = readProgress({ ...old, expressWharf: true }, 100);
    expect(unlocked).toMatchObject({
      expressWharf: true, allTimeBest: 100,
      records: { market: { score: 0, medal: 'none' }, express: { score: 0, medal: 'none' } },
    });
    expect(readProgress(unlocked, 155)).toEqual(unlocked);
    expect(awardShift(unlocked, 'express', 120, 'bronze').allTimeBest).toBe(120);
    expect(awardShift(unlocked, 'express', 90, 'none').allTimeBest).toBe(100);
    // 140 was a gold shift in 0.3.x; the higher 0.4.0 target must not downgrade it.
    expect(readProgress(old, 140).records.market).toEqual({ score: 140, medal: 'gold' });
  });

  it('validates fields independently and keeps stored medals', () => {
    expect(readProgress({
      stamps: -7, shifts: 4, introSeen: 1, levels: { gangway: 5, boarding: 1, shelter: '2' },
      records: { market: { score: -1, medal: 'gold' }, express: { score: 42, medal: 'tin' } },
    })).toMatchObject({
      stamps: 0, shifts: 4, introSeen: false, levels: { ...BASE_LOADOUT, boarding: 1 },
      records: { market: { score: 0, medal: 'gold' }, express: { score: 42, medal: 'none' } },
    });
  });

  it('previews effect, price, pips and purchase state', () => {
    const progress = readProgress({ stamps: 90, levels: { shelter: 3 } });
    const [gangway, boarding, shelter, express] = describeUpgradeCards(progress, say);
    expect(gangway).toMatchObject({ metric: 'Slide 0.56 s → 0.43 s', cost: 90, level: 0, canBuy: true });
    expect(boarding).toMatchObject({ metric: '1 → 2 lanes, 0.76 s → 0.66 s', stateLabel: 'Need 50 more', canBuy: false });
    expect(shelter).toMatchObject({ level: 3, stateLabel: 'Max', cost: null, canBuy: false });
    expect(express).toMatchObject({ cost: 80, canBuy: true });
    expect(buyUpgrade(progress, 'boarding')).toBe(progress);
    expect(describeUpgradeCards(buyWharf(progress), say)).toHaveLength(3);
  });
});
