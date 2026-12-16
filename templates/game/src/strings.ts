import type { Strings } from '@gf/game-kit';

/**
 * Game-specific UI text. Kit keys (gk.*) and `title` (from game.json) are already provided.
 *
 * Standing rule: a new game ships in English and Traditional Chinese from its first version. Put every visible text
 * here in both languages (HUD, shop, results, missions, pause, hints, buttons) and never hard-code it in a scene.
 * Acceptance: docs/specs/game-platform/architecture.md 3.3. Completeness test to copy: games/harbor-handoff/src/strings.test.ts.
 */
export const strings: Strings = {
  en: {},
  'zh-TW': {},
};
