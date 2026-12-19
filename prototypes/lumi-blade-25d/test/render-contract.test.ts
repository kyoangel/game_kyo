import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const simSource = readFileSync(new URL('../src/sim.js', import.meta.url), 'utf8');
const handlerSource = [
  readFileSync(new URL('../src/fx.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'),
].join('\n');

describe('presentation event contract', () => {
  it('has a renderer or UI handler for every event emitted by the sim', () => {
    const emitted = new Set([...simSource.matchAll(/type:\s*'([^']+)'/g)].map((match) => match[1]));
    const missing = [...emitted].filter((type) => !handlerSource.includes("'" + type + "'"));
    expect([...emitted].sort()).toEqual(expect.arrayContaining([
      'attackActive', 'attackStart', 'checkpoint', 'death', 'dodge', 'dodgeStart', 'dodgeWhiff',
      'heal', 'hit', 'hurt', 'jump', 'kill', 'land', 'perfect', 'pick', 'pit', 'respawn',
      'segmentClear', 'stagger', 'telegraph', 'telegraphEnd', 'telegraphStart', 'timeBreak',
      'tooEarly', 'tooLate', 'upgrade', 'win',
    ]));
    expect(missing).toEqual([]);
  });
});
