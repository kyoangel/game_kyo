import { notesAt, type HarborEvent } from './score.ts';

export const SONG_LEVEL = 1.2;
export const START_FADE = 1.5;
export const START_LEAD = 0.05;

const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

export function createVoices(ctx: BaseAudioContext, music: GainNode, sfx: GainNode) {
  const songGain = ctx.createGain();
  songGain.gain.value = 0;
  songGain.connect(music);

  // Leave individual events untouched and round off peaks when several coincide.
  const eventOutput = ctx.createWaveShaper();
  eventOutput.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const sample = i / 512 - 1;
    const excess = Math.max(0, Math.abs(sample) - 0.75);
    return sample - Math.sign(sample) * excess ** 2;
  });
  eventOutput.connect(sfx);

  const reverb = ctx.createConvolver();
  const wet = ctx.createGain();
  const damping = ctx.createBiquadFilter();
  damping.type = 'lowpass';
  damping.frequency.value = 1750;
  wet.gain.value = 0.16;
  reverb.connect(damping).connect(wet).connect(songGain);

  let seed = 7861;
  function noise(): number {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed / 2 ** 32) * 2 - 1;
  }
  const impulse = ctx.createBuffer(2, Math.round(1.8 * ctx.sampleRate), ctx.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      data[i] = noise() * Math.min(i / (ctx.sampleRate * 0.025), 1) * (1 - i / data.length) ** 3;
    }
  }
  reverb.buffer = impulse;

  const surf = ctx.createBuffer(1, Math.ceil(13 * ctx.sampleRate), ctx.sampleRate);
  const samples = surf.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = noise();

  function wave(harmonics: number[]): PeriodicWave {
    return ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]));
  }
  const felt = wave([1, 0.24, 0.09]);
  const bass = wave([1, 0.24]);
  const mallet = wave([1, 0, 0, 0.16]);
  const bell = wave([1, 0.27, 0.13, 0, 0.11]);
  const horn = wave([1, 0.6, 0.45, 0.3, 0.2]);
  const wood = wave([1, 0.19, 0.47, 0.13]);

  const active = new Set<() => void>();

  function oscillator(pitch: number, shape?: PeriodicWave, detune = 0): OscillatorNode {
    const node = ctx.createOscillator();
    if (shape) node.setPeriodicWave(shape);
    else node.type = 'triangle';
    node.frequency.value = hz(pitch);
    node.detune.value = detune;
    return node;
  }

  function voice(
    sources: AudioScheduledSourceNode[], out: AudioNode, time: number, duration: number,
    volume: number, attack: number, cutoff: number, sustain?: number, send = false,
  ): void {
    const gain = ctx.createGain();
    const end = time + duration;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
    if (sustain !== undefined) {
      gain.gain.linearRampToValueAtTime(volume * 0.8, time + sustain);
      gain.gain.linearRampToValueAtTime(0, end);
    } else {
      gain.gain.exponentialRampToValueAtTime(0.0001, end - 0.01);
      gain.gain.linearRampToValueAtTime(0, end);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = -2;
    for (const source of sources) source.connect(filter);
    filter.connect(gain).connect(out);
    if (send) gain.connect(reverb);

    const first = sources[0]!;
    function disconnect(): void {
      first.onended = null;
      for (const source of sources) source.disconnect();
      filter.disconnect();
      gain.disconnect();
      active.delete(stop);
    }
    function stop(): void {
      for (const source of sources) source.stop();
      disconnect();
    }
    first.onended = disconnect;
    active.add(stop);
    for (const source of sources) {
      source.start(time);
      source.stop(end);
    }
  }

  let ramp = { time: ctx.currentTime, end: ctx.currentTime, from: 0, to: 0 };
  return {
    fade(to: number, seconds: number): void {
      const time = ctx.currentTime;
      const { from, to: previous, end, time: began } = ramp;
      const current = time >= end ? previous : from + (previous - from) * (time - began) / (end - began);
      songGain.gain.cancelScheduledValues(time);
      songGain.gain.setValueAtTime(current, time);
      songGain.gain.linearRampToValueAtTime(to, time + seconds);
      ramp = { time, end: time + seconds, from: current, to };
    },
    song(step: number, gridTime: number): void {
      for (const { part, pitch, duration, offset, velocity } of notesAt(step)) {
        const time = Math.max(ctx.currentTime, gridTime + offset);
        if (part === 'sea') {
          const source = ctx.createBufferSource();
          source.buffer = surf;
          voice([source], songGain, time, duration, 0.05 * velocity, duration * 0.4, 650, duration * 0.58);
        } else if (part === 'pad') {
          voice(
            [oscillator(pitch!, undefined, -4), oscillator(pitch!, undefined, 4)],
            songGain, time, duration + 2, 0.008 * velocity, 1.2, 900, duration, true,
          );
        } else if (part === 'bass') {
          voice([oscillator(pitch!, bass)], songGain, time, duration, 0.103 * velocity, 0.04, 620, duration - 0.32);
        } else if (part === 'piano') {
          voice([oscillator(pitch!, felt)], songGain, time, duration, 0.127 * velocity, 0.01, 1800, undefined, true);
        } else {
          voice([oscillator(pitch!, mallet)], songGain, time, duration, 0.094 * velocity, 0.012, 2200, undefined, true);
        }
      }
    },
    event(event: HarborEvent, pitches: number[], time: number): void {
      pitches.forEach((pitch, i) => {
        switch (event) {
          case 'click':
          case 'latch': {
            const latched = event === 'latch';
            voice([oscillator(pitch + 12, wood)], eventOutput, time, latched ? 0.13 : 0.075, latched ? 0.13 : 0.085, 0.003, 860);
            break;
          }
          case 'board':
            voice([oscillator(pitch, mallet)], eventOutput, time, 1.0, 0.61, 0.009, 2500);
            break;
          case 'first':
            voice([oscillator(pitch, mallet)], eventOutput, time + i * 0.08, 0.62, 0.26, 0.012, 2500);
            break;
          case 'full':
            voice([oscillator(pitch, bell)], eventOutput, time, 1.8, i === 0 ? 0.36 : 0.28, 0.035, 2200);
            break;
          case 'departFull':
            voice([oscillator(pitch, horn)], eventOutput, time, 0.6, 0.18, 0.08, 500, 0.3);
            break;
          case 'depart':
            voice([oscillator(pitch, felt)], eventOutput, time, 0.6, 0.14, 0.026, 1100);
            break;
        }
      });
    },
    dispose(): void {
      for (const stop of active) stop();
      reverb.disconnect();
      damping.disconnect();
      wet.disconnect();
      songGain.disconnect();
      eventOutput.disconnect();
    },
  };
}
