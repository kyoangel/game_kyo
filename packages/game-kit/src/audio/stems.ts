/**
 * Stem player (additive kit module, PUFFBACK G2; reusable for the sellable-template goal).
 *
 * Plays N time-aligned looping stems of one track in sync on the Web Audio clock. The game decides *when* things
 * change (bar-quantised layer gains, tempo/rate changes) and passes audio-clock times; this module only schedules.
 * Stems load lazily in groups (the first payload can be drums + bass) and a stem that arrives late joins in sync.
 * Formats: ogg/opus where the browser can play it, mp3 otherwise (or when the ogg fails to decode); an mp3 decoder
 * that keeps the encoder padding is detected from the decoded length and skipped.
 */
export type Fetcher = (url: string) => Promise<ArrayBuffer>;

export interface StemUrls {
  ogg?: string;
  mp3?: string;
}

export interface StemPlayerOptions {
  /** Loop length in seconds of the buffers at rate 1 (bars x bar seconds at the render tempo). */
  loopSec: number;
  /**
   * Seconds of wrapped pre-roll (the loop's tail) before the loop and post-roll (its head) after it in each file, so
   * both loop points sit mid-stream: no codec edge artifact at the seam. Default 0.
   */
  padSec?: number;
  stems: Record<string, StemUrls>;
  fetcher?: Fetcher;
  /** `HTMLMediaElement.canPlayType` stand-in (tests, workers). */
  canPlay?: (mime: string) => string;
  /** Initial gain per stem (default 0: silent until the game raises it). */
  gains?: Record<string, number>;
}

/** LAME encoder delay + decoder delay (samples) when a decoder does not trim it. */
const MP3_LEAD_SAMPLES = 1105;

/** Seconds into the loop for a continuous bar position (bars may exceed the loop). */
export function loopPosition(bars: number, barSec: number, loopBars: number): number {
  const b = ((bars % loopBars) + loopBars) % loopBars;
  return b * barSec;
}

/** Layer on/off targets for an intensity level: a layer plays from its level on; `override` replaces values. */
export function layerTargets(level: number, layers: Record<string, number>, override: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, from] of Object.entries(layers)) out[name] = level >= from ? 1 : 0;
  return { ...out, ...override };
}

/** Leading samples (s) to skip when a decoded buffer is longer than the rendered loop (an untrimmed mp3). */
export function encoderLead(decodedLength: number, expectedLength: number, sampleRate: number): number {
  const extra = decodedLength - expectedLength;
  if (extra <= 0) return 0;
  return Math.min(extra, MP3_LEAD_SAMPLES) / sampleRate;
}

export function pickFormat(canPlay: (mime: string) => string): 'ogg' | 'mp3' {
  try {
    return canPlay('audio/ogg; codecs="opus"') ? 'ogg' : 'mp3';
  } catch {
    return 'mp3';
  }
}

function defaultCanPlay(mime: string): string {
  if (typeof document === 'undefined') return '';
  try {
    return document.createElement('audio').canPlayType(mime);
  } catch {
    return '';
  }
}

const defaultFetch: Fetcher = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.arrayBuffer();
};

interface Loaded {
  buffer: AudioBuffer;
  lead: number;
  gain: GainNode;
  src: AudioBufferSourceNode | null;
}

export class StemPlayer {
  private readonly ctx: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly opts: StemPlayerOptions;
  private readonly fetcher: Fetcher;
  private readonly format: 'ogg' | 'mp3';
  private readonly stems = new Map<string, Loaded>();
  private readonly loading = new Map<string, Promise<void>>();
  /** Start anchor: audio time, loop offset (s) and the rate schedule after it. */
  private startAt = 0;
  private startPos = 0;
  private rates: Array<{ at: number; rate: number }> = [];
  playing = false;

  constructor(ctx: BaseAudioContext, out: AudioNode, opts: StemPlayerOptions) {
    this.ctx = ctx;
    this.out = out;
    this.opts = opts;
    this.fetcher = opts.fetcher ?? defaultFetch;
    this.format = pickFormat(opts.canPlay ?? defaultCanPlay);
  }

  has(name: string): boolean {
    return this.stems.has(name);
  }

  get names(): string[] {
    return [...this.stems.keys()];
  }

  /** Test/debug: the gain param of a stem. */
  gainOf(name: string): AudioParam | undefined {
    return this.stems.get(name)?.gain.gain;
  }

  /** Fetches and decodes the named stems (never rejects; failures leave the stem missing). */
  async load(names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.loadOne(n)));
  }

  private loadOne(name: string): Promise<void> {
    const have = this.loading.get(name);
    if (have) return have;
    const urls = this.opts.stems[name];
    const p = (async () => {
      if (!urls) return;
      const order = this.format === 'ogg' ? [urls.ogg, urls.mp3] : [urls.mp3, urls.ogg];
      for (const url of order) {
        if (!url) continue;
        try {
          const data = await this.fetcher(url);
          const buffer = await this.ctx.decodeAudioData(data);
          const pad = this.opts.padSec ?? 0;
          const expected = Math.round((this.opts.loopSec + 2 * pad) * buffer.sampleRate);
          const gain = this.ctx.createGain();
          gain.gain.value = this.opts.gains?.[name] ?? 0;
          gain.connect(this.out);
          const st: Loaded = { buffer, lead: pad + (url.endsWith('.mp3') ? encoderLead(buffer.length, expected, buffer.sampleRate) : 0), gain, src: null };
          this.stems.set(name, st);
          if (this.playing) {
            // Join the running loop in sync, a few ms ahead of now.
            const at = this.ctx.currentTime + 0.03;
            this.startSource(st, at, this.wrap(this.position(at)));
          }
          return;
        } catch {
          /* try the other format */
        }
      }
    })();
    this.loading.set(name, p);
    return p;
  }

  private wrap(pos: number): number {
    const L = this.opts.loopSec;
    return ((pos % L) + L) % L;
  }

  private currentRate(at: number): number {
    let r = 1;
    for (const s of this.rates) if (s.at <= at + 1e-9) r = s.rate;
    return r;
  }

  private startSource(st: Loaded, at: number, pos: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = st.buffer;
    src.loop = true;
    src.loopStart = st.lead;
    src.loopEnd = st.lead + this.opts.loopSec;
    const r0 = this.currentRate(at);
    src.playbackRate.value = r0;
    for (const s of this.rates) if (s.at > at) src.playbackRate.setValueAtTime(s.rate, s.at);
    src.connect(st.gain);
    src.start(at, st.lead + pos);
    st.src = src;
  }

  /** Starts every loaded stem at audio time `at`, `pos` seconds into the loop (rate 1 unless `rate`). */
  start(at: number, pos: number, rate = 1): void {
    this.stop();
    this.startAt = at;
    this.startPos = pos;
    this.rates = rate !== 1 ? [{ at, rate }] : [];
    this.playing = true;
    for (const st of this.stems.values()) this.startSource(st, at, this.wrap(pos));
  }

  stop(): void {
    for (const st of this.stems.values()) {
      if (!st.src) continue;
      try {
        st.src.stop();
      } catch {
        /* never started */
      }
      st.src.disconnect?.();
      st.src = null;
    }
    this.playing = false;
  }

  /** Ramps a stem's gain to `gain`, starting at audio time `at` (a bar start) over `ramp` s. */
  setGain(name: string, gain: number, at: number, ramp = 0.03): void {
    const st = this.stems.get(name);
    if (!st) return;
    const g = st.gain.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(gain, at + ramp);
  }

  /** Changes the playback rate (tempo and pitch together) of every stem at audio time `at`. */
  setRate(rate: number, at: number): void {
    this.rates = this.rates.filter((r) => r.at < at);
    this.rates.push({ at, rate });
    for (const st of this.stems.values()) st.src?.playbackRate.setValueAtTime(rate, at);
  }

  /** Unwrapped position (buffer seconds since the loop start) at audio time `at`, following rate changes. */
  position(at: number): number {
    let pos = this.startPos;
    let t = this.startAt;
    let r = 1;
    for (const s of this.rates) {
      if (s.at <= t) {
        r = s.rate;
        continue;
      }
      if (s.at >= at) break;
      pos += (s.at - t) * r;
      t = s.at;
      r = s.rate;
    }
    return pos + (at - t) * r;
  }
}
