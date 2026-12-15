import { describe, expect, it } from 'vitest';
import {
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
import { TUNING } from './tuning.ts';

const boat: Sailing = { dock: 0, route: 'triangle', at: 0, leave: 4000, seats: 2, crowd: 4 };

interface BotResult {
  delivered: number;
  totalSeats: number;
  rushMissedSeats: number;
  rushAbandonedFerries: number;
}

/**
 * Greedy triage bot: when the current dock has no fillable matching ferry (or none is connected),
 * picks the docked ferry with available matching crowd and earliest departure time (tie-breaking
 * by shorter travel distance) that has enough remaining time to board at least one passenger.
 */
function runGreedyBot(wharf: Wharf, fastSlide: boolean): BotResult {
  const config = WHARVES[wharf];
  const shift = new Shift(config.sailings, fastSlide, config.sharedPools);
  const slideMs = fastSlide ? TUNING.fastSlideMs : TUNING.baseSlideMs;
  const totalSeats = config.sailings.reduce((sum, s) => sum + s.seats, 0);
  const seenDepartures = new Set<Sailing>();
  let rushMissedSeats = 0;
  let rushAbandonedFerries = 0;

  const canServe = (dockIndex: number): boolean => {
    const dock = shift.docks[dockIndex]!;
    if (!dock.ferry || dock.ferry.boarded >= dock.ferry.sailing.seats) return false;
    return shift.availableCrowd(dockIndex, dock.ferry.sailing.route) > 0;
  };

  let chosenDock: number | null = null;
  while (!shift.finished) {
    if (chosenDock === null || !canServe(chosenDock)) {
      let bestDock: number | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (let i = 0; i < shift.docks.length; i++) {
        if (!canServe(i)) continue;
        const ferry = shift.docks[i]!.ferry!;
        const travel = Math.abs(i - shift.position) * slideMs;
        const remaining = ferry.sailing.leave - shift.elapsed;
        if (remaining < travel + TUNING.boardMs) continue;
        const score = ferry.sailing.leave + travel * 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestDock = i;
        }
      }
      if (bestDock !== null && bestDock !== chosenDock) {
        chosenDock = bestDock;
        shift.moveTo(bestDock);
      }
    }
    shift.advance(TUNING.tickMs);
    for (const dock of shift.docks) {
      const dep = dock.departing;
      if (dep && !seenDepartures.has(dep.sailing)) {
        seenDepartures.add(dep.sailing);
        if (dep.sailing.leave > RUSH_MS) {
          const missed = dep.sailing.seats - dep.boarded;
          rushMissedSeats += missed;
          if (dep.boarded === 0) rushAbandonedFerries++;
        }
      }
    }
  }

  return { delivered: shift.delivered, totalSeats, rushMissedSeats, rushAbandonedFerries };
}

describe('harbor shift', () => {
  it('starts parked off-dock so an idle 100 s shift earns 0 on every wharf', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const config = WHARVES[wharf];
      const shift = new Shift(config.sailings, false, config.sharedPools);
      expect(shift.connectedDock).toBeNull();
      expect(shift.position).toBe(TUNING.parkedPosition);
      shift.advance(RUN_MS);
      expect(shift.finished).toBe(true);
      expect(shift.connectedDock).toBeNull();
      expect(shift.delivered).toBe(0);
    }
  });

  it('boards a visible stream only while the gangway is snapped in place, and counts delivery at departure', () => {
    const shift = new Shift([boat], false);
    expect(shift.docks[0]!.ferry?.sailing).toEqual(boat);
    shift.advance(600);
    expect(shift.docks[0]!.ferry?.boarded).toBe(0);
    shift.moveTo(0);
    expect(shift.advance(100)).toEqual([]);
    expect(shift.connectedDock).toBeNull();
    // Slides 0.5 docks (280 ms) then boards 1 person (boardMs)
    const firstBoardWindow = Math.ceil(TUNING.parkedPosition * TUNING.baseSlideMs) + TUNING.boardMs;
    expect(shift.advance(firstBoardWindow - 100)).toEqual([0]);
    expect(shift.docks[0]!.ferry?.boarded).toBe(1);
    expect(shift.docks[0]!.queue).toEqual({ triangle: 3, circle: 0, square: 0 });
    expect(shift.delivered).toBe(0);
    shift.advance(TUNING.boardMs + 40);
    expect(shift.docks[0]!.ferry?.boarded).toBe(2);
    shift.advance(4000);
    expect(shift.docks[0]!.ferry).toBeNull();
    expect(shift.delivered).toBe(2);
  });

  it('keeps missed and mismatched passengers for a later matching ferry', () => {
    const shift = new Shift([
      { ...boat, leave: 400 },
      { ...boat, route: 'circle', at: 800, leave: 2600, crowd: 1 },
      { ...boat, at: 3000, leave: 6200, seats: 3, crowd: 0 },
    ], false);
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
    const shift = new Shift([boat], false);
    shift.moveTo(0);
    shift.advance(Math.ceil(TUNING.parkedPosition * TUNING.baseSlideMs) + 200);
    expect(shift.boardingProgress).toBeGreaterThan(0);
    shift.lift();
    shift.advance(400);
    expect(shift.connectedDock).toBeNull();
    expect(shift.boardingProgress).toBe(0);
    expect(shift.docks[0]!.ferry?.boarded).toBe(0);
  });

  it('connects substantially earlier with the slide upgrade across full dock hops', () => {
    const regular = new Shift([boat], false);
    const fast = new Shift([boat], true);
    for (const shift of [regular, fast]) {
      shift.moveTo(0);
      shift.advance(1000);
      shift.moveTo(1);
    }
    regular.advance(TUNING.fastSlideMs + 40);
    fast.advance(TUNING.fastSlideMs + 40);
    expect(regular.connectedDock).toBeNull();
    expect(fast.connectedDock).toBe(1);
  });

  it('uses slower triage-paced boarding within 650-850 ms per passenger', () => {
    expect(TUNING.boardMs).toBeGreaterThanOrEqual(650);
    expect(TUNING.boardMs).toBeLessThanOrEqual(850);
  });

  it('runs each timetable for exactly 100 seconds, stages a first conflict by 18-25 s, and a three-dock rush', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const config = WHARVES[wharf];
      const shift = new Shift(config.sailings, false, config.sharedPools);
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
      false,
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
      false,
      WHARVES.market.sharedPools,
    );
    expect(marketShift.availableCrowd(1, 'triangle')).toBe(0);
    marketShift.moveTo(1);
    marketShift.advance(4000);
    expect(marketShift.docks[1]!.ferry?.boarded).toBe(0);
    expect(marketShift.docks[0]!.queue.triangle).toBe(3);
  });

  it('prevents an optimal-ish greedy bot from filling all seats and forces abandoning a ferry in Departure Rush', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const base = runGreedyBot(wharf, false);
      const fast = runGreedyBot(wharf, true);
      expect(base.delivered).toBeGreaterThan(35);
      expect(base.delivered).toBeLessThan(base.totalSeats);
      expect(fast.delivered).toBeLessThan(fast.totalSeats);
      expect(fast.delivered).toBeGreaterThan(base.delivered);
      expect(base.delivered).toBeLessThan(TUNING.fastSlideCost + TUNING.expressWharfCost);
      expect(base.rushMissedSeats).toBeGreaterThan(0);
      expect(base.rushAbandonedFerries).toBeGreaterThanOrEqual(1);
      expect(fast.rushAbandonedFerries).toBeGreaterThanOrEqual(1);
    }
  });

  it('retargets mid-slide without boarding while in motion and preserves total TUNING slide time', () => {
    const sailings: Sailing[] = [
      { dock: 0, route: 'triangle', at: 0, leave: 8000, seats: 6, crowd: 6 },
      { dock: 1, route: 'circle', at: 0, leave: 8000, seats: 6, crowd: 6 },
      { dock: 2, route: 'square', at: 0, leave: 8000, seats: 6, crowd: 6 },
    ];
    const shift = new Shift(sailings, false);
    // Snap to Dock 0 first
    shift.moveTo(0);
    shift.advance(Math.ceil(TUNING.parkedPosition * TUNING.baseSlideMs));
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
    expect(shift.advance(TUNING.boardMs)).toEqual([1]);
    expect(shift.docks[1]!.ferry?.boarded).toBe(1);

    // Verify exact total slide time for a full 1-dock hop matches TUNING.baseSlideMs
    shift.moveTo(2);
    shift.advance(TUNING.baseSlideMs - TUNING.tickMs);
    expect(shift.connectedDock).toBeNull();
    shift.advance(TUNING.tickMs);
    expect(shift.connectedDock).toBe(2);
  });

  it('cancels an active tap-slide immediately when a drag starts via lift()', () => {
    const shift = new Shift([boat], false);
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

  it('tunes bronze/silver/gold medal thresholds with the greedy bot (bronze easy, gold hard without Faster gangway)', () => {
    for (const wharf of Object.keys(WHARVES) as Wharf[]) {
      const targets = TUNING.targets[wharf];
      const base = runGreedyBot(wharf, false);
      const fast = runGreedyBot(wharf, true);

      expect(targets.bronze).toBeLessThan(targets.silver);
      expect(targets.silver).toBeLessThan(targets.gold);
      // Bronze is easy (<= 65% of base greedy bot)
      expect(targets.bronze).toBeLessThanOrEqual(Math.round(base.delivered * 0.65));
      // Gold is hard without Faster gangway (base greedy earns silver, fast greedy earns gold)
      expect(medalFor(0, targets)).toBe('none');
      expect(medalFor(targets.bronze - 1, targets)).toBe('none');
      expect(medalFor(targets.bronze, targets)).toBe('bronze');
      expect(medalFor(targets.silver, targets)).toBe('silver');
      expect(medalFor(base.delivered, targets)).toBe('silver');
      expect(medalFor(fast.delivered, targets)).toBe('gold');
    }
  });

  it('derives next-shift challenge preview numbers and special rules directly from timetable and TUNING', () => {
    const market = describeChallenge('market');
    expect(market.ferryCount).toBe(WHARVES.market.sailings.length);
    expect(market.rushLastSeconds).toBe(Math.round((TUNING.runMs - TUNING.rushMs) / 1000));
    expect(market.targets).toEqual(TUNING.targets.market);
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
