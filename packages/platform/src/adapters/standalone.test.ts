// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runPlatformContract } from '../testing/contract.ts';
import { createPlatform } from './standalone.ts';

runPlatformContract('standalone', { normal: () => createPlatform(), failingAds: () => createPlatform() });

describe('standalone adapter', () => {
  it('has no ads, links, lobby or fullscreen button', () => {
    const p = createPlatform();
    expect(p.features).toEqual({ externalLinks: false, leaderboard: false, rewardedAds: false, fullscreenButton: false });
    expect(p.supportUrl).toBeUndefined();
    expect(p.lobbyUrl).toBeUndefined();
  });

  it('is always English and keeps the existing save prefix', async () => {
    const p = createPlatform();
    expect(p.locale()).toBe('en');
    await p.storage.set('demo:v1:best', '42');
    expect(localStorage.getItem('gk:demo:v1:best')).toBe('42');
  });
});
