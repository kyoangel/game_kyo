import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { dailyShift, STANDARD_CREW } from './daily.ts';
import { Shift, WHARVES, type Wharf } from './shift.ts';
import { plannerMoves } from './shiftBots.ts';
import { generateTimetable, type Timetable } from './timetable.ts';
import { BASE_LOADOUT, TUNING, type Loadout } from './tuning.ts';

const loadouts: Loadout[] = [BASE_LOADOUT, STANDARD_CREW, { gangway: 3, boarding: 3, shelter: 3 },
  { gangway: 0, boarding: 2, shelter: 3 }];
const seeds = [...Array.from({ length: 24 }, (_, i) => i), 0xdecafbad, 0xffffffff];

function replay(wharf: Wharf, timetable: Timetable, loadout: Loadout) {
  const moves = plannerMoves(wharf, loadout, timetable.sailings);
  const shift = new Shift(timetable.sailings, loadout, WHARVES[wharf].sharedPools);
  for (const { at, dock } of moves) {
    shift.advance(at - shift.elapsed);
    shift.moveTo(dock);
  }
  shift.advance(TUNING.runMs - shift.elapsed);
  const stats = [shift.score, shift.delivered, shift.fullFerries, shift.fullStreak, shift.bestStreak];
  return { wharf, timetable, moves, stats };
}

function summarize(runs: ReturnType<typeof replay>[]) {
  return {
    runs: runs.length,
    totals: [0, 1, 2, 3, 4].map((i) => runs.reduce((total, run) => total + run.stats[i]!, 0)),
    fingerprint: createHash('sha256').update(JSON.stringify(runs)).digest('hex'),
  };
}

const regular = (wharf: Wharf) => seeds.flatMap((seed) =>
  loadouts.map((loadout) => replay(wharf, generateTimetable(wharf, seed, loadout), loadout)));

const daily = () => Array.from({ length: 14 }, (_, i) => {
  const { wharf, timetable } = dailyShift(`2026-12-${i + 10}`);
  return replay(wharf, timetable, STANDARD_CREW);
});

// Frozen from 0.5.2 (20bae56). Totals are score, deliveries, full ferries, final streak, and best streak.
it('preserves timetables, moves, and scores in both wharves and Daily Shifts', () => {
  expect([summarize(regular('market')), summarize(regular('express')), summarize(daily())]).toEqual([
    { runs: 104, totals: [17163, 10223, 1388, 338, 1011], fingerprint: '0ab058b692a96c2217f59cb31741d138898b4a52ade1c3787ff6af06b161cfd6' },
    { runs: 104, totals: [16850, 9750, 1420, 340, 1102], fingerprint: '4cdd0cae890ee409d52a70f626ba30fa388696edef0b13d2b20393aef562a8da' },
    { runs: 14, totals: [2192, 1317, 175, 9, 131], fingerprint: 'd9660e2ca0345b07e6ca420b1f8028876e243c108d8e0a0c95aaac898417ebfa' },
  ]);
});
