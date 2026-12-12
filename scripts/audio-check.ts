/**
 * PUFFBACK audio analyzer (spec §6.2 "offline checks the AI runs"): `node scripts/audio-check.ts`
 * Decodes the shipped stems (games/puffback/public/audio/m1/*.ogg and *.mp3, via ffmpeg) and checks:
 *   loudness of the full mix -16 +/- 1 LUFS (BS.1770) | true peak < -1 dBTP (4x) for every stem, the full mix and the
 *   boss mix | no samples at |x| >= 0.999 | equal stem lengths | loop seam (full-mix RMS of the last vs first 50 ms
 *   within 3 dB; per-stem wrap jump no larger than the stem's own 99.9th-percentile sample step, or < 0.05) |
 *   drum onsets within +/-5 ms of the 16th grid | every generated note in the key | SFX peak <= -1 dBFS and the median
 *   SFX 1-4 LU over the music (both after the runtime bus gains) | spectral centroid bass < 400 Hz, lead 1-4 kHz |
 *   sizes (first payload = drums + bass).
 * Writes docs/specs/puffback/audio/audio-check.json and exits 1 on any failure.
 * These prove "not broken", not "good": the owner listens (docs/specs/puffback/audio/m1-preview.mp3).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { MASTER_GAIN, MUSIC_GAIN, SFX, SFX_GAIN, SFX_IDS, type SfxId } from '../games/puffback/src/audio/sfxdefs.ts';
import { centroid, integratedLufs, maxMomentaryLufs, onsets, rmsDb, samplePeakDb, truePeakDb } from './lib/audio-dsp.ts';
import { renderSfx } from './lib/sfx-render.ts';

const DIR = 'games/puffback/public/audio/m1';
const SR = 48000;
const chords = JSON.parse(readFileSync('games/puffback/src/audio/chords.json', 'utf8')) as { loopSamples: number; padSamples: number; bpm: number; stems: string[] };
const log = JSON.parse(readFileSync('games/puffback/audio/m1-notes.json', 'utf8')) as { scale: number[]; notes: Array<{ stem: string; bar: number; midi: number }> };
const STEMS = chords.stems;
const sfxGains = JSON.parse(readFileSync('games/puffback/src/audio/sfx-gains.json', 'utf8')) as Record<string, number>;
const FULL = ['drums', 'bass', 'arp', 'pad', 'lead', 'bell'];
const BOSS = ['drums', 'bass', 'arp', 'pad', 'boss', 'bell'];

type Row = { check: string; value: string; target: string; pass: boolean };
const rows: Row[] = [];
const add = (check: string, value: string, target: string, pass: boolean): void => {
  rows.push({ check, value, target, pass });
};

function decode(file: string): [Float32Array, Float32Array] {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const n = all.length / 2;
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    l[i] = all[i * 2]!;
    r[i] = all[i * 2 + 1]!;
  }
  return [l, r];
}

function sum(parts: Array<[Float32Array, Float32Array]>, n: number): [Float32Array, Float32Array] {
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (const [a, b] of parts) {
    for (let i = 0; i < n; i++) {
      l[i] += a[i] ?? 0;
      r[i] += b[i] ?? 0;
    }
  }
  return [l, r];
}

const report: Record<string, unknown> = { date: new Date().toISOString() };
for (const fmt of ['ogg', 'mp3'] as const) {
  const dec: Record<string, [Float32Array, Float32Array]> = {};
  const N = chords.loopSamples;
  const P = chords.padSamples;
  const rawLens: number[] = [];
  for (const s of STEMS) {
    // The file holds [P pre-roll | loop | P post-roll]: the loop is what plays (the player loops inside the file).
    const [l, r] = decode(`${DIR}/${s}.${fmt}`);
    rawLens.push(l.length);
    dec[s] = [l.slice(P, P + N), r.slice(P, P + N)];
  }
  const lens = STEMS.map((s) => dec[s]![0].length);
  add(`${fmt}: stem lengths equal (samples, file / loop)`, `${[...new Set(rawLens)].join(',')} / ${[...new Set(lens)].join(',')}`, `all ${N + 2 * P} / ${N}`, rawLens.every((l) => l === N + 2 * P) && lens.every((l) => l === N));
  const n = Math.min(...lens);
  const full = sum(FULL.map((s) => dec[s]!), n);
  const boss = sum(BOSS.map((s) => dec[s]!), n);
  const lufs = integratedLufs(full, SR);
  add(`${fmt}: full mix loudness (LUFS)`, lufs.toFixed(2), '-16 +/- 1', Math.abs(lufs + 16) <= 1);
  const tpF = truePeakDb(full, SR);
  const tpB = truePeakDb(boss, SR);
  add(`${fmt}: full mix true peak (dBTP)`, tpF.toFixed(2), '< -1', tpF < -1);
  add(`${fmt}: boss mix true peak (dBTP)`, tpB.toFixed(2), '< -1', tpB < -1);
  let worstTp = -Infinity;
  let worstStem = '';
  let clips = 0;
  for (const s of STEMS) {
    const tp = truePeakDb(dec[s]!, SR);
    if (tp > worstTp) {
      worstTp = tp;
      worstStem = s;
    }
    for (const c of dec[s]!) for (let i = 0; i < c.length; i++) if (Math.abs(c[i]!) >= 0.999) clips++;
  }
  add(`${fmt}: loudest stem true peak (dBTP)`, `${worstTp.toFixed(2)} (${worstStem})`, '< -1', worstTp < -1);
  add(`${fmt}: samples at |x| >= 0.999 (all stems)`, String(clips), '0', clips === 0);
  // Loop seam.
  const w = Math.round(0.05 * SR);
  const head = (rmsDb(full[0], 0, w) + rmsDb(full[1], 0, w)) / 2;
  const tail = (rmsDb(full[0], n - w, n) + rmsDb(full[1], n - w, n)) / 2;
  add(`${fmt}: loop seam, full mix RMS last vs first 50 ms (dB)`, (tail - head).toFixed(2), '|d| <= 3', Math.abs(tail - head) <= 3);
  let seamBad: string[] = [];
  const seamVals: string[] = [];
  for (const s of STEMS) {
    let worst = 0;
    const steps: number[] = [];
    for (const c of dec[s]!) {
      worst = Math.max(worst, Math.abs(c[0]! - c[n - 1]!));
      for (let i = 1; i < n; i += 7) steps.push(Math.abs(c[i]! - c[i - 1]!));
    }
    steps.sort((a, b) => a - b);
    const p999 = steps[Math.floor(steps.length * 0.999)]!;
    seamVals.push(`${s} ${worst.toFixed(3)}/${p999.toFixed(3)}`);
    if (worst >= Math.max(0.05, p999)) seamBad.push(s);
  }
  add(`${fmt}: loop seam wrap jump per stem (playback wrap end->start / p99.9 step)`, seamVals.join(', '), '< max(0.05, p99.9)', seamBad.length === 0);
  // Onsets on the drums stem vs the 16th grid.
  const drumsMono = new Float32Array(n);
  for (let i = 0; i < n; i++) drumsMono[i] = (dec.drums![0][i]! + dec.drums![1][i]!) * 0.5;
  const on = onsets(drumsMono, SR);
  const step = 60 / chords.bpm / 4;
  const offs = on.map((t) => (t - Math.round(t / step) * step) * 1000);
  const inGrid = offs.filter((o) => Math.abs(o) <= 5).length;
  const worstOff = Math.max(...offs.map(Math.abs));
  add(`${fmt}: drum onsets within +/-5 ms of the 16th grid`, `${inGrid}/${on.length} (worst ${worstOff.toFixed(1)} ms)`, '>= 98 %, worst <= 5 ms', on.length > 50 && inGrid / on.length >= 0.98);
  // Spectral centroids.
  const mono = (s: string) => {
    const m = new Float32Array(n);
    for (let i = 0; i < n; i++) m[i] = (dec[s]![0][i]! + dec[s]![1][i]!) * 0.5;
    return m;
  };
  const cents: Record<string, number> = {};
  for (const s of STEMS) cents[s] = centroid(mono(s), SR);
  add(`${fmt}: centroid bass (Hz)`, cents.bass!.toFixed(0), '< 400', cents.bass! < 400);
  add(`${fmt}: centroid lead (Hz)`, cents.lead!.toFixed(0), '1000-4000', cents.lead! >= 1000 && cents.lead! <= 4000);
  report[fmt] = {
    lufs, truePeakFull: tpF, truePeakBoss: tpB, worstStemTp: worstTp, worstStem, clips, seam: { head, tail, perStem: seamVals },
    onsets: { n: on.length, inGrid, worstMs: worstOff }, centroids: cents,
    stemLufs: Object.fromEntries(STEMS.map((s) => [s, integratedLufs(dec[s]!, SR)])),
  };
  if (fmt === 'ogg') {
    // SFX vs music at the runtime bus gains.
    const musicLufs = lufs + 20 * Math.log10(MUSIC_GAIN * MASTER_GAIN);
    const ids = [...SFX_IDS, 'throw', 'heal', 'boss-slam', 'boss-wind', 'death', 'heartbeat'] as SfxId[];
    const sfx: Record<string, { peak: number; lufs: number }> = {};
    for (const id of ids) {
      const x = renderSfx(SFX[id], SR);
      const g = SFX_GAIN * MASTER_GAIN * (sfxGains[id] ?? 1);
      for (let i = 0; i < x.length; i++) x[i] *= g;
      const pad = new Float32Array(Math.max(x.length, SR));
      pad.set(x);
      sfx[id] = { peak: samplePeakDb([x]), lufs: maxMomentaryLufs([pad, pad], SR) };
    }
    const peaks = Object.values(sfx).map((v) => v.peak);
    const over = Object.values(sfx).map((v) => v.lufs - musicLufs).sort((a, b) => a - b);
    const med = over[Math.floor(over.length / 2)]!;
    add('SFX peak (dBFS, loudest of 32 voices incl. extras)', Math.max(...peaks).toFixed(2), '<= -1', Math.max(...peaks) <= -1);
    add('SFX bus over music (LU, median of max-momentary vs music)', med.toFixed(2), '1 to 4', med >= 1 && med <= 4);
    add('SFX ids (spec §6.2) distinct', String(new Set(SFX_IDS).size), '26', new Set(SFX_IDS).size === 26 && SFX_IDS.every((i) => SFX[i]));
    report.sfx = { musicLufsAtBus: musicLufs, perId: sfx, medianOverMusic: med };
  }
}
// Notes in scale.
const scale = new Set(log.scale);
const bad = log.notes.filter((x) => !scale.has(((x.midi % 12) + 12) % 12));
add('generated notes in the key (C major)', `${log.notes.length - bad.length}/${log.notes.length}`, 'all', bad.length === 0);
// Sizes.
const size = (f: string) => statSync(`${DIR}/${f}`).size;
for (const fmt of ['ogg', 'mp3']) {
  const total = STEMS.reduce((a, s) => a + size(`${s}.${fmt}`), 0);
  const first = size(`drums.${fmt}`) + size(`bass.${fmt}`);
  add(`${fmt}: sizes (first payload drums+bass / all stems)`, `${(first / 1024).toFixed(0)} KB / ${(total / 1024).toFixed(0)} KB`, 'first < 1 MB, all < 4 MB', first < 1 << 20 && total < 4 << 20);
}

const w1 = Math.max(...rows.map((r) => r.check.length));
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.check.padEnd(w1)}  ${r.value}  (${r.target})`);
report.rows = rows;
writeFileSync('docs/specs/puffback/audio/audio-check.json', `${JSON.stringify(report, null, 1)}\n`);
const fails = rows.filter((r) => !r.pass).length;
console.log(fails ? `audio-check: ${fails} FAIL` : 'audio-check: all green');
process.exit(fails ? 1 : 0);
