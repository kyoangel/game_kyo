import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DICTIONARY, resolveLang, setLang, t } from '../src/i18n.js';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, '../src');
const prototype = join(root, '..');

describe('Lumi localization', () => {
  it('contains the same complete, non-empty key set in both languages', () => {
    const english = Object.keys(DICTIONARY.en).sort();
    expect(Object.keys(DICTIONARY['zh-TW']).sort()).toEqual(english);
    for (const language of Object.values(DICTIONARY)) {
      for (const value of Object.values(language)) expect(value.trim()).not.toBe('');
    }
  });

  it('resolves query override, stored preference, then zh languages, else en', () => {
    expect(resolveLang({ stored: 'en', languages: ['zh-HK'], query: '?lang=zh-TW' })).toBe('zh-TW');
    expect(resolveLang({ stored: 'zh-TW', languages: ['en-US'] })).toBe('zh-TW');
    expect(resolveLang({ stored: 'invalid', languages: ['en-US', 'zh-HK'] })).toBe('zh-TW');
    expect(resolveLang({ languages: ['fr-FR'] })).toBe('en');
    setLang('zh-TW');
    expect(t('resultHitRate', { rate: 82 })).toBe('命中率：82%');
    setLang('en');
  });

  it('has a dictionary entry for every literal t() key in JavaScript and index.html', () => {
    const files = readdirSync(src).filter((name) => name.endsWith('.js')).map((name) => join(src, name));
    const index = join(prototype, 'index.html');
    if (existsSync(index)) files.push(index);
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) {
        expect(DICTIONARY.en, `${file}: missing ${match[1]}`).toHaveProperty(match[1]);
        expect(DICTIONARY['zh-TW'], `${file}: missing ${match[1]}`).toHaveProperty(match[1]);
      }
    }
  });
});
