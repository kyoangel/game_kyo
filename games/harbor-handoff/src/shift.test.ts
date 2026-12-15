import { describe, expect, it } from 'vitest';
import {
  canFillFerry,
  describeChallenge,
  medalFor,
  ROUTES,
  RUN_MS,
  RUSH_MS,
  Shift,
  TIMETABLES,
  WHARVES,
  type Sailing,
  type Wharf,
} from './shift.ts';
import { BASE_LOADOUT, TUNING } from './tuning.ts';

const boat: Sailing = { dock: 0, route: 'triangle', at: 0, leave: 4000, seats: 2, crowd: 4 };

describe('harbor shift', () => {
  it('starts parked off-dock so an idle 100 s shift earns 0 on every wharf', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const config = WHARVES[wharf];
      const shift = new Shift(config.sailings, BASE_LOADOUT, config.sharedPools);
      expect(shift.connectedDock).toBeNull();
      expect(shift.position).toBe(TUNING.parkedPosition);
      shift.advance(RUN_MS);
      expect(shift.finished).toBe(true);
      expect(shift.connectedDock).toBeNull();
      expect(shift.delivered).toBe(0);
      expect(shift.score).toBe(0);
    }
  });

  it('boards a visible stream only while the gangway is snapped in place, and counts delivery at departure', () => {
    const shift = new Shift([boat], BASE_LOADOUT);
    expect(shift.docks[0]!.ferry?.sailing).toEqual(boat);
    shift.advance(600);
    expect(shift.docks[0]!.ferry?.boarded).toBe(0);
    shift.moveTo(0);
    expect(shift.advance(100)).toEqual([]);
    expect(shift.connectedDock).toBeNull();
    // Slides 0.5 docks (280 ms) then boards 1 person (boardMs)
    const firstBoardWindow = Math.ceil(TUNING.parkedPosition * TUNING.upgrades.gangway.values[0]) + TUNING.upgrades.boarding.values[0];
    expect(shift.advance(firstBoardWindow - 100)).toEqual([0]);
    expect(shift.docks[0]!.ferry?.boarded).toBe(1);
    expect(shift.docks[0]!.queue).toEqual({ triangle: 3, circle: 0, square: 0 });
    expect(shift.delivered).toBe(0);
    shift.advance(TUNING.upgrades.boarding.values[0] + 40);
    expect(shift.docks[0]!.ferry?.boarded).toBe(2);
    shift.advance(4000);
    expect(shift.docks[0]!.ferry).toBeNull();
    expect(shift.delivered).toBe(2);
  });

  it('scores full ferries once on departure and resets the feedback streak on a short departure', () => {
    const shift = new Shift([
      boat,
      { ...boat, at: 5000, leave: 8000 },
      { ...boat, at: 9000, leave: 10_000, seats: 4 },
    ], BASE_LOADOUT);
    shift.moveTo(0);
    shift.advance(3000);
    expect(shift.score).toBe(0);
    shift.advance(1000);
    expect(shift.score).toBe(2 + TUNING.fullBonus);
    expect(shift.fullStreak).toBe(1);
    shift.advance(4000);
    expect(shift.fullFerries).toBe(2);
    expect(shift.fullStreak).toBe(2);
    shift.advance(RUN_MS);
    expect(shift.delivered).toBe(5);
    expect(shift.score).toBe(5 + 2 * TUNING.fullBonus);
    expect(shift.fullStreak).toBe(2);
  });

  it('forecasts the next sailing both while docked and during the gap', () => {
    const next = { ...boat, at: 6000, leave: 9000 };
    const shift = new Shift([boat, next], BASE_LOADOUT);
    expect(shift.nextSailing(0)).toBe(next);
    expect(shift.nextSailing(1)).toBeUndefined();
    shift.advance(5000);
    expect(shift.docks[0]!.ferry).toBeNull();
    expect(shift.nextSailing(0)).toBe(next);
    shift.advance(1000);
    expect(shift.nextSailing(0)).toBeUndefined();
  });

  it('tests fill using enough crowd, slide time, and existing boarding progress', () => {
    const input = { timeLeft: 2060, seatsLeft: 2, crowd: 2, boardingMs: 0, slideMs: 560 };
    expect(canFillFerry(input)).toBe(true);
    expect(canFillFerry({ ...input, timeLeft: 2040 })).toBe(false);
    expect(canFillFerry({ ...input, crowd: 1 })).toBe(false);
    expect(canFillFerry({ ...input, slideMs: 0, timeLeft: 1320, boardingMs: 200 })).toBe(true);
  });

  it.each([false, true])('agrees with simulation at the last boarding tick (Faster gangway: %s)', (fast) => {
    const check = (leave: number) => {
      const shift = new Shift([{ ...boat, dock: 2, leave }], { ...BASE_LOADOUT, gangway: fast ? 2 : 0 });
      shift.moveTo(0);
      shift.advance(400);
      const expected = shift.fillAt(2)?.canFill;
      shift.moveTo(2);
      shift.advance(leave - shift.elapsed);
      expect(shift.fullFerries === 1).toBe(expected);
      return expected;
    };
    const boundary = 400 + 2 * (fast ? TUNING.upgrades.gangway.values[2] : TUNING.upgrades.gangway.values[0]) +
      2 * TUNING.upgrades.boarding.values[0] - TUNING.tickMs;
    expect(check(boundary)).toBe(true);
    expect(check(boundary - TUNING.tickMs)).toBe(false);
  });

  it('includes partial boarding and the shared queue in the live fill cue', () => {
    const shift = new Shift([
      { ...boat, dock: 1, seats: 1, crowd: 0, leave: 1020 },
      { ...boat, dock: 0, crowd: 1 },
    ], BASE_LOADOUT, WHARVES.express.sharedPools);
    expect(shift.fillAt(1)?.canFill).toBe(true);
    shift.moveTo(1);
    shift.advance(800);
    expect(shift.boardingProgress).toBeGreaterThan(0);
    expect(shift.fillAt(1)?.canFill).toBe(true);
    shift.lift();
    expect(shift.fillAt(1)?.canFill).toBe(false);
    shift.moveTo(1);
    shift.advance(220);
    expect(shift.delivered).toBe(0);
  });

  it('warns five seconds before the rush and starts it at 80 seconds', () => {
    const shift = new Shift([], BASE_LOADOUT);
    shift.advance(RUSH_MS - 5020);
    expect(shift.rushIn).toBeNull();
    shift.advance(20);
    expect(shift.rushIn).toBe(5);
    shift.advance(4980);
    expect(shift.rushIn).toBe(1);
    expect(shift.rush).toBe(false);
    shift.advance(20);
    expect(shift.rushIn).toBeNull();
    expect(shift.rush).toBe(true);
  });

  it('keeps a visible gap between sailings and gives the opening ferry room to board', () => {
    for (const timetable of Object.values(TIMETABLES)) {
      for (const dock of [0, 1, 2]) {
        const sailings = timetable.filter((sailing) => sailing.dock === dock);
        sailings.slice(1).forEach((sailing, i) => expect(sailing.at - sailings[i]!.leave).toBeGreaterThanOrEqual(1000));
      }
      const opening = timetable[0]!;
      const shift = new Shift(timetable, BASE_LOADOUT);
      shift.advance(6000);
      shift.moveTo(opening.dock);
      shift.advance(2000);
      expect(shift.docks[opening.dock]!.ferry?.boarded).toBeGreaterThan(0);
    }
  });

  it('keeps missed and mismatched passengers for a later matching ferry', () => {
    const shift = new Shift([
      { ...boat, leave: 400 },
      { ...boat, route: 'circle', at: 800, leave: 2600, crowd: 1 },
      { ...boat, at: 3000, leave: 6200, seats: 3, crowd: 0 },
    ], BASE_LOADOUT);
    shift.advance(500);
    expect(shift.delivered).toBe(0);
    expect(shift.docks[0]!.queue.triangle).toBe(4);
    shift.moveTo(0);
    shift.advance(2300);
    expect(shift.delivered).toBe(1);
    expect(shift.docks[0]!.queue.triangle).toBe(4);
    shift.advance(3600);
    expect(shift.delivered).toBe(4);
    expect(shift.docks[0]!.queue.triangle).toBe(1);
  });

  it('stops boarding immediately when lifting the gangway and cancels partial boarding', () => {
    const shift = new Shift([boat], BASE_LOADOUT);
    shift.moveTo(0);
    shift.advance(Math.ceil(TUNING.parkedPosition * TUNING.upgrades.gangway.values[0]) + 200);
    expect(shift.boardingProgress).toBeGreaterThan(0);
    shift.lift();
    shift.advance(400);
    expect(shift.connectedDock).toBeNull();
    expect(shift.boardingProgress).toBe(0);
    expect(shift.docks[0]!.ferry?.boarded).toBe(0);
  });

  it('connects substantially earlier with the slide upgrade across full dock hops', () => {
    const regular = new Shift([boat], BASE_LOADOUT);
    const fast = new Shift([boat], { ...BASE_LOADOUT, gangway: 2 });
    for (const shift of [regular, fast]) {
      shift.moveTo(0);
      shift.advance(1000);
      shift.moveTo(1);
    }
    regular.advance(TUNING.upgrades.gangway.values[2] + 40);
    fast.advance(TUNING.upgrades.gangway.values[2] + 40);
    expect(regular.connectedDock).toBeNull();
    expect(fast.connectedDock).toBe(1);
  });

  it('uses slower triage-paced boarding within 650-850 ms per passenger', () => {
    expect(TUNING.upgrades.boarding.values[0]).toBeGreaterThanOrEqual(650);
    expect(TUNING.upgrades.boarding.values[0]).toBeLessThanOrEqual(850);
  });

  it('runs each timetable for exactly 100 seconds, stages a first conflict by 18-25 s, and a three-dock rush', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const config = WHARVES[wharf];
      const shift = new Shift(config.sailings, BASE_LOADOUT, config.sharedPools);
      // Calm first 3 seconds: exactly 1 ferry docked
      shift.advance(2000);
      expect(shift.docks.filter((d) => d.ferry !== null).length).toBe(1);

      // First two-ferry conflict occurs by 18-25 s
      let sawConflictBy25s = false;
      while (shift.elapsed < 25_000) {
        shift.advance(500);
        if (shift.elapsed >= 18_000 && shift.docks.filter((d) => d.ferry !== null).length >= 2) {
          sawConflictBy25s = true;
        }
      }
      expect(sawConflictBy25s).toBe(true);

      // Three-dock rush at 85 s
      shift.advance(RUSH_MS + 5000 - shift.elapsed);
      expect(shift.rush).toBe(true);
      expect(shift.docks.every((dock) => dock.ferry !== null)).toBe(true);

      // Finishes cleanly at exactly 100 s
      shift.advance(RUN_MS);
      expect(shift.elapsed).toBe(RUN_MS);
      expect(shift.finished).toBe(true);
      expect(shift.docks.every((dock) => dock.ferry === null)).toBe(true);
    }
  });

  it('schedules mixed routes on shared docks so mismatched crowds visibly wait on both wharves', () => {
    for (const timetable of Object.values(TIMETABLES)) {
      const routesByDock = ROUTES.map(() => new Set<string>());
      for (const sailing of timetable) routesByDock[sailing.dock]!.add(sailing.route);
      expect(routesByDock.some((set) => set.size >= 2)).toBe(true);
    }
  });

  it('shares the triangle passenger pool across Docks 0 and 1 on Express Wharf', () => {
    const expressShift = new Shift(
      [
        { dock: 0, route: 'triangle', at: 0, leave: 5000, seats: 1, crowd: 3 },
        { dock: 1, route: 'triangle', at: 0, leave: 5000, seats: 4, crowd: 0 },
      ],
      BASE_LOADOUT,
      WHARVES.express.sharedPools,
    );
    expect(expressShift.availableCrowd(1, 'triangle')).toBe(3);
    expressShift.moveTo(1);
    expressShift.advance(4000);
    expect(expressShift.docks[1]!.ferry?.boarded).toBe(3);
    expect(expressShift.docks[0]!.queue.triangle).toBe(0);

    // Market Pier does NOT share queues across docks
    const marketShift = new Shift(
      [
        { dock: 0, route: 'triangle', at: 0, leave: 5000, seats: 1, crowd: 3 },
        { dock: 1, route: 'triangle', at: 0, leave: 5000, seats: 4, crowd: 0 },
      ],
      BASE_LOADOUT,
      WHARVES.market.sharedPools,
    );
    expect(marketShift.availableCrowd(1, 'triangle')).toBe(0);
    marketShift.moveTo(1);
    marketShift.advance(4000);
    expect(marketShift.docks[1]!.ferry?.boarded).toBe(0);
    expect(marketShift.docks[0]!.queue.triangle).toBe(3);
  });

  it('retargets mid-slide without boarding while in motion and preserves total TUNING slide time', () => {
    const sailings: Sailing[] = [
      { dock: 0, route: 'triangle', at: 0, leave: 8000, seats: 6, crowd: 6 },
      { dock: 1, route: 'circle', at: 0, leave: 8000, seats: 6, crowd: 6 },
      { dock: 2, route: 'square', at: 0, leave: 8000, seats: 6, crowd: 6 },
    ];
    const shift = new Shift(sailings, BASE_LOADOUT);
    // Snap to Dock 0 first
    shift.moveTo(0);
    shift.advance(Math.ceil(TUNING.parkedPosition * TUNING.upgrades.gangway.values[0]));
    expect(shift.connectedDock).toBe(0);
    expect(shift.sliding).toBe(false);

    // Send gangway across 2 docks to Dock 2 (total time = 2 * baseSlideMs = 1120 ms)
    shift.moveTo(2);
    expect(shift.sliding).toBe(true);
    expect(shift.targetDock).toBe(2);
    expect(shift.connectedDock).toBeNull();

    // Advance partway (~400 ms): passing near Dock 0.71, must NOT board at Dock 0, 1, or 2 while moving
    expect(shift.advance(400)).toEqual([]);
    expect(shift.connectedDock).toBeNull();
    expect(shift.sliding).toBe(true);
    expect(shift.docks.map((d) => d.ferry?.boarded)).toEqual([0, 0, 0]);
    expect(shift.visualPosition).toBeGreaterThan(0);
    expect(shift.visualPosition).toBeLessThan(2);

    // Retarget mid-slide to Dock 1
    shift.moveTo(1);
    expect(shift.targetDock).toBe(1);
    expect(shift.connectedDock).toBeNull();
    expect(shift.sliding).toBe(true);

    // Finish sliding to Dock 1 (remaining ~0.29 docks ≈ 160-180 ms)
    expect(shift.advance(200)).toEqual([]);
    expect(shift.connectedDock).toBe(1);
    expect(shift.sliding).toBe(false);
    expect(shift.visualPosition).toBe(1);

    // Boarding resumes only after docking
    expect(shift.advance(TUNING.upgrades.boarding.values[0])).toEqual([1]);
    expect(shift.docks[1]!.ferry?.boarded).toBe(1);

    // Verify exact total slide time for a full 1-dock hop matches TUNING.upgrades.gangway.values[0]
    shift.moveTo(2);
    shift.advance(TUNING.upgrades.gangway.values[0] - TUNING.tickMs);
    expect(shift.connectedDock).toBeNull();
    shift.advance(TUNING.tickMs);
    expect(shift.connectedDock).toBe(2);
  });

  it('cancels an active tap-slide immediately when a drag starts via lift()', () => {
    const shift = new Shift([boat], BASE_LOADOUT);
    shift.moveTo(2);
    shift.advance(200);
    expect(shift.sliding).toBe(true);
    const visualBeforeLift = shift.visualPosition;
    shift.lift();
    expect(shift.sliding).toBe(false);
    expect(shift.connectedDock).toBeNull();
    expect(shift.visualPosition).toBeCloseTo(visualBeforeLift, 6);
    shift.advance(400);
    expect(shift.position).toBeCloseTo(visualBeforeLift, 6);
    expect(shift.visualPosition).toBeCloseTo(visualBeforeLift, 6);
    expect(shift.connectedDock).toBeNull();
  });

  it('derives next-shift challenge preview numbers and special rules directly from timetable and TUNING', () => {
    const market = describeChallenge('market');
    expect(market.ferryCount).toBe(WHARVES.market.sailings.length);
    expect(market.rushLastSeconds).toBe(Math.round((TUNING.runMs - TUNING.rushMs) / 1000));
    expect(market.targets).toEqual(TUNING.targets.market);
    expect(market.fullBonus).toBe(TUNING.fullBonus);
    expect(market.totalSeats).toBe(WHARVES.market.sailings.reduce((sum, sailing) => sum + sailing.seats, 0));
    expect(market.rules.some((rule) => /mixed routes/i.test(rule))).toBe(true);

    const express = describeChallenge('express');
    expect(express.ferryCount).toBe(WHARVES.express.sailings.length);
    expect(express.targets).toEqual(TUNING.targets.express);
    expect(express.rules.some((rule) => /shared ▲ queue/i.test(rule))).toBe(true);
    expect(express.rules.some((rule) => /4-seat express/i.test(rule))).toBe(true);
    expect(express.rules.some((rule) => /mixed routes/i.test(rule))).toBe(true);

    // Changing input data changes derived output (proving nothing is hard-coded)
    const custom = describeChallenge('market', {
      config: {
        name: 'Test Pier',
        preview: '',
        sharedPools: [{ route: 'square', docks: [1, 2] }],
        sailings: [
          { dock: 1, route: 'square', at: 0, leave: 5000, seats: 3, crowd: 5 },
          { dock: 1, route: 'circle', at: 6000, leave: 10000, seats: 3, crowd: 5 },
        ],
      },
      targets: { bronze: 10, silver: 20, gold: 30 },
      rushMs: 45_000,
    });
    expect(custom.ferryCount).toBe(2);
    expect(custom.rushLastSeconds).toBe(Math.round((TUNING.runMs - 45_000) / 1000));
    expect(custom.targets).toEqual({ bronze: 10, silver: 20, gold: 30 });
    expect(custom.rules.some((rule) => /shared ■ queue/i.test(rule))).toBe(true);
    expect(custom.rules.some((rule) => /3-seat express/i.test(rule))).toBe(true);
    expect(custom.rules.some((rule) => /mixed routes/i.test(rule))).toBe(true);
  });
});

it('gives arriving routes priority without exceeding shelter capacity', () => {
  const shift = new Shift([
    { ...boat, crowd: 10 },
    { ...boat, route: 'square', at: 5000, leave: 9000, crowd: 5 },
  ], { gangway: 0, boarding: 0, shelter: 1 });
  shift.advance(5000);
  expect(shift.docks[0]!.queue).toEqual({ triangle: 5, circle: 0, square: 5 });
});

it.each([0, 1, 2, 3] as const)('fills the liner unlocked by shelter level %i', (shelter) => {
  for (const seats of [10, 12, 14]) {
    const shift = new Shift([{ ...boat, seats, crowd: seats, leave: 20_000 }], { gangway: 0, boarding: 0, shelter });
    expect(shift.fillAt(0)?.tooFew).toBe(seats > 8 + shelter * 2);
    shift.moveTo(0);
    shift.advance(20_000);
    expect(shift.fullFerries).toBe(Number(seats <= 8 + shelter * 2));
  }
});

it('preserves a streak through impossible ferries and resets it for a fillable miss', () => {
  const shift = new Shift([
    boat,
    { ...boat, dock: 1, at: 5000, leave: 9000, seats: 10, crowd: 10 },
    { ...boat, dock: 1, at: 10_000, leave: 11_000, seats: 8, crowd: 8 },
    { ...boat, dock: 2, at: 12_000, leave: 15_000 },
  ], BASE_LOADOUT);
  shift.moveTo(0);
  shift.advance(11_000);
  expect(shift.fullStreak).toBe(1);
  shift.advance(4000);
  expect(shift.fullStreak).toBe(0);
  expect(shift.bestStreak).toBe(1);
});

it.each([0, 1, 2, 3] as const)('boards one passenger per interval at boarding level %i', (boarding) => {
  const shift = new Shift([boat], { ...BASE_LOADOUT, boarding });
  shift.moveTo(0);
  const travelBeforeSnap = TUNING.upgrades.gangway.values[0] / 2 - TUNING.tickMs;
  shift.advance(travelBeforeSnap);
  for (let passenger = 1; passenger <= boat.seats; passenger++) {
    shift.advance(shift.boardMs - TUNING.tickMs);
    expect(shift.docks[0]!.ferry?.boarded).toBe(passenger - 1);
    shift.advance(TUNING.tickMs);
    expect(shift.docks[0]!.ferry?.boarded).toBe(passenger);
    expect(shift.docks[0]!.ferry?.lastBoardedAt).toBe(shift.elapsed);
  }
});

it('awards a shared-queue rescue the full bonus without extending the arrival-based streak', () => {
  const shift = new Shift([
    boat,
    { ...boat, at: 5000, leave: 9500, seats: 4, crowd: 0 },
    { ...boat, dock: 1, at: 5500, leave: 6300, seats: 4, crowd: 4 },
  ], BASE_LOADOUT, WHARVES.express.sharedPools);
  shift.moveTo(0);
  shift.advance(9500);
  expect(shift.fullFerries).toBe(2);
  expect(shift.fullStreak).toBe(1);
  expect(shift.score).toBe(6 + 2 * TUNING.fullBonus);
});
