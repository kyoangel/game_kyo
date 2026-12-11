/** Final palette (spec §6.1). Numbers for Phaser, strings for canvas drawing. */
export function hex(s: string): number {
  return parseInt(s.replace('#', ''), 16);
}

export function css(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

export const PAL = {
  skyB0Top: hex('#5B6C8F'),
  skyB0Bottom: hex('#9AA5C4'),
  skyB4Top: hex('#6EC6FF'),
  skyB4Bottom: hex('#FFD6E8'),
  hillA: hex('#9BE8C8'),
  hillB: hex('#6CC4A1'),
  puffoBody: hex('#FFC23D'),
  puffoBelly: hex('#FFF1D6'),
  puffoBeak: hex('#FF8A3D'),
  puffoCheek: hex('#FF8FA3'),
  puffoOutline: hex('#8A4B00'),
  danger: hex('#FF2E63'),
  dangerDark: hex('#C9184A'),
  dangerOutline: hex('#3A0F2E'),
  iron: hex('#39375B'),
  friendly: hex('#2EE6C5'),
  feather: hex('#FFE066'),
  panel: hex('#24305E'),
  text: hex('#FFFFFF'),
  accent: hex('#FFD23F'),
} as const;

export function lerpColor(a: number, b: number, k: number): number {
  const t = Math.max(0, Math.min(1, k));
  const ch = (shift: number): number => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * t);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Sky gradient for a (possibly fractional) Bloom level 0..4. */
export function skyColors(bloom: number): { top: number; bottom: number } {
  const k = Math.max(0, Math.min(4, bloom)) / 4;
  return { top: lerpColor(PAL.skyB0Top, PAL.skyB4Top, k), bottom: lerpColor(PAL.skyB0Bottom, PAL.skyB4Bottom, k) };
}

const SUNSET = { top: hex('#6B4C9A'), bottom: hex('#FF8FA3') };
const NIGHT = { top: hex('#1B1F4B'), bottom: hex('#3A7CA5') };
const AURORA = { top: hex('#1B1F4B'), bottom: hex('#2E9C8C') };

/** Sky for a Bloom level and run time: the Bloom gradient drifts dawn -> day -> sunset -> night -> aurora over 12 min. */
export function skyAt(bloom: number, t: number): { top: number; bottom: number } {
  const base = skyColors(bloom);
  const keys: Array<[number, { top: number; bottom: number } | null, number]> = [
    [0, null, 0], [180, null, 0], [330, SUNSET, 0.42], [540, NIGHT, 0.48], [720, AURORA, 0.42],
  ];
  let a = keys[0]!;
  let b = keys[keys.length - 1]!;
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i]![0] && t < keys[i + 1]![0]) {
      a = keys[i]!;
      b = keys[i + 1]!;
      break;
    }
  }
  if (t >= keys[keys.length - 1]![0]) a = b;
  const k = a === b ? 1 : (t - a[0]) / (b[0] - a[0]);
  const tintOf = (key: typeof a): { top: number; bottom: number; w: number } => key[1] ? { ...key[1], w: key[2] } : { ...base, w: 0 };
  const ta = tintOf(a);
  const tb = tintOf(b);
  const top = lerpColor(lerpColor(base.top, ta.top, ta.w), lerpColor(base.top, tb.top, tb.w), k);
  const bottom = lerpColor(lerpColor(base.bottom, ta.bottom, ta.w), lerpColor(base.bottom, tb.bottom, tb.w), k);
  return { top, bottom };
}
