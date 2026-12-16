import { TUNING, type Loadout, type MedalTargets } from './tuning.ts';

export const RUN_MS = TUNING.runMs;
export const RUSH_MS = TUNING.rushMs;

export const ROUTES = ['triangle', 'circle', 'square'] as const;
export type Route = typeof ROUTES[number];
export const ROUTE_SYMBOLS: Record<Route, string> = {
  triangle: '▲',
  circle: '●',
  square: '■',
};

export const MEDALS = ['none', 'bronze', 'silver', 'gold', 'platinum'] as const;
export type Medal = typeof MEDALS[number];

export function medalFor(score: number, targets: MedalTargets): Medal {
  if (targets.platinum !== undefined && score >= targets.platinum) return 'platinum';
  if (score >= targets.gold) return 'gold';
  if (score >= targets.silver) return 'silver';
  if (score >= targets.bronze) return 'bronze';
  return 'none';
}

export interface Sailing {
  dock: number;
  route: Route;
  at: number;
  leave: number;
  seats: number;
  crowd: number;
}

export function joinQueue(queue: Readonly<Dock['queue']>, { route, crowd }: Sailing, capacity: number): Dock['queue'] {
  const joined = { ...queue };
  joined[route] = Math.min(capacity, joined[route] + crowd);
  let remaining = capacity - joined[route];
  for (const other of ROUTES) {
    if (other === route) continue;
    joined[other] = Math.min(remaining, joined[other]);
    remaining -= joined[other];
  }
  return joined;
}

export interface Ferry {
  sailing: Sailing;
  boarded: number;
  fillableOnArrival: boolean;
  lastBoardedAt?: number;
}

export interface Departure extends Ferry {
  at: number;
  fullStreak: number;
}

export interface Dock {
  queue: Record<Route, number>;
  ferry: Ferry | null;
  departing: Departure | null;
}

export interface SharedPool {
  route: Route;
  docks: readonly number[];
}

export interface WharfConfig {
  name: string;
  preview: string;
  sailings: readonly Sailing[];
  sharedPools: readonly SharedPool[];
}

function sailing(dock: number, at: number, leave: number, seats: number, crowd: number, route = ROUTES[dock]!): Sailing {
  return { dock, at: Math.round(at * 1000), leave: Math.round(leave * 1000), seats, crowd, route };
}

export const WHARVES = {
  market: {
    name: 'Market Pier',
    preview: 'Three routes and mixed docks. Choose which ferries to save.',
    sharedPools: [],
    sailings: [
      sailing(0, 0, 15, 7, 9),
      sailing(1, 8, 18, 8, 10),
      // The early-departing charter has time for a few passengers, while Dock 3 can fill.
      sailing(0, 20, 23.4, 12, 12),
      sailing(2, 20.24, 28.4, 8, 9),
      // Load the short ferry first to leave enough time for the larger one.
      sailing(0, 30, 35.8, 5, 6, 'circle'),
      sailing(2, 30, 42.4, 8, 9, 'circle'),
      sailing(1, 43, 46.4, 12, 12, 'square'),
      sailing(2, 43.6, 51.64, 9, 10, 'triangle'),
      sailing(0, 53, 58.8, 5, 6, 'circle'),
      sailing(2, 53, 65.4, 8, 9, 'triangle'),
      sailing(2, 66.4, 69.6, 12, 12),
      sailing(0, 66.64, 75.08, 9, 10, 'square'),
      // Three departures compete for the gangway at the start of the rush.
      sailing(0, 79.8, 88.48, 9, 10),
      sailing(1, 80, 85.2, 12, 12, 'square'),
      sailing(2, 84, 86, 6, 7),
      sailing(0, 89.6, 100, 6, 7),
      sailing(2, 90, 95.8, 5, 6, 'circle'),
    ],
  },
  express: {
    name: 'Express Wharf',
    preview: 'Shared triangle queue across Docks 1–2. Catch the 4-seat express.',
    sharedPools: [{ route: 'triangle', docks: [0, 1] }],
    sailings: [
      sailing(1, 0, 12, 4, 7, 'triangle'),
      sailing(0, 6, 18, 9, 8),
      // Ignore the early mainline departure to fill the square ferry.
      sailing(0, 19.5, 23.8, 12, 12),
      sailing(2, 20.24, 28.3, 9, 10),
      sailing(1, 30, 35, 4, 4, 'triangle'),
      sailing(2, 30, 41.8, 9, 10, 'circle'),
      sailing(1, 42.9, 46.3, 4, 4, 'triangle'),
      sailing(0, 43.44, 51.6, 9, 10, 'circle'),
      // The express can fill from the shared triangle queue before mainline leaves.
      sailing(1, 53, 58, 4, 4, 'triangle'),
      sailing(0, 53, 65.2, 9, 9),
      sailing(2, 66, 74.6, 9, 10),
      sailing(0, 66.2, 71.4, 12, 12, 'circle'),
      sailing(0, 80, 85.6, 12, 12),
      sailing(2, 80.24, 88.64, 9, 10, 'circle'),
      sailing(1, 82, 85.2, 4, 4, 'triangle'),
      sailing(1, 90, 95, 4, 4, 'triangle'),
      sailing(2, 90, 100, 7, 8),
    ],
  },
} satisfies Record<string, WharfConfig>;

export type Wharf = keyof typeof WHARVES;
export const TIMETABLES: Record<Wharf, readonly Sailing[]> = {
  market: WHARVES.market.sailings,
  express: WHARVES.express.sailings,
};
export const WHARF_NAMES: Record<Wharf, string> = {
  market: WHARVES.market.name,
  express: WHARVES.express.name,
};
export const WHARF_PREVIEWS: Record<Wharf, string> = {
  market: WHARVES.market.preview,
  express: WHARVES.express.preview,
};

export interface ChallengePreview {
  wharf: Wharf;
  name: string;
  targets: MedalTargets;
  ferryCount: number;
  totalSeats: number;
  fullBonus: number;
  durationSeconds: number;
  /** Length of the closing rush; the HUD clock counts down, so this is the clock value it starts at. */
  rushLastSeconds: number;
  rushFerryCount: number;
  rules: string[];
}

export interface ChallengeOverrides {
  config?: WharfConfig;
  targets?: MedalTargets;
  runMs?: number;
  rushMs?: number;
}

export function describeChallenge(wharf: Wharf, overrides: ChallengeOverrides = {}): ChallengePreview {
  const config = overrides.config ?? WHARVES[wharf];
  const targets = overrides.targets ?? TUNING.targets[wharf];
  const runMs = overrides.runMs ?? TUNING.runMs;
  const rushMs = overrides.rushMs ?? TUNING.rushMs;
  const sailings = config.sailings;
  const ferryCount = sailings.length;
  const totalSeats = sailings.reduce((sum, s) => sum + s.seats, 0);
  const rushFerryCount = sailings.filter((s) => s.leave > rushMs).length;

  const rules: string[] = [];
  for (const pool of config.sharedPools) {
    const docks = pool.docks.map((d) => d + 1).join('–');
    rules.push(`Shared ${ROUTE_SYMBOLS[pool.route]} queue (Docks ${docks})`);
  }

  const quickSailings = sailings.filter((s) => s.seats <= 4);
  if (quickSailings.length > 0) {
    const seats = Math.max(...quickSailings.map((s) => s.seats));
    const kind = config.sharedPools.length > 0 ? 'express ferries' : 'ferries';
    rules.push(`${seats}-seat ${kind} (${quickSailings.length} rapid)`);
  }

  const routesByDock = ROUTES.map(() => new Set<Route>());
  for (const s of sailings) routesByDock[s.dock]?.add(s.route);
  const mixedDocks = routesByDock.filter((set) => set.size >= 2).length;
  if (mixedDocks > 0) {
    rules.push(`Mixed routes on ${mixedDocks} ${mixedDocks === 1 ? 'dock' : 'docks'}`);
  }

  return {
    wharf,
    name: config.name,
    targets,
    ferryCount,
    totalSeats,
    fullBonus: TUNING.fullBonus,
    durationSeconds: Math.round(runMs / 1000),
    rushLastSeconds: Math.round((runMs - rushMs) / 1000),
    rushFerryCount,
    rules,
  };
}

interface FillInput {
  timeLeft: number;
  seatsLeft: number;
  crowd: number;
  boardingMs: number;
  slideMs: number;
  personMs?: number;
}

function boardingTicks(ms: number): number {
  return Math.ceil(ms / TUNING.tickMs - 1e-9);
}

function seatsBoardable({ timeLeft, seatsLeft, crowd, boardingMs, slideMs, personMs = TUNING.upgrades.boarding.values[0] }: FillInput): number {
  // The simulation starts boarding on the same tick that the gangway snaps in.
  const travel = Math.max(0, boardingTicks(slideMs) - 1) * TUNING.tickMs;
  const time = Math.max(0, timeLeft - travel + boardingMs);
  return Math.min(seatsLeft, crowd, Math.floor(time / personMs));
}

export function canFillFerry(input: FillInput): boolean {
  return seatsBoardable(input) >= input.seatsLeft;
}

function easeInOutQuad(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

export class Shift {
  readonly docks: Dock[] = ROUTES.map(() => ({
    queue: { triangle: 0, circle: 0, square: 0 },
    ferry: null,
    departing: null,
  }));
  elapsed = 0;
  delivered = 0;
  fullFerries = 0;
  fullStreak = 0;
  bestStreak = 0;
  position: number = TUNING.parkedPosition;
  private target: number = TUNING.parkedPosition;
  private slideOrigin: number = TUNING.parkedPosition;
  private visualOrigin: number = TUNING.parkedPosition;
  private engaged = false;
  private dragging = false;
  private progress = 0;
  private remainder = 0;
  private next = 0;

  readonly sailings: readonly Sailing[];
  readonly slideMs: number;
  readonly boardMs: number;
  readonly capacity: number;
  readonly lanes: number;
  readonly sharedPools: readonly SharedPool[];

  constructor(sailings: readonly Sailing[], loadout: Loadout, sharedPools: readonly SharedPool[] = []) {
    this.sailings = sailings;
    this.slideMs = TUNING.upgrades.gangway.values[loadout.gangway];
    this.boardMs = TUNING.upgrades.boarding.values[loadout.boarding];
    this.capacity = TUNING.upgrades.shelter.values[loadout.shelter];
    this.lanes = TUNING.upgrades.boarding.lanes[loadout.boarding];
    this.sharedPools = sharedPools;
    this.arrive();
  }

  get score(): number { return this.delivered + TUNING.fullBonus * this.fullFerries; }
  get parked(): boolean { return !this.engaged; }
  get rushIn(): number | null {
    const remaining = RUSH_MS - this.elapsed;
    return remaining > 0 && remaining <= TUNING.rushWarningMs ? Math.ceil(remaining / 1000) : null;
  }

  get rush(): boolean { return this.elapsed >= RUSH_MS; }
  get finished(): boolean { return this.elapsed >= RUN_MS; }
  get boardingProgress(): number { return this.progress / this.boardMs; }
  get sliding(): boolean { return this.engaged && !this.dragging && this.position !== this.target; }

  get targetDock(): number | null {
    if (!this.engaged || this.dragging || !Number.isInteger(this.target)) return null;
    return this.target;
  }

  get slideDirection(): -1 | 0 | 1 {
    if (!this.sliding) return 0;
    return this.target > this.position ? 1 : -1;
  }

  get visualPosition(): number {
    if (!this.sliding) return this.position;
    const span = this.target - this.slideOrigin;
    if (Math.abs(span) < 1e-6) return this.position;
    const t = (this.position - this.slideOrigin) / span;
    return this.visualOrigin + (this.target - this.visualOrigin) * easeInOutQuad(t);
  }

  get slideSpeed(): number {
    if (!this.sliding) return 0;
    const span = this.target - this.slideOrigin;
    if (Math.abs(span) < 1e-6) return 0;
    const t = Math.max(0, Math.min(1, (this.position - this.slideOrigin) / span));
    // Derivative of easeInOutQuad normalized to [0, 1] peaking at mid-slide (t = 0.5)
    return 1 - Math.abs(2 * t - 1);
  }

  get connectedDock(): number | null {
    if (!this.engaged || this.dragging || this.position !== this.target || !Number.isInteger(this.target)) {
      return null;
    }
    return this.target;
  }

  nextSailing(dock: number): Sailing | undefined {
    return this.sailings.find((sailing) => sailing.dock === dock && sailing.at > this.elapsed);
  }

  get nextEventMs(): number {
    let next = Math.min(RUN_MS, this.sailings[this.next]?.at ?? RUN_MS);
    for (const dock of this.docks) {
      if (dock.ferry) next = Math.min(next, dock.ferry.sailing.leave);
    }
    return next - this.elapsed;
  }

  get nextBoardingMs(): number {
    const connected = this.connectedDock;
    if (connected === null) return Infinity;
    const ferry = this.docks[connected]!.ferry;
    if (!ferry || ferry.boarded >= ferry.sailing.seats || !this.availableCrowd(connected, ferry.sailing.route)) return Infinity;
    return this.boardMs - this.progress;
  }

  fillAt(dock: number): { canFill: boolean; canBoard: boolean; tooFew: boolean; nextChangeMs: number } | null {
    const ferry = this.docks[dock]?.ferry;
    if (!ferry || ferry.boarded >= ferry.sailing.seats) return null;
    const seats = ferry.sailing.seats - ferry.boarded;
    const crowd = this.availableCrowd(dock, ferry.sailing.route);
    const connected = this.connectedDock === dock;
    const time = boardingTicks(ferry.sailing.leave - this.elapsed) * TUNING.tickMs
      - Math.max(0, boardingTicks(Math.abs(dock - this.position) * this.slideMs) - 1) * TUNING.tickMs
      + (connected ? this.progress : 0);
    const canFill = crowd >= seats && time >= seats * this.boardMs;
    const canBoard = crowd > 0 && time >= this.boardMs;
    // For a stationary gangway, a remote ferry changes rank when one of these thresholds expires.
    const nextChangeMs = connected || !canBoard ? Infinity
      : time - (canFill ? seats : 1) * this.boardMs + TUNING.tickMs;
    // Time outranks crowd: a bigger shelter could not have saved a ferry that is leaving anyway.
    return { canFill, canBoard, tooFew: crowd < seats && time >= seats * this.boardMs, nextChangeMs };
  }

  availableCrowd(dockIndex: number, route: Route): number {
    const pool = this.sharedPools.find((entry) => entry.route === route && entry.docks.includes(dockIndex));
    if (!pool) return this.docks[dockIndex]?.queue[route] ?? 0;
    return pool.docks.reduce((sum, idx) => sum + (this.docks[idx]?.queue[route] ?? 0), 0);
  }

  boardingSourceDock(): number | null {
    const connected = this.connectedDock;
    if (connected === null || this.progress <= 0) return null;
    const ferry = this.docks[connected]?.ferry;
    if (!ferry) return null;
    return this.sourceDockFor(connected, ferry.sailing.route);
  }

  lift(): void {
    const currentVisual = this.visualPosition;
    this.dragging = true;
    this.progress = 0;
    this.position = currentVisual;
    this.target = currentVisual;
    this.slideOrigin = currentVisual;
    this.visualOrigin = currentVisual;
  }

  dragTo(position: number): void {
    this.target = Math.max(0, Math.min(2, position));
  }

  moveTo(dock: number): void {
    const clamped = Math.max(0, Math.min(2, Math.round(dock)));
    const changingTarget = this.target !== clamped || this.dragging || !this.engaged;
    const currentVisual = this.visualPosition;
    if (changingTarget) {
      this.progress = 0;
      this.slideOrigin = this.position;
      this.visualOrigin = currentVisual;
    }
    this.engaged = true;
    this.dragging = false;
    this.target = clamped;
  }

  cancelDrag(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.progress = 0;
    this.slideOrigin = this.position;
    this.visualOrigin = this.position;
    if (!this.engaged) {
      this.target = TUNING.parkedPosition;
      return;
    }
    this.target = Math.max(0, Math.min(2, Math.round(this.position)));
  }

  advance(ms: number, boarded: number[] = []): number[] {
    this.remainder += ms;
    while (!this.finished && this.remainder >= TUNING.tickMs) {
      const moving = this.target !== this.position;
      const eventTick = boardingTicks(this.nextEventMs);
      const ticks = moving ? 1 : Math.min(Math.floor(this.remainder / TUNING.tickMs), eventTick);
      const step = ticks * TUNING.tickMs;
      this.remainder -= step;
      this.elapsed += step;
      if (moving) this.updateGangway(boarded);
      else this.boardFor(step, boarded);
      if (ticks < eventTick) continue;
      for (const dock of this.docks) {
        const ferry = dock.ferry;
        if (!ferry || ferry.sailing.leave > this.elapsed) continue;
        const full = ferry.boarded === ferry.sailing.seats;
        this.delivered += ferry.boarded;
        this.fullFerries += Number(full);
        if (ferry.fillableOnArrival) this.fullStreak = full ? this.fullStreak + 1 : 0;
        this.bestStreak = Math.max(this.bestStreak, this.fullStreak);
        dock.departing = { ...ferry, at: this.elapsed, fullStreak: this.fullStreak };
        dock.ferry = null;
        if (this.connectedDock === ferry.sailing.dock) this.progress = 0;
      }
      this.arrive();
    }
    return boarded;
  }

  private sourceDockFor(dockIndex: number, route: Route): number | null {
    if ((this.docks[dockIndex]?.queue[route] ?? 0) > 0) return dockIndex;
    const pool = this.sharedPools.find((entry) => entry.route === route && entry.docks.includes(dockIndex));
    if (!pool) return null;
    for (const idx of pool.docks) {
      if ((this.docks[idx]?.queue[route] ?? 0) > 0) return idx;
    }
    return null;
  }

  private updateGangway(boarded: number[]): void {
    const distance = this.target - this.position;
    const step = TUNING.tickMs / this.slideMs;
    this.position = Math.abs(distance) <= step + 1e-9 ? this.target : this.position + Math.sign(distance) * step;
    this.boardFor(TUNING.tickMs, boarded);
  }

  private boardFor(ms: number, boarded: number[]): void {
    const connected = this.connectedDock;
    const dock = connected === null ? undefined : this.docks[connected];
    const ferry = dock?.ferry;
    const route = ferry?.sailing.route;
    if (!dock || !ferry || !route || connected === null || ferry.boarded >= ferry.sailing.seats) {
      this.progress = 0;
      return;
    }
    this.progress += ms;
    while (ferry.boarded < ferry.sailing.seats) {
      const source = this.sourceDockFor(connected, route);
      if (source === null) break;
      if (this.progress < this.boardMs) return;
      this.docks[source]!.queue[route]--;
      ferry.boarded++;
      this.progress -= this.boardMs;
      ferry.lastBoardedAt = this.elapsed - this.progress;
      boarded.push(connected);
    }
    this.progress = 0;
  }

  private arrive(): void {
    const firstArrival = this.next;
    for (let sailing = this.sailings[this.next]; sailing && sailing.at <= this.elapsed; sailing = this.sailings[this.next]) {
      const dock = this.docks[sailing.dock]!;
      dock.ferry = { sailing, boarded: 0, fillableOnArrival: false };
      Object.assign(dock.queue, joinQueue(dock.queue, sailing, this.capacity));
      this.next++;
    }
    for (let i = firstArrival; i < this.next; i++) {
      const sailing = this.sailings[i]!;
      const ferry = this.docks[sailing.dock]!.ferry!;
      ferry.fillableOnArrival = canFillFerry({
        timeLeft: boardingTicks(sailing.leave - this.elapsed) * TUNING.tickMs,
        seatsLeft: sailing.seats,
        crowd: this.availableCrowd(sailing.dock, sailing.route),
        boardingMs: 0,
        slideMs: 0,
        personMs: this.boardMs,
      });
    }
  }
}
