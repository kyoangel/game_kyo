import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { pickSiteLocale } from '../../../packages/platform/src/locale.ts';
import { missionsFor, shortDate } from './daily.ts';
import { describeUpgradeCards, readProgress } from './progress.ts';
import { createSay, en, strings, type TextKey } from './strings.ts';
import { zhTW } from './strings.zh-TW.ts';

const keys = Object.keys(en) as TextKey[];
const slots = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
const sayFor = (stored: string | null, browser: string) => createSay(createI18n(strings, pickSiteLocale(stored, browser)));

describe('dictionary', () => {
  it('has the same keys and the same values to fill in both languages', () => {
    expect(Object.keys(zhTW).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(zhTW[key].trim(), key).not.toBe('');
      expect(slots(zhTW[key]), key).toEqual(slots(en[key]));
    }
  });

  it('uses challenge wording and includes every tutorial label', () => {
    expect(Object.values(en).join(' ')).not.toMatch(/Daily Shift|practice/i);
    expect(Object.values(zhTW).join(' ')).not.toMatch(/每日班次|每日練習|練習模式/);
    for (const key of ['dock', 'ferry', 'next', 'stamps', 'gotIt', 'start', 'skip', 'count'] as const) {
      expect(en[`tutorial.${key}`]).toBeTruthy();
      expect(zhTW[`tutorial.${key}`]).toBeTruthy();
    }
  });

  it('requires all live timetable values in both tutorial translations', () => {
    for (const dictionary of [en, zhTW]) {
      expect(slots(dictionary['tutorial.ferry'])).toEqual(['{bonus}', '{count}', '{seats}', '{seconds}']);
      expect(slots(dictionary['tutorial.next'])).toEqual(['{route}', '{seats}', '{seconds}']);
      expect(dictionary['tutorial.count']).toBe('{step}/4');
    }
  });

  it('keeps each language free of the other', () => {
    for (const key of keys) {
      expect(en[key], key).not.toMatch(/[㐀-鿿]/);
      if (key !== 'lang' && !key.startsWith('date.')) expect(zhTW[key].replace(/\{\w+\}/g, ''), key).not.toMatch(/[A-Za-z]/);
    }
  });

  it('is used in full, and the game asks for no unknown text', () => {
    const source = readdirSync(import.meta.dirname).filter((name) => /^(?!strings).*(?<!\.test)\.ts$/.test(name))
      .map((name) => readFileSync(`${import.meta.dirname}/${name}`, 'utf8')).join('\n');
    const patterns = [...source.matchAll(/['`]((?:[a-z]+)(?:\.(?:[\w]+|\$\{[^}]+\}))*)['`]/gi)]
      .map(([, key]) => new RegExp(`^${key!.replaceAll('.', '\\.').replace(/\$\{[^}]+\}/g, '\\w+')}$`));
    expect(keys.filter((key) => !patterns.some((pattern) => pattern.test(key)))).toEqual([]);
  });
});

it('leaves no visible English in the source outside the dictionary', () => {
  const found: string[] = [];
  for (const name of ['harborView.ts', 'panels.ts', 'tutorial.ts', 'PlayScene.ts', 'progress.ts', 'daily.ts', 'shift.ts']) {
    const source = readFileSync(`${import.meta.dirname}/${name}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/^import .*$/gm, '');
    for (const [, , value] of source.matchAll(/(['`])((?:(?!\1)[^\n\\]|\\.)*)\1/g)) {
      const words = value!.replace(/\$\{[^}]*\}/g, '');
      // Player text has a capital letter or a space between words; ids and class names have neither.
      if (/[A-Z][a-z]{2}|[A-Z]{3}|[a-z]{2,} [a-z]{2,}/.test(words)) found.push(words);
    }
  }
  // Game name, scene key, time zone, font stacks, CSS classes, a media query, and DOM event or key names.
  const allowed = /^(Harbor Handoff|Play|Escape|UTC|Georgia, serif|"Trebuchet MS".*|\(prefers-reduced-motion.*|[a-z-]+( [a-z-]+)+ ?|\w+[a-z][A-Z]\w+)$/;
  expect(found.filter((value) => !allowed.test(value) && !(value in en))).toEqual([]);
});

describe('language choice', () => {
  it.each([
    [null, 'zh-TW', 'zh-TW'], [null, 'zh', 'zh-TW'], [null, 'zh-CN', 'zh-TW'], [null, 'ZH-Hant-HK', 'zh-TW'],
    [null, 'en-US', 'en'], [null, 'ja-JP', 'en'], [null, 'fr', 'en'], [null, '', 'en'],
    ['en', 'zh-TW', 'en'], ['zh-TW', 'en-US', 'zh-TW'], ['fr', 'zh-TW', 'zh-TW'], ['fr', 'de', 'en'],
  ])('stored %s with browser %s shows %s', (stored, browser, expected) => {
    expect(sayFor(stored, browser)('lang')).toBe(expected);
  });
});

it('fills in values, dates, missions and upgrade cards in both languages', () => {
  const [english, chinese] = [sayFor('en', 'zh'), sayFor('zh-TW', 'en')];
  expect([shortDate('2026-12-16', english), shortDate('2026-12-16', chinese)]).toEqual(['Dec 16', '12/16']);
  const progress = readProgress({ stamps: 90, levels: { boarding: 1, shelter: 3 } });
  expect(describeUpgradeCards(progress, chinese).map(({ name, metric, stateLabel }) => [name, metric, stateLabel])).toEqual([
    ['加快登船橋', '移動 0.56 秒 → 0.43 秒', '可購買'],
    ['雙線登船', '2 條通道，每人 0.66 秒 → 0.58 秒', '還差 210 枚'],
    ['擴大候船區', '每碼頭 14 人 · 可坐滿 14 人座渡輪', '已滿級'],
    ['快線港', '共用 ▲ 候船隊伍 · 4 人座快線渡輪', '可購買'],
  ]);
  for (const say of [english, chinese]) {
    for (const { kind, target } of missionsFor('2026-12-16')) expect(say(`mission.${kind}`, { n: target })).not.toMatch(/mission|\{/);
  }
});
