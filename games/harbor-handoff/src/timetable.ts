import { ROUTES, WHARVES, type Route, type Sailing, type Wharf } from './shift.ts';
import { runBot } from './shiftBots.ts';
import { TUNING, type Level, type Loadout } from './tuning.ts';

type WaveType = 'opener' | 'pair' | 'liner' | 'relief';

export interface Timetable {
  seed: number;
  attempts: number;
  fallback: boolean;
  sailings: readonly Sailing[];
  waves: readonly { at: number; type: WaveType }[];
}

export function drawTimetable(wharf: Wharf, seed: number, loadout: Loadout) {
  // Mulberry32. Every attempt takes its own integer seed.
  let state = seed >>> 0;
  const random = (max: number) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296 * max | 0;
  };
  const board = TUNING.upgrades.boarding.values[loadout.boarding];
  const slide = TUNING.upgrades.gangway.values[loadout.gangway];
  const baseBoard = TUNING.upgrades.boarding.values[0];
  const baseSlide = TUNING.upgrades.gangway.values[0];
  const express = wharf === 'express';
  const sizeOrder = [10, 12, 14, 6 + random(3), 6 + random(3), 6 + random(3), 6 + random(3)];
  for (let i = sizeOrder.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [sizeOrder[i], sizeOrder[j]] = [sizeOrder[j]!, sizeOrder[i]!];
  }

  const charterSlots = [1 + random(3), 4 + random(3)];
  const waveStarts = [8500, 21_400, 34_200, 46_900, 59_400, 74_400, 84_100];
  const round = (ms: number) => Math.round(ms / TUNING.tickMs) * TUNING.tickMs;
  const jitter = () => (random(13) - 6) * 40;
  const sailings: Sailing[] = [];
  const waves: Timetable['waves'][number][] = [{ at: 0, type: 'opener' }];
  const dockFree = [0, 0, 0];
  const routeFor = (dock: number, seats: number): Route =>
    express && dock < 2 ? (seats === 4 ? 'triangle' : ROUTES[1 + random(2)]!) : ROUTES[random(3)]!;
  const add = (dock: number, at: number, leave: number, seats: number) => {
    sailings.push({ dock, at: round(at), leave: round(leave), seats, crowd: seats, route: routeFor(dock, seats) });
    dockFree[dock] = round(leave) + 1020;
  };

  const openerDock = express ? random(2) : 0;
  // Long enough to read the dock and still fill it: about three seconds of slack on the base loadout.
  add(openerDock, 0, 9000 + jitter(), express ? 4 : 6 + random(2));
  // The fastest crew can clear the opener and reach an extra short crossing
  // before the first pair. Its overlapping clock adds work as the harbor speeds up.
  if (2 * slide + 7 * board <= 4000) {
    const dock = express ? 1 - openerDock : 1 + random(2);
    add(dock, 4540, 7800 + jitter(), 4);
  }
  for (let slot = 0; slot < waveStarts.length; slot++) {
    const big = sizeOrder[slot]!;
    const liner = big > 8;
    const latestDeparture = Math.max(...sailings.map((sailing) => sailing.leave));
    const waveAt = Math.min(waveStarts[slot]! + jitter(), latestDeparture + 5400);
    const small = express ? 4 : 4 + random(2);
    const earlyLead = 460 + random(4) * 20;
    const options = [0, 1, 2].flatMap((bigDock) => [0, 1, 2]
      .filter((earlyDock) => earlyDock !== bigDock && (!express || earlyDock < 2))
      .map((earlyDock) => ({
        bigDock, earlyDock, at: Math.max(waveAt, dockFree[bigDock]!, dockFree[earlyDock]! - earlyLead),
      })));
    const earliest = Math.min(...options.map(({ at }) => at));
    const ready = options.filter(({ at }) => at <= earliest + 380);
    const { bigDock, earlyDock, at } = ready[random(ready.length)]!;
    const extraDock = 3 - bigDock - earlyDock;
    const smallWindow = small * (0.82 * board + 0.18 * baseBoard) + 1220 + 0.28 * baseSlide + 0.10 * slide + jitter();
    // The short ferry leaves first. There is still time to load the late boat
    // after crossing the pier, including the liner's full crowd with shelter.
    const transferWindow = (small + big) * (0.78 * board + 0.22 * baseBoard) + 1520 + 0.76 * baseSlide + 0.24 * slide
      + (liner ? 620 + 0.55 * slide : 0) + jitter();
    const leave = Math.min(TUNING.runMs, Math.max(at + transferWindow, slot === 5 ? TUNING.rushMs + 160 : 0));
    waves.push({ at: round(at), type: liner ? 'liner' : 'pair' });
    add(bigDock, at, leave, big);
    add(earlyDock, at + earlyLead, at + earlyLead + smallWindow, small);
    // A few readable charters complicate the departure order.
    if (charterSlots.includes(slot) && dockFree[extraDock]! <= at + 200) {
      add(extraDock, at + 200, at + 3500 + random(6) * 40, 10 + random(2));
    }
  }

  const reliefAt = 93_500 + jitter();
  const closing = [0, 1, 2].filter((dock) => dockFree[dock]! <= reliefAt);
  if (closing.length > 0) {
    const dock = closing.splice(random(closing.length), 1)[0]!;
    const extra = closing.length > 0 && random(2) === 0;
    const seats = extra ? 5 : 5 + random(2);
    waves.push({ at: round(reliefAt), type: extra ? 'pair' : 'relief' });
    add(dock, reliefAt, Math.min(TUNING.runMs, reliefAt + seats * board + 1700 + slide), seats);
    if (extra) add(closing[0]!, reliefAt + 240, reliefAt + 4 * board + 1000 + slide, 4);
  }

  sailings.sort((a, b) => a.at - b.at);
  return { sailings, waves };
}

export function validateStructure(wharf: Wharf, sailings: readonly Sailing[], loadout: Loadout): boolean {
  const board = TUNING.upgrades.boarding.values[loadout.boarding];
  const slide = TUNING.upgrades.gangway.values[loadout.gangway];
  const base = loadout.gangway === 0 && loadout.boarding === 0;
  if (sailings.length > (base ? 21 : 24) || (base && sailings.length < 15)) return false;
  const first = sailings[0];
  if (!first || first.at !== 0 || first.leave < 6000 || first.leave - first.at < first.seats * board + 2 * slide + 400 ||
      first.crowd < first.seats || sailings[1]?.at === 0) return false;
  const departures = [-1000, -1000, -1000];
  let lastDeparture = 0;
  let previous = 0;
  let liners = 0;
  let decoys = 0;
  let earlyDecoys = 0;
  let express = 0;
  let rush = 0;
  let pairs = 0;
  const routes = new Set<Route>();
  const busiest = [0, 0, 0];
  for (const sailing of sailings) {
    const { dock, at, leave, seats, crowd, route } = sailing;
    if (!Number.isInteger(dock) || dock < 0 || dock >= departures.length || !ROUTES.includes(route) ||
        !Number.isInteger(at) || !Number.isInteger(leave) || at < previous || at - departures[dock]! < 1000 ||
        leave <= at || leave > TUNING.runMs || at - lastDeparture > 6000 ||
        !Number.isInteger(seats) || seats <= 0 || !Number.isInteger(crowd) || crowd < 0) return false;
    if (sailings.some((small) => small.dock !== dock && small.at < leave && small.leave > at &&
      small.leave < leave && small.seats < seats && small.leave - small.at >= small.seats * board &&
      leave - at >= seats * board && small.seats <= 8 && small.crowd >= small.seats)) pairs++;
    if (seats > TUNING.upgrades.shelter.values[0] && leave - at >= seats * board) {
      if (![10, 12, 14].includes(seats) || crowd < seats) return false;
      liners++;
    }
    if (leave - at < seats * board) {
      if (leave - at < 3200) return false;
      decoys++;
      if (at < 30_000) earlyDecoys++;
    }
    if (seats === 4 && dock < 2 && route === 'triangle') express++;
    if (leave > TUNING.rushMs) rush++;
    routes.add(route);
    busiest[dock]!++;
    previous = at;
    departures[dock] = leave;
    lastDeparture = Math.max(lastDeparture, leave);
  }
  return TUNING.runMs - lastDeparture <= 6000 && liners >= 1 && liners <= 3 && decoys >= 1 && decoys <= 5 && decoys <= sailings.length / 4 && earlyDecoys <= 1 &&
    pairs >= 4 && rush >= 4 && rush * TUNING.rushMs > (sailings.length - rush) * (TUNING.runMs - TUNING.rushMs) &&
    routes.size === ROUTES.length && busiest.every(Boolean) &&
    (wharf !== 'express' || express >= 2);
}

export function validateTimetable(wharf: Wharf, sailings: readonly Sailing[], loadout: Loadout) {
  if (!validateStructure(wharf, sailings, loadout)) return { valid: false };
  return scoreTimetable(wharf, sailings, loadout);
}

function scoreTimetable(wharf: Wharf, sailings: readonly Sailing[], loadout: Loadout, rejectEarly = false) {
  const run = (bot: Parameters<typeof runBot>[1]) => runBot(wharf, bot, loadout, 400, sailings);
  const planner = run('planner');
  const band = TUNING.plannerBand[wharf];
  const center = band.base + band.gangway[loadout.gangway] + band.boarding[loadout.boarding] + band.shelter[loadout.shelter];
  const inBand = Math.abs(planner.score - center) <= band.radius;
  if (rejectEarly && !inBand) return { valid: false };

  const crowd = run('blind-crowd');
  const near = run('blind-near');
  const deliversMore = planner.delivered >= 1.15 * Math.max(crowd.delivered, near.delivered);
  if (rejectEarly && !deliversMore) return { valid: false };

  const soonest = run('soonest');
  return { valid: inBand && deliversMore && planner.score > soonest.score, planner, crowd, near, soonest };
}

/** The hand-made Market table, with its 15 s opener, teaches a player who has never boarded anyone. */
export function firstTimetable(): Timetable {
  return { seed: 0, attempts: 0, fallback: false, sailings: WHARVES.market.sailings, waves: [] };
}

export function generateTimetable(wharf: Wharf, seed: number, loadout: Loadout): Timetable {
  for (let attempts = 1; attempts <= TUNING.generatorAttempts; attempts++) {
    const { sailings, waves } = drawTimetable(wharf, (seed + Math.imul(attempts - 1, 0x9e3779b9)) >>> 0, loadout);
    // Validate every capacity so a shelter purchase never selects a different draw.
    // The large liners make levels 2 and 3 the most common early rejections.
    if (validateStructure(wharf, sailings, loadout) &&
        ([2, 3, 0, 1] as const).every((shelter: Level) => scoreTimetable(wharf, sailings, { ...loadout, shelter }, true).valid)) {
      return { seed, attempts, fallback: false, sailings, waves };
    }
  }
  return { seed, attempts: TUNING.generatorAttempts, fallback: true, sailings: WHARVES[wharf].sailings, waves: [] };
}
