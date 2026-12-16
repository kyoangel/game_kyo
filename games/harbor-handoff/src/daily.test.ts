import { describe, expect, it } from 'vitest';
import { dailyShift, dailyWharf, missionsFor, recentDates, STANDARD_CREW, utcDate } from './daily.ts';
import { finishShift, readProgress } from './progress.ts';
import { medalFor } from './shift.ts';
import { runBot } from './shiftBots.ts';
import { generateTimetable } from './timetable.ts';
import { BASE_LOADOUT, TUNING, type Level } from './tuning.ts';

const dateAt = (n: number) => utcDate(() => Date.UTC(2026, 11, 16 + n));
const day = dateAt(0);
const tomorrow = dateAt(1);
const stats = { score: 170, delivered: 120, fullFerries: 10, bestStreak: 4 };
const empty = { score: 0, delivered: 0, fullFerries: 0, bestStreak: 0 };

/** Long synchronous sweeps starve Vitest's worker heartbeat (60 s) on slow CI machines. */
const breathe = () => new Promise<void>((resolve) => { setImmediate(resolve); });

describe('daily shift and missions', () => {
  it('lists seven history dates oldest first, across a UTC year boundary', () => {
    expect(recentDates('2027-01-03')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });

  it('uses UTC dates and generates 60 distinct valid standard-crew tables without ownership', () => {
    expect(utcDate(() => Date.parse('2026-12-17T00:15:00+01:00'))).toBe(day);
    const tables = new Set();
    for (let n = 0; n < 60; n++) {
      const date = dateAt(n);
      const daily = dailyShift(date);
      expect(daily.wharf).toBe(n % 2 ? 'market' : 'express');
      const owned = readProgress({ expressWharf: true, levels: { gangway: 3, shelter: 2 } });
      expect(finishShift(owned, daily.wharf, empty, date, date).progress.levels).toEqual(owned.levels);
      expect(daily.timetable).toEqual(dailyShift(date).timetable);
      expect(daily.timetable).toEqual(generateTimetable(daily.wharf, daily.timetable.seed, STANDARD_CREW));
      expect(daily.timetable.fallback).toBe(false);
      tables.add(JSON.stringify(daily.timetable.sailings));
    }
    expect(tables.size).toBe(60);
  });

  it('pays the start date once, uses the finish date for missions, and keeps regular records intact', () => {
    const old = readProgress({ shifts: 2, expressWharf: false, allTimeBest: 120, records: { market: { score: 110 } } });
    const first = finishShift(old, 'express', { ...stats, score: 100 }, tomorrow, day);
    expect(first).toMatchObject({ shiftStamps: 100, practice: false, progress: { shifts: 3, allTimeBest: 120, expressWharf: false, records: old.records } });
    expect(first.progress.history[day]?.daily?.score).toBe(100);
    expect(first.progress.history[tomorrow]?.missions?.daily).toBe(0);
    const next = finishShift(first.progress, 'market', stats, tomorrow, tomorrow);
    expect(next.shiftStamps).toBe(170);
    expect(next.progress.history[tomorrow]?.missions?.daily).toBe(1);
    const replay = finishShift(readProgress(JSON.parse(JSON.stringify(next.progress))), 'express', stats, day, day);
    expect(replay).toMatchObject({ shiftStamps: 0, practice: true, progress: { shifts: 5 } });
    expect(replay.progress.history[day]?.daily).toEqual({ score: 170, medal: 'platinum' });
  });

  it('draws distinct kinds consistently and visits all nine entries within 60 dates', () => {
    const seen = new Set();
    for (let n = 0; n < 60; n++) {
      const date = dateAt(n);
      const missions = missionsFor(date);
      expect(missions).toEqual(missionsFor(date));
      expect(missions.map(({ reward }) => reward)).toEqual([30, 50, 80]);
      expect(new Set(missions.map(({ kind }) => kind)).size).toBe(3);
      for (const mission of missions) seen.add(mission.id);
    }
    expect(seen.size).toBe(9);
  });

  it('accumulates completed shifts, resets on new dates, and retains exactly 14 dates through save round trips', () => {
    let progress = readProgress(null);
    const daily = dailyShift(day);
    for (let i = 0; i < 3; i++) {
      progress = finishShift(progress, daily.wharf, { ...stats, delivered: 60, fullFerries: 8 }, day, day).progress;
    }
    expect(progress.stamps).toBe(330);
    const replay = finishShift(readProgress(JSON.parse(JSON.stringify(progress))), daily.wharf, stats, day, day);
    expect(replay.missionStamps).toBe(0);
    progress = finishShift(replay.progress, 'market', empty, tomorrow).progress;
    expect(progress.history[tomorrow]?.missions).toMatchObject({ deliver: 0, fill: 0, daily: 0, score: 0, streak: 0 });
    for (let n = 2; n <= 15; n++) progress = finishShift(progress, 'market', empty, dateAt(n)).progress;
    expect(Object.keys(progress.history).sort()).toEqual(Array.from({ length: 14 }, (_, n) => dateAt(n + 2)));
    expect(readProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
  });

  it('migrates existing records and ignores corrupt history', () => {
    expect(readProgress({ stamps: 89, shifts: 7, expressWharf: true, allTimeBest: 174, levels: { shelter: 3 },
      records: { market: { score: 170, medal: 'gold' }, express: { score: 110, medal: 'gold' } },
      history: { '2026-02-30': { daily: { score: 2 } }, [day]: { daily: { score: 'bad' }, missions: false } },
    })).toMatchObject({ stamps: 89, shifts: 7, expressWharf: true, allTimeBest: 174, levels: { shelter: 3 },
      records: { market: { score: 170, medal: 'platinum' }, express: { score: 110, medal: 'gold' } }, history: {} });
    expect(readProgress({ fastSlide: true, shifts: 3 }, 170).records.market.medal).toBe('platinum');
    expect(readProgress({ expressWharf: true, shifts: 3 }, 170).allTimeBest).toBe(170);
  });

  it('calibrates 300 dates for a clock reader and a slow casual player, starting with the standard-crew daily then base Market shifts', async () => {
    const counts = { planner: [] as number[], soonest: [] as number[] };
    const reaction = { planner: 400, soonest: 700 };
    for (let n = 0; n < 300; n++) {
      if (n % 25 === 0) await breathe();
      const date = dateAt(n);
      const daily = dailyShift(date);
      const draws = missionsFor(date);
      const regular = Array.from({ length: 5 }, (_, i) => generateTimetable('market', n * 5 + i, BASE_LOADOUT));
      for (const bot of ['planner', 'soonest'] as const) {
        let progress = finishShift(readProgress(null), daily.wharf,
          runBot(daily.wharf, bot, STANDARD_CREW, reaction[bot], daily.timetable.sailings), date, date).progress;
        let shifts = 1;
        for (const table of regular) {
          if (draws.every(({ kind, target }) => progress.history[date]!.missions![kind] >= target)) break;
          progress = finishShift(progress, 'market', runBot('market', bot, BASE_LOADOUT, reaction[bot], table.sailings), date).progress;
          shifts++;
        }
        counts[bot].push(draws.every(({ kind, target }) => progress.history[date]!.missions![kind] >= target) ? shifts : Infinity);
      }
    }
    for (const runs of Object.values(counts)) runs.sort((a, b) => a - b);
    console.info('Mission shifts (median / p90)', Object.fromEntries(Object.entries(counts).map(([bot, runs]) => [bot, [(runs[149]! + runs[150]!) / 2, runs[269]]])));
    expect((counts.planner[149]! + counts.planner[150]!) / 2).toBeGreaterThanOrEqual(2);
    expect((counts.planner[149]! + counts.planner[150]!) / 2).toBeLessThanOrEqual(3);
    expect(counts.planner[269]).toBeLessThanOrEqual(4);
    expect((counts.soonest[149]! + counts.soonest[150]!) / 2).toBeLessThanOrEqual(3);
    expect(counts.soonest[269]).toBeLessThanOrEqual(4);
  }, 120_000);

  it.each(['market', 'express'] as const)('calibrates Platinum on %s over 1,000 seeds per level', async (wharf) => {
    const counts: number[] = [];
    for (const level of [0, 1, 2, 3] as const satisfies readonly Level[]) {
      const crew = { gangway: level, boarding: level, shelter: level };
      let platinum = 0;
      for (let seed = 0; seed < 1000; seed++) {
        if (seed % 100 === 0) await breathe();
        const table = generateTimetable(wharf, seed, crew);
        const { score } = runBot(wharf, 'planner', crew, 400, table.sailings);
        platinum += Number(medalFor(score, TUNING.targets[wharf]) === 'platinum');
      }
      counts.push(platinum);
    }
    console.info('Platinum counts', wharf, counts);
    expect(counts[0]).toBeLessThanOrEqual(10);
    expect(counts[1]).toBeGreaterThanOrEqual(300);
    expect(counts[1]).toBeLessThanOrEqual(500);
  }, 120_000);
});

describe('clock moved back past the saved history', () => {
  it('pays nothing for a date older than a full 14-day history', () => {
    const stats = { score: 150, delivered: 200, fullFerries: 25, bestStreak: 9 };
    let progress = readProgress(null);
    for (let day = 1; day <= 14; day++) {
      const date = `2026-12-${String(day).padStart(2, '0')}`;
      progress = finishShift(progress, dailyWharf(date), stats, date, date).progress;
    }
    for (let run = 0; run < 2; run++) {
      const old = finishShift(progress, dailyWharf('2026-11-01'), stats, '2026-11-01', '2026-11-01');
      expect(old).toMatchObject({ practice: true, shiftStamps: 0, missionStamps: 0, completed: [] });
      progress = old.progress;
    }
    expect(Object.keys(progress.history)).toHaveLength(14);
  });
});
