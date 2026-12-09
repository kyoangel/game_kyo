import { stagePhaseAt, type StagePlan } from './stagePlan.ts';

export type HudState =
  | { mode: 'collect'; frac: number; seconds: number }
  | { mode: 'boss'; hp: number; max: number; move: number };

/** Collect: the "Boss in N s" bar. Boss (BOSS banner included): HP segments and the move being thrown (-1 = none). */
export function hudState(plan: StagePlan, fight: { hp: number; max: number }, t: number): HudState {
  const p = stagePhaseAt(plan, t);
  if (p.kind === 'collect') return { mode: 'collect', frac: p.frac, seconds: Math.ceil(p.left) };
  return { mode: 'boss', hp: fight.hp, max: fight.max, move: p.kind === 'move' ? p.index : -1 };
}

/** The goal line: `t` resolves `goal.boss` ("Boss in {n} s") and `goal.bossHp` ("{boss}  HP {hp}/{max}"). */
export function goalLabel(t: (key: string) => string, h: HudState, bossName: string): string {
  if (h.mode === 'collect') return t('goal.boss').replace('{n}', String(h.seconds));
  return t('goal.bossHp').replace('{boss}', bossName).replace('{hp}', String(h.hp)).replace('{max}', String(h.max));
}

export interface Loot { stars: number; shields: number; shieldMax: number; bomb: boolean; slow: boolean }
export function lootText(t: (key: string) => string, l: Loot): string {
  const parts = [
    t('loot.stars').replace('{n}', String(l.stars)),
    t('loot.shields').replace('{n}', String(l.shields)).replace('{max}', String(l.shieldMax)),
  ];
  if (l.bomb) parts.push(t('support.bomb'));
  if (l.slow) parts.push(t('support.slow'));
  return parts.join('   ');
}

export interface Segment { x: number; w: number; filled: boolean }
/** One segment per HP point across `width` px; the first `hp` are filled. */
export function hpSegments(max: number, hp: number, width: number, gap = 4): Segment[] {
  const n = Math.max(1, Math.floor(max));
  const w = (width - gap * (n - 1)) / n;
  const have = Math.max(0, Math.min(n, Math.floor(hp)));
  return Array.from({ length: n }, (_, i) => ({ x: i * (w + gap), w, filled: i < have }));
}
