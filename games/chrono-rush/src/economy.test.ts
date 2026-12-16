import { describe, expect, it } from 'vitest';
import { buyStallItem, claimMonsterSeconds, quoteStall } from './economy.ts';
import { computeCrystalReward, defaultMeta, sanitizeMeta } from './meta.ts';
import { createHeroStats } from './systems.ts';
import { legacySave } from './legacySave.fixture.ts';

describe('time economy', () => {
  it('starts at 20 and awards seconds only once per spawn', () => {
    const hero = createHeroStats(defaultMeta());
    expect(hero.runDurationSec).toBe(20);
    const spawn = { timeClaimed: false };
    expect(claimMonsterSeconds(spawn, 2, hero.secondsMultiplier)).toBe(1.6);
    for (let i = 0; i < 100; i++) expect(claimMonsterSeconds(spawn, 2, hero.secondsMultiplier)).toBe(0);
  });

  it('quotes escalating prices and protects the last three seconds', () => {
    const hero = createHeroStats(defaultMeta());
    expect(buyStallItem(hero, 'weapon', 4.99)).toMatchObject({ reason: 'reserve', timeLeft: 4.99 });
    expect(hero.weaponPolishLv).toBe(0);
    expect(buyStallItem(hero, 'weapon', 5)).toMatchObject({ reason: null, timeLeft: 3 });
    expect(quoteStall(hero, 'weapon', 10).price).toBe(3);
    expect(quoteStall(hero, 'heal', 10)).toEqual({ price: 3, reason: 'full' });
  });

  it('preserves owned items, records and legacy effect IDs', () => {
    const save = sanitizeMeta(JSON.parse(JSON.stringify(legacySave)));
    expect(save).toEqual(legacySave);
    const hero = createHeroStats(save);
    expect(hero.runDurationSec).toBe(30);
    expect(hero.secondsMultiplier).toBeGreaterThan(1);
    expect(buyStallItem(hero, 'weapon', 3).timeLeft).toBe(3);
    expect(buyStallItem(hero, 'armor', 3).timeLeft).toBe(3);
    expect(quoteStall(hero, 'weapon', 10).price).toBe(4);
  });

  it('adds one crystal per whole second on a clear', () => {
    const run = { level: 4, kills: 6, bossHpRatio: 0, bossSlain: true, loop: 1 };
    const base = computeCrystalReward({ ...run, timeLeft: 0 });
    expect(base).toBeGreaterThanOrEqual(16);
    expect(computeCrystalReward({ ...run, timeLeft: 12.9 }) - base).toBe(12);
  });
});

it('caps defeat payouts even after farming respawns', () => {
  for (const loop of [1, 5, 10, 25, 50]) {
    const clear = computeCrystalReward({ level: 5, kills: 6, bossHpRatio: 0, bossSlain: true, loop, timeLeft: 0 });
    const loss = computeCrystalReward({ level: 110, kills: 100, bossHpRatio: 0.01, bossSlain: false, loop, timeLeft: 0 });
    expect(loss).toBeLessThanOrEqual(clear / 2);
  }
});

it('does not infer a Boss Rush clear from a corrupt stage number', () => {
  expect(sanitizeMeta({ loop: 999 }).bossRushUnlocked).toBe(false);
  expect(sanitizeMeta({ loop: 51 }).bossRushUnlocked).toBe(true);
});
