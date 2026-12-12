import { describe, expect, it } from 'vitest';
import { centroid, integratedLufs, maxMomentaryLufs, onsets, samplePeakDb, truePeakDb } from './audio-dsp.ts';

/** The analyzer math (spec §6.2 checks) proven on signals with known answers. */
const SR = 48000;
function sine(freq: number, amp: number, secs: number, phase = 0): Float32Array {
  const n = Math.round(secs * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR + phase);
  return out;
}

describe('BS.1770 loudness', () => {
  it('a 0 dBFS 997 Hz sine in one channel reads -3.01 LUFS; -20 dBFS reads -23.01', () => {
    const silent = new Float32Array(SR * 5);
    expect(integratedLufs([sine(997, 1, 5), silent], SR)).toBeCloseTo(-3.01, 1);
    expect(integratedLufs([sine(997, 0.1, 5), silent], SR)).toBeCloseTo(-23.01, 1);
  });

  it('two identical channels are +3 dB; silence is gated out', () => {
    const s = sine(997, 0.1, 5);
    expect(integratedLufs([s, s], SR)).toBeCloseTo(-20.0, 1);
    const half = new Float32Array(SR * 10);
    half.set(s, 0);
    // edge blocks (part sine, part silence) pass the relative gate: a fraction of a dB lower, as BS.1770 specifies
    expect(integratedLufs([half, half], SR)).toBeCloseTo(-20.0, 0);
  });

  it('max momentary loudness (400 ms) of a short burst', () => {
    const burst = new Float32Array(SR * 2);
    burst.set(sine(997, 0.1, 0.5), SR / 2);
    expect(maxMomentaryLufs([burst, burst], SR)).toBeCloseTo(-20.0, 0);
  });
});

describe('peaks', () => {
  it('true peak (4x oversampled) finds an inter-sample peak the sample peak misses', () => {
    // fs/4 sine with a 45 deg phase: every sample is +-0.707, the waveform peaks at 1.0
    const s = sine(SR / 4, 1, 0.5, Math.PI / 4);
    expect(samplePeakDb([s])).toBeCloseTo(-3.01, 1);
    expect(truePeakDb([s], SR)).toBeGreaterThan(-0.6);
    expect(truePeakDb([s], SR)).toBeLessThan(0.3);
  });
});

describe('onsets and spectra', () => {
  it('detects clicks within 2 ms of where they are', () => {
    const x = new Float32Array(SR * 2);
    const at = [0.25, 0.5, 0.75, 1.125, 1.5];
    for (const t of at) {
      const i0 = Math.round(t * SR);
      for (let i = 0; i < 2400; i++) x[i0 + i] = Math.exp(-i / 300) * Math.sin(i * 0.3);
    }
    const found = onsets(x, SR);
    expect(found.length).toBe(at.length);
    found.forEach((t, i) => expect(Math.abs(t - at[i]!)).toBeLessThan(0.002));
  });

  it('spectral centroid of a pure tone is its frequency', () => {
    expect(centroid(sine(200, 0.5, 2), SR)).toBeGreaterThan(180);
    expect(centroid(sine(200, 0.5, 2), SR)).toBeLessThan(230);
    expect(centroid(sine(2000, 0.5, 2), SR)).toBeGreaterThan(1900);
    expect(centroid(sine(2000, 0.5, 2), SR)).toBeLessThan(2100);
  });
});
