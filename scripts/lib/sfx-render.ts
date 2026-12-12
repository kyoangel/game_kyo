/**
 * Offline renderer for the data-driven SFX voices (`games/puffback/src/audio/sfxdefs.ts`), matching the runtime's
 * WebAudio semantics: oscillators with an exponential f0 -> f1 glide and an exponential attack/decay gain envelope,
 * white noise through an RBJ biquad whose frequency glides f -> f1. Mono Float32Array at `sr`.
 */
import type { SfxDef } from '../../games/puffback/src/audio/sfxdefs.ts';
import { osc, rng, type Wave } from './audio-synth.ts';

const WAVE: Record<string, Wave> = { sine: 'sine', triangle: 'tri', square: 'square', sawtooth: 'saw' };

function biquad(type: 'lowpass' | 'highpass' | 'bandpass', f: number, q: number, sr: number) {
  const w0 = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr;
  const alpha = Math.sin(w0) / (2 * q);
  const c = Math.cos(w0);
  let b0: number;
  let b1: number;
  let b2: number;
  if (type === 'lowpass') {
    b0 = (1 - c) / 2;
    b1 = 1 - c;
    b2 = (1 - c) / 2;
  } else if (type === 'highpass') {
    b0 = (1 + c) / 2;
    b1 = -(1 + c);
    b2 = (1 + c) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const a0 = 1 + alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * c) / a0, a2: (1 - alpha) / a0 };
}

/** Renders one SFX; melodic voices use `baseHz` x pentatonic steps from `penta` (semitones of a major pentatonic). */
export function renderSfx(def: SfxDef, sr: number, baseHz = 523.25): Float32Array {
  const PENTA = [0, 2, 4, 7, 9];
  let len = 0;
  for (const v of def.voices) len = Math.max(len, (v.at ?? 0) + v.dur + 0.05);
  const out = new Float32Array(Math.ceil(len * sr));
  const rnd = rng(7);
  for (const v of def.voices) {
    const i0 = Math.round((v.at ?? 0) * sr);
    const n = Math.round(v.dur * sr);
    if (v.k === 'tone') {
      let f0 = v.f0 ?? 440;
      let f1 = v.f1;
      if (v.step !== undefined) {
        const s = v.step;
        f0 = baseHz * 2 ** ((PENTA[s % 5]! + 12 * Math.floor(s / 5)) / 12);
        f1 = v.glide ? f0 * v.glide : undefined;
      }
      const attack = v.attack ?? 0.004;
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const f = f1 !== undefined ? f0 * (f1 / f0) ** (t / v.dur) : f0;
        const dt = f / sr;
        ph = (ph + dt) % 1;
        const env = t < attack ? 0.0001 * (v.vol / 0.0001) ** (t / attack) : v.vol * (0.0001 / v.vol) ** ((t - attack) / Math.max(1e-4, v.dur - attack));
        out[i0 + i] += osc(WAVE[v.w]!, ph, dt) * env;
      }
    } else {
      let x1 = 0;
      let x2 = 0;
      let y1 = 0;
      let y2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const f = v.f1 !== undefined ? v.f * (v.f1 / v.f) ** (t / v.dur) : v.f;
        const c = biquad(v.filter, f, v.q ?? 0.8, sr);
        const x = rnd() * 2 - 1;
        const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        const env = v.vol * (0.0001 / v.vol) ** (t / v.dur);
        out[i0 + i] += y * env;
      }
    }
  }
  return out;
}
