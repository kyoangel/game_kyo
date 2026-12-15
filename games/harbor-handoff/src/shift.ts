import { TUNING, type MedalTargets } from './tuning.ts';

export const RUN_MS = TUNING.runMs;
export const RUSH_MS = TUNING.rushMs;

export const ROUTES = ['triangle', 'circle', 'square'] as const;
export type Route = typeof ROUTES[number];
export const ROUTE_SYMBOLS: Record<Route, string> = {
  triangle: '▲',
  circle: '●',
  square: '■',
};

export type Medal = 'none' | 'bronze' | 'silver' | 'gold';

export function medalFor(delivered: number, targets: MedalTargets): Medal {
  if (delivered >= targets.gold) return 'gold';
  if (delivered >= targets.silver) return 'silver';
  if (delivered >= targets.bronze) return 'bronze';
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

export interface Ferry {
  sailing: Sailing;
  boarded: number;
}

export interface Dock {
  queue: Record<Route, number>;
  ferry: Ferry | null;
  departing: Ferry | null;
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
  return { dock, at: at * 1000, leave: leave * 1000, seats, crowd, route };
}

export const WHARVES = {
  market: {
    name: 'Market Pier',
    preview: 'Three routes and mixed docks. Choose which ferries to save.',
    sharedPools: [],
    sailings: [
      // Opening solo ferry for calm 3 s onboarding, then tight ramp to first conflict at 18-25 s
      sailing(0, 0, 15, 7, 9),
      sailing(1, 7, 21, 9, 11),
      // First two-ferry conflict (18-30 s): Dock 03 + Dock 01 overlap, impossible to fill both
      sailing(2, 18, 28, 9, 11),
      sailing(0, 20, 30, 9, 9),
      // Mid-shift mixed routes on shared docks so mismatched crowds visibly wait
      sailing(0, 32, 43, 8, 9, 'circle'),
      sailing(1, 34, 44, 9, 10, 'square'),
      sailing(2, 45, 56, 9, 10, 'triangle'),
      sailing(0, 46, 55, 9, 5, 'triangle'),
      // Pre-rush mixed-route overlap
      sailing(1, 58, 68, 9, 9, 'circle'),
      sailing(2, 60, 69, 8, 7, 'square'),
      sailing(0, 69, 79, 8, 9, 'square'),
      sailing(1, 70, 79, 8, 9, 'triangle'),
      // Departure Rush (80-100 s): 3 simultaneous short-stay ferries force abandoning at least one
      sailing(0, 80, 88, 9, 10, 'triangle'),
      sailing(1, 81, 89, 10, 12, 'circle'),
      sailing(2, 82, 88, 9, 11, 'square'),
      sailing(0, 91, 100, 8, 9, 'circle'),
      sailing(2, 91, 100, 9, 10, 'square'),
    ],
  },
  express: {
    name: 'Express Wharf',
    preview: 'Shared triangle queue across Docks 1–2. Catch the 4-seat express.',
    sharedPools: [{ route: 'triangle', docks: [0, 1] }],
    sailings: [
      // Opens with 4-seat Express leaving leftover triangles in the shared pool for Dock 01
      sailing(1, 0, 13, 4, 7, 'triangle'),
      sailing(0, 6, 19, 9, 8, 'triangle'),
      // First conflict (18-28 s): rapid 4-seat Express overlaps Square & Mainline Triangle
      sailing(1, 18, 25, 4, 5, 'triangle'),
      sailing(2, 19, 28, 8, 10, 'square'),
      sailing(0, 21, 32, 9, 6, 'triangle'),
      // Mid-shift: Express steals from shared pool; Dock 03 mixes square & circle
      sailing(1, 33, 40, 4, 4, 'triangle'),
      sailing(2, 34, 44, 9, 10, 'circle'),
      sailing(0, 36, 47, 9, 7, 'triangle'),
      // Mismatched circle docks at Dock 01 while Express drains the shared triangles next door
      sailing(0, 50, 60, 8, 9, 'circle'),
      sailing(1, 51, 58, 4, 2, 'triangle'),
      sailing(2, 53, 63, 9, 9, 'square'),
      sailing(0, 64, 75, 9, 9, 'triangle'),
      sailing(1, 66, 73, 4, 5, 'triangle'),
      sailing(2, 68, 78, 8, 9, 'circle'),
      // Departure Rush (80-100 s): 3 simultaneous ferries with 6 s Express blitz force abandoning one
      sailing(0, 80, 89, 10, 9, 'triangle'),
      sailing(1, 81, 87, 4, 5, 'triangle'),
      sailing(2, 82, 88, 9, 11, 'square'),
      sailing(1, 90, 97, 4, 5, 'triangle'),
      sailing(2, 91, 100, 9, 10, 'circle'),
      sailing(0, 92, 100, 8, 8, 'triangle'),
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

  const expressSailings = sailings.filter((s) => s.seats <= 4);
  if (expressSailings.length > 0) {
    const maxExpressSeats = Math.max(...expressSailings.map((s) => s.seats));
    rules.push(`${maxExpressSeats}-seat express ferries (${expressSailings.length} rapid)`);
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
    durationSeconds: Math.round(runMs / 1000),
    rushLastSeconds: Math.round((runMs - rushMs) / 1000),
    rushFerryCount,
    rules,
  };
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
  position: number = TUNING.parkedPosition;
  private target: number = TUNING.parkedPosition;
  private slideOrigin: number = TUNING.parkedPosition;
  private visualOrigin: number = TUNING.parkedPosition;
  private engaged = false;
  private dragging = false;
  private progress = 0;
  private remainder = 0;
  private next = 0;

  private readonly sailings: readonly Sailing[];
  private readonly fastSlide: boolean;
  private readonly sharedPools: readonly SharedPool[];

  constructor(sailings: readonly Sailing[], fastSlide: boolean, sharedPools: readonly SharedPool[] = []) {
    this.sailings = sailings;
    this.fastSlide = fastSlide;
    this.sharedPools = sharedPools;
    this.arrive();
  }

  get parked(): boolean { return !this.engaged; }
  get rush(): boolean { return this.elapsed >= RUSH_MS; }
  get finished(): boolean { return this.elapsed >= RUN_MS; }
  get boardingProgress(): number { return this.progress / TUNING.boardMs; }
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

  advance(ms: number): number[] {
    const boarded: number[] = [];
    this.remainder += ms;
    while (!this.finished && this.remainder >= TUNING.tickMs) {
      this.remainder -= TUNING.tickMs;
      this.elapsed += TUNING.tickMs;
      this.updateGangway(boarded);
      for (const dock of this.docks) {
        if (dock.ferry && dock.ferry.sailing.leave <= this.elapsed) {
          this.delivered += dock.ferry.boarded;
          dock.departing = dock.ferry;
          dock.ferry = null;
        }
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
    const step = TUNING.tickMs / (this.fastSlide ? TUNING.fastSlideMs : TUNING.baseSlideMs);
    this.position = Math.abs(distance) <= step + 1e-9 ? this.target : this.position + Math.sign(distance) * step;

    const connected = this.connectedDock;
    const dock = connected === null ? undefined : this.docks[connected];
    const ferry = dock?.ferry;
    const route = ferry?.sailing.route;
    if (!dock || !ferry || !route || connected === null || ferry.boarded >= ferry.sailing.seats) {
      this.progress = 0;
      return;
    }
    const source = this.sourceDockFor(connected, route);
    if (source === null) {
      this.progress = 0;
      return;
    }
    this.progress += TUNING.tickMs;
    if (this.progress >= TUNING.boardMs) {
      this.docks[source]!.queue[route]--;
      ferry.boarded++;
      this.progress = 0;
      boarded.push(connected);
    }
  }

  private arrive(): void {
    for (let sailing = this.sailings[this.next]; sailing && sailing.at <= this.elapsed; sailing = this.sailings[this.next]) {
      const dock = this.docks[sailing.dock]!;
      dock.ferry = { sailing, boarded: 0 };
      dock.queue[sailing.route] += sailing.crowd;
      this.next++;
    }
  }
}
