/**
 * Renders PUFFBACK movement 1 (spec §6.2) offline into time-aligned looping stems:
 *   node scripts/render-puffback-music.ts
 * -> games/puffback/public/audio/m1/{drums,bass,arp,pad,lead,bell,boss}.{ogg,mp3} (ogg = Opus, mp3 = fallback)
 * -> games/puffback/src/audio/chords.json (bar -> chord + pentatonic, read by the runtime for melodic SFX)
 * -> games/puffback/audio/m1-notes.json (generator log for the analyzer: every note with its bar)
 * -> docs/specs/puffback/audio/m1-preview.mp3 (a build-up B0 -> B4 -> boss, for the owner's ears)
 * Every stem is a circular buffer (notes that ring past the end wrap to the start; reverb/delay run over two passes),
 * so each loops seamlessly; ducking is keyed from the kick; a linked limiter sets the full mix to -16 LUFS.
 * Needs ffmpeg (libopus, libmp3lame). Deterministic.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BARS, BPM, KEY, LEAD, PROGRESSION, SCALE, STEPS, arpNotes, bassNotes, bellNotes, bossNotes, chordAt, drumHits, padNotes,
} from '../games/puffback/audio/m1-score.ts';
import { integratedLufs, samplePeakDb } from './lib/audio-dsp.ts';
import { renderSfx } from './lib/sfx-render.ts';
import { MASTER_GAIN, SFX, SFX_GAIN, type SfxId } from '../games/puffback/src/audio/sfxdefs.ts';
import {
  OnePole, SVF, addInto, adsr, applyGain, duckLoop, limiterGain, mixIn, mtof, osc, pingPongLoop, reverbLoop, rng, stereo,
  sumStereo, wavBytes, type Stereo,
} from './lib/audio-synth.ts';

const SR = 48000;
const STEP = 60 / BPM / 4;
const STEP_S = Math.round(STEP * SR);
const N = BARS * STEPS * STEP_S;
const OUT = 'games/puffback/public/audio/m1';
const TMP = '.tmp/puffback-audio';
const TARGET_LUFS = -16;
const CEILING_DB = -2.2;
/** Wrapped pre/post-roll in each file (s): the player loops inside it, so neither loop point sits at a codec edge. */
const PAD = 24000;

const noise = rng(20261212);

// ---------------------------------------------------------------- voices (mono Float32Array)

function buf(sec: number): Float32Array {
  return new Float32Array(Math.round(sec * SR));
}

function kick(v: number): Float32Array {
  const o = buf(0.45);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const f = 52 + 130 * Math.exp(-t / 0.03);
    ph += f / SR;
    const body = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.13);
    const click = t < 0.006 ? (noise() * 2 - 1) * (1 - t / 0.006) * 0.35 : 0;
    o[i] = Math.tanh((body + click) * 1.6) * v * 0.9;
  }
  return o;
}

function snare(v: number): Float32Array {
  const o = buf(0.3);
  const hp = new OnePole();
  const lp = new OnePole();
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const n = lp.lowpass(hp.highpass(noise() * 2 - 1, 900, SR), 7000, SR) * Math.exp(-t / 0.11);
    ph += (185 + 60 * Math.exp(-t / 0.02)) / SR;
    const body = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.06) * 0.6;
    o[i] = (n * 0.9 + body) * v * 0.55;
  }
  return o;
}

function clap(v: number): Float32Array {
  const o = buf(0.25);
  const f = new SVF();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    let env = 0;
    for (const d of [0, 0.011, 0.022]) if (t >= d) env = Math.max(env, Math.exp(-(t - d) / (d === 0.022 ? 0.07 : 0.008)));
    // band-passed noise (an SVF low-pass of a high-passed burst)
    o[i] = f.run((noise() * 2 - 1) * env, 2200, SR, 1.4) * v * 0.9;
  }
  return o;
}

function hat(v: number, open: boolean): Float32Array {
  const o = buf(open ? 0.32 : 0.06);
  const hp1 = new OnePole();
  const hp2 = new OnePole();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const n = hp2.highpass(hp1.highpass(noise() * 2 - 1, 6500, SR), 6500, SR);
    o[i] = n * Math.exp(-t / (open ? 0.12 : 0.02)) * v * 0.6;
  }
  return o;
}

function crash(v: number): Float32Array {
  const o = buf(1.8);
  const hp = new OnePole();
  const lp = new OnePole();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const n = lp.lowpass(hp.highpass(noise() * 2 - 1, 3800, SR), 11000, SR);
    o[i] = n * Math.exp(-t / 0.55) * (t < 0.004 ? t / 0.004 : 1) * v * 0.28;
  }
  return o;
}

/** Reverse cymbal: filtered noise rising over one beat, cut right at the next downbeat (rendered from step 12). */
function swell(v: number): Float32Array {
  const len = 4 * STEP;
  const o = buf(len);
  const hp = new OnePole();
  const f = new SVF();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const k = t / len;
    const n = f.run(hp.highpass(noise() * 2 - 1, 1500, SR), 2000 + 6000 * k * k, SR, 0.9);
    o[i] = n * k ** 1.6 * v * 1.5 * (i > o.length - 24 ? (o.length - i) / 24 : 1);
  }
  return o;
}

function bass(m: number, dur: number): Float32Array {
  const o = buf(dur + 0.08);
  const f = mtof(m);
  const flt = new SVF();
  const hpf = new OnePole();
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const dt = f / SR;
    p1 = (p1 + dt) % 1;
    p2 = (p2 + dt * 0.5) % 1;
    const env = adsr(t, dur, 0.004, 0.12, 0.72, 0.05);
    const cut = 420 + 1500 * Math.exp(-t / 0.06);
    const x = osc('pulse25', p1, dt) * 0.7 + Math.sin(2 * Math.PI * p1) * 0.45 + osc('saw', p2, dt * 0.5) * 0;
    o[i] = hpf.highpass(flt.run(x, cut, SR, 1.1), 45, SR) * env * 0.75;
  }
  return o;
}

function arp(m: number, dur: number): Float32Array {
  const o = buf(dur + 0.12);
  const f = mtof(m);
  let p = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const dt = f / SR;
    p = (p + dt) % 1;
    o[i] = osc('pulse12', p, dt) * Math.exp(-t / 0.075) * (t < 0.002 ? t / 0.002 : 1) * 0.35;
  }
  return o;
}

function pad(m: number, dur: number): Stereo {
  const n = Math.round((dur + 0.6) * SR);
  const out = stereo(n);
  const f = mtof(m);
  const dets = [-0.11, 0, 0.12];
  for (let c = 0; c < 2; c++) {
    const flt = new SVF();
    const ph = dets.map((_, k) => (k * 0.31 + c * 0.17) % 1);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let x = 0;
      dets.forEach((d, k) => {
        const fd = f * 2 ** ((d + (c ? 0.03 : -0.03)) / 12);
        const dt = fd / SR;
        ph[k] = (ph[k]! + dt) % 1;
        x += osc('saw', ph[k]!, dt);
      });
      const env = adsr(t, dur, 0.22, 0.4, 0.85, 0.45);
      const cut = 1500 + 1100 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.25 * t + c));
      out[c]![i] = flt.run(x / 3, cut, SR, 0.8) * env * 0.5;
    }
  }
  return out;
}

function lead(m: number, dur: number, boss = false): Float32Array {
  const o = buf(dur + 0.15);
  const f = mtof(m);
  const flt = new SVF();
  let p1 = 0;
  let p2 = 0.4;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const vib = t > 0.14 ? Math.sin(2 * Math.PI * 5.6 * t) * 0.0085 * Math.min(1, (t - 0.14) / 0.12) : 0;
    const fv = f * (1 + vib);
    const dt = fv / SR;
    p1 = (p1 + dt) % 1;
    p2 = (p2 + dt * 1.006) % 1;
    let x: number;
    let env: number;
    if (boss) {
      x = Math.tanh((osc('saw', p1, dt) + osc('saw', p2, dt * 1.006) + osc('square', (p1 * 0.5) % 1, dt * 0.5) * 0.5) * 1.3);
      env = adsr(t, dur, 0.004, 0.09, 0.75, 0.06);
      o[i] = flt.run(x, 1600 + 1800 * Math.exp(-t / 0.1), SR, 1.1) * env * 0.3;
    } else {
      x = osc('square', p1, dt) * 0.7 + osc('saw', p2, dt * 1.006) * 0.3;
      env = adsr(t, dur, 0.006, 0.18, 0.78, 0.09);
      o[i] = flt.run(x, 4800 + 3000 * Math.exp(-t / 0.15), SR, 0.8) * env * 0.36;
    }
  }
  return o;
}

function bell(m: number, dur: number): Float32Array {
  const o = buf(dur + 1.0);
  const f = mtof(m);
  let pc = 0;
  let pm = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    pm += (f * 3.5) / SR;
    const idx = 2.4 * Math.exp(-t / 0.18);
    pc += f / SR;
    const x = Math.sin(2 * Math.PI * pc + idx * Math.sin(2 * Math.PI * pm));
    o[i] = x * Math.exp(-t / 0.45) * (t < 0.002 ? t / 0.002 : 1) * 0.42;
  }
  return o;
}

// ---------------------------------------------------------------- score -> stems

type Log = { stem: string; bar: number; step: number; len: number; midi: number };
const log: Log[] = [];
const drumLog: Array<{ bar: number; step: number; hit: string }> = [];
const kicks: number[] = [];
const at = (bar: number, step: number): number => (bar * STEPS + step) * STEP_S;

const S: Record<string, Stereo> = {};
for (const k of ['drums', 'bass', 'arp', 'pad', 'lead', 'bell', 'boss']) S[k] = stereo(N);

for (let bar = 0; bar < BARS; bar++) {
  for (const [step, hit, v] of drumHits(bar)) {
    drumLog.push({ bar, step, hit });
    const i0 = at(bar, step);
    if (hit === 'kick') {
      mixIn(S.drums!, kick(v), i0, 1, 0);
      kicks.push(i0 / SR);
    } else if (hit === 'snare') mixIn(S.drums!, snare(v), i0, 1, 0.05);
    else if (hit === 'clap') mixIn(S.drums!, clap(v), i0, 0.8, -0.08);
    else if (hit === 'hat') mixIn(S.drums!, hat(v, false), i0, 1, 0.25);
    else if (hit === 'ohat') mixIn(S.drums!, hat(v, true), i0, 1, 0.3);
    else if (hit === 'swell') mixIn(S.drums!, swell(v), i0, 1, 0);
    else mixIn(S.drums!, crash(v), i0, 1, -0.2);
  }
  for (const [step, len, m] of bassNotes(bar)) {
    log.push({ stem: 'bass', bar, step, len, midi: m });
    mixIn(S.bass!, bass(m, len * STEP * 0.92), at(bar, step), 1, 0);
  }
  arpNotes(bar).forEach(([step, len, m], i) => {
    log.push({ stem: 'arp', bar, step, len, midi: m });
    mixIn(S.arp!, arp(m, len * STEP), at(bar, step), 1, i % 2 ? 0.35 : -0.35);
  });
  for (const [step, len, m] of padNotes(bar)) {
    log.push({ stem: 'pad', bar, step, len, midi: m });
    const p = pad(m, len * STEP);
    const i0 = at(bar, step);
    for (let i = 0; i < p[0].length; i++) {
      const k = (i0 + i) % N;
      S.pad![0][k] += p[0][i]!;
      S.pad![1][k] += p[1][i]!;
    }
  }
  for (const [step, len, m] of LEAD[bar]!) {
    log.push({ stem: 'lead', bar, step, len, midi: m });
    mixIn(S.lead!, lead(m, len * STEP * 0.95), at(bar, step), 1, 0.05);
  }
  for (const [step, len, m] of bellNotes(bar)) {
    log.push({ stem: 'bell', bar, step, len, midi: m });
    mixIn(S.bell!, bell(m, len * STEP), at(bar, step), 1, step < 8 ? -0.4 : 0.4);
  }
  for (const [step, len, m] of bossNotes(bar)) {
    log.push({ stem: 'boss', bar, step, len, midi: m });
    mixIn(S.boss!, lead(m, len * STEP * 0.9, true), at(bar, step), 1, 0);
  }
}

// ---------------------------------------------------------------- effects, ducking, levels

function fx(name: string, rev: number, del: number, delSec = 0.375, fb = 0.35): void {
  const dry = S[name]!;
  const wet = stereo(N);
  if (rev > 0) addInto(wet, reverbLoop(dry, SR, 0.86, 0.3), rev);
  if (del > 0) addInto(wet, pingPongLoop(dry, SR, delSec, fb), del);
  addInto(dry, wet);
}
fx('drums', 0.12, 0);
fx('arp', 0.3, 0.32);
fx('pad', 0.55, 0);
fx('lead', 0.28, 0.2);
fx('bell', 0.6, 0.25, 0.25);
fx('boss', 0.22, 0.16);
duckLoop(S.bass!, SR, kicks, 0.4, 0.09);
duckLoop(S.arp!, SR, kicks, 0.3, 0.1);
duckLoop(S.pad!, SR, kicks, 0.55, 0.16);
duckLoop(S.lead!, SR, kicks, 0.15, 0.1);
duckLoop(S.bell!, SR, kicks, 0.2, 0.1);
duckLoop(S.boss!, SR, kicks, 0.15, 0.1);

const LEVEL: Record<string, number> = { drums: 1, bass: 0.42, arp: 0.6, pad: 0.38, lead: 1.0, bell: 0.55, boss: 0.95 };
for (const [k, g] of Object.entries(LEVEL)) applyGain(S[k]!, g);

const FULL = ['drums', 'bass', 'arp', 'pad', 'lead', 'bell'];
const BOSS_MIX = ['drums', 'bass', 'arp', 'pad', 'boss', 'bell'];
const ceiling = 10 ** (CEILING_DB / 20);
let applied = 1;
for (let iter = 0; iter < 3; iter++) {
  const full = sumStereo(FULL.map((k) => S[k]!));
  const loud = integratedLufs(full, SR);
  const g = 10 ** ((TARGET_LUFS - loud) / 20);
  for (const k of Object.keys(S)) applyGain(S[k]!, g);
  applied *= g;
  // linked limiter: the gain curve of the louder of the full mix and the boss mix, applied to every stem
  const gf = limiterGain(sumStereo(FULL.map((k) => S[k]!)), SR, ceiling);
  const gb = limiterGain(sumStereo(BOSS_MIX.map((k) => S[k]!)), SR, ceiling);
  const gm = new Float32Array(N);
  for (let i = 0; i < N; i++) gm[i] = Math.min(gf[i]!, gb[i]!);
  for (const k of Object.keys(S)) applyGain(S[k]!, gm);
  console.log(`[render] pass ${iter}: pre-limit ${loud.toFixed(2)} LUFS, gain ${(20 * Math.log10(g)).toFixed(2)} dB`);
}
console.log(`[render] full mix ${integratedLufs(sumStereo(FULL.map((k) => S[k]!)), SR).toFixed(2)} LUFS (total gain ${(20 * Math.log10(applied)).toFixed(1)} dB)`);

// ---------------------------------------------------------------- write

mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
mkdirSync('docs/specs/puffback/audio', { recursive: true });
const enc = (wav: string, base: string): void => {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'constrained', `${base}.ogg`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '80k', `${base}.mp3`]);
};
for (const [k, b] of Object.entries(S)) {
  const wav = join(TMP, `${k}.wav`);
  const padded = stereo(N + 2 * PAD);
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < N + 2 * PAD; i++) padded[c]![i] = b[c]![(i - PAD + N) % N]!;
  }
  writeFileSync(wav, wavBytes(padded, SR));
  enc(wav, join(OUT, k));
}

// The owner's listening preview: B0 -> B1 -> B2 -> B3 -> B4 -> boss, one half-loop or loop each.
const sections: Array<[string[], number]> = [
  [['drums', 'bass'], 8], [['drums', 'bass', 'arp'], 8], [['drums', 'bass', 'arp', 'pad'], 16],
  [['drums', 'bass', 'arp', 'pad', 'lead'], 16], [FULL, 16], [BOSS_MIX, 16],
];
const total = sections.reduce((a, [, b]) => a + b, 0) * STEPS * STEP_S;
const prev = stereo(total);
let pos = 0;
let bar = 0;
for (const [layers, bars] of sections) {
  const len = bars * STEPS * STEP_S;
  for (let i = 0; i < len; i++) {
    const src = ((bar * STEPS * STEP_S) + i) % N;
    for (const k of layers) {
      prev[0][pos + i] += S[k]![0][src]!;
      prev[1][pos + i] += S[k]![1][src]!;
    }
  }
  pos += len;
  bar += bars;
}
const pw = join(TMP, 'preview.wav');
writeFileSync(pw, wavBytes(prev, SR));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pw, '-c:a', 'libmp3lame', '-b:a', '112k', 'docs/specs/puffback/audio/m1-preview.mp3']);

// Chord map for the runtime (melodic SFX) and the note log for the analyzer.
const bars = Array.from({ length: BARS }, (_, b) => {
  const [a, c2] = PROGRESSION[b]!;
  const A = chordAt(b, 0);
  const B = chordAt(b, 8);
  return { bar: b, chord: c2 ? `${a}/${c2}` : a, first: { name: A.name, root: A.root % 12, penta: A.penta }, second: { name: B.name, root: B.root % 12, penta: B.penta } };
});
writeFileSync('games/puffback/src/audio/chords.json', `${JSON.stringify({
  movement: 1, bpm: BPM, bars: BARS, beatsPerBar: 4, key: KEY, scale: SCALE, sampleRate: SR, loopSamples: N, loopSec: N / SR, padSamples: PAD, padSec: PAD / SR,
  stems: Object.keys(S), chords: bars,
}, null, 1)}\n`);
mkdirSync('games/puffback/audio', { recursive: true });
writeFileSync('games/puffback/audio/m1-notes.json', `${JSON.stringify({ bpm: BPM, scale: SCALE, step: STEP, notes: log, drums: drumLog })}\n`);
// Per-SFX gains: each voice set normalised to its target peak at the bus (default -4 dBFS), so a hit and a chime sit
// where they should over the music (R34) whatever their raw voice levels.
const sfxGains: Record<string, number> = {};
for (const id of Object.keys(SFX) as SfxId[]) {
  const x = renderSfx(SFX[id], SR);
  const peak = samplePeakDb([x]) + 20 * Math.log10(SFX_GAIN * MASTER_GAIN);
  const want = SFX[id].peak ?? -4;
  sfxGains[id] = Math.round(Math.min(6, Math.max(0.25, 10 ** ((want - peak) / 20))) * 1000) / 1000;
}
writeFileSync('games/puffback/src/audio/sfx-gains.json', `${JSON.stringify(sfxGains, null, 1)}\n`);
console.log(`[render] ${Object.keys(S).length} stems x ${(N / SR).toFixed(1)} s -> ${OUT}; ${log.length} notes logged`);
