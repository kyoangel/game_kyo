import type { Shift } from './shift.ts';
import { TUNING } from './tuning.ts';

export interface BoardingWalker {
  /** Seat this passenger is about to take. */
  seat: number;
  /** Dock whose queue they leave. */
  source: number;
  progress: number;
}

/**
 * People on the gangway. Each one reaches the ferry on the tick that seats them, so they are never shown both walking
 * and aboard, and nobody sets off without a seat, a place in the queue and enough time.
 */
export function boardingWalkers(shift: Shift): BoardingWalker[] {
  const connected = shift.connectedDock;
  const ferry = connected === null ? null : shift.docks[connected]!.ferry;
  const share = shift.boardingProgress;
  if (connected === null || !ferry) return [];

  const { route, seats, leave } = ferry.sailing;
  const sources = shift.sourceDocks(connected, route).flatMap((dock) =>
    new Array<number>(Math.min(shift.lanes, shift.docks[dock]!.queue[route])).fill(dock));
  // The current interval began when the last passenger boarded, so the line has not been interrupted since.
  const unbroken = ferry.lastBoardedAt !== undefined
    && Math.abs(shift.elapsed - ferry.lastBoardedAt - share * shift.boardMs) < 1;
  if (share <= 0 && !unbroken) return [];
  const timeLeft = Math.ceil((leave - shift.elapsed) / TUNING.tickMs - 1e-9) * TUNING.tickMs;

  const walkers: BoardingWalker[] = [];
  for (let i = 0; i < Math.min(shift.lanes, seats - ferry.boarded, sources.length); i++) {
    if ((i + 1 - share) * shift.boardMs > timeLeft + 1e-6) break;
    // With two lanes the next passenger follows half a gangway behind; the first after a stop has no head start.
    const progress = shift.lanes === 1 || (i === 0 && !unbroken) ? share : (shift.lanes - 1 - i + share) / shift.lanes;
    walkers.push({ seat: ferry.boarded + i, source: sources[i]!, progress });
  }
  return walkers;
}
