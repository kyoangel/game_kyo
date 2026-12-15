import { Shift, WHARVES, type Ferry, type Wharf } from './shift.ts';
import { TUNING } from './tuning.ts';

export const BOT_NAMES = ['blind-crowd', 'blind-near', 'soonest', 'planner'] as const;
type Bot = typeof BOT_NAMES[number];

export function runBot(wharf: Wharf, bot: Bot, fastSlide: boolean, reactionMs = 400) {
  const config = WHARVES[wharf];
  const shift = new Shift(config.sailings, fastSlide, config.sharedPools);
  const decoys = new Set<Ferry>();
  let pending: number | null = null;
  let noticedAt = 0;

  while (!shift.finished) {
    const candidates = shift.docks.flatMap(({ ferry }, dock) => {
      if (!ferry) return [];
      const seatsLeft = ferry.sailing.seats - ferry.boarded;
      const boardable = Math.min(seatsLeft, shift.availableCrowd(dock, ferry.sailing.route));
      return boardable > 0 ? [{ dock, boardable, ferry }] : [];
    });
    const byDistance = (a: { dock: number }, b: { dock: number }) =>
      Math.abs(a.dock - shift.visualPosition) - Math.abs(b.dock - shift.visualPosition) || a.dock - b.dock;

    let preferred: number | null;
    let decoy: Ferry | undefined;
    if (bot === 'blind-crowd' || bot === 'blind-near') {
      if (bot === 'blind-crowd') {
        candidates.sort((a, b) => b.boardable - a.boardable || byDistance(a, b));
      } else {
        candidates.sort(byDistance);
      }
      preferred = candidates.find(({ dock }) => dock === shift.targetDock)?.dock ?? candidates[0]?.dock ?? null;
    } else {
      const ranked = candidates.map(({ dock, ferry }) => ({ dock, ferry, fill: shift.fillAt(dock)! })).filter(({ fill }) => fill.canBoard)
        .sort((a, b) => a.ferry.sailing.leave - b.ferry.sailing.leave || byDistance(a, b));
      const fillable = ranked.find(({ fill }) => fill.canFill);
      const choice = (bot === 'planner' ? fillable : undefined) ?? ranked[0];
      preferred = choice?.dock ?? null;
      if (choice && bot === 'soonest' && !choice.fill.canFill && fillable) decoy = choice.ferry;
    }

    if (preferred !== pending) {
      pending = preferred;
      noticedAt = shift.elapsed;
    }
    if (preferred !== null && preferred !== shift.targetDock && shift.elapsed - noticedAt >= reactionMs) {
      shift.moveTo(preferred);
    }
    if (decoy && preferred === shift.targetDock) decoys.add(decoy);
    shift.advance(TUNING.tickMs);
  }

  return { delivered: shift.delivered, score: shift.score, fullFerries: shift.fullFerries, decoys: decoys.size };
}
