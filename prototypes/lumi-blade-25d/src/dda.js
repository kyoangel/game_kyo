export const TENSION_MIN = -2;
export const TENSION_MAX = 2;

export function onDeath(tension) {
  return Math.max(TENSION_MIN, Math.trunc(tension) - 1);
}

export function onCleanSegment(tension) {
  return Math.min(TENSION_MAX, Math.trunc(tension) + 1);
}

export function factors(tension) {
  const value = Math.max(TENSION_MIN, Math.min(TENSION_MAX, Math.trunc(tension)));
  return Object.freeze({
    telegraph: 1 + 0.08 * -value,
    damage: 1 + 0.08 * value,
    perfectWindowBonus: value === 0 ? 0 : 0.015 * -value,
  });
}
