import { MAX_LEVEL } from './workshop.ts';

export interface SummaryInput { outcome: 'clear' | 'fail'; stars: number; movesSurvived: number; movesTotal: number; hpLeft: number }

/** "Stars 24 · Moves 3/5 · Boss HP left 2" (the HP part only after a fail). */
export function resultSummary(t: (key: string) => string, r: SummaryInput): string {
  const parts = [
    t('loot.stars').replace('{n}', String(r.stars)),
    t('resultMoves').replace('{n}', String(r.movesSurvived)).replace('{m}', String(r.movesTotal)),
  ];
  if (r.outcome === 'fail') parts.push(t('resultHp').replace('{n}', String(r.hpLeft)));
  return parts.join(' · ');
}

export interface HookInput { outcome: 'clear' | 'fail'; movesSurvived: number; hpLeft: number; shieldStackLevel: number }

/** Up to two "almost there / next purchase" lines shown after a fail. */
export function resultHooks(t: (key: string) => string, h: HookInput): string[] {
  if (h.outcome === 'clear') return [];
  const out: string[] = [];
  if (h.movesSurvived > 0 && h.hpLeft >= 1 && h.hpLeft <= 2) {
    out.push(h.hpLeft === 1 ? t('hook.oneMore') : t('hook.moreMoves').replace('{n}', String(h.hpLeft)));
  }
  if (h.shieldStackLevel < MAX_LEVEL) out.push(t('hook.shieldCap').replace('{lv}', String(h.shieldStackLevel + 1)));
  return out.slice(0, 2);
}
