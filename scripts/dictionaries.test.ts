import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { BUILTIN_STRINGS } from '../packages/game-kit/src/builtinStrings.ts';
import type { Strings } from '../packages/game-kit/src/i18n.ts';
import { strings as templateStrings } from '../templates/game/src/strings.ts';

const languages = ['en', 'zh-TW'] as const;
const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join(', ');

function dictionaryProblems(name: string, strings: Strings | undefined): string[] {
  const problems: string[] = [];
  const [en = {}, zhTW = {}] = languages.map((language) => {
    const dictionary = strings && Object.hasOwn(strings, language) ? strings[language] : undefined;
    if (!dictionary || typeof dictionary !== 'object' || Array.isArray(dictionary)) {
      problems.push(`${name} ${language} missing dictionary`);
      return {};
    }
    for (const key of Object.keys(dictionary).sort()) {
      const value = dictionary[key];
      if (typeof value !== 'string' || !value.trim()) problems.push(`${name} ${language} empty value: ${key}`);
    }
    return dictionary;
  });
  for (const [language, dictionary, other] of [['en', en, zhTW], ['zh-TW', zhTW, en]] as const) {
    const missing = Object.keys(other).filter((key) => !Object.hasOwn(dictionary, key)).sort();
    if (missing.length) problems.push(`${name} ${language} missing keys: ${missing.join(', ')}`);
  }

  for (const key of Object.keys(en).sort()) {
    if (!Object.hasOwn(zhTW, key)) continue;
    const english = en[key];
    const chinese = zhTW[key];
    if (typeof english !== 'string' || typeof chinese !== 'string') continue;
    const enSlots = placeholders(english);
    const zhSlots = placeholders(chinese);
    if (enSlots !== zhSlots) {
      problems.push(`${name} ${key} placeholders: en [${enSlots}], zh-TW [${zhSlots}]`);
    }
  }
  return problems;
}

it('reports the game, language, and every missing key', () => {
  expect(dictionaryProblems('fixture-game', {
    en: { englishOnly: 'English only', shared: 'Play' },
    'zh-TW': { chineseOnly: '僅繁體中文', shared: '開始' },
  })).toEqual([
    'fixture-game en missing keys: chineseOnly',
    'fixture-game zh-TW missing keys: englishOnly',
  ]);
});

it('reports an absent dictionary, blank values, and different placeholder sets', () => {
  expect(dictionaryProblems('fixture-game', { en: { play: 'Play' } })).toEqual([
    'fixture-game zh-TW missing dictionary',
    'fixture-game zh-TW missing keys: play',
  ]);
  expect(dictionaryProblems('fixture-game', {
    en: { points: '{n} of {goal}', bonus: '+{n}', play: ' ' },
    'zh-TW': { points: '{goal} 分中拿到 {n} 分', bonus: '+{points}', play: '開始' },
  })).toEqual([
    'fixture-game en empty value: play',
    'fixture-game bonus placeholders: en [{n}], zh-TW [{points}]',
  ]);
});

const existingIssues: Readonly<Record<string, readonly string[]>> = {
  // These two games use their own Play buttons and suppress the built-in title prompt.
  'chrono-blade': [
    'chrono-blade en empty value: gk.tapToStart',
    'chrono-blade zh-TW empty value: gk.tapToStart',
  ],
  'chrono-rush': [
    // English uses "CLEAR " + the number; Chinese uses a suffix after the number.
    'chrono-rush en empty value: armory.clearSuffix',
    'chrono-rush en empty value: gk.tapToStart',
    'chrono-rush zh-TW empty value: gk.tapToStart',
  ],
  // The {es} suffix is used solely for English plurals.
  'dodge-drop': ['dodge-drop mission.rush placeholders: en [{es}, {t}], zh-TW [{t}]'],
  'neon-rush-stages': ['neon-rush-stages mission.bossClear placeholders: en [{es}, {t}], zh-TW [{t}]'],
};

// Legacy merge10, merge10x and pixel-squad are excluded under architecture.md §3.3.
const games = readdirSync(new URL('../games/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && ['game.json', 'src/strings.ts'].some((file) =>
    existsSync(new URL(`../games/${entry.name}/${file}`, import.meta.url))))
  .map((entry) => entry.name)
  .sort();

it.each(games)('%s has complete English and Traditional Chinese dictionaries', async (slug) => {
  const path = new URL(`../games/${slug}/src/strings.ts`, import.meta.url);
  const dictionary = existsSync(path) ? (await import(fileURLToPath(path))).strings : undefined;
  expect(dictionaryProblems(slug, dictionary)).toEqual(existingIssues[slug] ?? []);
});

it.each([
  ['game-kit', BUILTIN_STRINGS],
  ['game template', templateStrings],
] as const)('%s has complete English and Traditional Chinese dictionaries', (name, strings) => {
  expect(dictionaryProblems(name, strings)).toEqual([]);
});
