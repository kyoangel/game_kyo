import { describe, expect, it } from 'vitest';
import { encoderLead, layerTargets, loopPosition, pickFormat, StemPlayer } from './stems.ts';

/** Kit stem player (PUFFBACK G2, reusable): time-aligned looping stems, bar-quantised layer gains, rate changes. */
interface Param {
  value: number;
  events: Array<[string, number, number]>;
  setValueAtTime(v: number, t: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  setTargetAtTime(v: number, t: number, c: number): void;
  cancelScheduledValues(t: number): void;
}
function param(v = 1): Param {
  const p: Param = {
    value: v,
    events: [],
    setValueAtTime(x, t) { p.events.push(['set', x, t]); },
    linearRampToValueAtTime(x, t) { p.events.push(['ramp', x, t]); },
    setTargetAtTime(x, t) { p.events.push(['target', x, t]); },
    cancelScheduledValues() {},
  };
  return p;
}
interface Src {
  buffer: { length: number; sampleRate: number; tag: string } | null; loop: boolean; loopStart: number; loopEnd: number;
  playbackRate: Param; startedAt: [number, number] | null; stopped: boolean;
  connect(): void; start(at: number, off: number): void; stop(): void;
}
function fakeCtx(opts: { failOgg?: boolean; extra?: number } = {}) {
  const sources: Src[] = [];
  const gains: Array<{ gain: Param }> = [];
  const ctx = {
    currentTime: 10,
    sampleRate: 48000,
    createGain: () => {
      const g = { gain: param(1), connect() {} };
      gains.push(g);
      return g;
    },
    createBufferSource: () => {
      const s: Src = {
        buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: param(1), startedAt: null, stopped: false,
        connect() {}, start(at, off) { s.startedAt = [at, off]; }, stop() { s.stopped = true; },
      };
      sources.push(s);
      return s;
    },
    decodeAudioData: async (data: ArrayBuffer) => {
      const tag = new TextDecoder().decode(data);
      if (opts.failOgg && tag.endsWith('.ogg')) throw new Error('no ogg');
      // 4 s loop at 48 kHz (+ an mp3 encoder lead when asked)
      return { length: 4 * 48000 + (tag.endsWith('.mp3') ? (opts.extra ?? 0) : 0), sampleRate: 48000, tag };
    },
  };
  const fetched: string[] = [];
  const fetcher = async (url: string) => {
    fetched.push(url);
    return new TextEncoder().encode(url).buffer as ArrayBuffer;
  };
  return { ctx: ctx as unknown as AudioContext, sources, gains, fetched, fetcher };
}

describe('stem helpers', () => {
  it('loopPosition wraps a continuous bar position into the loop (seconds of the base-tempo buffer)', () => {
    expect(loopPosition(0, 2, 16)).toBe(0);
    expect(loopPosition(3.5, 2, 16)).toBe(7);
    expect(loopPosition(16, 2, 16)).toBe(0);
    expect(loopPosition(75.25, 2, 16)).toBeCloseTo(22.5, 9);
  });

  it('layerTargets: a layer plays from its level on; overrides replace (boss lead replaces lead)', () => {
    const layers = { drums: 0, bass: 0, arp: 1, pad: 2, lead: 3, bell: 4, boss: 99 };
    expect(layerTargets(0, layers)).toEqual({ drums: 1, bass: 1, arp: 0, pad: 0, lead: 0, bell: 0, boss: 0 });
    expect(layerTargets(3, layers)).toEqual({ drums: 1, bass: 1, arp: 1, pad: 1, lead: 1, bell: 0, boss: 0 });
    expect(layerTargets(4, layers, { lead: 0, boss: 1 })).toEqual({ drums: 1, bass: 1, arp: 1, pad: 1, lead: 0, bell: 1, boss: 1 });
  });

  it('encoderLead: none when the decoder trimmed the padding, else the leading surplus (capped)', () => {
    expect(encoderLead(192000, 192000, 48000)).toBe(0);
    expect(encoderLead(192000 + 3000, 192000, 48000)).toBeCloseTo(1105 / 48000, 6);
    expect(encoderLead(192000 + 500, 192000, 48000)).toBeCloseTo(500 / 48000, 6);
  });

  it('pickFormat prefers ogg/opus when the browser says it can, else mp3', () => {
    expect(pickFormat((m) => (m.includes('opus') ? 'probably' : ''))).toBe('ogg');
    expect(pickFormat(() => '')).toBe('mp3');
  });
});

describe('StemPlayer', () => {
  const urls = (n: string) => ({ ogg: `/a/${n}.ogg`, mp3: `/a/${n}.mp3` });
  const make = (f: ReturnType<typeof fakeCtx>, canPlay = (m: string) => (m.includes('opus') ? 'probably' : '')) =>
    new StemPlayer(f.ctx, f.ctx.createGain() as unknown as AudioNode, {
      loopSec: 4, stems: { drums: urls('drums'), bass: urls('bass'), lead: urls('lead') }, fetcher: f.fetcher, canPlay,
    });

  it('loads only the asked stems (lazy groups), preferring ogg', async () => {
    const f = fakeCtx();
    const p = make(f);
    await p.load(['drums', 'bass']);
    expect(f.fetched).toEqual(['/a/drums.ogg', '/a/bass.ogg']);
    expect(p.has('drums')).toBe(true);
    expect(p.has('lead')).toBe(false);
  });

  it('falls back to mp3 when ogg fails to decode, skipping the mp3 encoder lead', async () => {
    const f = fakeCtx({ failOgg: true, extra: 3000 });
    const p = make(f);
    await p.load(['drums']);
    expect(f.fetched).toEqual(['/a/drums.ogg', '/a/drums.mp3']);
    p.start(10.5, 1);
    const s = f.sources[0]!;
    expect(s.loop).toBe(true);
    expect(s.loopStart).toBeCloseTo(1105 / 48000, 6);
    expect(s.loopEnd).toBeCloseTo(4 + 1105 / 48000, 6);
    expect(s.startedAt![0]).toBe(10.5);
    expect(s.startedAt![1]).toBeCloseTo(1 + 1105 / 48000, 6);
  });

  it('starts every loaded stem at the same time and offset; a stem loaded later joins in sync', async () => {
    const f = fakeCtx();
    const p = make(f);
    await p.load(['drums', 'bass']);
    p.start(11, 2);
    expect(f.sources.map((s) => s.startedAt)).toEqual([[11, 2], [11, 2]]);
    (f.ctx as unknown as { currentTime: number }).currentTime = 12;
    await p.load(['lead']);
    const late = f.sources[2]!;
    // 1 s after the start time at rate 1: position 3 s; it starts a little ahead to be sample-safe
    const [at, off] = late.startedAt!;
    expect(off - 2).toBeCloseTo(at - 11, 6);
    expect(at).toBeGreaterThanOrEqual(12);
  });

  it('setGain schedules on the stem gain at the given (bar) time; setRate schedules on every source', async () => {
    const f = fakeCtx();
    const p = make(f);
    await p.load(['drums', 'bass']);
    p.start(11, 0);
    p.setGain('bass', 0, 13, 0.05);
    const bassGain = p.gainOf('bass') as unknown as Param;
    expect(bassGain.events.some(([k, v, t]) => k === 'ramp' && v === 0 && Math.abs(t - 13.05) < 1e-9)).toBe(true);
    p.setRate(128 / 120, 14);
    for (const s of f.sources) expect(s.playbackRate.events).toContainEqual(['set', 128 / 120, 14]);
    // position follows the rate change: 1 s at rate 1 then 1 s at 128/120
    expect(p.position(16)).toBeCloseTo(3 + 2 * (128 / 120), 6);
    expect(p.position(15)).toBeCloseTo(3 + 128 / 120, 6);
  });

  it('padSec: a stem rendered with wrapped pre/post-roll loops inside it (both loop points mid-stream)', async () => {
    const f = fakeCtx();
    const p = new StemPlayer(f.ctx, f.ctx.createGain() as unknown as AudioNode, {
      loopSec: 3, padSec: 0.5, stems: { drums: urls('drums') }, fetcher: f.fetcher, canPlay: () => 'probably',
    });
    // the fake decodes to 4 s = 3 s loop + 2 x 0.5 s pad: no mp3 lead is inferred from the pad
    await p.load(['drums']);
    p.start(11, 1);
    const s = f.sources[0]!;
    expect(s.loopStart).toBeCloseTo(0.5, 9);
    expect(s.loopEnd).toBeCloseTo(3.5, 9);
    expect(s.startedAt).toEqual([11, 1.5]);
  });

  it('stop() stops every source; start() again restarts cleanly', async () => {
    const f = fakeCtx();
    const p = make(f);
    await p.load(['drums']);
    p.start(11, 0);
    p.stop();
    expect(f.sources[0]!.stopped).toBe(true);
    expect(p.playing).toBe(false);
    p.start(20, 1);
    expect(f.sources[1]!.startedAt).toEqual([20, 1]);
  });
});
