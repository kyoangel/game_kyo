import { barAt, barLength, barStart, nextSubdivision } from '../sim/beat.ts';
import type { World } from '../sim/world.ts';

/**
 * Placeholder music + SFX (G0/G1), synthesised with WebAudio (no files). The sim clock is the master: audio time =
 * sim time + offset. The drums play the grid, and every scheduled arrival accents its instrument (heavy = kick,
 * trio = snare, single/gems = hat), so the sky audibly falls on the beat. Bloom adds layers on the next bar.
 * Fully optional: no game rule waits on audio (muted-playable).
 */
const LOOKAHEAD = 0.2;
// I - V - vi - IV in C (MIDI roots) with chord tones.
const CHORDS: ReadonlyArray<{ root: number; tones: number[] }> = [
  { root: 48, tones: [60, 64, 67] },
  { root: 43, tones: [59, 62, 67] },
  { root: 45, tones: [57, 60, 64] },
  { root: 41, tones: [57, 60, 65] },
];
const PENTA = [0, 2, 4, 7, 9];
const LEAD_STEPS: ReadonlyArray<readonly [number, number]> = [[0, 2], [3, 1], [6, 2], [8, 3], [10, 1], [12, 0], [14, 1]];

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class Synth {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private lp!: BiquadFilterNode;
  private noiseBuf!: AudioBuffer;
  private offset = 0;
  private scheduledUntil = 0;
  private muted = false;
  /** Bloom layers latched at each bar start: a new layer enters (or leaves) on the next bar (spec §3.6). */
  private barBloom = 0;
  /** Count of notes scheduled (test hook). */
  notes = 0;
  private accentFrom = 0;
  /** SFX ids played (test hook: R19 distinct ids). */
  readonly played = new Map<string, number>();

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
          ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.master.connect(ctx.destination);
        this.lp = ctx.createBiquadFilter();
        this.lp.type = 'lowpass';
        this.lp.frequency.value = 18000;
        this.lp.connect(this.master);
        this.music = ctx.createGain();
        this.music.gain.value = 0.5;
        this.music.connect(this.lp);
        this.sfx = ctx.createGain();
        this.sfx.gain.value = 0.6;
        this.sfx.connect(this.master);
        const len = Math.floor(ctx.sampleRate * 0.5);
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean): void {
    if (m === this.muted) return;
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.02);
  }

  /** Re-anchor the sim clock to the audio clock (new run). */
  reset(simT: number): void {
    if (!this.ctx) return;
    this.offset = this.ctx.currentTime + 0.05 - simT;
    this.scheduledUntil = simT;
    this.barBloom = 0;
    this.accentFrom = simT;
  }

  /** Keeps the mapping honest if the main thread stalled (drift > 40 ms). */
  private sync(simT: number): void {
    const ctx = this.ctx!;
    const want = ctx.currentTime + 0.03 - simT;
    if (Math.abs(want - this.offset) > 0.04) {
      this.offset = want;
      this.scheduledUntil = Math.max(this.scheduledUntil, simT);
    }
  }

  private at(simT: number): number {
    return Math.max(this.ctx!.currentTime, simT + this.offset);
  }

  // ---------------------------------------------------------------- voices

  private tone(type: OscillatorType, f0: number, t: number, dur: number, vol: number, out: AudioNode, f1?: number, attack = 0.004): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
    this.notes++;
  }

  private noise(t: number, dur: number, vol: number, out: AudioNode, filter: BiquadFilterType, freq: number, q = 0.8, f1?: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const bq = ctx.createBiquadFilter();
    bq.type = filter;
    bq.frequency.setValueAtTime(freq, t);
    if (f1 !== undefined) bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
    bq.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq).connect(g).connect(out);
    s.start(t);
    s.stop(t + dur + 0.02);
    this.notes++;
  }

  private kick(t: number, v: number): void {
    this.tone('sine', 150, t, 0.22, 0.9 * v, this.music, 45);
    this.noise(t, 0.02, 0.25 * v, this.music, 'lowpass', 3000);
  }

  private snare(t: number, v: number): void {
    this.noise(t, 0.14, 0.5 * v, this.music, 'highpass', 1400);
    this.tone('triangle', 230, t, 0.08, 0.3 * v, this.music, 160);
  }

  private hat(t: number, v: number): void {
    this.noise(t, 0.035, 0.22 * v, this.music, 'highpass', 7500);
  }

  // ---------------------------------------------------------------- music

  /** Schedules music up to sim t + LOOKAHEAD, 16th by 16th. */
  pump(w: World): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.sync(w.t);
    const end = w.t + LOOKAHEAD;
    let ts = nextSubdivision(this.scheduledUntil + 1e-6, 4);
    // Spawn accents (spec §3.5): kick = heavies, snare = Mite groups, hats = Buzzers / sprinkles, crash = swarm arcs.
    // Spawns happen on the slot itself, so an accent lands on the next 16th after it (<= one 16th late, on the grid).
    const acc = new Map<number, string>();
    const arr = w.director.accents;
    for (let i = arr.length - 1; i >= 0; i--) {
      const a = arr[i]!;
      if (a.t < this.accentFrom - 1e-6) break;
      const key = Math.round(nextSubdivision(a.t + 1e-6, 4) * 1000);
      const kind = a.inst === 'kick' ? 'k' : a.inst === 'snare' ? 's' : a.inst === 'crash' ? 'c' : 'h';
      if (!acc.has(key) || kind === 'k' || kind === 'c') acc.set(key, kind);
    }
    this.accentFrom = Math.max(this.accentFrom, w.t - 0.3);
    while (ts <= end) {
      this.step16(ts, w.bloom, acc.get(Math.round(ts * 1000)));
      this.scheduledUntil = ts;
      ts = nextSubdivision(ts + 1e-6, 4);
    }
  }

  private step16(ts: number, bloom: number, accent: string | undefined): void {
    const b = barAt(ts + 1e-6);
    const t0 = barStart(b);
    const s16 = barLength(t0) / 16;
    const pos = Math.round((ts - t0) / s16) % 16;
    const t = this.at(ts);
    const chord = CHORDS[b % CHORDS.length]!;
    if (pos === 0) this.barBloom = bloom;
    bloom = this.barBloom;
    // Drums: a soft groove on the grid; arrivals hit hard on their own instrument.
    if (accent === 'c') this.noise(t, 0.6, 0.35, this.music, 'highpass', 5000);
    if (pos === 0 || pos === 8) this.kick(t, accent === 'k' ? 1 : 0.55);
    else if (accent === 'k') this.kick(t, 0.9);
    if (pos === 4 || pos === 12) this.snare(t, accent === 's' ? 1 : 0.45);
    else if (accent === 's') this.snare(t, 0.85);
    if (pos % 2 === 0) this.hat(t, accent === 'h' ? 1 : pos % 4 === 2 ? 0.55 : 0.3);
    else if (accent === 'h') this.hat(t, 0.8);
    // Bass (B0)
    if (pos === 0 || pos === 8) this.tone('sawtooth', mtof(chord.root), t, s16 * 5, 0.16, this.music, undefined, 0.01);
    if (pos === 6 || pos === 14) this.tone('sawtooth', mtof(chord.root + 12), t, s16 * 1.6, 0.1, this.music);
    // B1 arp
    if (bloom >= 1 && pos % 2 === 0) this.tone('triangle', mtof(chord.tones[(pos / 2) % 3]! + 12 * (1 + ((pos >> 3) & 1))), t, s16 * 1.5, 0.07, this.music);
    // B2 pad
    if (bloom >= 2 && pos === 0) for (const n of chord.tones) this.tone('sawtooth', mtof(n), t, s16 * 15, 0.025, this.music, undefined, 0.25);
    // B3 lead
    if (bloom >= 3) {
      const step = LEAD_STEPS.find(([p]) => p === pos);
      if (step) this.tone('square', mtof(chord.tones[step[1] % 3]! + 12 + (step[1] === 3 ? 2 : 0)), t, s16 * 1.8, 0.045, this.music);
    }
    // B4 bell
    if (bloom >= 4 && (pos === 4 || pos === 12 || pos === 14)) this.tone('sine', mtof(chord.tones[(pos >> 2) % 3]! + 24), t, s16 * 4, 0.06, this.music);
  }

  // ---------------------------------------------------------------- SFX

  /** Melodic SFX pick from the current chord's pentatonic and land on the next 16th (spec §3.5). */
  private melodic(simT: number, idx: number): { t: number; f: number } {
    const ts = nextSubdivision(simT, 4);
    const chord = CHORDS[barAt(ts + 1e-6) % CHORDS.length]!;
    const root = chord.root + 24;
    const k = Math.max(0, idx);
    const note = root + PENTA[k % 5]! + 12 * Math.floor(k / 5);
    return { t: this.at(ts), f: mtof(Math.min(note, 100)) };
  }

  private get ok(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private mark(id: string): boolean {
    this.played.set(id, (this.played.get(id) ?? 0) + 1);
    return this.ok;
  }

  /** The 12 G1 SFX ids (spec §3.12, §6.2): one voice per event, none shared. */
  static readonly G1_IDS = ['puff', 'puff-whiff', 'bat-light', 'bat-heavy', 'backfire', 'stick', 'kill-pop', 'wrecker-form', 'launch', 'topple', 'hit-taken', 'pod-take'] as const;

  puff(): void {
    if (!this.mark('puff')) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.16, 0.5, this.sfx, 'bandpass', 600, 1.2, 2400);
    this.tone('sine', 260, t, 0.12, 0.35, this.sfx, 620);
  }

  whiff(): void {
    if (!this.mark('puff-whiff')) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.22, 0.25, this.sfx, 'bandpass', 1800, 2, 500);
    this.tone('triangle', 420, t, 0.18, 0.12, this.sfx, 260);
  }

  batLight(): void {
    if (!this.mark('bat-light')) return;
    const t = this.ctx!.currentTime;
    const j = 1 + (Math.random() - 0.5) * 0.16;
    this.noise(t, 0.06, 0.55, this.sfx, 'lowpass', 5000);
    this.tone('square', 520 * j, t, 0.1, 0.25, this.sfx, 260 * j);
  }

  batHeavy(): void {
    if (!this.mark('bat-heavy')) return;
    const t = this.ctx!.currentTime;
    const j = 1 + (Math.random() - 0.5) * 0.16;
    this.noise(t, 0.12, 0.7, this.sfx, 'lowpass', 2600);
    this.tone('square', 300 * j, t, 0.2, 0.3, this.sfx, 120 * j);
    this.tone('sine', 90, t, 0.22, 0.4, this.sfx, 50);
  }

  backfire(): void {
    if (!this.mark('backfire')) return;
    const t = this.ctx!.currentTime;
    this.tone('sawtooth', 70, t, 0.4, 0.35, this.sfx, 35);
    this.noise(t, 0.3, 0.6, this.sfx, 'lowpass', 900);
    this.tone('square', 880, t + 0.02, 0.12, 0.12, this.sfx, 1320);
  }

  stick(simT: number, mass: number): void {
    if (!this.mark('stick')) return;
    const m = this.melodic(simT, mass + 2);
    this.tone('triangle', m.f, m.t, 0.25, 0.3, this.sfx);
    this.noise(this.ctx!.currentTime, 0.05, 0.3, this.sfx, 'bandpass', 900);
  }

  /** Laddered pop: each kill in a chain one pentatonic step higher (spec §3.4.7). */
  killPop(simT: number, ladder: number): void {
    if (!this.mark('kill-pop')) return;
    const m = this.melodic(simT, Math.min(14, ladder));
    this.tone('sine', m.f, m.t, 0.12, 0.2, this.sfx, m.f * 1.5);
    this.noise(this.ctx!.currentTime, 0.04, 0.18, this.sfx, 'highpass', 3000);
  }

  wreckerForm(): void {
    if (!this.mark('wrecker-form')) return;
    const t = this.ctx!.currentTime;
    this.tone('sine', 400, t, 0.3, 0.3, this.sfx, 110);
    this.tone('triangle', 200, t + 0.08, 0.3, 0.2, this.sfx, 400);
  }

  launch(): void {
    if (!this.mark('launch')) return;
    const t = this.ctx!.currentTime;
    this.tone('sawtooth', 120, t, 0.4, 0.3, this.sfx, 900);
    this.noise(t, 0.35, 0.35, this.sfx, 'bandpass', 400, 1, 3000);
  }

  /** Orbit-end auto-throw (G1.5): a short whoosh, softer than the LAUNCH super. */
  autoThrow(): void {
    if (!this.mark('throw')) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.22, 0.22, this.sfx, 'bandpass', 500, 1, 1800);
  }

  /** Gem regen restored a heart (G1.5): a rising chord-tone pair on the next 16th. */
  heal(simT: number): void {
    if (!this.mark('heal')) return;
    const a = this.melodic(simT, 7);
    const b = this.melodic(simT, 9);
    this.tone('triangle', a.f, a.t, 0.18, 0.22, this.sfx);
    this.tone('triangle', b.f, b.t + 0.09, 0.26, 0.22, this.sfx);
  }

  topple(n: number): void {
    if (!this.mark('topple')) return;
    const t = this.ctx!.currentTime;
    for (let i = 0; i < Math.min(5, n); i++) {
      this.noise(t + i * 0.05, 0.12, 0.45, this.sfx, 'lowpass', 1400 - i * 150);
      this.tone('square', 160 - i * 15, t + i * 0.05, 0.08, 0.15, this.sfx, 80);
    }
  }

  gem(simT: number, n: number): void {
    if (!this.ok) return;
    const m = this.melodic(simT, 5 + (n % 8));
    this.tone('sine', m.f, m.t, 0.22, 0.22, this.sfx);
    this.tone('sine', m.f * 2, m.t, 0.1, 0.08, this.sfx);
  }

  graze(simT: number, combo: number): void {
    if (!this.ok) return;
    const m = this.melodic(simT, 3 + (combo % 10));
    this.tone('square', m.f, m.t, 0.07, 0.12, this.sfx);
  }

  podTake(simT: number): void {
    if (!this.mark('pod-take')) return;
    for (let i = 0; i < 3; i++) {
      const m = this.melodic(simT, 7 + i * 2);
      this.tone('triangle', m.f, m.t + i * 0.06, 0.3, 0.22, this.sfx);
    }
  }

  hitTaken(): void {
    if (!this.mark('hit-taken')) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    this.noise(t, 0.3, 0.7, this.sfx, 'lowpass', 1200);
    this.tone('sawtooth', 220, t, 0.35, 0.35, this.sfx, 55);
    // 1-beat low-pass flinch on the music.
    this.lp.frequency.cancelScheduledValues(t);
    this.lp.frequency.setValueAtTime(500, t);
    this.lp.frequency.exponentialRampToValueAtTime(18000, t + 0.5);
  }

  death(): void {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone('triangle', 520, t, 0.7, 0.35, this.sfx, 90);
  }
}

/** One synth per page (survives scene restarts). */
let shared: Synth | undefined;
export function getSynth(): Synth {
  shared ??= new Synth();
  return shared;
}
