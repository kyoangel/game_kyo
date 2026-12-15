import { createAdEvents } from '../adEvents.ts';
import { createSafeLocalStorage } from '../storage.ts';
import type { Platform } from '../types.ts';

/** Self-contained upload for a portal without its SDK: no network, ads, links or lobby; English only. */
export function createPlatform(): Platform {
  const events = createAdEvents();
  return {
    id: 'standalone',
    features: { externalLinks: false, leaderboard: false, rewardedAds: false, fullscreenButton: false },
    async init() {},
    loadingProgress() {},
    loadingDone() {},
    gameplayStart() {},
    gameplayStop() {},
    showInterstitial: async () => 'unavailable',
    showRewarded: async () => 'unavailable',
    storage: createSafeLocalStorage('gk:'),
    locale: () => 'en',
    onAdPause: events.onPause,
    onAdResume: events.onResume,
  };
}
