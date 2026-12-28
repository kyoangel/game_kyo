import { describe, expect, it } from 'vitest';
import { DAILY_FEATHERS, Progression, runFeathers, SKINS } from './progression.ts';

describe('Feathers', () => {
  it('pays even a short run and uses completed tens of seconds, bosses and gem value', () => {
    expect(runFeathers(0, 0, 0)).toBe(1);
    expect(runFeathers(39.9, 1, 49)).toBe(25);
  });

  it('credits the daily goal once across reloads and preserves a legacy completion', async () => {
    let saved: unknown;
    const save = { getJSON: async () => saved, getNumber: async () => 100, setJSON: async (_key: string, value: unknown) => { saved = value; } };
    const profile = new Progression(save);
    expect(await profile.daily(100)).toBe(0);
    expect(await Promise.all([profile.daily(101), profile.daily(101)])).toEqual([DAILY_FEATHERS, 0]);
    const reload = new Progression(save);
    expect(await reload.daily(101)).toBe(0);
    expect(reload.state.feathers).toBe(DAILY_FEATHERS);
  });

  it('loads before applying queued earnings and charges only the first time a skin is equipped', async () => {
    const skin = SKINS[1];
    let saved: unknown;
    const profile = new Progression({
      getJSON: async () => ({ feathers: skin.price - 2, owned: ['sunny'], equipped: 'invalid', dailyDay: 0 }),
      getNumber: async () => 0,
      setJSON: async (_key, value) => { saved = value; },
    });
    await expect(profile.equip(skin.id)).resolves.toBe(false);
    await Promise.all([profile.settleRun('run-a', 1, true), profile.settleRun('run-b', 1, true), profile.equip(skin.id), profile.equip(skin.id)]);
    expect(profile.state).toMatchObject({ feathers: 0, equipped: skin.id, owned: ['sunny', skin.id] });
    await profile.equip('sunny');
    await profile.equip(skin.id);
    expect(saved).toEqual(profile.state);
  });
});

describe('interrupted run payouts', () => {
  function setup() {
    const data = new Map<string, string>();
    const journal = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    let saved: unknown;
    const save = {
      getJSON: async () => saved,
      getNumber: async () => 0,
      setJSON: async (_key: string, value: unknown) => { saved = structuredClone(value); },
    };
    return { data, journal, save };
  }

  it('recovers a staged payout when navigation interrupts the kit save', async () => {
    const { journal, save } = setup();
    const closing = new Progression(save, journal);
    await closing.settled;
    closing.stageRun('round-1', 7);
    const reload = new Progression(save, journal);
    await reload.settled;
    expect(reload.state.feathers).toBe(7);
    const again = new Progression(save, journal);
    await again.settled;
    expect(again.state.feathers).toBe(7);
  });

  it('recovers an already credited journal entry without paying it twice', async () => {
    const { journal, save } = setup();
    const closing = new Progression(save, journal);
    await Promise.all([closing.settleRun('round-1', 2), closing.settleRun('round-1', 2)]);
    expect(closing.state.feathers).toBe(2);
    closing.stageRun('round-1', 5);
    const reload = new Progression(save, journal);
    await reload.settled;
    expect(reload.state.feathers).toBe(5);
  });

  it('settles only the increase when play resumes after appearing hidden', async () => {
    const { journal, save } = setup();
    const profile = new Progression(save, journal);
    await profile.settleRun('round-1', 3);
    expect(await profile.settleRun('round-1', 8, true)).toBe(8);
    await profile.daily(123);
    const reload = new Progression(save, journal);
    await reload.settled;
    expect(reload.state.feathers).toBe(8 + DAILY_FEATHERS);
  });
});
