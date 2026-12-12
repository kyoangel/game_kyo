/**
 * A tiny offline synthesiser for rendering game music and SFX in Node (no WebAudio): band-limited oscillators
 * (polyBLEP), envelopes, state-variable filters, FM bells, noise drums, Freeverb, a ping-pong delay, sidechain-style
 * ducking and a linked look-ahead limiter. Buffers are stereo Float32Array pairs; notes are mixed into a circular
 * buffer so a loop is seamless by construction (a note that rings past the loop end wraps onto the start).
 */
export type Stereo = [Float32Array, Float32Array];

export const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export function stereo(n: number): Stereo {
  return [new Float32Array(n), new Float32Array(n)];
}

/** Deterministic noise (mulberry32) so renders are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

export type Wave = 'sine' | 'tri' | 'saw' | 'square' | 'pulse25' | 'pulse12';

/** One band-limited oscillator sample at phase `ph` (0..1) with phase increment `dt`. */
export function osc(w: Wave, ph: number, dt: number): number {
  switch (w) {
    case 'sine':
      return Math.sin(ph * 2 * Math.PI);
    case 'tri':
      return 1 - 4 * Math.abs(ph - 0.5);
    case 'saw':
      return 2 * ph - 1 - blep(ph, dt);
    default: {
      const duty = w === 'square' ? 0.5 : w === 'pulse25' ? 0.25 : 0.125;
      let v = ph < duty ? 1 : -1;
      v += blep(ph, dt);
      v -= blep((ph + 1 - duty) % 1, dt);
      // remove the DC of a narrow pulse
      return v - (2 * duty - 1);
    }
  }
}

/** ADSR value at time t (s) for a note held `hold` s. */
export function adsr(t: number, hold: number, a: number, d: number, s: number, r: number): number {
  let v: number;
  if (t < a) v = t / a;
  else if (t < a + d) v = 1 - (1 - s) * ((t - a) / d);
  else v = s;
  if (t > hold) {
    const at = hold < a ? hold / a : hold < a + d ? 1 - (1 - s) * ((hold - a) / d) : s;
    v = at * Math.exp(-(t - hold) / Math.max(1e-4, r / 4));
  }
  return v;
}

/** Chamberlin state-variable low-pass (per voice state). */
export class SVF {
  private lp = 0;
  private bp = 0;
  run(x: number, cutoff: number, sr: number, q = 0.7): number {
    const f = 2 * Math.sin((Math.PI * Math.min(cutoff, sr / 6)) / sr);
    const damp = 1 / q;
    this.lp += f * this.bp;
    const hp = x - this.lp - damp * this.bp;
    this.bp += f * hp;
    return this.lp;
  }
}

export class OnePole {
  private y = 0;
  lowpass(x: number, cutoff: number, sr: number): number {
    const a = Math.exp((-2 * Math.PI * cutoff) / sr);
    this.y = (1 - a) * x + a * this.y;
    return this.y;
  }
  highpass(x: number, cutoff: number, sr: number): number {
    return x - this.lowpass(x, cutoff, sr);
  }
}

/** Adds `mono` (gain, pan -1..1, equal power) into a circular stereo buffer at sample `at`. */
export function mixIn(dst: Stereo, mono: Float32Array, at: number, gain = 1, pan = 0): void {
  const n = dst[0].length;
  const a = ((pan + 1) * Math.PI) / 4;
  const gl = Math.cos(a) * gain * Math.SQRT2;
  const gr = Math.sin(a) * gain * Math.SQRT2;
  for (let i = 0; i < mono.length; i++) {
    const k = (at + i) % n;
    dst[0][k] += mono[i]! * gl;
    dst[1][k] += mono[i]! * gr;
  }
}

// ---------------------------------------------------------------- effects

class Comb {
  private buf: Float32Array;
  private i = 0;
  private store = 0;
  private readonly feedback: number;
  private readonly damp: number;
  constructor(len: number, feedback: number, damp: number) {
    this.buf = new Float32Array(len);
    this.feedback = feedback;
    this.damp = damp;
  }
  run(x: number): number {
    const y = this.buf[this.i]!;
    this.store = y * (1 - this.damp) + this.store * this.damp;
    this.buf[this.i] = x + this.store * this.feedback;
    this.i = (this.i + 1) % this.buf.length;
    return y;
  }
}

class AllPass {
  private buf: Float32Array;
  private i = 0;
  constructor(len: number) {
    this.buf = new Float32Array(len);
  }
  run(x: number): number {
    const b = this.buf[this.i]!;
    const y = -x + b;
    this.buf[this.i] = x + b * 0.5;
    this.i = (this.i + 1) % this.buf.length;
    return y;
  }
}

/**
 * Freeverb on a looped stereo buffer: processed over two passes of the loop and the second pass kept, so the tail
 * that rings past the loop end is already present at its start (seamless loop). Returns the wet signal only.
 */
export function reverbLoop(src: Stereo, sr: number, room = 0.84, damp = 0.25, preDelaySec = 0.012): Stereo {
  const k = sr / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const aps = [556, 441, 341, 225];
  const mk = (spread: number) => ({
    c: combs.map((l) => new Comb(Math.round((l + spread) * k), room, damp)),
    a: aps.map((l) => new AllPass(Math.round((l + spread) * k))),
  });
  const L = mk(0);
  const R = mk(23);
  const n = src[0].length;
  const out = stereo(n);
  const pre = Math.round(preDelaySec * sr);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const j = (i - pre + n) % n;
      const x = (src[0][j]! + src[1][j]!) * 0.015;
      let l = 0;
      let r = 0;
      for (const c of L.c) l += c.run(x);
      for (const c of R.c) r += c.run(x);
      for (const a of L.a) l = a.run(l);
      for (const a of R.a) r = a.run(r);
      if (pass === 1) {
        out[0][i] = l;
        out[1][i] = r;
      }
    }
  }
  return out;
}

/** Ping-pong delay on a looped buffer (two passes, seamless), wet only, with a damped feedback path. */
export function pingPongLoop(src: Stereo, sr: number, delaySec: number, feedback = 0.4, tone = 3500): Stereo {
  const n = src[0].length;
  const d = Math.round(delaySec * sr);
  const out = stereo(n);
  const bl = new Float32Array(d);
  const br = new Float32Array(d);
  const fl = new OnePole();
  const fr = new OnePole();
  let w = 0;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) {
      const dl = bl[w]!;
      const dr = br[w]!;
      const inMono = (src[0][i]! + src[1][i]!) * 0.5;
      bl[w] = fl.lowpass(inMono + dr * feedback, tone, sr);
      br[w] = fr.lowpass(dl * feedback, tone, sr);
      w = (w + 1) % d;
      if (pass === 2) {
        out[0][i] = dl;
        out[1][i] = dr;
      }
    }
  }
  return out;
}

/** Sidechain-style duck: gain dips by `depth` at each trigger and recovers with time constant `tau` (s). */
export function duckLoop(buf: Stereo, sr: number, triggers: number[], depth: number, tau = 0.12, attack = 0.004): void {
  const n = buf[0].length;
  const env = new Float32Array(n).fill(1);
  const len = Math.round(tau * 6 * sr);
  for (const t of triggers) {
    const i0 = Math.round(t * sr);
    for (let i = 0; i < len; i++) {
      const s = i / sr;
      const shape = s < attack ? s / attack : Math.exp(-(s - attack) / tau);
      const g = 1 - depth * shape;
      const k = (i0 + i) % n;
      env[k] = Math.min(env[k]!, g);
    }
  }
  for (let i = 0; i < n; i++) {
    buf[0][i] *= env[i]!;
    buf[1][i] *= env[i]!;
  }
}

/**
 * Linked look-ahead limiter gain curve for a looped stereo signal: the returned per-sample gain keeps |x| under
 * `ceiling` (linear), attacking over the look-ahead and releasing with `release` s. Computed over two loop passes.
 */
export function limiterGain(mix: Stereo, sr: number, ceiling: number, lookSec = 0.005, release = 0.09): Float32Array {
  const n = mix[0].length;
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(mix[0][i]!), Math.abs(mix[1][i]!));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  // look-ahead minimum, then a moving average over the same window (a ramp that reaches full reduction at the peak),
  // then an exponential release toward unity.
  const la = Math.max(1, Math.round(lookSec * sr));
  const minAhead = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = 1;
    for (let j = 0; j <= la; j++) m = Math.min(m, need[(i + j) % n]!);
    minAhead[i] = m;
  }
  const avg = new Float32Array(n);
  let acc = 0;
  for (let j = -la; j <= 0; j++) acc += minAhead[(j + n) % n]!;
  for (let i = 0; i < n; i++) {
    avg[i] = acc / (la + 1);
    acc += minAhead[(i + 1) % n]! - minAhead[(i - la + n) % n]!;
  }
  const g = new Float32Array(n);
  const rel = Math.exp(-1 / (release * sr));
  let y = 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      y = Math.min(avg[i]!, y + (1 - y) * (1 - rel));
      if (pass === 1) g[i] = y;
    }
  }
  return g;
}

export function applyGain(buf: Stereo, g: Float32Array | number): void {
  const n = buf[0].length;
  for (let i = 0; i < n; i++) {
    const k = typeof g === 'number' ? g : g[i]!;
    buf[0][i] *= k;
    buf[1][i] *= k;
  }
}

export function addInto(dst: Stereo, src: Stereo, gain = 1): void {
  for (let c = 0; c < 2; c++) {
    const d = dst[c]!;
    const s = src[c]!;
    for (let i = 0; i < d.length; i++) d[i] += s[i]! * gain;
  }
}

export function sumStereo(parts: Stereo[]): Stereo {
  const out = stereo(parts[0]![0].length);
  for (const p of parts) addInto(out, p);
  return out;
}

// ---------------------------------------------------------------- WAV

export function wavBytes(buf: Stereo, sr: number): Buffer {
  const n = buf[0].length;
  const out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + n * 4, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(sr, 24);
  out.writeUInt32LE(sr * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 2; c++) {
      const v = Math.max(-1, Math.min(1, buf[c]![i]!));
      out.writeInt16LE(Math.round(v * 32767), 44 + i * 4 + c * 2);
    }
  }
  return out;
}
