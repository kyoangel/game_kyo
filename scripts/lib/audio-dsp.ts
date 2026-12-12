/**
 * Offline audio analysis for `scripts/audio-check.ts` (spec §6.2): BS.1770-4 loudness (K-weighting, 400 ms blocks,
 * absolute -70 / relative -10 LU gates), 4x oversampled true peak, sample peak, onset times and spectral centroid.
 * Pure functions over Float32Array channels; no dependencies.
 */

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function kWeighting(sr: number): [Biquad, Biquad] {
  // pyloudnorm / BS.1770 coefficients derived for any rate.
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr);
  const Vh = 10 ** (G / 20);
  const Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0,
    b1: (2 * (K * K - Vh)) / a0,
    b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q + K * K) / a0,
  };
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sr);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [shelf, hp];
}

function filter(x: Float32Array, f: Biquad): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = f.b0 * x[i]! + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1;
    x1 = x[i]!;
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** Mean-square per 400 ms block (hop 100 ms) of the K-weighted channels, summed over channels (G = 1 for L/R). */
function blockPowers(chs: Float32Array[], sr: number, blockSec = 0.4, hopSec = 0.1): number[] {
  const [shelf, hp] = kWeighting(sr);
  const kw = chs.map((c) => filter(filter(c, shelf), hp));
  const n = kw[0]!.length;
  const B = Math.round(blockSec * sr);
  const H = Math.round(hopSec * sr);
  // prefix sums of squares per channel
  const pre = kw.map((c) => {
    const p = new Float64Array(c.length + 1);
    for (let i = 0; i < c.length; i++) p[i + 1] = p[i]! + c[i]! * c[i]!;
    return p;
  });
  const out: number[] = [];
  for (let s = 0; s + B <= n; s += H) {
    let z = 0;
    for (const p of pre) z += (p[s + B]! - p[s]!) / B;
    out.push(z);
  }
  return out;
}

const lufsOf = (z: number): number => -0.691 + 10 * Math.log10(Math.max(z, 1e-20));

export function integratedLufs(chs: Float32Array[], sr: number): number {
  const z = blockPowers(chs, sr);
  const abs = z.filter((v) => lufsOf(v) > -70);
  if (abs.length === 0) return -Infinity;
  const rel = lufsOf(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((v) => lufsOf(v) > rel);
  return lufsOf(gated.reduce((a, b) => a + b, 0) / gated.length);
}

/** The loudest 400 ms window (momentary loudness, LUFS). */
export function maxMomentaryLufs(chs: Float32Array[], sr: number): number {
  const z = blockPowers(chs, sr, 0.4, 0.01);
  return lufsOf(Math.max(0, ...z));
}

export function samplePeakDb(chs: Float32Array[]): number {
  let m = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]!));
  return 20 * Math.log10(Math.max(m, 1e-12));
}

/** True peak (dBTP) with 4x oversampling: windowed-sinc interpolation at 1/4, 2/4, 3/4 between samples. */
export function truePeakDb(chs: Float32Array[], _sr: number): number {
  const TAPS = 16;
  const kernels: Float64Array[] = [];
  for (let ph = 1; ph < 4; ph++) {
    const k = new Float64Array(TAPS * 2);
    const frac = ph / 4;
    for (let j = 0; j < TAPS * 2; j++) {
      const t = j - TAPS + 1 - frac;
      const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
      const w = 0.5 + 0.5 * Math.cos((Math.PI * t) / TAPS);
      k[j] = sinc * w;
    }
    kernels.push(k);
  }
  let m = 0;
  for (const c of chs) {
    const n = c.length;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(c[i]!);
      if (a > m) m = a;
      // interpolate only where the signal is near the running peak (speed)
      if (a < m * 0.5 && Math.abs(c[Math.min(n - 1, i + 1)]!) < m * 0.5) continue;
      for (const k of kernels) {
        let v = 0;
        for (let j = 0; j < TAPS * 2; j++) {
          const idx = i - TAPS + 1 + j;
          if (idx >= 0 && idx < n) v += c[idx]! * k[j]!;
        }
        if (Math.abs(v) > m) m = Math.abs(v);
      }
    }
  }
  return 20 * Math.log10(Math.max(m, 1e-12));
}

/** Onset times (s): 1 ms energy frames, a >= 12 dB rise over the previous 25 ms, refined to the first loud sample. */
export function onsets(x: Float32Array, sr: number, riseDb = 12, minGapSec = 0.03): number[] {
  const F = Math.max(1, Math.round(sr / 1000));
  const nf = Math.floor(x.length / F);
  const e = new Float64Array(nf);
  for (let k = 0; k < nf; k++) {
    let s = 0;
    for (let i = k * F; i < (k + 1) * F; i++) s += x[i]! * x[i]!;
    e[k] = s / F;
  }
  let peakAll = 0;
  for (const v of e) peakAll = Math.max(peakAll, v);
  const floor = peakAll * 1e-5;
  const out: number[] = [];
  let last = -Infinity;
  const W = 25;
  for (let k = W; k < nf; k++) {
    let prev = 0;
    for (let j = k - W; j < k; j++) prev += e[j]!;
    prev /= W;
    if (e[k]! < floor) continue;
    if (10 * Math.log10((e[k]! + 1e-20) / (prev + floor)) < riseDb) continue;
    const t0 = k * F;
    if ((t0 - last) / sr < minGapSec) continue;
    // refine: the local peak in the next 10 ms, then the first sample above 15 % of it
    let pk = 0;
    for (let i = t0 - F; i < Math.min(x.length, t0 + 10 * F); i++) pk = Math.max(pk, Math.abs(x[Math.max(0, i)]!));
    let at = t0;
    for (let i = Math.max(0, t0 - 2 * F); i < t0 + 10 * F && i < x.length; i++) {
      if (Math.abs(x[i]!) >= pk * 0.15) {
        at = i;
        break;
      }
    }
    out.push(at / sr);
    last = at;
  }
  return out;
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ar = re[i + j]!;
        const ai = im[i + j]!;
        const br = re[i + j + len / 2]! * cr - im[i + j + len / 2]! * ci;
        const bi = re[i + j + len / 2]! * ci + im[i + j + len / 2]! * cr;
        re[i + j] = ar + br;
        im[i + j] = ai + bi;
        re[i + j + len / 2] = ar - br;
        im[i + j + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** Power-weighted spectral centroid (Hz) over 4096-point Hann frames. */
export function centroid(x: Float32Array, sr: number): number {
  const N = 4096;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  let num = 0;
  let den = 0;
  for (let s = 0; s + N <= x.length; s += N / 2) {
    for (let i = 0; i < N; i++) {
      re[i] = x[s + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const p = re[k]! * re[k]! + im[k]! * im[k]!;
      num += p * ((k * sr) / N);
      den += p;
    }
  }
  return den > 0 ? num / den : 0;
}

export function rmsDb(x: Float32Array, from: number, to: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i]! * x[i]!;
  return 10 * Math.log10(s / Math.max(1, to - from) + 1e-20);
}
