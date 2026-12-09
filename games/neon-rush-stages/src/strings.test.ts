import { describe, expect, it } from 'vitest';
import { strings } from './strings.ts';
import { MAX_LEVEL, UPGRADE_IDS } from './workshop.ts';
import { upgradeDesc } from './upgradeDesc.ts';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { MISSION_POOL } from './missions.ts';
import { SKINS } from './economy.ts';
import { MOVE_NAME_KEYS } from './moves.ts';

describe('dodge-drop strings', () => {
  it('en and zh-TW define the same keys', () => {
    expect(Object.keys(strings['zh-TW']!).sort()).toEqual(Object.keys(strings.en!).sort());
  });
  it('has a name banner string for every boss move in both languages (the banner showed the raw key before)', () => {
    for (const loc of ['en', 'zh-TW'] as const) for (const key of Object.values(MOVE_NAME_KEYS)) expect(strings[loc]![key], `${loc} ${key}`).toBeTruthy();
  });
  it('has name, desc and mission template for every id', () => {
    for (const id of UPGRADE_IDS) {
      expect(strings.en![`up.${id}.name`]).toBeTruthy();
      expect(strings.en![`up.${id}.desc`]).toBeTruthy();
      // Results "next goal" line names the upgrade with upgrade.<id> (missing key showed the raw key, v3.11.0).
      expect(strings.en![`upgrade.${id}`]).toBeTruthy();
    }
    for (const d of MISSION_POOL) expect(strings.en![`mission.${d.id}`]).toContain('{t}');
  });
  it('shop descriptions never show a zero effect and preview the next level', () => {
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      for (const id of UPGRADE_IDS) {
        for (let level = 0; level <= MAX_LEVEL; level++) {
          const d = upgradeDesc(t, id, level);
          expect(d, `${loc} ${id} L${level}`).not.toMatch(/\b0 ?(px|%)|(^|[^\d.])0% /);
          expect(d).not.toContain('{');
        }
      }
      expect(upgradeDesc(t, 'magnet', 0)).toContain('80');
      expect(upgradeDesc(t, 'luck', 0)).toContain('12%');
      expect(upgradeDesc(t, 'startShield', 0)).toContain('20%');
      expect(upgradeDesc(t, 'magnet', 4)).not.toContain('Infinity');
      // maxed: current effect, no "next" prefix
      expect(upgradeDesc(t, 'luck', MAX_LEVEL)).toContain('60%');
      expect(upgradeDesc(t, 'luck', MAX_LEVEL)).not.toBe(upgradeDesc(t, 'luck', 0));
    }
    const en = createI18n(strings, 'en');
    expect(upgradeDesc(en, 'magnet', 0)).toBe('Next: pulls stars & shields within 80\u00a0px');
  });
});

describe('skin names match the plane designs', () => {
  const EXPECT_EN: Record<string, string> = {
    cyan: 'Classic', lime: 'Sprout', orb: 'Bubble', tri: 'Paper Dart', diamond: 'Gem', hex: 'Honeycomb', star: 'Starwing', prism: 'Prism',
  };
  it('every skin has a unique name in both languages', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      const names = SKINS.map((s) => strings[loc]![`skin.${s.id}`]);
      for (const n of names) expect(n).toBeTruthy();
      expect(new Set(names).size).toBe(SKINS.length);
    }
  });
  it('uses the plane names in English', () => {
    for (const s of SKINS) expect(strings.en![`skin.${s.id}`]).toBe(EXPECT_EN[s.id]);
  });
});

describe('Shield Drop strings', () => {
  it('the shield upgrade is renamed Shield Drop in both languages (id kept)', () => {
    expect(strings.en!['up.shield.name']).toBe('Shield Drop');
    expect(strings.en!['upgrade.shield']).toBe('Shield Drop');
    expect(strings['zh-TW']!['up.shield.name']).toBe('護盾空投');
    expect(strings['zh-TW']!['upgrade.shield']).toBe('護盾空投');
  });
});

describe('Counter Chomp strings', () => {
  it('the chomp boost is renamed in both languages (id kept)', () => {
    expect(strings.en!['boost.chomp']).toBe('Counter Chomp');
    expect(strings.en!['boostDesc.chomp']).toContain('boss');
    expect(strings['zh-TW']!['boost.chomp']).toBe('反擊大胃王');
  });
});

describe('mission strings', () => {
  it('every pool id has a template with {t} in both languages; the retired ids are gone', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      for (const d of MISSION_POOL) expect(strings[loc]![`mission.${d.id}`], `${loc} ${d.id}`).toContain('{t}');
      for (const id of ['survive', 'starsRun', 'chompEat', 'rush', 'bossReach']) expect(strings[loc]![`mission.${id}`]).toBeUndefined();
    }
  });
});
