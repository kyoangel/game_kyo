import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { strings } from './strings.ts';
import * as bossThrow from './bossThrow.ts';

const file = (name: string): string => new URL(`./${name}`, import.meta.url).pathname;

describe('the ramp / phase model stays retired', () => {
  it('the play scene does not use the endless scheduler, camping, rush banners or the lurking boss', () => {
    const src = readFileSync(file('PlayScene.ts'), 'utf8');
    for (const word of ['SpawnScheduler', 'CampTracker', 'updateCamp', 'updateRush', 'updateOverdriveBanner', 'BossLurk', 'rushBanner', 'odBanner', 'countdownAt']) {
      expect(src, word).not.toContain(word);
    }
  });
  it('their modules are gone', () => {
    for (const f of ['schedule.ts', 'camp.ts', 'countdown.ts']) expect(existsSync(file(f)), f).toBe(false);
  });
  it('the lurk helpers are gone from bossThrow and the boss art', () => {
    expect(Object.keys(bossThrow).filter((k) => k.startsWith('lurk') || k === 'LURK_QUIET')).toEqual([]);
    expect(readFileSync(file('bossArt.ts'), 'utf8')).not.toContain('class BossLurk');
  });
  it('no strings are left for rush, Overdrive or boss phases', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      for (const k of ['rush', 'rushIn', 'overdrive', 'overdriveIn', 'bossPhase', 'goal.bossLeft']) expect(strings[loc]![k], `${loc} ${k}`).toBeUndefined();
    }
  });
});
