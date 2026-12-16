import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { transformWithEsbuild } from 'vite';
import { PASS_STEPS, STEP_SECONDS, type HarborEvent } from '../games/harbor-handoff/src/audio/score.ts';
import { Shift, WHARVES } from '../games/harbor-handoff/src/shift.ts';
import { plannerMoves, runBot } from '../games/harbor-handoff/src/shiftBots.ts';
import { generateTimetable } from '../games/harbor-handoff/src/timetable.ts';
import { TUNING, type Loadout } from '../games/harbor-handoff/src/tuning.ts';
import { MUSIC_BUS, SFX_BUS } from '../packages/game-kit/src/audio/audio.ts';

interface ShiftSound {
  time: number;
  event: HarborEvent;
  count?: number;
}

function busiestShift(): ShiftSound[] {
  const loadout: Loadout = { gangway: 3, boarding: 3, shelter: 3 };
  const candidates = (['market', 'express'] as const).flatMap((wharf) =>
    Array.from({ length: 8 }, (_, i) => {
      const seed = 18 + i;
      const { sailings } = generateTimetable(wharf, seed, loadout);
      const result = runBot(wharf, 'planner', loadout, 400, sailings);
      return { wharf, seed, sailings, ...result };
    }));
  const { wharf, seed, sailings } = candidates.reduce((best, candidate) =>
    candidate.delivered > best.delivered ? candidate : best);
  const shift = new Shift(sailings, loadout, WHARVES[wharf].sharedPools);
  const moves = plannerMoves(wharf, loadout, sailings);
  let nextMove = 0;
  const events: ShiftSound[] = [];
  let first = true;
  while (!shift.finished) {
    if (moves[nextMove]?.at === shift.elapsed) shift.moveTo(moves[nextMove++]!.dock);
    const before = shift.elapsed;
    const prevDock = shift.connectedDock;
    const boarded = shift.advance(TUNING.tickMs);
    const time = shift.elapsed / 1000;
    const dock = shift.connectedDock;
    if (dock !== null && dock !== prevDock) events.push({ time, event: 'latch' });
    boarded.forEach((dockIndex, i) => {
      const berth = shift.docks[dockIndex]!;
      const ferry = berth.departing?.at === shift.elapsed ? berth.departing : berth.ferry;
      const count = (ferry?.boarded ?? 1) - (boarded.length - i - 1);
      events.push({ time, event: first ? 'first' : 'board', count });
      first = false;
      if (ferry && count === ferry.sailing.seats) events.push({ time, event: 'full' });
    });
    for (const { departing } of shift.docks) {
      if (departing && departing.at > before) {
        events.push({ time, event: departing.boarded === departing.sailing.seats ? 'departFull' : 'depart' });
      }
    }
  }
  console.log(`[shift] ${wharf}, seed ${seed}: ${shift.delivered} passengers, ${shift.fullFerries} full ferries, ${events.length} events`);
  return events;
}

const output = process.argv[2];
if (!output) throw new Error('Usage: node scripts/render-harbor-audio.ts <output-directory>');
await mkdir(output, { recursive: true });

const modules = new Map<string, string>(await Promise.all(['score.ts', 'voices.ts'].map(async (name) => {
  const source = new URL(`../games/harbor-handoff/src/audio/${name}`, import.meta.url);
  const { code } = await transformWithEsbuild(await readFile(source, 'utf8'), name, { format: 'esm' });
  return [`/${name}`, code] as const;
})));

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ acceptDownloads: true });
  await page.route('https://harbor-preview.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const code = modules.get(path);
    if (code) return route.fulfill({ contentType: 'text/javascript', body: code });
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Harbor audio</title>' });
    return route.abort();
  });
  await page.goto('https://harbor-preview.test/');

  for (const preview of [
    { name: 'harbor-song.wav', seconds: 2 * PASS_STEPS * STEP_SECONDS, events: [] },
    { name: 'harbor-shift.wav', seconds: TUNING.runMs / 1000, events: busiestShift() },
  ]) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60_000 }),
      page.evaluate(async ({ name, seconds, events, musicLevel, sfxLevel }) => {
        const scorePath = '/score.ts';
        const voicesPath = '/voices.ts';
        const { stepTime, stepsToSchedule, createEventPlanner } = await import(scorePath) as typeof import('../games/harbor-handoff/src/audio/score.ts');
        const { createVoices, SONG_LEVEL, START_FADE, START_LEAD } = await import(voicesPath) as typeof import('../games/harbor-handoff/src/audio/voices.ts');
        const sampleRate = 48_000;
        const length = Math.ceil(sampleRate * seconds);
        const ctx = new OfflineAudioContext(2, length, sampleRate);
        const music = ctx.createGain();
        const sfx = ctx.createGain();
        music.gain.value = musicLevel;
        sfx.gain.value = sfxLevel;
        music.connect(ctx.destination);
        sfx.connect(ctx.destination);
        const voices = createVoices(ctx, music, sfx);
        voices.fade(SONG_LEVEL, START_FADE);
        for (const step of stepsToSchedule(START_LEAD, 0, 0, seconds)) {
          voices.song(step, stepTime(START_LEAD, step));
        }
        const plan = createEventPlanner(START_LEAD);
        for (const { event, time, count } of events) {
          const note = plan(event, time, count);
          if (note) voices.event(note.event, note.pitches, note.time);
        }
        const rendered = await ctx.startRendering();
        voices.dispose();

        const pcm = new ArrayBuffer(44 + 8 * length);
        const header = new DataView(pcm);
        const ascii = (offset: number, value: string) => {
          for (let i = 0; i < value.length; i++) header.setUint8(offset + i, value.charCodeAt(i));
        };
        ascii(0, 'RIFF');
        header.setUint32(4, pcm.byteLength - 8, true);
        ascii(8, 'WAVEfmt ');
        header.setUint32(16, 16, true);
        header.setUint16(20, 3, true); // IEEE float preserves headroom for peak measurement.
        header.setUint16(22, 2, true);
        header.setUint32(24, sampleRate, true);
        header.setUint32(28, sampleRate * 8, true);
        header.setUint16(32, 8, true);
        header.setUint16(34, 32, true);
        ascii(36, 'data');
        header.setUint32(40, 8 * length, true);
        const left = rendered.getChannelData(0);
        const right = rendered.getChannelData(1);
        for (let i = 0; i < length; i++) {
          header.setFloat32(44 + 8 * i, left[i]!, true);
          header.setFloat32(48 + 8 * i, right[i]!, true);
        }
        const url = URL.createObjectURL(new Blob([pcm], { type: 'audio/wav' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, { ...preview, musicLevel: MUSIC_BUS, sfxLevel: SFX_BUS }),
    ]);
    const file = resolve(output, preview.name);
    await download.saveAs(file);
    console.log(`[render] ${file}`);
  }
} finally {
  await browser.close();
}
