import type { GameAudio } from '@gf/game-kit';
import { BPM, PASS_STEPS, STEP_SECONDS, createEventPlanner, stepTime, stepsToSchedule, type HarborEvent } from './score.ts';
import { SONG_LEVEL, START_FADE, START_LEAD, createVoices } from './voices.ts';

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
const BACKGROUND_FADE = 0.3;

export function createHarborAudio(output: GameAudio['output'], adPaused: () => boolean) {
  const ctx = output?.ctx;
  let started = false;
  let disposed = false;
  let focused = document.hasFocus();
  let origin = 0;
  let nextStep = 0;
  let audible = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let suspending = false;
  let voices: ReturnType<typeof createVoices> | undefined;
  let plan: ReturnType<typeof createEventPlanner> | undefined;
  const lastWood = { click: -Infinity, latch: -Infinity };

  const foreground = () => !document.hidden && focused;

  function tick(): void {
    if (ctx?.state !== 'running' || !voices || adPaused()) return;
    const now = ctx.currentTime;
    for (const step of stepsToSchedule(origin, nextStep, now, now + 0.1)) {
      voices.song(step, stepTime(origin, step));
      nextStep = step + 1;
    }
  }

  function fadeOut(): void {
    if (audible) voices?.fade(0, BACKGROUND_FADE);
    audible = false;
    if (hideTimer !== undefined || ctx?.state !== 'running') return;
    hideTimer = setTimeout(() => {
      hideTimer = undefined;
      if (foreground() || ctx.state !== 'running' || adPaused()) return;
      suspending = true;
      void ctx.suspend().catch(() => {}).finally(() => {
        suspending = false;
        if (foreground()) wake();
      });
    }, BACKGROUND_FADE * 1000);
  }

  function onContextState(): void {
    if (!ctx || !output || disposed || !started || ctx.state !== 'running' || adPaused()) return;
    if (!foreground()) {
      fadeOut();
      return;
    }
    if (!voices) {
      voices = createVoices(ctx, output.music, output.sfx);
      origin = ctx.currentTime + START_LEAD;
      plan = createEventPlanner(origin);
      timer = setInterval(tick, 25);
      voices.fade(SONG_LEVEL, START_FADE);
      audible = true;
      tick();
    } else if (!audible) {
      voices.fade(SONG_LEVEL, BACKGROUND_FADE);
      audible = true;
    }
  }

  function wake(): void {
    if (!ctx || disposed || !started || !foreground()) return;
    clearTimeout(hideTimer);
    hideTimer = undefined;
    if (adPaused() || ctx.state === 'closed') return;
    if (ctx.state === 'running') onContextState();
    else void ctx.resume().then(onContextState, () => {});
  }

  function start(): void {
    if (started || disposed || !ctx) return;
    started = true;
    wake();
  }

  function onGesture(): void {
    if (document.hidden) return;
    // A gesture proves the page is in front, even in an iframe that has not taken focus yet.
    focused = true;
    if (started) {
      if (ctx?.state !== 'running' || !audible || suspending) wake();
    } else start();
  }

  function onVisibility(): void {
    if (!started) return;
    if (foreground()) wake();
    else fadeOut();
  }

  function onFocus(): void {
    focused = true;
    onVisibility();
  }

  function onBlur(): void {
    focused = false;
    onVisibility();
  }

  if (ctx) {
    ctx.addEventListener('statechange', onContextState);
    for (const gesture of GESTURES) window.addEventListener(gesture, onGesture, true);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
  }

  return {
    start,
    event(event: HarborEvent, count?: number): void {
      if (!ctx || !plan || !voices || ctx.state !== 'running' || !foreground() || adPaused() || disposed) return;
      const now = ctx.currentTime;
      if (event === 'click' || event === 'latch') {
        if (now - lastWood[event] < 0.035) return;
        lastWood[event] = now;
      }
      const scheduled = plan(event, now, count);
      if (scheduled) voices.event(scheduled.event, scheduled.pitches, scheduled.time);
    },
    get state() {
      const step = voices && ctx ? Math.max(0, Math.floor((ctx.currentTime - origin) / STEP_SECONDS)) : 0;
      return {
        bpm: BPM, step, pass: Math.floor(step / PASS_STEPS),
        running: timer !== undefined && ctx?.state === 'running',
        schedulers: Number(timer !== undefined), level: SONG_LEVEL,
      };
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      clearInterval(timer);
      clearTimeout(hideTimer);
      timer = undefined;
      voices?.dispose();
      if (!ctx) return;
      ctx.removeEventListener('statechange', onContextState);
      for (const gesture of GESTURES) window.removeEventListener(gesture, onGesture, true);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
