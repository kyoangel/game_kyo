import { describe, expect, it } from 'vitest';
import { hex, lerpColor, PAL, skyColors } from './palette.ts';

describe('palette', () => {
  it('hex parses #rrggbb', () => {
    expect(hex('#FF2E63')).toBe(0xff2e63);
  });
  it('lerpColor blends channels', () => {
    expect(lerpColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(lerpColor(0x123456, 0xabcdef, 0)).toBe(0x123456);
    expect(lerpColor(0x123456, 0xabcdef, 1)).toBe(0xabcdef);
  });
  it('sky goes from the B0 dusk to the B4 full-Bloom gradient (spec §6.1)', () => {
    expect(skyColors(0)).toEqual({ top: PAL.skyB0Top, bottom: PAL.skyB0Bottom });
    expect(skyColors(4)).toEqual({ top: PAL.skyB4Top, bottom: PAL.skyB4Bottom });
    const mid = skyColors(2);
    expect(mid.top).not.toBe(PAL.skyB0Top);
    expect(mid.top).not.toBe(PAL.skyB4Top);
  });
  it('clamps out-of-range Bloom', () => {
    expect(skyColors(-3)).toEqual(skyColors(0));
    expect(skyColors(9)).toEqual(skyColors(4));
  });
});

describe('sky drift (§3.8: dawn -> day -> sunset -> night over 12 min)', () => {
  it('t = 0 is the plain Bloom sky; later the sky tints toward sunset and night but never fully', async () => {
    const { skyAt } = await import('./palette.ts');
    expect(skyAt(2, 0)).toEqual(skyColors(2));
    const sunset = skyAt(0, 330);
    expect(sunset.top).not.toBe(skyColors(0).top);
    const night = skyAt(0, 600);
    expect(night.top).not.toBe(sunset.top);
    // capped tint keeps hazards readable
    expect(skyAt(4, 99999).top).not.toBe(0x1b1f4b);
  });
});
