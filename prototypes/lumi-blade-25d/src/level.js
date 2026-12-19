export const SEGMENTS = Object.freeze([
  Object.freeze({
    id: 'A', start: 0, end: 14, role: 'learn', palette: 'dawn',
    platforms: [{ start: 7, end: 10, y: 2 }], pits: [],
    spawns: [{ kind: 'Gloom', x: 9 }], checkpoints: [{ x: 0 }],
    hints: ['hintMove', 'hintDodge'],
  }),
  Object.freeze({
    id: 'B', start: 14, end: 32, role: 'peak1', palette: 'dusk',
    platforms: [{ start: 17, end: 20, y: 2 }, { start: 20.5, end: 23.5, y: 3.5 }],
    pits: [{ start: 21, end: 24 }],
    spawns: [{ kind: 'Gloom', x: 16 }, { kind: 'Gloom', x: 27 }, { kind: 'Gloom', x: 30 }],
    checkpoints: [], hints: [],
  }),
  Object.freeze({
    id: 'T', start: 32, end: 38, role: 'transition', palette: 'twilight',
    platforms: [], pits: [], spawns: [], checkpoints: [], orbs: [33, 35, 37], hints: [],
  }),
  Object.freeze({
    id: 'C', start: 38, end: 46, role: 'rest', palette: 'sanctuary',
    platforms: [], pits: [], spawns: [], checkpoints: [{ x: 38 }],
    heal: { x: 39, amount: 30 }, pick: { x: 42, cards: ['blade', 'flash', 'vital'] }, hints: [],
  }),
  Object.freeze({
    id: 'D', start: 46, end: 66, role: 'peak2', palette: 'dusk',
    platforms: [{ start: 49, end: 52, y: 2 }, { start: 52.5, end: 55.5, y: 3.5 }], pits: [],
    spawns: [
      { kind: 'Gloom', x: 48, wave: 1 }, { kind: 'Gloom', x: 51, wave: 1 },
      { kind: 'Gloom', x: 56, wave: 2 }, { kind: 'Gloom', x: 59, wave: 2 },
      { kind: 'Gloom', x: 61, wave: 3 }, { kind: 'Gloom', x: 64, wave: 3 },
    ], checkpoints: [], hints: [],
  }),
  Object.freeze({
    id: 'E', start: 66, end: 96, role: 'climax', palette: 'arena',
    platforms: [], pits: [], spawns: [{ kind: 'Brute', x: 84 }],
    checkpoints: [{ x: 66 }], lock: { start: 66, end: 96 }, hints: [],
  }),
]);

export const LEVEL_LENGTH = 96;
export const PIT_GAPS = Object.freeze(SEGMENTS.flatMap((segment) => segment.pits));

export function segmentAt(x) {
  const position = Math.max(0, Math.min(LEVEL_LENGTH, Number(x) || 0));
  return SEGMENTS.find((segment, index) => position < segment.end || index === SEGMENTS.length - 1) ?? SEGMENTS.at(-1);
}

export function groundHeightAt(x) {
  if (PIT_GAPS.some((pit) => x > pit.start && x < pit.end)) return null;
  return 0;
}

export function platformAt(x) {
  for (const segment of SEGMENTS) {
    const platform = segment.platforms.find((item) => x >= item.start && x <= item.end);
    if (platform) return platform;
  }
  return null;
}
