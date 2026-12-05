import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SaveData } from '../../../packages/game-kit/src/save.ts';
import { bestKeyFor } from '../../../packages/game-kit/src/scoreFormat.ts';
import { validateManifest } from '../../../packages/game-kit/src/manifest.ts';

const manifest = JSON.parse(readFileSync(new URL('../game.json', import.meta.url), 'utf8')) as Record<string, unknown>;

// In-memory stand-in that mirrors the kit's PlatformStorage get/set contract.
function memoryStorage(): { store: Map<string, string>; get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> } {
  const store = new Map<string, string>();
  return { store, get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } };
}

describe('neon-rush-stages identity', () => {
  it('is a valid manifest with its own slug, version 0.1.0 and a site-only target', () => {
    expect(validateManifest(manifest).ok).toBe(true);
    expect(manifest.slug).toBe('neon-rush-stages');
    expect(manifest.version).toBe('0.1.0');
    expect(manifest.targets).toEqual(['site']);
    expect((manifest.title as { en: string }).en).toBe('Neon Rush: Storm Bosses');
  });
  it('does not declare a scoreFormat the lobby could misread (progress best is not shown on the lobby)', () => {
    expect(manifest.scoreFormat).toBeUndefined();
  });
  it('save keys live under <slug>: and never collide with dodge-drop in the same origin', async () => {
    const mem = memoryStorage();
    const mine = new SaveData(mem, 'neon-rush-stages');
    const theirs = new SaveData(mem, 'dodge-drop');
    await mine.setNumber('coins', 7);
    await theirs.setNumber('coins', 99);
    await mine.setJSON('stages', { v: 1 });
    expect([...mem.store.keys()].sort()).toEqual(['dodge-drop:coins', 'neon-rush-stages:coins', 'neon-rush-stages:stages']);
    expect(await mine.getNumber('coins', 0)).toBe(7);
    expect(await theirs.getNumber('coins', 0)).toBe(99);
  });
  it('the best-score keys differ per game and per format', () => {
    expect(bestKeyFor('neon-rush-stages', 'progress' as never)).not.toBe(bestKeyFor('dodge-drop', 'time'));
    expect(bestKeyFor('neon-rush-stages', 'points')).toBe('neon-rush-stages:best');
  });
});
