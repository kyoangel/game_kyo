import { ROUTES, type Route } from './shift.ts';

export const CROWD_SLOTS = 8;
export const FRONT_ROW = 4;

/** Places on the pier, with the people now on the gangway taken out of their own route only. */
export function crowdSlots(
  queue: Readonly<Record<Route, number>>, activeRoute: Route | null, crossing: number, crossingRoute: Route | null,
): (Route | undefined)[] {
  const slots = new Array<Route | undefined>(CROWD_SLOTS).fill(undefined);
  const active = activeRoute ? queue[activeRoute] : 0;
  // However many others wait, the route of the current or next ferry keeps the front row.
  const backMax = CROWD_SLOTS - Math.min(FRONT_ROW, active);
  let back = 0;
  for (const route of ROUTES) {
    if (route === activeRoute) continue;
    for (let i = 0; i < queue[route] && back < backMax; i++) slots[back++] = route;
  }
  if (activeRoute) {
    // Start at the rail-side corner so each new passenger can take a slot without shifting the line.
    for (let i = 0; i < Math.min(CROWD_SLOTS - back, active); i++) slots[activeSlot(i)] = activeRoute;
  }
  for (let i = 0; i < crossing; i++) {
    const place = slots.findIndex((route) => route === crossingRoute);
    if (place >= 0) slots[place] = undefined;
  }
  return slots;
}

export function activeSlot(index: number): number {
  return CROWD_SLOTS - 1 - index;
}
