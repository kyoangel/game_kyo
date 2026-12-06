// Pure helpers for the boss "throw" cue and the lurking boss. Cosmetic only: nothing here touches spawn positions, times,
// speeds or hitboxes (fairness stays with the scheduler). Rendering lives in bossArt.ts / PlayScene.ts.

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export interface LeanBounds {
  /** Half the boss body width. */
  halfW: number;
  fieldW: number;
}

/** Eased lean target: half the way to the column, never more than `maxLean`, and (with bounds) never off the field. */
export function leanOffset(bossX: number, targetX: number, maxLean: number, bounds?: LeanBounds): number {
  let lo = -maxLean;
  let hi = maxLean;
  if (bounds) {
    lo = Math.max(lo, bounds.halfW - bossX);
    hi = Math.min(hi, bounds.fieldW - bounds.halfW - bossX);
    if (lo > hi) return 0;
  }
  return clamp((targetX - bossX) * 0.5, lo, hi);
}

/** 0 when the throw is `lead` seconds from spawning, 1 exactly at `spawnAt`. */
export function trailProgress(now: number, spawnAt: number, lead: number): number {
  if (lead <= 0) return now >= spawnAt ? 1 : 0;
  return clamp((now - (spawnAt - lead)) / lead, 0, 1);
}

/** No lurking boss in the first 3 s of a stage; it then fades in over 1.5 s. */
export const LURK_QUIET = 3;
const LURK_FADE = 1.5;
const lurkFade = (localT: number): number => clamp((localT - LURK_QUIET) / LURK_FADE, 0, 1);

/** `rampProgress` is the "Boss in N s" bar fill (0..1); `localT` is seconds since the stage started. */
export const lurkAlpha = (rampProgress: number, localT: number): number => lurkFade(localT) * (0.12 + 0.45 * clamp(rampProgress, 0, 1));
export const lurkScale = (rampProgress: number, localT: number): number => lurkFade(localT) * (0.35 + 0.4 * clamp(rampProgress, 0, 1));
/** How many px of the silhouette hang below the top edge of the field. */
export const lurkPeek = (rampProgress: number, localT: number): number => lurkFade(localT) * (14 + 70 * clamp(rampProgress, 0, 1));

export interface CueItem { at: number; x: number; w: number }
export interface CueOut { at: number; x: number }
const SAME_WAVE = 0.06;

/**
 * The next throw cue: the soonest pending spawn within `lead` seconds, as ONE cue per wave (spawns within 60 ms of each
 * other). The cue column is the wave's block nearest the centre of the wave's extent. Writes into `out` (no allocation).
 */
export function nextCue(items: ReadonlyArray<CueItem>, now: number, lead: number, out: CueOut): boolean {
  let first = Infinity;
  for (let i = 0; i < items.length; i++) {
    const a = items[i]!.at;
    if (a >= now && a - now < lead && a < first) first = a;
  }
  if (first === Infinity) return false;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    if (Math.abs(it.at - first) >= SAME_WAVE) continue;
    lo = Math.min(lo, it.x - it.w / 2);
    hi = Math.max(hi, it.x + it.w / 2);
  }
  const centre = (lo + hi) / 2;
  let best = Infinity;
  let bx = centre;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    if (Math.abs(it.at - first) >= SAME_WAVE) continue;
    const d = Math.abs(it.x - centre);
    if (d < best) { best = d; bx = it.x; }
  }
  out.at = first;
  out.x = bx;
  return true;
}

export interface Pulse { sx: number; sy: number; dy: number }
const PULSE_LEN = 0.32;

/** Recoil + squash after a release: squash first (wider, shorter, kicked down), then a damped wobble back to rest. */
export function releasePulse(since: number, out: Pulse = { sx: 1, sy: 1, dy: 0 }): Pulse {
  if (since < 0 || since >= PULSE_LEN) { out.sx = 1; out.sy = 1; out.dy = 0; return out; }
  const u = since / PULSE_LEN;
  const wob = Math.sin(u * Math.PI * 2.4) * Math.pow(1 - u, 1.5);
  out.sy = 1 - 0.16 * wob;
  out.sx = 1 + 0.12 * wob;
  out.dy = 8 * wob;
  return out;
}

/** Back.Out entrance (same curve as Phaser's, so it needs no tween). */
export function entranceY(t: number, dur: number, from: number, to: number): number {
  if (t <= 0) return from;
  if (t >= dur) return to;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t / dur - 1;
  return from + (to - from) * (1 + c3 * u * u * u + c1 * u * u);
}
