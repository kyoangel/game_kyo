/**
 * PUFFBACK SFX as data (spec §6.2, R19: 26 ids, one event each; plus a few G1.5/G2 extras). The runtime plays these
 * voices with WebAudio (`synth.ts`) and `scripts/audio-check.ts` renders the same data offline to check peaks and the
 * SFX-over-music loudness, so what is measured is what plays.
 *
 * A tone glides f0 -> f1 (exponential) under an exp attack/decay; a noise voice is white noise through a biquad whose
 * frequency glides f -> f1. Melodic voices give `step` (pentatonic steps above the event's base note, picked from the
 * current chord and scheduled on the next 16th); their pitch never jitters (velocity/timbre jitter instead, R20).
 */
export type OscType = 'sine' | 'triangle' | 'square' | 'sawtooth';

export type Voice =
  | { k: 'tone'; w: OscType; f0?: number; f1?: number; step?: number; glide?: number; dur: number; vol: number; at?: number; attack?: number }
  | { k: 'noise'; filter: 'lowpass' | 'highpass' | 'bandpass'; f: number; f1?: number; q?: number; dur: number; vol: number; at?: number };

export interface SfxDef {
  voices: Voice[];
  /** Melodic: pitched from the chord pentatonic, scheduled to the next 16th. */
  melodic?: boolean;
  /** Non-melodic: +-8 % pitch and volume jitter (R20). */
  jitter?: boolean;
  /** A big hit: ducks the music 4 dB for 200 ms (§6.2). */
  duck?: boolean;
  /** Target peak (dBFS at the bus) the offline normaliser sets it to (default -4); `sfx-gains.json` holds the result. */
  peak?: number;
}

/** Bus gains shared by the runtime mixer and the analyzer (linear). */
export const MUSIC_GAIN = 0.5;
export const SFX_GAIN = 0.8;
export const MASTER_GAIN = 0.9;

/** The 26 ids of spec §6.2, in its order. */
export const SFX_IDS = [
  'move-whoosh', 'puff', 'puff-whiff', 'bat-light', 'bat-heavy', 'backfire', 'stick', 'kill-pop', 'wrecker-form', 'launch',
  'topple', 'bomb-tick', 'bomb-boom', 'gem', 'graze', 'pod-land', 'pod-take', 'evolution', 'hit-taken', 'heart-lost',
  'shield-pop', 'bloom-up', 'bloom-down', 'boss-intro', 'boss-hit', 'boss-kill',
] as const;
export type SfxId = (typeof SFX_IDS)[number] | 'impact' | 'throw' | 'heal' | 'boss-slam' | 'boss-wind' | 'death' | 'heartbeat';

export const SFX: Record<SfxId, SfxDef> = {
  'move-whoosh': { peak: -14, jitter: true, voices: [{ k: 'noise', filter: 'bandpass', f: 380, f1: 1300, q: 1.1, dur: 0.2, vol: 0.14 }] },
  puff: { peak: -7,
    jitter: true,
    voices: [
      { k: 'noise', filter: 'bandpass', f: 600, f1: 2400, q: 1.2, dur: 0.15, vol: 0.42 },
      { k: 'tone', w: 'sine', f0: 240, f1: 640, dur: 0.12, vol: 0.32 },
    ],
  },
  'puff-whiff': { peak: -11,
    jitter: true,
    voices: [
      { k: 'noise', filter: 'bandpass', f: 1800, f1: 500, q: 2, dur: 0.22, vol: 0.22 },
      { k: 'tone', w: 'triangle', f0: 420, f1: 260, dur: 0.18, vol: 0.1 },
    ],
  },
  'bat-light': { peak: -6,
    jitter: true,
    voices: [
      { k: 'noise', filter: 'lowpass', f: 5200, dur: 0.06, vol: 0.5 },
      { k: 'tone', w: 'square', f0: 540, f1: 260, dur: 0.1, vol: 0.2 },
      { k: 'tone', w: 'sine', f0: 1600, f1: 900, dur: 0.05, vol: 0.12 },
    ],
  },
  'bat-heavy': { peak: -3,
    jitter: true,
    duck: true,
    voices: [
      { k: 'noise', filter: 'lowpass', f: 2600, dur: 0.12, vol: 0.62 },
      { k: 'tone', w: 'square', f0: 300, f1: 120, dur: 0.2, vol: 0.26 },
      { k: 'tone', w: 'sine', f0: 95, f1: 48, dur: 0.24, vol: 0.5 },
    ],
  },
  impact: { peak: -9,
    voices: [
      { k: 'noise', filter: 'bandpass', f: 1650, f1: 780, q: 1.6, dur: 0.07, vol: 0.27 },
      { k: 'tone', w: 'triangle', f0: 690, f1: 390, dur: 0.095, vol: 0.21 },
    ],
  },
  backfire: { peak: -3,
    jitter: true,
    duck: true,
    voices: [
      { k: 'tone', w: 'sawtooth', f0: 72, f1: 36, dur: 0.4, vol: 0.32 },
      { k: 'noise', filter: 'lowpass', f: 900, dur: 0.3, vol: 0.55 },
      { k: 'tone', w: 'square', f0: 880, f1: 1320, dur: 0.12, vol: 0.12, at: 0.02 },
    ],
  },
  stick: { peak: -8,
    melodic: true,
    voices: [
      { k: 'tone', w: 'triangle', step: 0, dur: 0.25, vol: 0.3 },
      { k: 'noise', filter: 'bandpass', f: 900, dur: 0.05, vol: 0.22 },
    ],
  },
  'kill-pop': { peak: -9,
    melodic: true,
    voices: [
      { k: 'tone', w: 'sine', step: 0, glide: 1.5, dur: 0.12, vol: 0.22 },
      { k: 'noise', filter: 'highpass', f: 3000, dur: 0.04, vol: 0.16 },
    ],
  },
  'wrecker-form': {
    voices: [
      { k: 'tone', w: 'sine', f0: 400, f1: 110, dur: 0.3, vol: 0.3 },
      { k: 'tone', w: 'triangle', f0: 200, f1: 420, dur: 0.3, vol: 0.2, at: 0.08 },
    ],
  },
  launch: { peak: -4,
    duck: true,
    voices: [
      { k: 'tone', w: 'sawtooth', f0: 120, f1: 900, dur: 0.4, vol: 0.26 },
      { k: 'noise', filter: 'bandpass', f: 400, f1: 3000, q: 1, dur: 0.35, vol: 0.34 },
    ],
  },
  topple: { peak: -4,
    duck: true,
    voices: [0, 1, 2, 3].flatMap((i): Voice[] => [
      { k: 'noise', filter: 'lowpass', f: 1400 - i * 150, dur: 0.12, vol: 0.4, at: i * 0.05 },
      { k: 'tone', w: 'square', f0: 160 - i * 15, f1: 80, dur: 0.08, vol: 0.14, at: i * 0.05 },
    ]),
  },
  'bomb-tick': { peak: -14, voices: [{ k: 'tone', w: 'square', f0: 1760, f1: 1700, dur: 0.035, vol: 0.12 }] },
  'bomb-boom': { peak: -3,
    jitter: true,
    duck: true,
    voices: [
      { k: 'tone', w: 'sine', f0: 120, f1: 34, dur: 0.5, vol: 0.6 },
      { k: 'noise', filter: 'lowpass', f: 1400, f1: 200, dur: 0.6, vol: 0.62 },
    ],
  },
  gem: { peak: -10,
    melodic: true,
    voices: [
      { k: 'tone', w: 'sine', step: 0, dur: 0.22, vol: 0.2 },
      { k: 'tone', w: 'sine', step: 5, dur: 0.1, vol: 0.07 },
    ],
  },
  graze: { peak: -12, melodic: true, voices: [{ k: 'tone', w: 'square', step: 0, dur: 0.07, vol: 0.1 }] },
  'pod-land': {
    voices: [
      { k: 'tone', w: 'sine', f0: 180, f1: 60, dur: 0.25, vol: 0.42 },
      { k: 'noise', filter: 'lowpass', f: 700, dur: 0.2, vol: 0.32 },
      { k: 'tone', w: 'triangle', f0: 1480, f1: 1470, dur: 0.18, vol: 0.07, at: 0.02 },
    ],
  },
  'pod-take': { peak: -6,
    melodic: true,
    voices: [0, 2, 4].map((s, i): Voice => ({ k: 'tone', w: 'triangle', step: s, dur: 0.3, vol: 0.22, at: i * 0.06 })),
  },
  evolution: {
    melodic: true,
    voices: [
      ...[0, 2, 4, 5, 7, 9].map((s, i): Voice => ({ k: 'tone', w: 'triangle', step: s, dur: 0.35, vol: 0.2, at: i * 0.05 })),
      { k: 'noise', filter: 'highpass', f: 6000, dur: 0.6, vol: 0.12, at: 0.1 },
    ],
  },
  'hit-taken': { peak: -3,
    duck: true,
    voices: [
      { k: 'noise', filter: 'lowpass', f: 1200, dur: 0.3, vol: 0.62 },
      { k: 'tone', w: 'sawtooth', f0: 220, f1: 55, dur: 0.35, vol: 0.3 },
    ],
  },
  'heart-lost': { peak: -8,
    voices: [
      { k: 'tone', w: 'triangle', f0: 660, f1: 330, dur: 0.25, vol: 0.2, at: 0.09 },
      { k: 'tone', w: 'square', f0: 330, f1: 165, dur: 0.2, vol: 0.07, at: 0.09 },
    ],
  },
  'shield-pop': {
    voices: [
      { k: 'tone', w: 'sine', f0: 1200, f1: 300, dur: 0.15, vol: 0.24 },
      { k: 'noise', filter: 'highpass', f: 4000, dur: 0.1, vol: 0.24 },
    ],
  },
  'bloom-up': { peak: -9,
    melodic: true,
    voices: [
      { k: 'tone', w: 'triangle', step: 5, dur: 0.22, vol: 0.14 },
      { k: 'tone', w: 'triangle', step: 7, dur: 0.3, vol: 0.14, at: 0.08 },
      { k: 'noise', filter: 'highpass', f: 7000, dur: 0.3, vol: 0.06 },
    ],
  },
  'bloom-down': { peak: -9,
    voices: [
      { k: 'tone', w: 'triangle', f0: 520, f1: 260, dur: 0.35, vol: 0.15 },
      { k: 'noise', filter: 'lowpass', f: 800, f1: 300, dur: 0.3, vol: 0.12 },
    ],
  },
  'boss-intro': { peak: -3,
    duck: true,
    voices: [
      { k: 'tone', w: 'sawtooth', f0: 55, f1: 49, dur: 1.0, vol: 0.28, attack: 0.08 },
      { k: 'tone', w: 'square', f0: 110, f1: 98, dur: 0.9, vol: 0.12, attack: 0.08 },
      { k: 'noise', filter: 'lowpass', f: 420, dur: 1.0, vol: 0.3 },
      { k: 'tone', w: 'sawtooth', f0: 82.4, f1: 73.4, dur: 0.9, vol: 0.18, attack: 0.08, at: 0.12 },
    ],
  },
  'boss-hit': { peak: -5,
    jitter: true,
    voices: [
      { k: 'tone', w: 'square', f0: 210, f1: 90, dur: 0.12, vol: 0.26 },
      { k: 'noise', filter: 'bandpass', f: 1200, dur: 0.1, vol: 0.4 },
      { k: 'tone', w: 'sine', f0: 72, f1: 40, dur: 0.22, vol: 0.45 },
    ],
  },
  'boss-kill': { peak: -2,
    melodic: true,
    duck: true,
    voices: [
      ...[0, 2, 4, 5, 7].map((s, i): Voice => ({ k: 'tone', w: 'triangle', step: s, dur: 0.6, vol: 0.22, at: i * 0.07 })),
      { k: 'noise', filter: 'highpass', f: 5000, dur: 1.4, vol: 0.3 },
      { k: 'tone', w: 'sine', f0: 80, f1: 30, dur: 0.7, vol: 0.5 },
    ],
  },
  throw: { peak: -10, jitter: true, voices: [{ k: 'noise', filter: 'bandpass', f: 500, f1: 1800, q: 1, dur: 0.22, vol: 0.22 }] },
  heal: { peak: -7,
    melodic: true,
    voices: [
      { k: 'tone', w: 'triangle', step: 7, dur: 0.18, vol: 0.22 },
      { k: 'tone', w: 'triangle', step: 9, dur: 0.26, vol: 0.22, at: 0.09 },
    ],
  },
  'boss-slam': { peak: -3,
    duck: true,
    voices: [
      { k: 'tone', w: 'sine', f0: 95, f1: 30, dur: 0.5, vol: 0.62 },
      { k: 'noise', filter: 'lowpass', f: 650, f1: 150, dur: 0.45, vol: 0.6 },
    ],
  },
  'boss-wind': { peak: -10,
    voices: [
      { k: 'tone', w: 'square', f0: 220, f1: 440, dur: 0.6, vol: 0.06, attack: 0.3 },
      { k: 'noise', filter: 'bandpass', f: 300, f1: 1400, q: 3, dur: 0.8, vol: 0.12 },
    ],
  },
  death: { peak: -4, voices: [{ k: 'tone', w: 'triangle', f0: 520, f1: 90, dur: 0.7, vol: 0.34 }] },
  heartbeat: { peak: -8, voices: [{ k: 'tone', w: 'sine', f0: 62, f1: 40, dur: 0.14, vol: 0.5 }, { k: 'tone', w: 'sine', f0: 58, f1: 38, dur: 0.12, vol: 0.35, at: 0.16 }] },
};
