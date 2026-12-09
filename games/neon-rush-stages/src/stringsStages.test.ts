// games/neon-rush-stages/src/stringsStages.test.ts
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { BOSSES } from './bossScript.ts';
import { progressText, stageResultsText } from './stageProgress.ts';
import { STAGES } from './stages.ts';
import { strings } from './strings.ts';

const KEYS = [
  'stageBanner', 'bossBanner', 'stageClear', 'goal.boss', 'goal.bossHp',
  'progressCleared', 'progressAt', 'progressLabel', 'progressBest', 'resultTitleClear', 'resultTitleMoves', 'resultTitleFail',
  'resultMoves', 'resultHp', 'hook.oneMore', 'hook.moreMoves', 'hook.shieldCap',
  'loot.stars', 'loot.shields', 'support.bomb', 'support.slow',
  ...STAGES.map((s) => `stage.${s.n}.name`),
  ...Object.values(BOSSES).map((b) => `boss.${b.id}`),
];

describe('stage strings', () => {
  it('every key exists in en and zh-TW', () => {
    for (const loc of ['en', 'zh-TW']) for (const k of KEYS) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
  });
  it('en and zh-TW still define the same keys', () => {
    expect(Object.keys(strings['zh-TW']!).sort()).toEqual(Object.keys(strings.en!).sort());
  });
  it('progress texts format through i18n without leftover braces', () => {
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      for (const score of [100, 163, 250]) expect(progressText(t, score), `${loc} ${score}`).not.toMatch(/[{}]/);
      expect(stageResultsText(t, 100, 163).best).not.toMatch(/[{}]/);
    }
    expect(progressText(createI18n(strings, 'en'), 163)).toBe('Stage 2 - 63%');
    expect(progressText(createI18n(strings, 'zh-TW'), 200)).toBe('第 2 關通過');
  });
});

describe('stage names', () => {
  it('stage 2 is the second Night Sky stage in both languages', () => {
    expect(strings.en!['stage.2.name']).toBe('Night Sky II');
    expect(strings['zh-TW']!['stage.2.name']).toBe('夜空 II');
  });
});
