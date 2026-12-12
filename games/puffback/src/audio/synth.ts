import { layerTargets, loopPosition, StemPlayer } from '@gf/game-kit';
import { barAt, barLength, barStart, bpmAt, nextSubdivision } from '../sim/beat.ts';
import type { World } from '../sim/world.ts';
import { TEMPO_MAP } from '../tuning.ts';
import chords from './chords.json';
import sfxGains from './sfx-gains.json';
import { MASTER_GAIN, MUSIC_GAIN, SFX, SFX_GAIN, type SfxId, type Voice } from './sfxdefs.ts';

/**
 * PUFFBACK audio (G2, spec §6.2). Music = the offline-rendered movement 1 stems played in sync by the kit StemPlayer:
 * the stems loop on the audio clock; the sim's bar grid is anchored to them (sim time t <-> audio time A + t - S), and
 * Bloom raises/lowers layers on bar boundaries (B0 drums + bass, B1 + arp, B2 + pad, B3 + lead, B4 + bell). A boss
 * swaps the lead for the boss riff; the tempo changes at boss entries play the same stems faster (the key lifts with
 * it, and melodic SFX follow). At 1 heart a low-pass closes and a heartbeat plays; big hits duck the music 4 dB.
 * SFX are the data voices of `sfxdefs.ts` (one id per event, R19). Fully optional: the game never waits on audio.
 */
const LOOKAHEAD = 0.25;
/** Re-anchor (restart the stems at the sim's position) when the audio clock and the sim drift apart this much (s). */
const RESYNC = 0.25;
const BASE_BPM = chords.bpm;
const BAR_SEC = (60 / BASE_BPM) * chords.beatsPerBar;
const LAYERS: Record<string, number> = { drums: 0, bass: 0, arp: 1, pad: 2, lead: 3, bell: 4, boss: 99 };
const FIRST = ['drums', 'bass'];
const LATER = ['arp', 'pad', 'lead', 'bell', 'boss'];
const PATH = 'audio/m1/';
const GAINS = sfxGains as Record<string, number>;

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export interface AudioView {
  bloom: number;
  boss: boolean;
  hearts: number;
  playing: boolean;
}

export class Synth {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private duck!: GainNode;
  private lp!: BiquadFilterNode;
  private sfx!: GainNode;
  private noiseBuf!: AudioBuffer;
  private stems: StemPlayer | null = null;
  private muted = false;
  /** Audio time A that sim time S maps to. */
  private anchorA = 0;
  private anchorS = 0;
  private anchored = false;
  private scheduledBar = -1;
  private lastBeat = -1;
  private lowHeart = false;
  /** Layer targets latched at the last scheduled bar. */
  private layerNow: Record<string, number> = {};
  /** Notes / voices started (test hook). */
  notes = 0;
  /** SFX ids played (test hook: R19 distinct ids). */
  readonly played = new Map<string, number>();
  /** Layer changes with their sim time and bar (test hook: R33, layers change on bar boundaries). */
  readonly layerLog: Array<{ t: number; bar: number; layers: string }> = [];

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  get stemsLoaded(): string[] {
    return this.stems?.names ?? [];
  }

  get layers(): Record<string, number> {
    return { ...this.layerNow };
  }

  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
          ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        // master -> safety limiter -> out
        const lim = ctx.createDynamicsCompressor();
        lim.threshold.value = -2;
        lim.knee.value = 0;
        lim.ratio.value = 20;
        lim.attack.value = 0.002;
        lim.release.value = 0.12;
        lim.connect(ctx.destination);
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
        this.master.connect(lim);
        this.lp = ctx.createBiquadFilter();
        this.lp.type = 'lowpass';
        this.lp.frequency.value = 20000;
        this.lp.connect(this.master);
        this.duck = ctx.createGain();
        this.duck.connect(this.lp);
        this.music = ctx.createGain();
        this.music.gain.value = MUSIC_GAIN;
        this.music.connect(this.duck);
        this.sfx = ctx.createGain();
        this.sfx.gain.value = SFX_GAIN;
        this.sfx.connect(this.master);
        const len = Math.floor(ctx.sampleRate * 0.6);
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const stems: Record<string, { ogg: string; mp3: string }> = {};
        for (const s of chords.stems) stems[s] = { ogg: `${PATH}${s}.ogg`, mp3: `${PATH}${s}.mp3` };
        this.stems = new StemPlayer(ctx, this.music, { loopSec: chords.loopSec, padSec: chords.padSec, stems });
        // First payload: drums + bass (B0). The other layers stream in behind it and join in sync.
        void this.stems.load(FIRST).then(() => this.stems?.load(LATER));
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean): void {
    if (m === this.muted) return;
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.02);
  }

  /** Pause panel: the audio clock stops with the sim, so the anchor stays valid. */
  pause(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend().catch(() => {});
    else void this.ctx.resume().catch(() => {});
  }

  /** A new run: anchor sim time `simT` slightly ahead of now and (re)start the stems there. */
  reset(simT: number): void {
    this.anchored = false;
    this.scheduledBar = -1;
    this.lastBeat = -1;
    this.layerNow = {};
    this.lowHeart = false;
    if (this.ctx) this.lp.frequency.cancelScheduledValues(this.ctx.currentTime);
    this.anchorAt(simT);
  }

  stopMusic(): void {
    this.stems?.stop();
    this.anchored = false;
  }

  private anchorAt(simT: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.stems) return;
    this.anchorA = ctx.currentTime + 0.06;
    this.anchorS = simT;
    this.anchored = true;
    const b = barAt(simT);
    const t0 = barStart(b);
    const bars = b + (simT - t0) / barLength(t0);
    this.stems.start(this.anchorA, loopPosition(bars, BAR_SEC, chords.bars), bpmAt(simT) / BASE_BPM);
    // Tempo changes (bar boundaries at boss entries) play the same stems faster.
    for (const [ts, bpm] of TEMPO_MAP) if (ts > simT) this.stems.setRate(bpm / BASE_BPM, this.at(ts));
    // Every layer starts silent and the next bar sets it (the current bar is set at once).
    this.scheduledBar = b - 1;
    this.layerNow = {};
  }

  /** Audio time of sim time t. */
  private at(simT: number): number {
    return this.anchorA + (simT - this.anchorS);
  }

  /** Current playback rate (tempo ratio vs the 120 BPM render) at sim time t: pitch moves with it. */
  private rate(simT: number): number {
    return bpmAt(simT) / BASE_BPM;
  }

  // ---------------------------------------------------------------- music

  /** Called every frame while a run plays: keeps the anchor honest and schedules bar-quantised layer changes. */
  pump(w: World, view: AudioView): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.stems) return;
    if (!this.anchored) this.anchorAt(w.t);
    // Drift: the sim holds during hit-stops and catches up; only a stall/tab switch re-anchors.
    const drift = ctx.currentTime - this.at(w.t);
    if (Math.abs(drift) > RESYNC) this.anchorAt(w.t);
    const end = w.t + LOOKAHEAD;
    let b = this.scheduledBar + 1;
    while (barStart(b) <= end) {
      const bs = barStart(b);
      const targets = layerTargets(view.bloom, LAYERS, view.boss ? { lead: 0, boss: view.bloom >= 0 ? 1 : 0 } : {});
      const when = Math.max(ctx.currentTime, this.at(bs));
      const changed = Object.keys(targets).some((k) => this.layerNow[k] !== targets[k]);
      if (changed) {
        for (const [k, g] of Object.entries(targets)) {
          if (this.layerNow[k] === g) continue;
          this.stems.setGain(k, g, when, g > this.layerNow[k]! || this.layerNow[k] === undefined ? 0.02 : 0.25);
        }
        this.layerNow = targets;
        this.layerLog.push({ t: bs, bar: b, layers: Object.keys(targets).filter((k) => targets[k]).join('+') });
        if (this.layerLog.length > 200) this.layerLog.splice(0, 100);
      }
      this.scheduledBar = b;
      b++;
    }
    // 1 heart: the music closes to a low-pass and a heartbeat plays on every beat.
    const low = view.hearts === 1 && view.playing;
    if (low !== this.lowHeart) {
      this.lowHeart = low;
      this.lp.frequency.cancelScheduledValues(ctx.currentTime);
      this.lp.frequency.setTargetAtTime(low ? 1100 : 20000, ctx.currentTime, low ? 0.15 : 0.3);
    }
    const beat = w.beatIndex;
    if (low && beat !== this.lastBeat && beat >= 0) {
      const bt = barStart(barAt(w.t)) + (beat % 4) * (60 / bpmAt(w.t));
      this.voiceSet('heartbeat', SFX.heartbeat.voices, Math.max(ctx.currentTime, this.at(bt + 60 / bpmAt(w.t))), 1, 1, () => 523.25);
    }
    this.lastBeat = beat;
  }

  // ---------------------------------------------------------------- SFX

  private tone(v: Extract<Voice, { k: 'tone' }>, t: number, f0: number, f1: number | undefined, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = v.w;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + v.dur);
    const attack = v.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + v.dur + 0.02);
    this.notes++;
  }

  private noise(v: Extract<Voice, { k: 'noise' }>, t: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const bq = ctx.createBiquadFilter();
    bq.type = v.filter;
    bq.frequency.setValueAtTime(v.f * pitch, t);
    if (v.f1 !== undefined) bq.frequency.exponentialRampToValueAtTime(v.f1 * pitch, t + v.dur);
    bq.Q.value = v.q ?? 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);
    s.connect(bq).connect(g).connect(this.sfx);
    s.start(t, Math.random() * 0.2);
    s.stop(t + v.dur + 0.02);
    this.notes++;
  }

  private voiceSet(id: SfxId, voices: Voice[], t: number, pitch: number, volMul: number, noteHz: (step: number) => number): void {
    const gain = (GAINS[id] ?? 1) * volMul;
    for (const v of voices) {
      const vt = t + (v.at ?? 0);
      if (v.k === 'noise') {
        this.noise(v, vt, v.vol * gain, pitch);
        continue;
      }
      let f0 = (v.f0 ?? 440) * pitch;
      let f1 = v.f1 !== undefined ? v.f1 * pitch : undefined;
      if (v.step !== undefined) {
        f0 = noteHz(v.step);
        f1 = v.glide ? f0 * v.glide : undefined;
      }
      this.tone(v, vt, f0, f1, v.vol * gain);
    }
  }

  /**
   * Melodic SFX at sim time t: the next 16th, and a note function along the current chord's own pentatonic (always in
   * the key), starting `idx` steps above the chord root in octave 5; pitched with the stems' playback rate.
   */
  private melodicBase(simT: number, idx: number): { t: number; noteHz: (step: number) => number } {
    const ts = nextSubdivision(simT, 4);
    const b = barAt(ts + 1e-6);
    const pos = Math.round(((ts - barStart(b)) / barLength(barStart(b))) * 16) % 16;
    const ch = chords.chords[((b % chords.bars) + chords.bars) % chords.bars]!;
    const c = pos >= 8 ? ch.second : ch.first;
    // ascending pentatonic from the chord root, octave 5
    const pcs = c.penta.map((p) => (p - c.root + 12) % 12).sort((x, y) => x - y);
    const rate = this.rate(simT);
    const noteHz = (step: number): number => {
      const k = Math.max(0, idx + step);
      let midi = 72 + c.root + pcs[k % 5]! + 12 * Math.floor(k / 5);
      while (midi > 100) midi -= 12;
      return mtof(midi) * rate;
    };
    return { t: this.anchored ? Math.max(this.ctx!.currentTime, this.at(ts)) : this.ctx!.currentTime, noteHz };
  }

  private get ok(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Plays SFX `id` now (non-melodic) or on the next 16th from the chord (melodic, `step` = pentatonic index). */
  play(id: SfxId, simT = 0, step = 0): void {
    this.played.set(id, (this.played.get(id) ?? 0) + 1);
    if (!this.ok) return;
    const def = SFX[id];
    const ctx = this.ctx!;
    if (def.melodic) {
      const m = this.melodicBase(simT, step);
      // R20: melodic pitch never jitters; velocity does.
      this.voiceSet(id, def.voices, m.t, 1, 0.9 + Math.random() * 0.2, m.noteHz);
    } else {
      const j = def.jitter ? 1 + (Math.random() - 0.5) * 0.16 : 1;
      const vj = def.jitter ? 1 + (Math.random() - 0.5) * 0.16 : 1;
      this.voiceSet(id, def.voices, ctx.currentTime, j, vj, () => 523.25);
    }
    if (def.duck) {
      // Big hits duck the music 4 dB for 200 ms.
      const t = ctx.currentTime;
      this.duck.gain.cancelScheduledValues(t);
      this.duck.gain.setValueAtTime(this.duck.gain.value, t);
      this.duck.gain.linearRampToValueAtTime(0.63, t + 0.015);
      this.duck.gain.setValueAtTime(0.63, t + 0.2);
      this.duck.gain.linearRampToValueAtTime(1, t + 0.32);
    }
  }

  /** A hit: the SFX plus the 1-beat low-pass flinch on the music. */
  hitTaken(): void {
    this.play('hit-taken');
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.lp.frequency.cancelScheduledValues(t);
    this.lp.frequency.setValueAtTime(500, t);
    this.lp.frequency.exponentialRampToValueAtTime(this.lowHeart ? 1100 : 20000, t + 0.5);
  }
}

/** One synth per page (survives scene restarts). */
let shared: Synth | undefined;
export function getSynth(): Synth {
  shared ??= new Synth();
  return shared;
}
