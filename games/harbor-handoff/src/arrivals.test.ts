import { describe, expect, it } from 'vitest';
import { arrivalsAt } from './arrivals.ts';
import { Shift, WHARVES, type Sailing, type SharedPool } from './shift.ts';
import { BASE_LOADOUT } from './tuning.ts';

const sailing = (overrides: Partial<Sailing> = {}): Sailing => ({
  dock: 0, route: 'triangle', at: 8_000, leave: 16_000, seats: 8, crowd: 8, ...overrides,
});
const shared: SharedPool[] = [{ route: 'triangle', docks: [0, 1] }];
const create = (sailings: Sailing[], pools: SharedPool[] = []) => new Shift(sailings, BASE_LOADOUT, pools);
const dockAt = (shift: Shift, time: number, dock = 0) => {
  shift.advance(time - shift.elapsed);
  return arrivalsAt(shift)[dock]!;
};

describe('passenger arrivals', () => {
  it('walks in one at a time, deterministically, without adding to the sim queue', () => {
    const shift = create([sailing()]);
    const reached = new Set<number>();
    const indices = new Set<number>();
    let previous = 0;
    for (let time = 0; time < 8_000; time += 20) {
      const view = dockAt(shift, time);
      expect(arrivalsAt(shift)[0]).toEqual(view);
      expect(view.queue.triangle - previous).toBeGreaterThanOrEqual(0);
      expect(view.queue.triangle - previous).toBeLessThanOrEqual(1);
      expect(shift.docks[0]!.queue.triangle).toBe(0);
      for (const walker of view.walkers) {
        expect(walker.route).toBe('triangle');
        expect(walker.progress).toBeGreaterThanOrEqual(0);
        expect(walker.progress).toBeLessThan(1);
        expect(walker.index).toBeGreaterThanOrEqual(view.queue.triangle);
        indices.add(walker.index);
      }
      previous = view.queue.triangle;
      reached.add(previous);
    }
    expect(reached.size).toBe(9);
    expect(indices.size).toBe(8);
    expect(dockAt(shift, 7_980).queue.triangle).toBe(8);
  });

  it.each(['market', 'express'] as const)('matches the %s sim queue at each docking tick', (wharf) => {
    const { sailings, sharedPools } = WHARVES[wharf];
    const shift = new Shift(sailings, BASE_LOADOUT, sharedPools);
    for (const { at, dock } of sailings) {
      const view = dockAt(shift, Math.ceil(at / 20) * 20, dock);
      expect(view).toEqual({ queue: shift.docks[dock]!.queue, walkers: [] });
      shift.moveTo(dock);
    }
  });

  it('waits for any earlier ferry at the same dock, even on another route', () => {
    const shift = create([sailing({ at: 0, leave: 3_000, route: 'circle', crowd: 1 }), sailing()]);
    expect(dockAt(shift, 2_980).walkers).toEqual([]);
    expect(dockAt(shift, 3_000).walkers[0]?.progress).toBe(0);
    expect(dockAt(shift, 4_180).queue.triangle).toBe(0);
    expect(dockAt(shift, 4_200).queue.triangle).toBe(1);
  });

  it('waits for a future pool ferry that overlaps the early window', () => {
    const shift = create([sailing({ dock: 1, at: 2_000, leave: 5_000 }), sailing()], shared);
    expect(dockAt(shift, 1_000).walkers).toEqual([]);
    expect(dockAt(shift, 4_980).queue.triangle).toBe(0);
    expect(dockAt(shift, 5_000).walkers[0]?.progress).toBe(0);
  });

  it('shows nobody early if a pool ferry stays in port and ignores unrelated ferries', () => {
    const earlier = sailing({ dock: 1, at: 2_000, leave: 10_000 });
    expect(dockAt(create([earlier, sailing()], shared), 7_980).queue.triangle).toBe(0);
    expect(dockAt(create([{ ...earlier, route: 'circle' }, sailing()], shared), 7_980).queue.triangle).toBe(8);
  });

  it('limits a short gap to the walkers that can finish with spacing', () => {
    const shift = create([sailing({ at: 0, leave: 6_000, crowd: 0 }), sailing()]);
    expect(dockAt(shift, 7_600).queue.triangle).toBe(2);
    expect(dockAt(shift, 8_000).queue.triangle).toBe(8);
  });

  it('keeps leftover routes visible and sends walkers only to free places in the shelter', () => {
    const first = sailing({ at: 0, leave: 2_000, route: 'circle' });
    const full = create([first, sailing()]);
    expect(dockAt(full, 3_000)).toEqual({ queue: { triangle: 0, circle: 8, square: 0 }, walkers: [] });
    expect(dockAt(full, 7_600).queue).toEqual({ triangle: 0, circle: 8, square: 0 });
    expect(dockAt(full, 8_000).queue).toEqual({ triangle: 8, circle: 0, square: 0 });

    const room = create([{ ...first, crowd: 6 }, sailing({ crowd: 4 })]);
    expect(dockAt(room, 7_600).queue).toEqual({ triangle: 2, circle: 6, square: 0 });
    expect(dockAt(room, 8_000).queue).toEqual({ triangle: 4, circle: 4, square: 0 });
  });

  it('does not stage the opener or start more than eight seconds early', () => {
    const shift = create([sailing({ at: 0, leave: 5_000 }), sailing({ dock: 1, at: 10_000 })]);
    expect(dockAt(shift, 0)).toEqual({ queue: { triangle: 8, circle: 0, square: 0 }, walkers: [] });
    expect(dockAt(shift, 1_980, 1).walkers).toEqual([]);
    expect(dockAt(shift, 2_000, 1).walkers[0]?.progress).toBe(0);
  });
});
