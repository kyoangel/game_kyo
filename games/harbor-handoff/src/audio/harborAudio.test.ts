// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHarborAudio } from './harborAudio.ts';
import { STEP_SECONDS } from './score.ts';
import { createVoices } from './voices.ts';

vi.mock('./voices.ts', () => ({
  SONG_LEVEL: 1, START_FADE: 1.5, START_LEAD: 0.05,
  createVoices: vi.fn(() => ({
    fade: vi.fn(), song: vi.fn(), event: vi.fn(), dispose: vi.fn(),
  })),
}));

function setup() {
  const ctx = Object.assign(new EventTarget(), {
    currentTime: 0,
    state: 'suspended',
    resume: vi.fn(async () => {
      ctx.state = 'running';
      ctx.dispatchEvent(new Event('statechange'));
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
      ctx.dispatchEvent(new Event('statechange'));
    }),
  });
  const audio = createHarborAudio({ ctx: ctx as unknown as AudioContext, music: {} as GainNode, sfx: {} as GainNode }, () => false);
  const voices = () => vi.mocked(createVoices).mock.results.at(-1)!.value;
  return { ctx, audio, voices };
}

describe('harbor audio scheduler', () => {
  let show = () => {};
  let hide = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    let hidden = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    show = () => {
      hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    hide = () => {
      hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('starts one scheduler on repeated start and disposes voices, timers and listeners', async () => {
    const { ctx, audio, voices } = setup();
    expect(audio.state.schedulers).toBe(0);
    audio.start();
    audio.start();
    await Promise.resolve();
    expect(audio.state).toMatchObject({ bpm: 76, schedulers: 1, running: true });
    expect(vi.getTimerCount()).toBe(1);
    audio.dispose();
    expect(voices().dispose).toHaveBeenCalledOnce();
    expect(audio.state.schedulers).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    ctx.state = 'suspended';
    ctx.resume.mockClear();
    window.dispatchEvent(new Event('pointerup'));
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it('skips throttled steps without replaying them and stays on the original grid', async () => {
    const { ctx, audio, voices } = setup();
    audio.start();
    await Promise.resolve();
    const start = voices().song.mock.calls[0][1];
    voices().song.mockClear();
    ctx.currentTime = start + 162 * STEP_SECONDS - 0.02;
    await vi.advanceTimersByTimeAsync(25);
    expect(voices().song.mock.calls).toEqual([[162, start + 162 * STEP_SECONDS]]);
    audio.dispose();
  });

  it('cancels a pending suspend on quick return and resumes on the same grid after a longer hide', async () => {
    const { ctx, audio, voices } = setup();
    audio.start();
    await Promise.resolve();
    ctx.currentTime = STEP_SECONDS + 0.055;
    await vi.advanceTimersByTimeAsync(25);
    expect(audio.state.step).toBeGreaterThan(0);
    const step = audio.state.step;
    hide();
    expect(voices().fade).toHaveBeenLastCalledWith(0, 0.3);
    show();
    await vi.advanceTimersByTimeAsync(350);
    expect(ctx.suspend).not.toHaveBeenCalled();

    hide();
    await vi.advanceTimersByTimeAsync(350);
    expect(ctx.state).toBe('suspended');
    show();
    await Promise.resolve();
    expect(ctx.state).toBe('running');
    expect(audio.state).toMatchObject({ step, schedulers: 1, running: true });
    ctx.currentTime += 2 * STEP_SECONDS;
    await vi.advanceTimersByTimeAsync(25);
    expect(audio.state.step).toBeGreaterThan(step);
    audio.dispose();
  });

  it('recovers when focus returns while the background suspend is still in flight', async () => {
    const { ctx, audio, voices } = setup();
    let finishSuspend = () => {};
    ctx.suspend.mockImplementationOnce(() => new Promise((resolve) => {
      finishSuspend = () => {
        ctx.state = 'suspended';
        ctx.dispatchEvent(new Event('statechange'));
        resolve();
      };
    }));
    audio.start();
    await Promise.resolve();
    window.dispatchEvent(new Event('blur'));
    await vi.advanceTimersByTimeAsync(300);
    expect(ctx.suspend).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('focus'));
    finishSuspend();
    await vi.advanceTimersByTimeAsync(0);
    expect(audio.state).toMatchObject({ schedulers: 1, running: true });
    expect(vi.mocked(createVoices)).toHaveBeenCalledOnce();
    expect(voices().fade).toHaveBeenLastCalledWith(1, 0.3);
    audio.dispose();
  });

  it('starts on a gesture inside a frame that has not taken focus', async () => {
    vi.mocked(document.hasFocus).mockReturnValue(false);
    const { audio } = setup();
    audio.start();
    expect(audio.state.schedulers).toBe(0);
    window.dispatchEvent(new Event('pointerup'));
    await Promise.resolve();
    expect(audio.state).toMatchObject({ schedulers: 1, running: true });
    audio.dispose();
  });

  it('retries resume on a later touch gesture when initial activation stalls', async () => {
    const { ctx, audio } = setup();
    ctx.resume.mockImplementationOnce(() => new Promise(() => {}));
    audio.start();
    expect(audio.state.schedulers).toBe(0);
    window.dispatchEvent(new Event('touchend'));
    await Promise.resolve();
    expect(audio.state).toMatchObject({ schedulers: 1, running: true });
    audio.dispose();
  });

  it('plays the plain note, not a second horn, when full ferries leave within four seconds', async () => {
    const { ctx, audio, voices } = setup();
    audio.start();
    await Promise.resolve();
    const played = () => voices().event.mock.calls.map(([event]: [string]) => event);
    audio.event('departFull');
    ctx.currentTime = 2;
    audio.event('departFull');
    ctx.currentTime = 6;
    audio.event('departFull');
    expect(played()).toEqual(['departFull', 'depart', 'departFull']);
    audio.dispose();
  });
});
