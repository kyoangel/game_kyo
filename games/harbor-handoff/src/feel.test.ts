import { describe, expect, it } from 'vitest';
import { runBot, runCamper } from './shiftBots.ts';
import { generateTimetable } from './timetable.ts';
import { TUNING } from './tuning.ts';

const seeds = Array.from({ length: 200 }, (_, seed) => seed);

describe.each(['market', 'express'] as const)('%s timetable feel', (wharf) => {
  describe.each([0, 1, 2, 3] as const)('uniform level %i', (level) => {
    const loadout = { gangway: level, boarding: level, shelter: level };
    const boardMs = TUNING.upgrades.boarding.values[level];
    let samples: ReturnType<typeof generateTimetable>[];
    const tables = () => samples ??= seeds.map((seed) => generateTimetable(wharf, seed, loadout));

    it('limits the number of ferries and keeps hopeless departures readable and scarce', () => {
      for (const { seed, sailings } of tables()) {
        if (level === 0) expect(sailings.length, `seed ${seed}`).toBeGreaterThanOrEqual(15);
        expect(sailings.length, `seed ${seed}`).toBeLessThanOrEqual(level === 0 ? 21 : 24);
        const hopeless = sailings.filter((s) => s.leave - s.at < s.seats * boardMs);
        expect(hopeless.length).toBeLessThanOrEqual(5);
        expect(hopeless.length / sailings.length).toBeLessThanOrEqual(0.25);
        expect(hopeless.filter((s) => s.at < 30_000).length).toBeLessThanOrEqual(1);
        for (const s of hopeless) expect(s.leave - s.at).toBeGreaterThanOrEqual(3200);
      }
    });

    it('spreads large time-fillable ferries over all three docks in every phase', () => {
      for (const [start, end] of [[20_000, 45_000], [45_000, 70_000], [70_000, 100_000]] as const) {
        const counts = [0, 0, 0];
        const reachable = [0, 0, 0];
        const capacity = TUNING.upgrades.shelter.values[level];
        for (const { sailings } of tables()) {
          for (const s of sailings) {
            if (s.at < start || s.at >= end || s.seats < 5 || s.leave - s.at < s.seats * boardMs) continue;
            counts[s.dock]!++;
            if (s.seats <= capacity && s.crowd >= s.seats) reachable[s.dock]!++;
          }
        }
        for (const docks of [counts, reachable]) {
          expect(Math.min(...docks), docks.join('/')).toBeGreaterThan(0);
          expect(Math.max(...docks) / docks.reduce((a, b) => a + b), docks.join('/'))
            .toBeLessThanOrEqual(wharf === 'market' ? 0.50 : 0.60);
        }
      }
    });

    it('offers at least four time-fillable pairs where boarding the late ferry first costs the early one', () => {
      const slide = TUNING.upgrades.gangway.values[level];
      for (const { sailings, seed } of tables()) {
        const choices = sailings.filter((large) => large.seats >= 6 && large.leave - large.at >= large.seats * boardMs &&
          sailings.some((small) =>
            small.dock !== large.dock && small.seats <= 5 && small.seats < large.seats &&
            small.at >= large.at && small.at < large.leave && small.leave < large.leave &&
            small.leave - small.at >= small.seats * boardMs &&
            large.at + (Math.min(large.seats, 8) + small.seats) * boardMs + Math.abs(large.dock - small.dock) * slide > small.leave));
        expect(choices.length, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      }
    });

    it('changes wave sequences and varies the type at each wave position after the opener', () => {
      const sequences = tables().map(({ waves }) => waves.slice(1).map(({ type }) => type));
      expect(new Set(sequences.map((wave) => wave.join(','))).size).toBeGreaterThan(1);
      for (let slot = 0; slot < Math.max(...sequences.map((sequence) => sequence.length)); slot++) {
        expect(new Set(sequences.flatMap((sequence) => sequence[slot] ? [sequence[slot]] : [])).size, `wave ${slot + 2}`).toBeGreaterThan(1);
      }
    });

    it('rewards continued planning instead of parking at the best rush dock', () => {
      const beaten = tables().filter(({ sailings }) =>
        runBot(wharf, 'planner', loadout, 400, sailings).score > runCamper(wharf, loadout, sailings).score);
      expect(beaten.length / seeds.length).toBeGreaterThanOrEqual(0.95);
    });

    if (level !== 2) {
      it('lets planner fill a substantial share of all departures', () => {
        const shares = tables().map(({ sailings }) =>
          runBot(wharf, 'planner', loadout, 400, sailings).fullFerries / sailings.length).sort((a, b) => a - b);
        const median = (shares[99]! + shares[100]!) / 2;
        expect(median).toBeGreaterThanOrEqual({ 0: 0.38, 1: 0.48, 3: 0.58 }[level]);
      });
    }
  });
});
