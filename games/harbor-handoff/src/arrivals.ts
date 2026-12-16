import { joinQueue, type Dock, type Route, type Shift } from './shift.ts';

const WINDOW_MS = 8_000;
const WALK_MS = 1_200;
const SETTLE_MS = 400;
const SPACING_MS = 250;

export interface Walker {
  route: Route;
  index: number;
  progress: number;
}

interface DockArrivals {
  queue: Readonly<Dock['queue']>;
  walkers: Walker[];
}

type ArrivalState = Pick<Shift, 'docks' | 'elapsed' | 'capacity' | 'sailings' | 'sharedPools' | 'nextSailing'>;

export function arrivalsAt(shift: ArrivalState): DockArrivals[] {
  const { capacity, elapsed, sailings, sharedPools } = shift;
  return shift.docks.map(({ queue, ferry }, dock) => {
    const view: DockArrivals = { queue, walkers: [] };
    if (ferry) return view;
    const next = shift.nextSailing(dock);
    if (!next) return view;

    const { route, at, crowd } = next;
    let opens = Math.max(0, at - WINDOW_MS);
    if (elapsed < opens) return view;
    const pool = sharedPools.find((p) => p.route === route && p.docks.includes(dock));
    for (const earlier of sailings) {
      if (earlier.at >= at) break;
      if (earlier.dock === dock || (earlier.route === route && pool?.docks.includes(earlier.dock))) {
        opens = Math.max(opens, earlier.leave);
      }
    }
    const span = at - SETTLE_MS - WALK_MS - opens;
    if (span < 0 || elapsed < opens) return view;

    const joined = joinQueue(queue, next, capacity);
    const waiting = queue.triangle + queue.circle + queue.square;
    // Size the schedule independently of shared-pool boarding, which can free places mid-window.
    const slots = Math.min(crowd, capacity, 1 + Math.floor(span / SPACING_MS));
    const eligible = Math.min(joined[route] - queue[route], capacity - waiting, slots);
    const spacing = slots > 1 ? span / (slots - 1) : 0;
    const wobble = Math.min(45, (spacing - SPACING_MS) / 2);
    let reached = 0;
    for (let i = 0; i < eligible; i++) {
      const hash = Math.imul(at + next.leave + dock + 1, (i + 1) * 0x9e3779b9) >>> 0;
      const offset = i > 0 && i < slots - 1 ? (hash / 0xffffffff * 2 - 1) * wobble : 0;
      const age = elapsed - opens - i * spacing - offset;
      if (age < 0) break;
      if (age >= WALK_MS) reached++;
      else view.walkers.push({ route, index: queue[route] + i, progress: age / WALK_MS });
    }
    if (reached > 0) view.queue = { ...queue, [route]: queue[route] + reached };
    return view;
  });
}
