import { expect, it } from 'vitest';
import { shouldStartTutorial } from './tutorial.ts';

it.each([
  ['fresh player', null, null, 0, 0, true],
  ['reload before boarding', 'started', null, 0, 0, true],
  ['reload after boarding', 'started', { introSeen: true }, 0, 0, true],
  ['completed shift', 'started', { shifts: 1 }, 1, 10, false],
  ['finished or skipped', 'done', null, 0, 0, false],
  ['old zero-shift save', null, { shifts: 0 }, 0, 0, false],
  ['old hint seen', null, { introSeen: true }, 0, 0, false],
  ['old kit best', null, null, 0, 1, false],
  ['unknown tutorial state', 'unknown', null, 0, 0, false],
] as const)('eligibility for %s', (_name, status, data, shifts, best, expected) => {
  expect(shouldStartTutorial(status, data, shifts, best)).toBe(expected);
});
