import { Shift, WHARVES, type Ferry, type Sailing, type Wharf } from './shift.ts';
import { TUNING, type Loadout } from './tuning.ts';

export const BOT_NAMES = ['blind-crowd', 'blind-near', 'soonest', 'planner'] as const;
type Bot = typeof BOT_NAMES[number];

export function runBot(wharf: Wharf, bot: Bot, loadout: Loadout, reactionMs = 400, sailings: readonly Sailing[] = WHARVES[wharf].sailings) {
  return simulateBot(wharf, bot, loadout, reactionMs, sailings);
}

export function runCamper(wharf: Wharf, loadout: Loadout, sailings: readonly Sailing[]) {
  return [0, 1, 2].map((dock) => simulateBot(wharf, 'planner', loadout, 400, sailings, dock))
    .reduce((best, result) => result.score > best.score ? result : best);
}

export function plannerMoves(wharf: Wharf, loadout: Loadout, sailings: readonly Sailing[]) {
  const moves: { at: number; dock: number }[] = [];
  simulateBot(wharf, 'planner', loadout, 400, sailings, undefined, (at, dock) => moves.push({ at, dock }));
  return moves;
}

function simulateBot(
  wharf: Wharf, bot: Bot, loadout: Loadout, reactionMs: number, sailings: readonly Sailing[],
  parkDock?: number, onMove?: (elapsed: number, dock: number) => void,
) {
  const shift = new Shift(sailings, loadout, WHARVES[wharf].sharedPools);
  const decoys = new Set<Ferry>();
  let pending: number | null = null;
  let noticedAt = 0;
  const boarded: number[] = [];
  const blind = bot === 'blind-crowd' || bot === 'blind-near';

  const parkAt = 70_000;
  while (!shift.finished) {
    if (parkDock !== undefined && shift.elapsed >= parkAt) {
      shift.moveTo(parkDock);
      shift.advance(TUNING.runMs - shift.elapsed);
      break;
    }
    let preferred: number | null = null;
    let priority = Infinity;
    let distance = Infinity;
    let candidates = 0;
    let nextRankChange = Infinity;
    let hasFillable = false;
    let choiceFillable = false;
    const position = shift.visualPosition;
    for (let dock = 0; dock < shift.docks.length; dock++) {
      const ferry = shift.docks[dock]!.ferry;
      if (!ferry) continue;
      const boardable = Math.min(ferry.sailing.seats - ferry.boarded, shift.availableCrowd(dock, ferry.sailing.route));
      if (boardable <= 0) continue;
      candidates++;
      const proximity = Math.abs(dock - position);
      if (blind && dock === shift.targetDock) {
        preferred = dock;
        priority = -Infinity;
        continue;
      }
      const fill = blind ? null : shift.fillAt(dock);
      if (fill && !fill.canBoard) continue;
      if (fill) nextRankChange = Math.min(nextRankChange, fill.nextChangeMs);
      const fillable = fill?.canFill ?? false;
      hasFillable ||= fillable;
      const rank = bot === 'blind-crowd' ? -boardable : blind ? 0 : ferry.sailing.leave;
      if (bot === 'planner' && fillable !== choiceFillable ? fillable : rank < priority || (rank === priority && proximity < distance)) {
        preferred = dock;
        priority = rank;
        distance = proximity;
        choiceFillable = fillable;
      }
    }

    if (preferred !== pending) {
      pending = preferred;
      noticedAt = shift.elapsed;
    }
    if (preferred !== null && preferred !== shift.targetDock && shift.elapsed - noticedAt >= reactionMs) {
      shift.moveTo(preferred);
      onMove?.(shift.elapsed, preferred);
    }
    if (bot === 'soonest' && preferred !== null && preferred === shift.targetDock && !choiceFillable && hasFillable) {
      decoys.add(shift.docks[preferred]!.ferry!);
    }
    let step: number = TUNING.tickMs;
    if (candidates === 0 || !shift.sliding) {
      // While stationary, a choice only changes at a sailing event, a new
      // boarding, a deadline crossing, or the end of the reaction delay.
      const reaction = preferred !== null && preferred !== shift.targetDock
        ? reactionMs - (shift.elapsed - noticedAt) : Infinity;
      const next = Math.min(shift.nextEventMs, shift.nextBoardingMs, nextRankChange, reaction);
      step = Math.max(TUNING.tickMs, Math.ceil(next / TUNING.tickMs) * TUNING.tickMs);
    }
    boarded.length = 0;
    shift.advance(parkDock === undefined ? step : Math.min(step, parkAt - shift.elapsed), boarded);
  }

  return { delivered: shift.delivered, score: shift.score, fullFerries: shift.fullFerries, bestStreak: shift.bestStreak, decoys: decoys.size };
}
