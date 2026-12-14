import { describe, expect, it } from 'vitest';
import { SaveData } from './save.ts';

function fake() {
  const m = new Map<string, string>();
  return {
    m,
    storage: {
      get: async (k: string) => m.get(k) ?? null,
      set: async (k: string, v: string) => void m.set(k, v),
    },
  };
}

describe('SaveData', () => {
  it('reads older versions and leaves the last valid data intact on a fallback read', async () => {
    const { m, storage } = fake();
    const save = new SaveData(storage, 'g', 2);
    m.set('g:meta', '{"level":1}');
    m.set('g:v1:meta', '{"level":5}');
    m.set('g:v2:meta', '{broken');
    expect(await save.getJSON('meta', null)).toEqual({ level: 5 });
    expect(m.get('g:v2:meta')).toBe('{broken');
    await save.setJSON('meta', { level: 6 });
    expect(m.get('g:v2:meta')).toBe('{"level":6}');
    expect(m.get('g:v1:meta')).toBe('{"level":5}');
  });

  it('can read a legacy number when the versioned value is invalid', async () => {
    const { m, storage } = fake();
    const save = new SaveData(storage, 'g', 1);
    m.set('g:v1:muted', 'Infinity');
    m.set('g:muted', '1');
    expect(await save.getNumber('muted', 0)).toBe(1);
    expect(m.get('g:v1:muted')).toBe('Infinity');
  });

  it('uses <slug>:<key>', async () => {
    const f = fake();
    await new SaveData(f.storage, 'dodge-drop').setNumber('coins', 5);
    expect(f.m.get('dodge-drop:coins')).toBe('5');
  });
  it('getNumber falls back on missing / invalid', async () => {
    const f = fake();
    const s = new SaveData(f.storage, 'g');
    expect(await s.getNumber('a', 7)).toBe(7);
    f.m.set('g:a', 'abc');
    expect(await s.getNumber('a', 7)).toBe(7);
    f.m.set('g:a', 'Infinity');
    expect(await s.getNumber('a', 7)).toBe(7);
    f.m.set('g:a', '3');
    expect(await s.getNumber('a', 7)).toBe(3);
  });
  it('getJSON falls back on corrupt and round-trips', async () => {
    const f = fake();
    const s = new SaveData(f.storage, 'g');
    f.m.set('g:j', '{bad');
    expect(await s.getJSON('j', { z: 1 })).toEqual({ z: 1 });
    expect(await s.getJSON('missing', 'd')).toBe('d');
    await s.setJSON('j', { a: [1, 2] });
    expect(await s.getJSON('j', null)).toEqual({ a: [1, 2] });
  });
});
