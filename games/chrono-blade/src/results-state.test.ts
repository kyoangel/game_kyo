import { describe, expect, it, vi } from 'vitest';
import { formatCounterLine, formatRunTime, formatSkillLine, lossProgress, nextCampUnlock, saveRunRewards } from './results-state.ts';
import { defaultMeta, MAX_UPGRADE_RANK, UPGRADE_KEYS, WEAPONS, type MetaSave } from './sim.ts';
import { strings } from './strings.ts';

describe('Chrono Blade results', () => {
  it('formats active seconds as minutes and seconds', () => {
    expect(formatRunTime(0)).toBe('0:00');
    expect(formatRunTime(59.99)).toBe('0:59');
    expect(formatRunTime(65.4)).toBe('1:05');
  });

  it('formats skill stats in both locales', () => {
    const stats = { parries: 5, armorBreaks: 2, longestNoHitSeconds: 23.9 };
    expect(formatSkillLine(strings.en!.resultsSkill!, stats)).toBe('Armor breaks 2 · No-hit 23s');
    expect(formatSkillLine(strings['zh-TW']!.resultsSkill!, stats)).toBe('破甲 2 · 最長無傷 23 秒');
  });

  it('formats counter use, boss stuns and shockwaves in both locales', () => {
    const stats = { counterWindows: 4, counterConsumed: 3, bossStuns: 2, shockwaves: 1 };
    expect(formatCounterLine(strings.en!.resultsCounter!, stats)).toBe('Counters 3/4 · Boss stuns 2 · Shockwaves 1');
    expect(formatCounterLine(strings['zh-TW']!.resultsCounter!, stats)).toBe('反擊 3/4 · 首領擊暈 2 · 衝擊波 1');
  });

  it.each([
    [40, 40, undefined],
    [10, 10, undefined],
    [9.6, 10, undefined],
    [7, 7, 'resultsNearMissDefeat'],
  ])('selects defeat progress at %s%% boss HP', (bossHpPct, value, nearMissKey) => {
    expect(lossProgress({ reason: 'defeat', bossHpPct })).toEqual({ key: 'resultsBossHpLeft', value, nearMissKey });
  });

  it('uses the time-up near-miss line and includes zero kills remaining after an overworld loss', () => {
    expect(lossProgress({ reason: 'timeUp', bossHpPct: 7 })).toEqual({
      key: 'resultsBossHpLeft', value: 7, nearMissKey: 'resultsNearMissTimeUp',
    });
    expect(lossProgress({ reason: 'defeat', killsToGate: 0 })).toEqual({ key: 'resultsKillsToGate', value: 0 });
    expect(lossProgress({ reason: 'victory', bossHpPct: 0 })).toBeUndefined();
  });

  it('retries the exact reward snapshot after a partial victory write', async () => {
    let stored = { ...defaultMeta(), shards: 40, highestLoop: 4, selectedLoop: 2 };
    const read = vi.fn(async () => stored);
    const write = vi.fn(async (next: MetaSave) => { stored = next; });
    write.mockImplementationOnce(async (next) => {
      stored = next;
      throw new Error('second save key failed');
    });

    const saved = await saveRunRewards({ won: true, loop: 2, shardsEarned: 25, tier: 'normal', reason: 'victory', activeSeconds: 50, kills: 98, quota: 98, reachedBoss: true, hpRatio: 0.5 }, read, write);

    expect(read).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.calls[0]![0]).toBe(write.mock.calls[1]![0]);
    expect(stored).toMatchObject({ shards: 65, highestLoop: 4, selectedLoop: 3, difficulty: 'normal', clearedTiers: ['normal'], ddaSteps: { normal: 1, beginner: 0 } });
    expect(saved).toBe(stored);
    expect(nextCampUnlock(saved)).toEqual({ nameKey: 'weapon.twin-daggers.name', shardsToGo: 55 });
  });

  it('chooses the cheapest unaffordable next upgrade or weapon', () => {
    const meta = defaultMeta();
    expect(nextCampUnlock(meta)).toEqual({ nameKey: 'upg.hourglass.name', shardsToGo: 40 });
    meta.shards = 40;
    expect(nextCampUnlock(meta)).toEqual({ nameKey: 'weapon.twin-daggers.name', shardsToGo: 80 });
    meta.upgrades.whetstone = 1;
    expect(nextCampUnlock(meta)).toEqual({ nameKey: 'upg.whetstone.name', shardsToGo: 35 });
    meta.unlockedWeapons.push('twin-daggers');
    meta.shards = 75;
    expect(nextCampUnlock(meta)).toEqual({ nameKey: 'weapon.crimson-greatsword.name', shardsToGo: 175 });
  });

  it('omits the line if everything is maxed or all remaining purchases are affordable', () => {
    const meta = defaultMeta();
    meta.shards = 260;
    expect(nextCampUnlock(meta)).toBeUndefined();
    meta.shards = 0;
    for (const key of UPGRADE_KEYS) meta.upgrades[key] = MAX_UPGRADE_RANK;
    meta.unlockedWeapons = WEAPONS.map((weapon) => weapon.id);
    expect(nextCampUnlock(meta)).toBeUndefined();
  });

  it('preserves the selected loop on a loss and stops after one retry', async () => {
    const read = vi.fn(async () => ({ ...defaultMeta(), highestLoop: 3, selectedLoop: 2 }));
    const write = vi.fn(async (_next: MetaSave) => { throw new Error('save failed'); });

    await expect(saveRunRewards({ won: false, loop: 2, shardsEarned: 8, tier: 'beginner', reason: 'defeat', activeSeconds: 15, kills: 18, quota: 71, reachedBoss: false, hpRatio: 0 }, read, write)).rejects.toThrow('save failed');
    expect(write).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ shards: 8, highestLoop: 3, selectedLoop: 2, ddaSteps: { ...defaultMeta().ddaSteps, beginner: -1 } }));
  });
});
