import { expect, it } from 'vitest';
import { crowdSlots } from './crowd.ts';
import { ROUTES, type Route } from './shift.ts';

const count = (slots: (Route | undefined)[], route: Route) => slots.filter((slot) => slot === route).length;

it('takes people on the gangway from their own route, never from another', () => {
  const queue = { triangle: 8, circle: 6, square: 0 };
  expect(count(crowdSlots(queue, 'triangle', 0, null), 'circle')).toBe(4);
  const slots = crowdSlots(queue, 'triangle', 2, 'triangle');
  expect([count(slots, 'triangle'), count(slots, 'circle')]).toEqual([2, 4]);
});

it('removes exactly the visible people who are crossing, for every queue that fits a shelter', () => {
  for (let triangle = 0; triangle <= 14; triangle++) {
    for (let circle = 0; triangle + circle <= 14; circle++) {
      for (let square = 0; triangle + circle + square <= 14; square++) {
        const queue = { triangle, circle, square };
        for (const active of [...ROUTES, null]) {
          const all = crowdSlots(queue, active, 0, null);
          expect(all.filter(Boolean).length).toBe(Math.min(8, triangle + circle + square));
          for (const crossingRoute of ROUTES) {
            for (let crossing = 1; crossing <= Math.min(2, queue[crossingRoute]); crossing++) {
              const left = crowdSlots(queue, active, crossing, crossingRoute);
              for (const route of ROUTES) {
                const gone = route === crossingRoute ? Math.min(crossing, count(all, route)) : 0;
                expect(count(left, route)).toBe(count(all, route) - gone);
              }
            }
          }
        }
      }
    }
  }
});
