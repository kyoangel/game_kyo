export const RUN_MS = 100_000;
export const RUSH_MS = 80_000;
const TICK = 20;
const BOARD_MS = 320;
const BASE_SPEED = 1 / 560;
const FAST_SPEED = 1 / 310;

export const ROUTES = ['triangle', 'circle', 'square'] as const;
export type Route = typeof ROUTES[number];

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

function sailing(dock: number, at: number, leave: number, seats: number, crowd: number, route = ROUTES[dock]!): Sailing {
  return { dock, at: at * 1000, leave: leave * 1000, seats, crowd, route };
}

export const TIMETABLES = {
  market: [
    sailing(0, 0, 22, 6, 8),
    sailing(1, 11, 29, 8, 10),
    sailing(2, 19, 34, 6, 7),
    sailing(0, 32, 46, 8, 8),
    sailing(1, 41, 53, 8, 7),
    sailing(2, 42, 52, 7, 10),
    sailing(0, 57, 71, 7, 8),
    sailing(1, 58, 70, 8, 10),
    sailing(2, 65, 78, 8, 12),
    sailing(0, 80, 88, 7, 9),
    sailing(1, 82, 93, 10, 13),
    sailing(2, 84, 90, 9, 12),
    sailing(0, 90, 100, 7, 8),
  ],
  express: [
    sailing(1, 0, 21, 4, 7, 'triangle'),
    sailing(0, 9, 27, 9, 9),
    sailing(2, 18, 31, 6, 8),
    sailing(0, 34, 47, 8, 8),
    sailing(1, 37, 45, 4, 6, 'triangle'),
    sailing(2, 43, 55, 8, 10),
    sailing(0, 57, 68, 8, 8),
    sailing(1, 58, 67, 4, 7, 'triangle'),
    sailing(2, 62, 77, 8, 11),
    sailing(0, 80, 94, 10, 9),
    sailing(1, 81, 88, 4, 6, 'triangle'),
    sailing(2, 84, 90, 9, 12),
    sailing(1, 91, 100, 4, 6, 'triangle'),
  ],
} satisfies Record<string, Sailing[]>;

export type Wharf = keyof typeof TIMETABLES;
export const WHARF_NAMES: Record<Wharf, string> = { market: 'Market Pier', express: 'Express Wharf' };
export const WHARF_PREVIEWS: Record<Wharf, string> = {
  market: 'Three routes. Watch for overlapping departures.',
  express: 'Twin triangle docks. The express holds only four.',
};

export class Shift {
  readonly docks: Dock[] = ROUTES.map(() => ({
    queue: { triangle: 0, circle: 0, square: 0 },
    ferry: null,
    departing: null,
  }));
  elapsed = 0;
  delivered = 0;
  position: number;
  private target: number;
  private dragging = false;
  private progress = 0;
  private remainder = 0;
  private next = 0;

  private readonly sailings: readonly Sailing[];
  private readonly fastSlide: boolean;

  constructor(sailings: readonly Sailing[], fastSlide: boolean) {
    this.sailings = sailings;
    this.fastSlide = fastSlide;
    // Start at an empty dock adjacent to the first ferry.
    this.position = this.target = sailings[0]?.dock === 1 ? 0 : 1;
    this.arrive();
  }

  get rush(): boolean { return this.elapsed >= RUSH_MS; }
  get finished(): boolean { return this.elapsed >= RUN_MS; }
  get boardingProgress(): number { return this.progress / BOARD_MS; }

  get connectedDock(): number | null {
    return this.dragging || this.position !== this.target || !Number.isInteger(this.target) ? null : this.target;
  }

  lift(): void {
    this.dragging = true;
    this.progress = 0;
    this.target = this.position;
  }

  dragTo(position: number): void {
    this.target = Math.max(0, Math.min(2, position));
  }

  moveTo(dock: number): void {
    if (this.target !== dock || this.dragging) this.progress = 0;
    this.dragging = false;
    this.target = dock;
  }

  advance(ms: number): number[] {
    const boarded: number[] = [];
    this.remainder += ms;
    while (!this.finished && this.remainder >= TICK) {
      this.remainder -= TICK;
      this.elapsed += TICK;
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

  private updateGangway(boarded: number[]): void {
    const distance = this.target - this.position;
    const step = TICK * (this.fastSlide ? FAST_SPEED : BASE_SPEED);
    this.position = Math.abs(distance) <= step ? this.target : this.position + Math.sign(distance) * step;

    const connected = this.connectedDock;
    const dock = connected === null ? undefined : this.docks[connected];
    const ferry = dock?.ferry;
    const route = ferry?.sailing.route;
    if (!dock || !ferry || !route || connected === null || ferry.boarded >= ferry.sailing.seats || dock.queue[route] === 0) {
      this.progress = 0;
      return;
    }
    this.progress += TICK;
    if (this.progress >= BOARD_MS) {
      dock.queue[route]--;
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
