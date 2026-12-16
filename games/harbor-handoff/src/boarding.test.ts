import { describe, expect, it } from 'vitest';
import { boardingWalkers } from './boarding.ts';
import { ROUTES, Shift, TIMETABLES, WHARVES, type Sailing } from './shift.ts';
import { TUNING, type Level } from './tuning.ts';

const boat = (patch: Partial<Sailing> = {}): Sailing =>
  ({ dock: 0, at: 0, leave: 60_000, seats: 4, crowd: 8, route: 'triangle', ...patch });
const LEVELS: Level[] = [0, 1, 2, 3];
const FRAME = TUNING.tickMs;

/** Watches the gangway like a player would: who sets off, who reaches the ferry, and how many people exist at once. */
function watch(shift: Shift, ms: number, dock = 0) {
  const setOff = new Set<number>();
  let peak = 0;
  for (let t = 0; t < ms; t += FRAME) {
    const before = boardingWalkers(shift);
    shift.advance(FRAME);
    const walkers = boardingWalkers(shift);
    const ferry = shift.docks[dock]!.ferry;
    if (!ferry) break;
    walkers.forEach(({ seat }) => setOff.add(seat));
    peak = Math.max(peak, ferry.boarded + walkers.length);
    expect(ferry.boarded + walkers.length).toBeLessThanOrEqual(ferry.sailing.seats);
    expect(walkers.map(({ seat }) => seat)).toEqual(walkers.map((_, i) => ferry.boarded + i));
    // Nobody on the gangway blinks out before taking their seat.
    for (const { seat } of before) {
      if (seat >= ferry.boarded) expect(walkers.map((walker) => walker.seat)).toContain(seat);
    }
    for (const { source } of walkers) {
      const leaving = walkers.filter((walker) => walker.source === source).length;
      expect(leaving).toBeLessThanOrEqual(shift.docks[source]!.queue[ferry.sailing.route]);
    }
    for (const walker of walkers) {
      expect(walker.progress).toBeGreaterThanOrEqual(0);
      expect(walker.progress).toBeLessThan(1);
      const earlier = before.find(({ seat }) => seat === walker.seat);
      if (earlier) expect(walker.progress).toBeGreaterThan(earlier.progress);
    }
  }
  return { setOff: setOff.size, peak };
}

describe.each(LEVELS)('boarding crew level %i', (boarding) => {
  const loadout = { gangway: 0, boarding, shelter: 3 } as const;

  it('walks exactly four people onto a 4-seat ferry and leaves the rest on the pier', () => {
    for (const crowd of [5, 8, 14]) {
      const shift = new Shift([boat({ crowd })], loadout);
      shift.moveTo(0);
      expect(watch(shift, 10_000)).toEqual({ setOff: 4, peak: 4 });
      expect(shift.docks[0]).toMatchObject({ ferry: { boarded: 4 }, queue: { triangle: crowd - 4 } });
      expect(boardingWalkers(shift)).toEqual([]);
    }
  });

  it('matches the seats or the crowd, whichever is smaller, for every ferry size', () => {
    for (const seats of [4, 5, 6, 7, 8, 9, 12, 14]) {
      for (const crowd of [0, 1, 3, 6, 14]) {
        const shift = new Shift([boat({ seats, crowd })], loadout);
        shift.moveTo(0);
        const expected = Math.min(seats, crowd);
        expect(watch(shift, 14_000)).toEqual({ setOff: expected, peak: expected });
        expect(shift.docks[0]!.ferry!.boarded).toBe(expected);
      }
    }
  });

  it('keeps every lane in use from the first boarding until the last seats are taken', () => {
    const shift = new Shift([boat({ seats: 9, crowd: 14 })], loadout);
    shift.moveTo(0);
    for (let t = 0; t < 10_000; t += FRAME) {
      shift.advance(FRAME);
      const { boarded } = shift.docks[0]!.ferry!;
      // One tick short would put a passenger back on the pier for a single frame.
      if (boarded > 0) expect(boardingWalkers(shift)).toHaveLength(Math.min(shift.lanes, 9 - boarded));
    }
    expect(shift.docks[0]!.ferry!.boarded).toBe(9);
  });

  it('sends nobody who cannot be aboard before the ferry leaves', () => {
    for (let leave = 1_000; leave <= 5_000; leave += 220) {
      const shift = new Shift([boat({ leave, seats: 12, crowd: 14 })], loadout);
      shift.moveTo(0);
      const { setOff } = watch(shift, 6_000);
      expect(shift.docks[0]!.departing!.boarded).toBe(setOff);
    }
  });

  it('clears the gangway when it moves and does not replay people already aboard', () => {
    const shift = new Shift([boat()], loadout);
    shift.moveTo(0);
    shift.advance(260 + shift.boardMs * 1.5);
    expect(shift.docks[0]!.ferry!.boarded).toBe(1);
    expect(boardingWalkers(shift).length).toBeGreaterThan(0);
    shift.lift();
    expect(boardingWalkers(shift)).toEqual([]);
    shift.moveTo(0);
    shift.advance(FRAME);
    expect(boardingWalkers(shift).every(({ seat }) => seat >= 1)).toBe(true);
    expect(watch(shift, 10_000).peak).toBe(4);
    expect(shift.docks[0]!.queue.triangle).toBe(4);
  });

  it('takes walkers from the dock that really gives up the passenger in a shared queue', () => {
    const shift = new Shift([
      boat({ dock: 0, seats: 9, crowd: 4 }), boat({ dock: 1, crowd: 1 }),
    ], loadout, WHARVES.express.sharedPools);
    shift.moveTo(1);
    watch(shift, 10_000, 1);
    expect(shift.docks.map(({ queue }) => queue.triangle)).toEqual([1, 0, 0]);
  });
});

it('never shows people walking up to the pier as boarding', () => {
  const shift = new Shift([boat({ at: 8_000 })], { gangway: 0, boarding: 3, shelter: 0 });
  shift.moveTo(0);
  for (let t = 0; t < 7_900; t += FRAME) {
    shift.advance(FRAME);
    expect(boardingWalkers(shift)).toEqual([]);
  }
});

it('keeps every ferry consistent through whole shifts with a restless gangway', () => {
  for (const wharf of ['market', 'express'] as const) {
    for (const boarding of LEVELS) {
      const shift = new Shift(TIMETABLES[wharf], { gangway: 3, boarding, shelter: 2 }, WHARVES[wharf].sharedPools);
      for (let t = 0; !shift.finished; t += FRAME) {
        if (t % 1_900 === 0) shift.moveTo((t / 1_900 * 7) % 3);
        shift.advance(FRAME);
        const walkers = boardingWalkers(shift);
        const connected = shift.connectedDock;
        if (connected === null) expect(walkers).toEqual([]);
        const ferry = connected === null ? null : shift.docks[connected]!.ferry;
        if (!ferry) expect(walkers).toEqual([]);
        else expect(ferry.boarded + walkers.length).toBeLessThanOrEqual(ferry.sailing.seats);
        shift.docks.forEach(({ queue }, dock) => {
          const leaving = walkers.filter(({ source }) => source === dock).length;
          expect(leaving).toBeLessThanOrEqual(ROUTES.reduce((sum, route) => sum + queue[route], 0));
        });
      }
    }
  }
});
