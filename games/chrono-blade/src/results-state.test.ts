import { describe, expect, it, vi } from 'vitest';
import { formatRunTime, saveRunRewards } from './results-state.ts';
import { defaultMeta, type MetaSave } from './sim.ts';

describe('Chrono Blade results', () => {
  it('formats active seconds as minutes and seconds', () => {
    expect(formatRunTime(0)).toBe('0:00');
    expect(formatRunTime(59.99)).toBe('0:59');
    expect(formatRunTime(65.4)).toBe('1:05');
  });

  it('retries the exact reward snapshot after a partial victory write', async () => {
    let stored = { ...defaultMeta(), shards: 40, highestLoop: 4, selectedLoop: 2 };
    const read = vi.fn(async () => stored);
    const write = vi.fn(async (next: MetaSave) => { stored = next; });
    write.mockImplementationOnce(async (next) => {
      stored = next;
      throw new Error('second save key failed');
    });

    await saveRunRewards({ won: true, loop: 2, shardsEarned: 25 }, read, write);

    expect(read).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.calls[0]![0]).toBe(write.mock.calls[1]![0]);
    expect(stored).toMatchObject({ shards: 65, highestLoop: 4, selectedLoop: 3 });
  });

  it('preserves the selected loop on a loss and stops after one retry', async () => {
    const read = vi.fn(async () => ({ ...defaultMeta(), highestLoop: 3, selectedLoop: 2 }));
    const write = vi.fn(async (_next: MetaSave) => { throw new Error('save failed'); });

    await expect(saveRunRewards({ won: false, loop: 2, shardsEarned: 8 }, read, write)).rejects.toThrow('save failed');
    expect(write).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ shards: 8, highestLoop: 3, selectedLoop: 2 }));
  });
});
