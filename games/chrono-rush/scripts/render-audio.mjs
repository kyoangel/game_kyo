/**
 * Offline 16-bit Fantasy RPG Audio Renderer for Chrono Rush.
 * Synthesizes 4 seamless-loop BGM tracks (Overworld, Hurry-Up Rush, Boss Battle, Village)
 * and 8 crisp RPG SFX, then masters them with ffmpeg to -18 LUFS (music) / -14 LUFS (SFX).
 * 100% original, copyright-safe for CrazyGames.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'public', 'assets', 'audio');
mkdirSync(OUT_DIR, { recursive: true });

const SR = 44100;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function m(name) {
  const sharp = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  const idx = sharp !== 0 ? 2 : 1;
  return NOTE[name[0]] + sharp + 12 * (Number(name.slice(idx)) + 1);
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const square = (duty) => (p) => (p % 1 < duty ? 1 : -1);
const triangle = (p) => 1 - 4 * Math.abs((p % 1) - 0.5);
const saw = (p) => 2 * (p % 1) - 1;
const sine = (p) => Math.sin(2 * Math.PI * p);

class Loop {
  constructor(bpm, steps) {
    this.bpm = bpm;
    this.step = 60 / bpm / 4; // 16th note
    this.n = Math.round(steps * this.step * SR);
    this.buf = new Float32Array(this.n);
    this.seed = 424242;
  }

  add(i, v) {
    this.buf[((i % this.n) + this.n) % this.n] += v;
  }

  noise() {
    this.seed = (this.seed * 1103515245 + 12345) >>> 0;
    return (this.seed / 2 ** 32) * 2 - 1;
  }

  tone(startStep, steps, midi, wave, gain, opts = {}) {
    const start = Math.round(startStep * this.step * SR);
    const len = Math.round(steps * this.step * SR);
    const rel = Math.round((opts.release ?? 0.035) * SR);
    const f = hz(midi);
    const attack = opts.attack ?? 0.005;
    let phase = 0;
    let y1 = 0;
    let y2 = 0;
    for (let k = 0; k < len + rel; k++) {
      const t = k / SR;
      const vib = opts.vibrato && t > 0.1 ? 1 + 0.006 * Math.sin(2 * Math.PI * 5.8 * t) : 1;
      phase += (f * vib) / SR;
      const att = Math.min(1, k / (attack * SR));
      const dec = opts.decay ? Math.max(opts.sustain ?? 0.45, Math.exp(-t / opts.decay)) : 1;
      const env = k < len ? att * dec : att * dec * (1 - (k - len) / rel);
      let v = wave(phase);
      if (opts.cutoff) {
        const fc = opts.cutoffPeak
          ? opts.cutoff + (opts.cutoffPeak - opts.cutoff) * Math.exp(-t / (opts.cutoffDecay ?? 0.1))
          : opts.cutoff;
        const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
        y1 += a * (v - y1);
        y2 += a * (y1 - y2);
        v = y2;
      }
      this.add(start + k, v * env * gain);
    }
  }

  kick(step, gain = 0.5) {
    const s = Math.round(step * this.step * SR);
    let ph = 0;
    for (let k = 0; k < 0.13 * SR; k++) {
      const t = k / SR;
      ph += (52 + 108 * Math.exp(-t / 0.028)) / SR;
      this.add(s + k, Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.048) * gain);
    }
  }

  snare(step, gain = 0.24) {
    const s = Math.round(step * this.step * SR);
    for (let k = 0; k < 0.12 * SR; k++) {
      const t = k / SR;
      this.add(s + k, (this.noise() * 0.78 + 0.32 * Math.sin(2 * Math.PI * 195 * t)) * Math.exp(-t / 0.042) * gain);
    }
  }

  hat(step, gain = 0.09) {
    const s = Math.round(step * this.step * SR);
    for (let k = 0; k < 0.045 * SR; k++) {
      const t = k / SR;
      this.add(s + k, this.noise() * Math.exp(-t / 0.014) * gain);
    }
  }
}

function writeWav(buf, wavPath) {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  const norm = peak > 0 ? 0.9 / peak : 1;
  const pcm = Buffer.alloc(44 + buf.length * 2);
  pcm.write('RIFF', 0);
  pcm.writeUInt32LE(36 + buf.length * 2, 4);
  pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24);
  pcm.writeUInt32LE(SR * 2, 28);
  pcm.writeUInt16LE(2, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36);
  pcm.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) {
    const s = Math.max(-1, Math.min(1, buf[i] * norm));
    pcm.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  writeFileSync(wavPath, pcm);
}

function encodeMp3(buf, outFile, isMusic = true) {
  const dir = mkdtempSync(join(tmpdir(), 'cr-audio-'));
  const wav = join(dir, 'in.wav');
  writeWav(buf, wav);
  const filter = isMusic
    ? 'lowpass=f=7200,loudnorm=I=-18:TP=-1.5:LRA=7'
    : 'lowpass=f=9000,loudnorm=I=-14:TP=-1.5:LRA=7';
  execFileSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-af', filter, '-c:a', 'libmp3lame', '-b:a', isMusic ? '128k' : '96k', outFile],
    { stdio: 'inherit' },
  );
  rmSync(dir, { recursive: true, force: true });
}

// 1. Overworld Heroic Quest BGM (148 BPM, D Major, 8 bars = 128 16th-steps)
function renderOverworld(bpm = 148, urgent = false) {
  const loop = new Loop(bpm, 128);
  const chords = [
    ['D3', 'F#3', 'A3'], // D
    ['A2', 'C#3', 'E3'], // A
    ['B2', 'D3', 'F#3'], // Bm
    ['G2', 'B2', 'D3'],  // G
    ['D3', 'F#3', 'A3'], // D
    ['G2', 'B2', 'D3'],  // G
    ['E3', 'G3', 'B3'],  // Em
    ['A2', 'C#3', 'E3'], // A7
  ];

  // Galloping 16-bit RPG bass + harp arpeggios + marching drums
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const root = m(ch[0]) - 12;
    for (let s = 0; s < 16; s++) {
      if (s % 4 === 0 || s % 4 === 2 || s % 4 === 3) {
        loop.tone(base + s, 0.85, s % 4 === 3 ? root + 7 : root, triangle, 0.34, { cutoff: 950 });
      }
      if (s % 2 === 0) {
        const arpNote = m(ch[(s / 2) % 3]) + 12;
        loop.tone(base + s, 1.4, arpNote, square(0.25), 0.13, { cutoff: 2600, decay: 0.16 });
      }
      if (s === 0 || s === 6 || s === 8 || (urgent && s === 14)) loop.kick(base + s, 0.44);
      if (s === 4 || s === 12) loop.snare(base + s, 0.22);
      if (s % 2 === 0 || urgent) loop.hat(base + s, urgent ? 0.08 : 0.06);
    }
  }

  // Heroic adventure melody (16-bit brassy pulse lead)
  const melody = [
    [0, 3, 'D5'], [3, 1, 'E5'], [4, 2, 'F#5'], [6, 2, 'A5'], [8, 4, 'D6'], [12, 2, 'C#6'], [14, 2, 'A5'],
    [16, 3, 'A5'], [19, 1, 'G5'], [20, 2, 'F#5'], [22, 2, 'E5'], [24, 6, 'E5'], [30, 2, 'F#5'],
    [32, 3, 'B5'], [35, 1, 'A5'], [36, 2, 'F#5'], [38, 2, 'D5'], [40, 4, 'F#5'], [44, 2, 'E5'], [46, 2, 'D5'],
    [48, 4, 'G5'], [52, 2, 'A5'], [54, 2, 'B5'], [56, 6, 'A5'], [62, 2, 'F#5'],
    [64, 3, 'D5'], [67, 1, 'F#5'], [68, 2, 'A5'], [70, 2, 'D6'], [72, 4, 'E6'], [76, 2, 'D6'], [78, 2, 'C#6'],
    [80, 4, 'B5'], [84, 2, 'A5'], [86, 2, 'G5'], [88, 4, 'B5'], [92, 4, 'D6'],
    [96, 3, 'E6'], [99, 1, 'D6'], [100, 2, 'B5'], [102, 2, 'G5'], [104, 4, 'B5'], [108, 4, 'G5'],
    [112, 3, 'A5'], [115, 1, 'B5'], [116, 2, 'C#6'], [118, 2, 'D6'], [120, 6, 'E6'], [126, 2, 'C#6'],
  ];
  const shift = urgent ? 2 : 0; // Up a whole step for Hurry-Up urgency!
  for (const [st, dur, note] of melody) {
    loop.tone(st, dur * 0.92, m(note) + shift, square(0.5), 0.24, { vibrato: dur >= 4, cutoff: 4200, decay: 0.35 });
    loop.tone(st, dur * 0.88, m(note) + shift - 12, saw, 0.08, { cutoff: 1800 });
  }
  return loop.buf;
}

// 1b. Final 10-Second Hurry-Up Rush BGM (188 BPM, intense F# Minor / Phrygian ticking-clock sprint!)
function renderRushUrgent() {
  const loop = new Loop(188, 128);
  // Urgent minor-key progression with Phrygian b2 tension (F#m -> G -> F#m -> C#7 -> Bm -> C#7 -> D -> C#7)
  const bars = [
    ['F#2', 'A2', 'C#3'],
    ['G2', 'B2', 'D3'],
    ['F#2', 'A2', 'C#3'],
    ['C#2', 'F2', 'G#2'],
    ['B1', 'D2', 'F#2'],
    ['C#2', 'F2', 'G#2'],
    ['D2', 'F#2', 'A2'],
    ['C#2', 'F2', 'G#2'],
  ];

  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = bars[bar];
    const r = m(ch[0]);
    for (let s = 0; s < 16; s++) {
      // Relentless 16th-note driving saw bass with octave pump
      const bassMidi = s % 2 === 0 ? r : r + 12;
      loop.tone(base + s, 0.72, bassMidi, saw, 0.27, { cutoff: 1200, cutoffPeak: 2800, cutoffDecay: 0.045 });

      // Frantic high-pitched ticking-clock arpeggio pulse (creates immediate time-pressure!)
      const arpIdx = s % 3;
      const arpMidi = m(ch[arpIdx]) + 24;
      loop.tone(base + s, 0.55, arpMidi, square(0.18), 0.14, { cutoff: 4200, decay: 0.05 });

      // Double-time urgent percussion (racing kick + sharp snare + constant 16th hi-hats)
      if (s % 4 === 0 || s === 6 || s === 10 || s === 14) loop.kick(base + s, 0.5);
      if (s === 4 || s === 12 || (bar % 2 === 1 && s === 15)) loop.snare(base + s, 0.28);
      loop.hat(base + s, s % 2 === 0 ? 0.11 : 0.065);
    }
  }

  // Urgent piercing 16-bit sprint melody with rising tension
  const lead = [
    [0, 2, 'F#5'], [2, 2, 'A5'], [4, 2, 'C#6'], [6, 2, 'F#6'], [8, 2, 'E6'], [10, 2, 'C#6'], [12, 2, 'B5'], [14, 2, 'A5'],
    [16, 2, 'G5'], [18, 2, 'B5'], [20, 2, 'D6'], [22, 2, 'G6'], [24, 4, 'F#6'], [28, 2, 'D6'], [30, 2, 'B5'],
    [32, 2, 'F#5'], [34, 2, 'A5'], [36, 2, 'C#6'], [38, 2, 'F#6'], [40, 2, 'G6'], [42, 2, 'F#6'], [44, 2, 'E6'], [46, 2, 'C#6'],
    [48, 3, 'F6'], [51, 1, 'E6'], [52, 2, 'C#6'], [54, 2, 'G#5'], [56, 4, 'C#6'], [60, 2, 'D6'], [62, 2, 'E6'],
    [64, 2, 'D6'], [66, 2, 'F#6'], [68, 2, 'B6'], [70, 2, 'A6'], [72, 2, 'F#6'], [74, 2, 'D6'], [76, 2, 'B5'], [78, 2, 'D6'],
    [80, 2, 'C#6'], [82, 2, 'F6'], [84, 2, 'G#6'], [86, 2, 'F6'], [88, 4, 'C#6'], [92, 2, 'F6'], [94, 2, 'G#6'],
    [96, 2, 'A6'], [98, 2, 'G6'], [100, 2, 'F#6'], [102, 2, 'D6'], [104, 2, 'F#6'], [106, 2, 'G6'], [108, 2, 'A6'], [110, 2, 'B6'],
    [112, 2, 'C#7'], [114, 2, 'B6'], [116, 2, 'G#6'], [118, 2, 'F6'], [120, 2, 'G#6'], [122, 2, 'A6'], [124, 2, 'B6'], [126, 2, 'C#7'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.85, m(note), square(0.5), 0.25, { cutoff: 5200 });
    loop.tone(st, dur * 0.8, m(note) - 12, saw, 0.12, { cutoff: 2400 });
  }
  return loop.buf;
}

// 1c. Ch.2 Frost Chronicle Overworld (138 BPM, C Minor / Dorian crystalline ice-harp & shimmering bell lead)
function renderOverworldFrost() {
  const loop = new Loop(138, 128);
  const chords = [
    ['C3', 'Eb3', 'G3'], ['Bb2', 'D3', 'F3'], ['Ab2', 'C3', 'Eb3'], ['G2', 'B2', 'D3'],
    ['C3', 'Eb3', 'G3'], ['F2', 'Ab2', 'C3'], ['D3', 'F3', 'Ab3'], ['G2', 'B2', 'D3'],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const root = m(ch[0]) - 12;
    for (let s = 0; s < 16; s++) {
      if (s === 0 || s === 6 || s === 8 || s === 12) {
        loop.tone(base + s, 1.8, root, sine, 0.34, { decay: 0.3 });
      }
      // Sparkling crystalline ice harp 16ths
      const arpNote = m(ch[s % 3]) + (s % 4 === 3 ? 24 : 12);
      loop.tone(base + s, 0.9, arpNote, triangle, 0.16, { cutoff: 4200, decay: 0.12 });
      if (s === 0 || s === 8) loop.kick(base + s, 0.36);
      if (s === 4 || s === 12) loop.snare(base + s, 0.16);
      if (s % 4 === 2) loop.hat(base + s, 0.08);
    }
  }
  const melody = [
    [0, 4, 'G5'], [4, 2, 'C6'], [6, 2, 'D6'], [8, 4, 'Eb6'], [12, 2, 'D6'], [14, 2, 'C6'],
    [16, 4, 'Bb5'], [20, 2, 'D6'], [22, 2, 'F6'], [24, 6, 'D6'], [30, 2, 'C6'],
    [32, 4, 'Ab5'], [36, 2, 'C6'], [38, 2, 'Eb6'], [40, 4, 'G6'], [44, 4, 'Eb6'],
    [48, 6, 'D6'], [54, 2, 'C6'], [56, 8, 'B5'],
    [64, 4, 'C6'], [68, 2, 'Eb6'], [70, 2, 'G6'], [72, 4, 'F6'], [76, 2, 'Eb6'], [78, 2, 'D6'],
    [80, 4, 'C6'], [84, 2, 'Ab5'], [86, 2, 'C6'], [88, 6, 'F6'], [94, 2, 'Eb6'],
    [96, 4, 'D6'], [100, 2, 'F6'], [102, 2, 'Ab6'], [104, 4, 'G6'], [108, 4, 'F6'],
    [112, 4, 'G6'], [116, 4, 'D6'], [120, 6, 'B5'], [126, 2, 'D6'],
  ];
  for (const [st, dur, note] of melody) {
    loop.tone(st, dur * 0.92, m(note), triangle, 0.28, { vibrato: dur >= 4, cutoff: 4800 });
    loop.tone(st, dur * 0.5, m(note) + 12, sine, 0.1, { decay: 0.12 }); // Ice bell overtone
  }
  return loop.buf;
}

// 1d. Ch.3 Inferno Saga Overworld (156 BPM, D Phrygian fiery volcanic war-march)
function renderOverworldInferno() {
  const loop = new Loop(156, 128);
  const roots = ['D2', 'Eb2', 'D2', 'C2', 'Bb1', 'C2', 'D2', 'A1'];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const r = m(roots[bar]);
    for (let s = 0; s < 16; s++) {
      if (s % 2 === 0 || s === 15) {
        loop.tone(base + s, 0.85, s % 4 === 2 ? r + 7 : r, saw, 0.3, { cutoff: 1050, cutoffPeak: 2200, cutoffDecay: 0.06 });
      }
      // Tribal war-drums + syncopated fire tom groove
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11) loop.kick(base + s, 0.52);
      if (s === 4 || s === 12 || s === 14) loop.snare(base + s, 0.26);
      if (s % 2 === 1) loop.hat(base + s, 0.08);
    }
  }
  const riff = [
    [0, 3, 'D5'], [3, 1, 'Eb5'], [4, 2, 'F5'], [6, 2, 'A5'], [8, 4, 'G5'], [12, 2, 'F5'], [14, 2, 'Eb5'],
    [16, 3, 'Eb5'], [19, 1, 'F5'], [20, 2, 'G5'], [22, 2, 'Bb5'], [24, 6, 'A5'], [30, 2, 'G5'],
    [32, 3, 'D5'], [35, 1, 'F5'], [36, 2, 'A5'], [38, 2, 'D6'], [40, 4, 'C6'], [44, 4, 'Bb5'],
    [48, 4, 'A5'], [52, 2, 'G5'], [54, 2, 'F5'], [56, 6, 'E5'], [62, 2, 'A5'],
    [64, 3, 'Bb5'], [67, 1, 'A5'], [68, 2, 'G5'], [70, 2, 'F5'], [72, 4, 'G5'], [76, 4, 'D5'],
    [80, 3, 'C6'], [83, 1, 'Bb5'], [84, 2, 'A5'], [86, 2, 'G5'], [88, 6, 'A5'], [94, 2, 'C6'],
    [96, 4, 'D6'], [100, 2, 'Eb6'], [102, 2, 'D6'], [104, 4, 'A5'], [108, 4, 'F5'],
    [112, 2, 'E5'], [114, 2, 'G5'], [116, 2, 'A5'], [118, 2, 'C#6'], [120, 6, 'E6'], [126, 2, 'C#6'],
  ];
  for (const [st, dur, note] of riff) {
    loop.tone(st, dur * 0.9, m(note), saw, 0.24, { vibrato: dur >= 4, cutoff: 3400 });
    loop.tone(st, dur * 0.85, m(note) - 12, square(0.5), 0.14, { cutoff: 1600 });
  }
  return loop.buf;
}

// 1e. Ch.4 Cyber Neon Overworld (152 BPM, A Minor retro-futuristic synthwave chiptune)
function renderOverworldCyber() {
  const loop = new Loop(152, 128);
  const chords = [
    ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'],
    ['A2', 'C3', 'E3'], ['D3', 'F3', 'A3'], ['F2', 'A2', 'C3'], ['E2', 'G#2', 'B2'],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const r = m(ch[0]) - 12;
    for (let s = 0; s < 16; s++) {
      // Classic 16th-note synthwave rolling octave bass
      loop.tone(base + s, 0.72, s % 2 === 0 ? r : r + 12, saw, 0.26, { cutoff: 900, cutoffPeak: 2600, cutoffDecay: 0.05 });
      if (s % 2 === 0) {
        const arp = m(ch[(s / 2) % 3]) + 12;
        loop.tone(base + s, 0.8, arp, square(0.2), 0.15, { cutoff: 3800 });
      }
      if (s % 4 === 0) loop.kick(base + s, 0.48); // Four-on-the-floor neon pulse
      if (s === 4 || s === 12) loop.snare(base + s, 0.28);
      if (s % 2 === 1) loop.hat(base + s, 0.1);
    }
  }
  const lead = [
    [0, 2, 'A5'], [2, 2, 'C6'], [4, 2, 'E6'], [6, 2, 'A6'], [8, 4, 'G6'], [12, 4, 'E6'],
    [16, 2, 'F6'], [18, 2, 'E6'], [20, 2, 'C6'], [22, 2, 'A5'], [24, 6, 'C6'], [30, 2, 'D6'],
    [32, 4, 'E6'], [36, 2, 'G6'], [38, 2, 'A6'], [40, 4, 'G6'], [44, 4, 'E6'],
    [48, 4, 'D6'], [52, 2, 'C6'], [54, 2, 'B5'], [56, 6, 'D6'], [62, 2, 'E6'],
    [64, 2, 'A5'], [66, 2, 'E6'], [68, 2, 'G6'], [70, 2, 'A6'], [72, 4, 'C7'], [76, 4, 'B6'],
    [80, 4, 'A6'], [84, 2, 'F6'], [86, 2, 'D6'], [88, 6, 'F6'], [94, 2, 'E6'],
    [96, 4, 'C6'], [100, 2, 'A5'], [102, 2, 'C6'], [104, 4, 'F6'], [108, 4, 'E6'],
    [112, 2, 'E6'], [114, 2, 'G#6'], [116, 2, 'B6'], [118, 2, 'E7'], [120, 6, 'B6'], [126, 2, 'G#6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.88, m(note), square(0.25), 0.24, { vibrato: dur >= 4, cutoff: 4800 });
  }
  return loop.buf;
}

// 1f. Ch.5 Celestial Fall Overworld (144 BPM, E Lydian / G Major soaring sky sanctuary anthem)
function renderOverworldCelestial() {
  const loop = new Loop(144, 128);
  const chords = [
    ['G3', 'B3', 'D4'], ['A3', 'C#4', 'E4'], ['B3', 'D4', 'F#4'], ['D3', 'F#3', 'A3'],
    ['E3', 'G3', 'B3'], ['C3', 'E3', 'G3'], ['A3', 'C4', 'E4'], ['D3', 'F#3', 'A3'],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const root = m(ch[0]) - 12;
    for (let s = 0; s < 16; s++) {
      if (s === 0 || s === 8) loop.tone(base + s, 7.5, root, triangle, 0.3, { cutoff: 1200 });
      // Soaring angelic harp cascade
      const harp = m(ch[s % 3]) + (Math.floor(s / 3) % 2) * 12;
      loop.tone(base + s, 1.3, harp, triangle, 0.16, { cutoff: 3600, decay: 0.2 });
      if (s === 0 || s === 6 || s === 10) loop.kick(base + s, 0.38);
      if (s === 4 || s === 12) loop.snare(base + s, 0.18);
      if (s % 2 === 0) loop.hat(base + s, 0.055);
    }
  }
  const lead = [
    [0, 4, 'G5'], [4, 2, 'B5'], [6, 2, 'D6'], [8, 6, 'F#6'], [14, 2, 'E6'],
    [16, 4, 'E6'], [20, 2, 'C#6'], [22, 2, 'A5'], [24, 6, 'E6'], [30, 2, 'F#6'],
    [32, 4, 'F#6'], [36, 2, 'D6'], [38, 2, 'B5'], [40, 4, 'F#6'], [44, 4, 'G6'],
    [48, 8, 'A6'], [56, 6, 'F#6'], [62, 2, 'D6'],
    [64, 4, 'G6'], [68, 2, 'F#6'], [70, 2, 'E6'], [72, 6, 'B5'], [78, 2, 'E6'],
    [80, 4, 'G6'], [84, 2, 'E6'], [86, 2, 'C6'], [88, 6, 'G6'], [94, 2, 'A6'],
    [96, 4, 'A6'], [100, 2, 'G6'], [102, 2, 'E6'], [104, 4, 'C6'], [108, 4, 'E6'],
    [112, 6, 'F#6'], [118, 2, 'G6'], [120, 8, 'A6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.94, m(note), square(0.5), 0.2, { vibrato: dur >= 4, attack: 0.014, cutoff: 3800 });
    loop.tone(st, dur * 0.94, m(note), triangle, 0.22, { vibrato: dur >= 4, attack: 0.014 });
  }
  return loop.buf;
}

// 2. Ch.1 Dark Overlord Boss Battle BGM (164 BPM, E Minor / Phrygian intense JRPG boss battle)
function renderBoss() {
  const loop = new Loop(164, 128);
  const roots = ['E2', 'E2', 'F2', 'D2', 'C2', 'D2', 'B1', 'B1'];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const r = m(roots[bar]);
    for (let s = 0; s < 16; s++) {
      // Driving 16th-note boss bass
      const oct = s % 4 === 2 ? 12 : 0;
      loop.tone(base + s, 0.78, r + oct, saw, 0.28, { cutoff: 1100, cutoffPeak: 2400, cutoffDecay: 0.06 });
      // Rapid string ostinato
      if (s % 2 === 0) {
        const arp = [0, 7, 12, 15][(s / 2) % 4];
        loop.tone(base + s, 0.85, r + 12 + arp, square(0.25), 0.13, { cutoff: 3000 });
      }
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) loop.kick(base + s, 0.48);
      if (s === 4 || s === 12) loop.snare(base + s, 0.28);
      loop.hat(base + s, s % 2 === 0 ? 0.09 : 0.05);
    }
  }

  const lead = [
    [0, 2, 'E5'], [2, 2, 'G5'], [4, 2, 'B5'], [6, 2, 'C6'], [8, 4, 'B5'], [12, 2, 'A5'], [14, 2, 'G5'],
    [16, 2, 'E5'], [18, 2, 'F#5'], [20, 2, 'G5'], [22, 2, 'B5'], [24, 6, 'E6'], [30, 2, 'D6'],
    [32, 3, 'F6'], [35, 1, 'E6'], [36, 2, 'D6'], [38, 2, 'C6'], [40, 4, 'B5'], [44, 4, 'A5'],
    [48, 3, 'D6'], [51, 1, 'C6'], [52, 2, 'B5'], [54, 2, 'A5'], [56, 6, 'G5'], [62, 2, 'F#5'],
    [64, 4, 'C6'], [68, 2, 'B5'], [70, 2, 'A5'], [72, 4, 'G5'], [76, 4, 'E5'],
    [80, 4, 'D6'], [84, 2, 'C6'], [86, 2, 'B5'], [88, 4, 'A5'], [92, 4, 'F#5'],
    [96, 2, 'B5'], [98, 2, 'C6'], [100, 2, 'D#6'], [102, 2, 'F#6'], [104, 8, 'B5'],
    [112, 2, 'B5'], [114, 2, 'D#6'], [116, 2, 'F#6'], [118, 2, 'A6'], [120, 6, 'G6'], [126, 2, 'F#6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.9, m(note), square(0.5), 0.25, { vibrato: dur >= 4, cutoff: 4600 });
    loop.tone(st, dur * 0.85, m(note) - 12, saw, 0.11, { cutoff: 2000 });
  }
  return loop.buf;
}

// 2b. Ch.2 Frost Lich King Boss Battle (168 BPM, F# Minor gothic baroque ice harpsichord)
function renderBossFrost() {
  const loop = new Loop(168, 128);
  const chords = [
    ['F#2', 'A2', 'C#3'], ['F#2', 'A2', 'C#3'], ['D2', 'F#2', 'A2'], ['B1', 'D2', 'F#2'],
    ['C#2', 'F2', 'G#2'], ['D2', 'F#2', 'A2'], ['G#2', 'B2', 'D3'], ['C#2', 'F2', 'G#2'],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const r = m(ch[0]);
    for (let s = 0; s < 16; s++) {
      if (s % 2 === 0) loop.tone(base + s, 1.4, r, triangle, 0.34, { cutoff: 950 });
      // Rapid baroque harpsichord 16th-note ice arpeggios
      const arp = m(ch[s % 3]) + (s % 6 >= 3 ? 24 : 12);
      loop.tone(base + s, 0.72, arp, square(0.15), 0.16, { cutoff: 4500, decay: 0.07 });
      if (s === 0 || s === 6 || s === 8 || s === 14) loop.kick(base + s, 0.45);
      if (s === 4 || s === 12) loop.snare(base + s, 0.26);
      loop.hat(base + s, s % 2 === 0 ? 0.09 : 0.05);
    }
  }
  const lead = [
    [0, 2, 'C#6'], [2, 2, 'A5'], [4, 2, 'F#5'], [6, 2, 'A5'], [8, 4, 'C#6'], [12, 2, 'B5'], [14, 2, 'A5'],
    [16, 2, 'G#5'], [18, 2, 'A5'], [20, 2, 'B5'], [22, 2, 'C#6'], [24, 6, 'F#6'], [30, 2, 'E6'],
    [32, 4, 'D6'], [36, 2, 'C#6'], [38, 2, 'B5'], [40, 4, 'A5'], [44, 4, 'F#5'],
    [48, 2, 'B5'], [50, 2, 'D6'], [52, 2, 'F#6'], [54, 2, 'E6'], [56, 6, 'D6'], [62, 2, 'C#6'],
    [64, 4, 'C#6'], [68, 2, 'F6'], [70, 2, 'G#6'], [72, 4, 'F6'], [76, 4, 'C#6'],
    [80, 4, 'D6'], [84, 2, 'F#6'], [86, 2, 'A6'], [88, 6, 'F#6'], [94, 2, 'D6'],
    [96, 2, 'G#6'], [98, 2, 'F#6'], [100, 2, 'E6'], [102, 2, 'D6'], [104, 4, 'B5'], [108, 4, 'G#5'],
    [112, 2, 'C#6'], [114, 2, 'F6'], [116, 2, 'G#6'], [118, 2, 'B6'], [120, 6, 'C#7'], [126, 2, 'G#6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.9, m(note), triangle, 0.25, { vibrato: dur >= 4 });
    loop.tone(st, dur * 0.85, m(note), square(0.25), 0.16, { cutoff: 4600 });
  }
  return loop.buf;
}

// 2c. Ch.3 Inferno Titan Boss Battle (172 BPM, D Minor heavy stomping power-metal chiptune)
function renderBossInferno() {
  const loop = new Loop(172, 128);
  const roots = ['D2', 'D2', 'Eb2', 'D2', 'Bb1', 'C2', 'G2', 'A1'];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const r = m(roots[bar]);
    for (let s = 0; s < 16; s++) {
      // Heavy chugging power-chord 5th bass
      const chug = s % 4 === 3 ? r + 7 : r;
      loop.tone(base + s, 0.8, chug, saw, 0.32, { cutoff: 1300, cutoffPeak: 2600, cutoffDecay: 0.05 });
      if (s % 4 === 0) loop.tone(base + s, 2.2, r + 12, saw, 0.16, { cutoff: 1800 });
      // Double-bass metal kick pattern
      if (s % 2 === 0 || s === 15) loop.kick(base + s, 0.52);
      if (s === 4 || s === 12) loop.snare(base + s, 0.32);
      if (s % 2 === 0) loop.hat(base + s, 0.1);
    }
  }
  const lead = [
    [0, 3, 'D6'], [3, 1, 'C6'], [4, 2, 'D6'], [6, 2, 'F6'], [8, 4, 'E6'], [12, 4, 'D6'],
    [16, 3, 'D6'], [19, 1, 'E6'], [20, 2, 'F6'], [22, 2, 'A6'], [24, 6, 'G6'], [30, 2, 'F6'],
    [32, 4, 'Eb6'], [36, 2, 'D6'], [38, 2, 'C6'], [40, 4, 'Bb5'], [44, 4, 'A5'],
    [48, 3, 'D6'], [51, 1, 'F6'], [52, 2, 'A6'], [54, 2, 'G6'], [56, 6, 'F6'], [62, 2, 'E6'],
    [64, 4, 'Bb5'], [68, 2, 'D6'], [70, 2, 'F6'], [72, 4, 'G6'], [76, 4, 'F6'],
    [80, 4, 'C6'], [84, 2, 'E6'], [86, 2, 'G6'], [88, 6, 'A6'], [94, 2, 'G6'],
    [96, 4, 'Bb6'], [100, 2, 'A6'], [102, 2, 'G6'], [104, 4, 'F6'], [108, 4, 'D6'],
    [112, 2, 'E6'], [114, 2, 'G6'], [116, 2, 'A6'], [118, 2, 'C#7'], [120, 6, 'A6'], [126, 2, 'G6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.9, m(note), saw, 0.25, { vibrato: dur >= 4, cutoff: 4400 });
    loop.tone(st, dur * 0.85, m(note) - 12, square(0.5), 0.14, { cutoff: 2000 });
  }
  return loop.buf;
}

// 2d. Ch.4 Cyber Mech Lord Boss Battle (176 BPM, C Minor hyper-tech laser synth boss)
function renderBossCyber() {
  const loop = new Loop(176, 128);
  const roots = ['C2', 'C2', 'Eb2', 'F2', 'Ab1', 'Bb1', 'G1', 'G1'];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const r = m(roots[bar]);
    for (let s = 0; s < 16; s++) {
      // Glitchy 16th-note octave laser bass
      const oct = s % 4 === 1 || s % 4 === 3 ? 12 : 0;
      loop.tone(base + s, 0.65, r + oct, saw, 0.28, { cutoff: 950, cutoffPeak: 3400, cutoffDecay: 0.04 });
      // Rapid cyberpunk arpeggiator
      const arp = [0, 3, 7, 12, 15, 12, 7, 3][s % 8];
      loop.tone(base + s, 0.55, r + 24 + arp, square(0.18), 0.14, { cutoff: 4800 });
      if (s % 4 === 0 || s === 10 || s === 14) loop.kick(base + s, 0.5);
      if (s === 4 || s === 12) loop.snare(base + s, 0.28);
      loop.hat(base + s, s % 2 === 1 ? 0.12 : 0.05);
    }
  }
  const lead = [
    [0, 2, 'C6'], [2, 2, 'G5'], [4, 2, 'Eb6'], [6, 2, 'D6'], [8, 2, 'C6'], [10, 2, 'Bb5'], [12, 4, 'G5'],
    [16, 2, 'C6'], [18, 2, 'D6'], [20, 2, 'Eb6'], [22, 2, 'G6'], [24, 6, 'F6'], [30, 2, 'Eb6'],
    [32, 4, 'Eb6'], [36, 2, 'G6'], [38, 2, 'Bb6'], [40, 4, 'G6'], [44, 4, 'Eb6'],
    [48, 4, 'F6'], [52, 2, 'Ab6'], [54, 2, 'G6'], [56, 6, 'F6'], [62, 2, 'Eb6'],
    [64, 4, 'Ab6'], [68, 2, 'G6'], [70, 2, 'F6'], [72, 4, 'Eb6'], [76, 4, 'C6'],
    [80, 4, 'Bb6'], [84, 2, 'Ab6'], [86, 2, 'G6'], [88, 6, 'F6'], [94, 2, 'D6'],
    [96, 2, 'G6'], [98, 2, 'F6'], [100, 2, 'Eb6'], [102, 2, 'D6'], [104, 2, 'C6'], [106, 2, 'B5'], [108, 4, 'G5'],
    [112, 2, 'G5'], [114, 2, 'B5'], [116, 2, 'D6'], [118, 2, 'F6'], [120, 6, 'G6'], [126, 2, 'B6'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.82, m(note), square(0.25), 0.25, { cutoff: 5400 });
  }
  return loop.buf;
}

// 2e. Ch.5 Void Seraph Boss Battle (174 BPM, B Minor epic final-boss orchestral chiptune)
function renderBossCelestial() {
  const loop = new Loop(174, 128);
  const chords = [
    ['B1', 'D2', 'F#2'], ['G1', 'B1', 'D2'], ['A1', 'C#2', 'E2'], ['F#1', 'A#1', 'C#2'],
    ['B1', 'D2', 'F#2'], ['E2', 'G2', 'B2'], ['C#2', 'E2', 'G2'], ['F#1', 'A#1', 'C#2'],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    const r = m(ch[0]);
    for (let s = 0; s < 16; s++) {
      // Galloping epic final-boss bass
      loop.tone(base + s, 0.85, s % 4 === 2 ? r + 12 : r, saw, 0.28, { cutoff: 1400 });
      // Grand soaring choir-harp arpeggio
      const arp = m(ch[s % 3]) + 24;
      loop.tone(base + s, 0.9, arp, triangle, 0.16, { cutoff: 4200 });
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) loop.kick(base + s, 0.48);
      if (s === 4 || s === 12) loop.snare(base + s, 0.28);
      loop.hat(base + s, s % 2 === 0 ? 0.1 : 0.055);
    }
  }
  const lead = [
    [0, 4, 'B5'], [4, 2, 'D6'], [6, 2, 'F#6'], [8, 4, 'B6'], [12, 2, 'A6'], [14, 2, 'F#6'],
    [16, 4, 'G6'], [20, 2, 'F#6'], [22, 2, 'D6'], [24, 6, 'B6'], [30, 2, 'A6'],
    [32, 4, 'A6'], [36, 2, 'G6'], [38, 2, 'E6'], [40, 4, 'A6'], [44, 4, 'G6'],
    [48, 4, 'F#6'], [52, 2, 'E6'], [54, 2, 'C#6'], [56, 6, 'F#6'], [62, 2, 'A#6'],
    [64, 4, 'B6'], [68, 2, 'A6'], [70, 2, 'F#6'], [72, 4, 'D6'], [76, 4, 'F#6'],
    [80, 4, 'G6'], [84, 2, 'B6'], [86, 2, 'E7'], [88, 6, 'D7'], [94, 2, 'B6'],
    [96, 4, 'C#7'], [100, 2, 'B6'], [102, 2, 'G6'], [104, 4, 'E6'], [108, 4, 'G6'],
    [112, 2, 'F#6'], [114, 2, 'A#6'], [116, 2, 'C#7'], [118, 2, 'E7'], [120, 6, 'F#7'], [126, 2, 'C#7'],
  ];
  for (const [st, dur, note] of lead) {
    loop.tone(st, dur * 0.92, m(note), square(0.5), 0.23, { vibrato: dur >= 4, cutoff: 4800 });
    loop.tone(st, dur * 0.9, m(note) - 12, triangle, 0.18, { vibrato: dur >= 4 });
  }
  return loop.buf;
}

// 3. Cozy Village / Blacksmith BGM (118 BPM, G Major warm lute + flute)
function renderVillage() {
  const loop = new Loop(118, 64);
  const chords = [
    ['G3', 'B3', 'D4'],
    ['D3', 'F#3', 'A3'],
    ['E3', 'G3', 'B3'],
    ['C3', 'E3', 'G3'],
  ];
  for (let bar = 0; bar < 4; bar++) {
    const base = bar * 16;
    const ch = chords[bar];
    for (let s = 0; s < 16; s += 2) {
      const note = m(ch[(s / 2) % 3]);
      loop.tone(base + s, 1.8, note, triangle, 0.22, { decay: 0.22, cutoff: 2200 });
    }
    loop.tone(base, 4, m(ch[0]) - 12, sine, 0.26);
    loop.tone(base + 8, 4, m(ch[2]) - 12, sine, 0.22);
  }
  const flute = [
    [0, 3, 'G5'], [3, 1, 'A5'], [4, 2, 'B5'], [6, 2, 'D6'], [8, 4, 'B5'], [12, 4, 'A5'],
    [16, 3, 'F#5'], [19, 1, 'G5'], [20, 2, 'A5'], [22, 2, 'C6'], [24, 6, 'A5'], [30, 2, 'B5'],
    [32, 3, 'G5'], [35, 1, 'A5'], [36, 2, 'B5'], [38, 2, 'E6'], [40, 4, 'D6'], [44, 4, 'B5'],
    [48, 3, 'C6'], [51, 1, 'B5'], [52, 2, 'A5'], [54, 2, 'G5'], [56, 6, 'A5'], [62, 2, 'F#5'],
  ];
  for (const [st, dur, note] of flute) {
    loop.tone(st, dur * 0.92, m(note), triangle, 0.28, { vibrato: dur >= 4, attack: 0.015, cutoff: 3200 });
  }
  return loop.buf;
}

// 4. Crisp 16-bit RPG SFX
function renderSfx(durationSec, fn) {
  const n = Math.round(durationSec * SR);
  const buf = new Float32Array(n);
  let seed = 98765;
  const noise = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return (seed / 2 ** 32) * 2 - 1;
  };
  fn(buf, n, noise);
  return buf;
}

const sfxMap = {
  // Coin / XP Pickup: bright golden dual-chime
  pickup: () =>
    renderSfx(0.24, (buf, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const f = t < 0.075 ? 987.77 : 1318.51;
        const env = Math.exp(-t / 0.085);
        buf[i] = (0.65 * Math.sin(2 * Math.PI * f * t) + 0.35 * square(0.25)((f * t) % 1)) * env;
      }
    }),
  // Dash-Slash: crisp steel blade sweep + wind whoosh
  rush: () =>
    renderSfx(0.22, (buf, n, noise) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const f = 880 * Math.exp(-t / 0.055) + 180;
        ph += f / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t / 0.065);
        buf[i] = (0.55 * noise() + 0.45 * saw(ph % 1)) * env;
      }
    }),
  // Sword Clash / Hit Impact: punchy metallic thwack
  shieldBreak: () =>
    renderSfx(0.18, (buf, n, noise) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        ph += (260 * Math.exp(-t / 0.03) + 75) / SR;
        const env = Math.exp(-t / 0.045);
        buf[i] = (0.65 * Math.sin(2 * Math.PI * ph) + 0.5 * noise() * Math.exp(-t / 0.02)) * env;
      }
    }),
  // Inn Heal / Magic Blessing: sparkling harp triad
  shield: () =>
    renderSfx(0.42, (buf, n) => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let v = 0;
        notes.forEach((f, idx) => {
          const dt = t - idx * 0.055;
          if (dt >= 0) v += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt / 0.14) * 0.35;
        });
        buf[i] = v;
      }
    }),
  // Level Up / Blacksmith Forge: triumphant rising 16-bit arpeggio
  medal: () =>
    renderSfx(0.44, (buf, n) => {
      const notes = [587.33, 739.99, 880.0, 1174.66];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const idx = Math.min(notes.length - 1, Math.floor(t / 0.075));
        const dt = t - idx * 0.075;
        const f = notes[idx];
        const env = Math.exp(-dt / (idx === 3 ? 0.18 : 0.07));
        buf[i] = (0.55 * square(0.5)((f * t) % 1) + 0.45 * triangle((f * 0.5 * t) % 1)) * env;
      }
    }),
  // Graze / Dodge / Portal Zip
  nearMiss: () =>
    renderSfx(0.16, (buf, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        ph += (420 + 960 * (t / 0.16)) / SR;
        buf[i] = triangle(ph % 1) * Math.exp(-t / 0.07);
      }
    }),
  // Defeat / Knockdown
  death: () =>
    renderSfx(0.42, (buf, n, noise) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        ph += (220 * Math.exp(-t / 0.14) + 55) / SR;
        buf[i] = (0.65 * saw(ph % 1) + 0.35 * noise() * Math.exp(-t / 0.08)) * Math.exp(-t / 0.16);
      }
    }),
  // Victory / New Best Sparkle
  newBest: () =>
    renderSfx(0.52, (buf, n) => {
      const notes = [587.33, 880.0, 1174.66, 1479.98];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let v = 0;
        notes.forEach((f, idx) => {
          const dt = t - idx * 0.06;
          if (dt >= 0) {
            v += (0.5 * square(0.25)((f * dt) % 1) + 0.5 * Math.sin(2 * Math.PI * f * dt)) * Math.exp(-dt / 0.22) * 0.32;
          }
        });
        buf[i] = v;
      }
    }),
};

console.log('Rendering 5 World Overworld BGMs...');
encodeMp3(renderOverworld(148, false), join(OUT_DIR, 'music-normal.mp3'), true);
encodeMp3(renderOverworldFrost(), join(OUT_DIR, 'music-normal-frost-chronicle.mp3'), true);
encodeMp3(renderOverworldInferno(), join(OUT_DIR, 'music-normal-inferno-saga.mp3'), true);
encodeMp3(renderOverworldCyber(), join(OUT_DIR, 'music-normal-cyber-neon.mp3'), true);
encodeMp3(renderOverworldCelestial(), join(OUT_DIR, 'music-normal-celestial-fall.mp3'), true);

console.log('Rendering 5 Unique Boss Battle BGMs...');
encodeMp3(renderBoss(), join(OUT_DIR, 'music-overdrive.mp3'), true);
encodeMp3(renderBossFrost(), join(OUT_DIR, 'music-overdrive-frost-chronicle.mp3'), true);
encodeMp3(renderBossInferno(), join(OUT_DIR, 'music-overdrive-inferno-saga.mp3'), true);
encodeMp3(renderBossCyber(), join(OUT_DIR, 'music-overdrive-cyber-neon.mp3'), true);
encodeMp3(renderBossCelestial(), join(OUT_DIR, 'music-overdrive-celestial-fall.mp3'), true);

console.log('Rendering Hurry-Up Rush & Village BGMs...');
encodeMp3(renderRushUrgent(), join(OUT_DIR, 'music-rush.mp3'), true);
encodeMp3(renderVillage(), join(OUT_DIR, 'music-chomp.mp3'), true);

console.log('Rendering 16-bit RPG SFX...');
for (const [name, gen] of Object.entries(sfxMap)) {
  encodeMp3(gen(), join(OUT_DIR, `sfx-${name}.mp3`), false);
}
console.log('Done! Audio files written to', OUT_DIR);
