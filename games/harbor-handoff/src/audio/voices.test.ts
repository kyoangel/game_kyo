import { expect, it } from 'vitest';
import { createGameAudio } from '../../../../packages/game-kit/src/audio/audio.ts';
import { SaveData } from '../../../../packages/game-kit/src/save.ts';
import { createEventPlanner, STEP_SECONDS } from './score.ts';
import { createVoices } from './voices.ts';

function parameter() {
  return {
    value: 1,
    ramps: [] as [number, number][],
    setValueAtTime() {},
    linearRampToValueAtTime(value: number, time: number) { this.ramps.push([value, time]); },
    exponentialRampToValueAtTime() {},
  };
}

class AudioNodeProbe {
  output?: AudioNodeProbe;
  gain = parameter();
  frequency = parameter();
  Q = parameter();
  detune = parameter();
  type = '';
  harmonics: number[] = [];
  onset = 0;
  end = 0;

  connect(output: AudioNodeProbe) { this.output = output; return output; }
  disconnect() { this.output = undefined; }
  setPeriodicWave(harmonics: number[]) { this.harmonics = harmonics; }
  start(time: number) { this.onset = time; }
  stop(time: number) { this.end = time; }
}

it('sends one soft horn for a full departure through the real mute bus', async () => {
  const oscillators: AudioNodeProbe[] = [];
  const node = () => new AudioNodeProbe();
  const destination = node();
  const ctx = {
    currentTime: 0,
    sampleRate: 1000,
    destination,
    createGain: node,
    createWaveShaper: node,
    createConvolver: node,
    createBiquadFilter: node,
    createBuffer: (numberOfChannels: number, length: number) => ({
      numberOfChannels, getChannelData: () => new Float32Array(length),
    }),
    createPeriodicWave: (_real: Float32Array, imaginary: Float32Array) => [...imaginary],
    createOscillator: () => {
      const oscillator = node();
      oscillators.push(oscillator);
      return oscillator;
    },
  };
  const save = new SaveData({ get: async () => null, set: async () => {} }, 'harbor');
  const audio = createGameAudio(save, () => ctx as unknown as AudioContext);
  const { music, sfx } = audio.output!;
  const voices = createVoices(ctx as unknown as AudioContext, music, sfx);
  const plan = createEventPlanner(0);
  const hornShape = Array.from(Float32Array.of(0, 1, 0.6, 0.45, 0.3, 0.2));

  for (const event of ['click', 'latch', 'board', 'full', 'depart'] as const) {
    const note = plan(event, 0)!;
    voices.event(event, note.pitches, note.time);
  }
  expect(oscillators.some(({ harmonics }) => JSON.stringify(harmonics) === JSON.stringify(hornShape))).toBe(false);
  expect(oscillators.at(-1)!.output?.frequency.value).toBe(1100);

  const note = plan('departFull', STEP_SECONDS)!;
  const previous = oscillators.length;
  voices.event('departFull', note.pitches, note.time);
  const horn = oscillators[previous]!;
  expect(oscillators.slice(previous)).toHaveLength(1);
  expect(horn.harmonics).toEqual(hornShape);
  expect(horn.onset).toBeCloseTo(2 * STEP_SECONDS);
  expect(horn.end - horn.onset).toBeCloseTo(0.6);
  const filter = horn.output!;
  expect(filter).toMatchObject({ type: 'lowpass', frequency: { value: 500 } });
  const envelope = filter.output!;
  expect(envelope.gain.ramps[0]).toEqual([0.18, horn.onset + 0.08]);
  const effectsBus = envelope.output?.output;
  expect(effectsBus).toBe(sfx);
  const master = effectsBus!.output!;
  expect(master.output).toBe(destination);
  expect(master.gain.value).toBe(1);
  await audio.toggleMute();
  expect(master.gain.value).toBe(0);
  voices.dispose();
});
