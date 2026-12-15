import { describe, expect, it } from 'vitest';
import { RUN_MS, RUSH_MS, Shift, TIMETABLES, type Sailing } from './shift.ts';

const boat: Sailing = { dock: 0, route: 'triangle', at: 0, leave: 3200, seats: 2, crowd: 4 };

describe('harbor shift', () => {
  it('boards a visible stream only while the gangway is snapped in place, and counts delivery at departure', () => {
    const shift = new Shift([boat], false);
    expect(shift.docks[0].ferry?.sailing).toEqual(boat);
    shift.advance(600);
    expect(shift.docks[0].ferry?.boarded).toBe(0);
    shift.moveTo(0);
    expect(shift.advance(100)).toEqual([]);
    expect(shift.connectedDock).toBeNull();
    expect(shift.advance(800)).toEqual([0]);
    expect(shift.docks[0].ferry?.boarded).toBe(1);
    expect(shift.docks[0].queue).toEqual({ triangle: 3, circle: 0, square: 0 });
    expect(shift.delivered).toBe(0);
    shift.advance(1400);
    expect(shift.docks[0].ferry?.boarded).toBe(2);
    shift.advance(600);
    expect(shift.docks[0].ferry).toBeNull();
    expect(shift.delivered).toBe(2);
  });

  it('keeps missed and mismatched passengers for a later matching ferry', () => {
    const shift = new Shift([
      { ...boat, leave: 400 },
      { ...boat, route: 'circle', at: 800, leave: 2000, crowd: 1 },
      { ...boat, at: 2400, leave: 4000, seats: 3, crowd: 0 },
    ], false);
    shift.advance(500);
    expect(shift.delivered).toBe(0);
    expect(shift.docks[0].queue.triangle).toBe(4);
    shift.moveTo(0);
    shift.advance(1700);
    expect(shift.delivered).toBe(1);
    expect(shift.docks[0].queue.triangle).toBe(4);
    shift.advance(2200);
    expect(shift.delivered).toBe(4);
    expect(shift.docks[0].queue.triangle).toBe(1);
  });

  it('stops boarding immediately when lifting the gangway and cancels partial boarding', () => {
    const shift = new Shift([boat], false);
    shift.moveTo(0);
    shift.advance(740);
    expect(shift.boardingProgress).toBeGreaterThan(0);
    shift.lift();
    shift.advance(400);
    expect(shift.connectedDock).toBeNull();
    expect(shift.boardingProgress).toBe(0);
    expect(shift.docks[0].ferry?.boarded).toBe(0);
  });

  it('connects substantially earlier with the slide upgrade', () => {
    const regular = new Shift([boat], false);
    const fast = new Shift([boat], true);
    for (const shift of [regular, fast]) shift.moveTo(0);
    regular.advance(360);
    fast.advance(360);
    expect(regular.connectedDock).toBeNull();
    expect(fast.connectedDock).toBe(0);
  });

  it('runs each timetable for exactly 100 seconds and stages a three-dock rush', () => {
    for (const timetable of Object.values(TIMETABLES)) {
      const shift = new Shift(timetable, false);
      shift.advance(RUSH_MS + 5000);
      expect(shift.rush).toBe(true);
      expect(shift.docks.every((dock) => dock.ferry !== null)).toBe(true);
      shift.advance(RUN_MS);
      expect(shift.elapsed).toBe(RUN_MS);
      expect(shift.finished).toBe(true);
      expect(shift.docks.every((dock) => dock.ferry === null)).toBe(true);
    }
  });
});
