import { expect, test, type Page } from '@playwright/test';
import type { WharfRecord } from '../games/harbor-handoff/src/progress.ts';
import { plannerMoves } from '../games/harbor-handoff/src/shiftBots.ts';
import { ROUTE_SYMBOLS, type Sailing } from '../games/harbor-handoff/src/shift.ts';
import type { Timetable } from '../games/harbor-handoff/src/timetable.ts';
import { TUNING, type Loadout } from '../games/harbor-handoff/src/tuning.ts';

interface HarborState {
  wharf: 'market' | 'express';
  elapsed: number;
  connected: number | null;
  targetDock: number | null;
  sliding: boolean;
  position: number;
  visualPosition: number;
  parked: boolean;
  hint: boolean;
  tutorial: 'dock' | 'ferry' | 'next' | 'stamps' | null;
  delivered: number;
  score: number;
  fullFerries: number;
  shifts: number;
  fillCues: string[];
  forecasts: string[];
  departureStamps: string[];
  dockClocks: string[];
  rushLabel: string;
  pointsLabel: string;
  music: { bpm: number; step: number; pass: number; running: boolean; schedulers: number; level: number };
  reducedMotion: boolean;
  medal: string;
  best: number;
  boarded: number[];
  records: Record<'market' | 'express', WharfRecord>;
  allTimeBest: number;
  seed: number;
  labels: { text: string; left: number; right: number; top: number; bottom: number }[];
  boardingWalkers: { seat: number; source: number; progress: number }[];
  attempts: number;
  fallback: boolean;
  sailings: Sailing[];
  preview?: Timetable;
  levels: Loadout;
  lanes: number;
  waiting: number[];
  shownWaiting: number[];
  walkers: { route: Sailing['route']; index: number; progress: number }[][];
  crowdOverflow: string[];
  cueSize: number;
  cueWidths: number[];
  queueIconGaps: number[];
  queueRouteCounts: number[];
  forecastWidths: number[];
  ownedLevels: Loadout;
  stamps: number;
  rail: number;
  shore: number;
  fleetY: number;
  tapTop: number;
  tapBottom: number;
  x: number;
  docks: number[];
  width: number;
  height: number;
}

type HarborWindow = Window & { __harbor?: { state: HarborState; advance(ms: number): void; forceSeed(seed: number): void } };

const state = (page: Page) => page.evaluate(() => (window as HarborWindow).__harbor!.state);
const advance = (page: Page, ms: number) => page.evaluate((ms) => (window as HarborWindow).__harbor!.advance(ms), ms);
const forceSeed = (page: Page, seed: number) => page.evaluate((seed) => (window as HarborWindow).__harbor!.forceSeed(seed), seed);
const progressKey = 'gk:harbor-handoff:v1:harbor-progress';
const tutorialKey = 'gk:harbor-handoff:v1:harbor-tutorial';
const skipTutorial = (page: Page) => page.addInitScript((key) => {
  localStorage.setItem(key, JSON.stringify('done'));
}, tutorialKey);
const oldBestKey = 'gk:harbor-handoff:v1:best';
const kitBest = (page: Page) => page.evaluate((key) => Number(localStorage.getItem(key)), oldBestKey);
const viewports = [
  { width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 },
  // CrazyGames' smallest mobile and desktop iframes.
  { width: 800, height: 450 }, { width: 821, height: 462 },
];
// Fakes Date.now only: page.clock also replaces performance, which hides the boot mark and the finish beat.
const setDate = async (page: Page, iso: string) => {
  const fake = (now: number) => { Date.now = () => now; };
  await page.addInitScript(fake, Date.parse(iso));
  await page.evaluate(fake, Date.parse(iso));
};
const boot = async (page: Page, withTutorial = false) => {
  if (!withTutorial) await skipTutorial(page);
  await page.goto('/harbor-handoff/');
  await page.waitForFunction(() => performance.getEntriesByName('harbor-first-screen').length === 1);
};

async function canvasPoint(page: Page, logicalX: number, logicalY: number) {
  const harbor = await state(page);
  const box = (await page.locator('canvas').boundingBox())!;
  return {
    x: Math.round(box.x + logicalX * box.width / harbor.width),
    y: Math.round(box.y + logicalY * box.height / harbor.height),
  };
}

async function handleAndDock(page: Page, dock: number) {
  const box = (await page.locator('canvas').boundingBox())!;
  const harbor = await state(page);
  const map = (x: number) => Math.round(box.x + x * box.width / harbor.width);
  return {
    x: map(harbor.x),
    y: Math.round(box.y + harbor.rail * box.height / harbor.height),
    target: map(harbor.docks[dock]!),
  };
}

async function drag(page: Page, dock: number) {
  const { x, y, target } = await handleAndDock(page, dock);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(target, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).connected, { timeout: 15_000 }).toBe(dock);
}

async function clickDockRegion(page: Page, dock: number, region: 'ferry' | 'crowd' | 'dock') {
  const harbor = await state(page);
  const y = region === 'ferry'
    ? harbor.fleetY
    : region === 'crowd'
      ? harbor.shore - 55
      : harbor.shore - 102;
  const pt = await canvasPoint(page, harbor.docks[dock]!, y);
  await page.mouse.click(pt.x, pt.y);
}

async function advanceTo(page: Page, elapsed: number) {
  await advance(page, elapsed - (await state(page)).elapsed);
}

async function finishWithPlanner(page: Page) {
  const { wharf, sailings, levels, elapsed } = await state(page);
  for (const { at, dock } of plannerMoves(wharf, levels, sailings)) {
    if (at < elapsed) continue;
    await advanceTo(page, at);
    await page.keyboard.press(String(dock + 1));
  }
  await advanceTo(page, TUNING.runMs);
}

async function expectPreview(page: Page, wharf: 'market' | 'express', name: string) {
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  const preview = (await state(page)).preview!;
  const { bronze, silver, gold, platinum } = TUNING.targets[wharf];
  await expect(results.getByText(`Next: ${name}`)).toBeVisible();
  await expect(results.getByText(`Timetable #${preview.seed.toString(16).toUpperCase().padStart(8, '0')}`)).toBeVisible();
  await expect(results.getByText(`${preview.sailings.length} ferries`, { exact: true })).toBeVisible();
  await expect(results.getByText(`${preview.sailings.reduce((sum, s) => sum + s.seats, 0)} seats`)).toBeVisible();
  await expect(results.getByText('Rush: last 20 s')).toBeVisible();
  await expect(results.getByText('+5 points per full ferry')).toHaveCount(0);
  await expect(results.getByText(`Bronze ${bronze} · Silver ${silver} · Gold ${gold} · Platinum ${platinum}`)).toBeVisible();
  expect(preview.fallback).toBe(false);
  return preview;
}

async function assertResultsFitWithoutScroll(page: Page, viewport: { width: number; height: number }, name = 'Shift complete') {
  await page.setViewportSize(viewport);
  const results = page.getByRole('dialog', { name });
  await expect(results).toBeVisible();
  const nextBtn = results.getByRole('button', { name: 'Next shift' });
  await expect(nextBtn).toBeVisible();

  const metrics = await results.evaluate((dialog) => {
    const dRect = dialog.getBoundingClientRect();
    const btn = dialog.querySelector('.result-actions button')!;
    const bRect = btn.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      dTop: dRect.top,
      dBottom: dRect.bottom,
      dLeft: dRect.left,
      dRight: dRect.right,
      scrollHeight: dialog.scrollHeight,
      clientHeight: dialog.clientHeight,
      scrollWidth: dialog.scrollWidth,
      clientWidth: dialog.clientWidth,
      bTop: bRect.top,
      bBottom: bRect.bottom,
      bLeft: bRect.left,
      bRight: bRect.right,
      minButtonHeight: Math.min(...[...dialog.querySelectorAll('button:not(.upgrade-card)')]
        .map((el) => el.getBoundingClientRect().height)),
      minTextSize: Math.min(...[...dialog.querySelectorAll('*')]
        .filter((el) => [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()))
        .map((el) => parseFloat(getComputedStyle(el).fontSize))),
    };
  });

  expect(metrics.dLeft).toBeGreaterThanOrEqual(0);
  expect(metrics.dTop).toBeGreaterThanOrEqual(0);
  expect(metrics.dRight).toBeLessThanOrEqual(metrics.vw + 1);
  expect(metrics.dBottom).toBeLessThanOrEqual(metrics.vh + 1);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
  expect(metrics.minTextSize).toBeGreaterThanOrEqual(12);
  expect(metrics.minButtonHeight).toBeGreaterThanOrEqual(44);
  // Primary "Next shift" reachable without scrolling
  expect(metrics.bTop).toBeGreaterThanOrEqual(metrics.dTop - 1);
  expect(metrics.bBottom).toBeLessThanOrEqual(metrics.dBottom + 1);
  expect(metrics.bBottom).toBeLessThanOrEqual(metrics.vh + 1);
}

test('earns stamps, buys upgrades, starts the previewed timetable and keeps wharf records', async ({ page }) => {
  if (!process.env.CI) test.setTimeout(60_000); // CI keeps the longer budget from playwright.config.ts
  await page.setViewportSize(viewports[0]!);
  await setDate(page, '2026-01-19T12:00:00Z');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  expect((await state(page)).sailings[0]).toMatchObject({ at: 0, leave: 15_000 });
  await forceSeed(page, 0);
  expect(await state(page)).toMatchObject({ seed: 0, hint: true, connected: null, parked: true, fallback: false });
  expect(await page.evaluate(() => performance.getEntriesByName('harbor-first-screen')[0]?.startTime)).toBeLessThan(3000);

  const opening = (await state(page)).sailings[0]!;
  await drag(page, opening.dock);
  await advanceTo(page, opening.leave - 220);
  expect((await state(page)).boarded[opening.dock]).toBe(opening.seats);
  expect((await state(page)).hint).toBe(false);
  await finishWithPlanner(page);

  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  const shift1 = await state(page);
  expect(shift1.fullFerries).toBeGreaterThan(0);
  expect(shift1.score).toBe(shift1.delivered + shift1.fullFerries * 5);
  expect(shift1.stamps).toBe(shift1.score);
  expect(shift1.records.market).toEqual({ score: shift1.score, medal: shift1.medal });
  // The lobby reads the kit key, so it must keep following new scores.
  await expect.poll(() => kitBest(page)).toBe(shift1.score);
  await expect(results.getByText(`${shift1.delivered} passengers + ${shift1.fullFerries} full ferries × 5 = ${shift1.score} points`)).toBeVisible();
  await expect(results.getByText(`+${shift1.score} stamps`, { exact: false })).toBeVisible();
  await expect(results.getByRole('group', { name: 'Choose wharf' })).toContainText(`Best ${shift1.score}`);
  const randomPreview = await expectPreview(page, 'market', 'Market Pier');
  expect(randomPreview.seed).not.toBe(shift1.seed);
  await forceSeed(page, 0x1a2b3c);
  const before = await expectPreview(page, 'market', 'Market Pier');

  const shop = results.locator('.shop-section');
  const fast = shop.getByRole('button', { name: /Faster gangway/ });
  const express = shop.getByRole('button', { name: /Express Wharf/ });
  await expect(fast).toContainText('Slide 0.56 s → 0.43 s');
  await expect(fast).toContainText('90 stamps');
  await expect(fast).toContainText('Affordable');
  await expect(shop.getByRole('button', { name: /Two-lane boarding/ })).toContainText('1 → 2 lanes, 0.76 s → 0.66 s');
  await expect(shop.getByRole('button', { name: /Bigger shelter/ })).toContainText('Holds 8 → 10 per dock · fills 10-seat ferries');
  await fast.click();
  await expect(fast).toContainText('Slide 0.43 s → 0.30 s');
  await expect(fast.locator('.level-pip.is-filled')).toHaveCount(1);
  await expect(express).toBeDisabled();
  const after = await expectPreview(page, 'market', 'Market Pier');
  expect(after.seed).toBe(before.seed);
  expect(after.sailings).not.toEqual(before.sailings);

  await results.getByRole('button', { name: 'Next shift' }).click();
  await expect(results).toBeHidden();
  expect(await state(page)).toMatchObject({
    wharf: 'market', levels: { gangway: 1 }, seed: after.seed, attempts: after.attempts,
    sailings: after.sailings, hint: false, connected: null,
  });
  await finishWithPlanner(page);
  await expect(results).toBeVisible();
  const shift2 = await state(page);
  expect(shift2.preview!.seed).not.toBe(after.seed);
  const missionStamps = 50 * Number(shift1.delivered + shift2.delivered >= 180)
    + 80 * Number(shift1.fullFerries + shift2.fullFerries >= 18);
  expect(shift2.stamps).toBe(shift1.score - 90 + shift2.score + missionStamps);
  expect(shift2.records.market.score).toBe(Math.max(shift1.score, shift2.score));
  await expect(express).toContainText('Affordable');
  await express.click();
  await expect(express).toHaveCount(0);

  const selector = results.getByRole('group', { name: 'Choose wharf' });
  await expect(selector.getByRole('button', { name: 'Market Pier' })).toContainText(`Best ${shift2.records.market.score}`);
  await expect(selector.getByRole('button', { name: 'Express Wharf' })).toContainText('No medal · Best 0');
  const expressPreview = await expectPreview(page, 'express', 'Express Wharf');
  await expect(results.getByText('Shared ▲ queue (Docks 1–2)')).toHaveCount(0);
  await selector.getByRole('button', { name: 'Market Pier' }).click();
  await expectPreview(page, 'market', 'Market Pier');
  await selector.getByRole('button', { name: 'Express Wharf' }).click();
  expect(await expectPreview(page, 'express', 'Express Wharf')).toEqual(expressPreview);
  await results.getByRole('button', { name: 'Next shift' }).click();
  expect(await state(page)).toMatchObject({ wharf: 'express', seed: expressPreview.seed, sailings: expressPreview.sailings });

  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').expressWharf, progressKey)).toBe(true);
  await boot(page);
  expect(await state(page)).toMatchObject({
    wharf: 'express', levels: { gangway: 1 }, hint: false, records: shift2.records, stamps: shift2.stamps - 80, shifts: 2,
  });
  expect(await kitBest(page)).toBe(Math.max(shift1.score, shift2.score));
  const board = page.getByRole('dialog', { name: 'Today at the harbor' });
  await expect(board).toBeVisible();
  await board.getByRole('button', { name: 'Regular shift' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('supports tap-to-move on ferry/crowd/dock, mid-slide retargeting, drag cancelling tap-slide, and ignores HUD clicks', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await boot(page);
  await forceSeed(page, 0);
  expect(await state(page)).toMatchObject({ connected: null, parked: true });

  // Clicking HUD sound button must NOT move the parked gangway
  await page.getByRole('button', { name: 'Mute sound' }).click();
  expect(await state(page)).toMatchObject({ connected: null, parked: true });

  // Tap Dock 0's ferry -> slides there without boarding while moving, then docks and boards
  await clickDockRegion(page, 0, 'ferry');
  expect(await state(page)).toMatchObject({ targetDock: 0, sliding: true, connected: null });
  await advance(page, 100);
  expect((await state(page)).connected).toBeNull();
  expect((await state(page)).boarded[0]).toBe(0);
  await advance(page, 300);
  expect((await state(page)).connected).toBe(0);
  await advance(page, 800);
  expect((await state(page)).boarded[0]).toBeGreaterThanOrEqual(1);

  // Tap Dock 2's crowd to start a long slide, then retarget mid-slide to Dock 1's dock header
  await clickDockRegion(page, 2, 'crowd');
  expect(await state(page)).toMatchObject({ targetDock: 2, sliding: true, connected: null });
  await advance(page, 240);
  expect((await state(page)).connected).toBeNull();
  await clickDockRegion(page, 1, 'dock');
  expect(await state(page)).toMatchObject({ targetDock: 1, sliding: true, connected: null });
  await advance(page, 600);
  expect((await state(page)).connected).toBe(1);

  // Start a 2-dock tap-slide from Dock 0 -> Dock 2, then cancel it by grabbing the handle to drag back to Dock 0
  await clickDockRegion(page, 0, 'dock');
  await advance(page, 700);
  expect((await state(page)).connected).toBe(0);
  await clickDockRegion(page, 2, 'ferry');
  expect(await state(page)).toMatchObject({ targetDock: 2, sliding: true });
  const { x, y, target } = await handleAndDock(page, 0);
  await page.mouse.move(x, y);
  await page.mouse.down();
  expect(await state(page)).toMatchObject({ sliding: false, connected: null });
  await page.mouse.move(target, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).connected, { timeout: 10_000 }).toBe(0);

  // Swiping across dock columns without grabbing handle must NOT trigger a tap on release
  const d0 = await canvasPoint(page, (await state(page)).docks[0]!, (await state(page)).fleetY);
  const d2 = await canvasPoint(page, (await state(page)).docks[2]!, (await state(page)).fleetY);
  await page.mouse.move(d0.x, d0.y);
  await page.mouse.down();
  await page.mouse.move(d2.x, d2.y, { steps: 5 });
  await page.mouse.up();
  expect(await state(page)).toMatchObject({ connected: 0, sliding: false });
});

test('keeps AFK at zero and migrates legacy scores without attributing an unknown wharf', async ({ page }) => {
  await page.setViewportSize(viewports[0]!);
  await boot(page);
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await advanceTo(page, TUNING.runMs);
  await expect(results).toBeVisible();
  expect(await state(page)).toMatchObject({ delivered: 0, score: 0, fullFerries: 0, stamps: 0, medal: 'none' });

  // Gold under the 0.3.x targets, below the 0.4.0 one: the migrated medal must stay gold.
  const oldBest = 140;
  for (const expressWharf of [false, true]) {
    await page.evaluate(({ progressKey, oldBestKey, oldBest, expressWharf }) => {
      localStorage.setItem(progressKey, JSON.stringify({ stamps: 76, shifts: 3, fastSlide: true, expressWharf, introSeen: true }));
      localStorage.setItem(oldBestKey, String(oldBest));
    }, { progressKey, oldBestKey, oldBest, expressWharf });
    await boot(page);
    expect(await state(page)).toMatchObject({
      wharf: expressWharf ? 'express' : 'market', stamps: 76, shifts: 3, levels: { gangway: 2 }, hint: false,
      allTimeBest: expressWharf ? oldBest : 0,
      records: { market: expressWharf ? { score: 0, medal: 'none' } : { score: oldBest, medal: 'gold' }, express: { score: 0, medal: 'none' } },
    });
    const board = page.getByRole('dialog', { name: 'Today at the harbor' });
    await expect(board).toBeVisible();
    await board.getByRole('button', { name: 'Regular shift' }).click();
    await advanceTo(page, TUNING.runMs);
    await expect(results).toBeVisible();
    await expect(results.getByText(/76 to spend/)).toBeVisible();
    if (expressWharf) await expect(results.getByText(`All-time best ${oldBest}`)).toBeVisible();
    else await expect(results.getByText(`Gold · Best ${oldBest}`)).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), oldBestKey)).toBe(String(oldBest));
  }
});

for (const [profile, level, stamps] of [['new', 0, 0], ['mid', 2, 265], ['max', 3, 650]] as const) {
  for (const expressWharf of [false, true]) {
    test(`fits ${profile} results with Express ${expressWharf ? 'open' : 'locked'} in both fonts`, { tag: '@manual' }, async ({ page }) => {
      await page.addInitScript(({ key, level, stamps, expressWharf }) => {
        localStorage.setItem(key, JSON.stringify({
          stamps, expressWharf, levels: { gangway: level, boarding: level, shelter: level },
          records: { market: { score: 145, medal: 'gold' }, express: { score: 99, medal: 'silver' } },
          allTimeBest: expressWharf ? 155 : 0,
        }));
      }, { key: progressKey, level, stamps, expressWharf });
      await boot(page);
      await advanceTo(page, TUNING.runMs);
      const results = page.getByRole('dialog', { name: 'Shift complete' });
      await expect(results.locator('.upgrade-card')).toHaveCount(expressWharf ? 3 : 4);
      if (profile === 'max') await expect(results.getByText('Max', { exact: true })).toHaveCount(3);
      for (const viewport of viewports) await assertResultsFitWithoutScroll(page, viewport);
      await page.addStyleTag({
        content: '.harbor-dialog, .harbor-dialog * { font-family: Verdana, "DejaVu Sans", sans-serif !important; letter-spacing: 0.01em; }',
      });
      for (const viewport of viewports) await assertResultsFitWithoutScroll(page, viewport);
    });
  }
}

test('shows exact cue states, full departures, shelter overflow and the rush warning', { tag: '@manual' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page);
  await forceSeed(page, 0);

  const opening = await state(page);
  const first = opening.sailings[0]!;
  const liner = opening.sailings.find((s) => s.seats >= 10 && s.leave - s.at >= s.seats * TUNING.upgrades.boarding.values[0])!;
  expect(opening.reducedMotion).toBe(true);
  expect(opening.cueSize).toBeGreaterThanOrEqual(17);
  expect(opening.forecasts[first.dock]).toMatch(/^Next [▲●■] · \d+ seats · \d+s$/);
  expect(opening.fillCues[first.dock]).toBe(`✓ CAN FILL 0/${first.seats}`);
  await advanceTo(page, first.leave - 240);
  expect((await state(page)).fillCues[first.dock]).toBe(`× TOO LATE 0/${first.seats}`);
  await forceSeed(page, 0);
  await page.keyboard.press(String(first.dock + 1));
  await advanceTo(page, first.leave + 100);
  const full = await state(page);
  expect(full).toMatchObject({ delivered: first.seats, score: first.seats + 5, fullFerries: 1 });
  expect(full.departureStamps[first.dock]).toBe('FULL! +5');
  expect(full.dockClocks[first.dock]).toBe('');
  expect(full.pointsLabel).toBe(`${first.seats + 5} / ${TUNING.targets.market.bronze} pts`);

  await advanceTo(page, liner.at + 20);
  expect((await state(page)).fillCues[liner.dock]).toBe(`× TOO FEW 0/${liner.seats}`);
  await advanceTo(page, 75_040);
  expect(await state(page)).toMatchObject({ rushLabel: 'Rush in 5' });
  await advanceTo(page, 80_040);
  expect(await state(page)).toMatchObject({ rushLabel: 'DEPARTURE RUSH' });

  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ stamps: 260 })), progressKey);
  await boot(page);
  await advanceTo(page, TUNING.runMs);
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  await forceSeed(page, 0);
  const before = (await state(page)).preview!;
  await results.getByRole('button', { name: /Bigger shelter/ }).click();
  expect((await state(page)).preview).toEqual(before);
  await results.getByRole('button', { name: /Two-lane boarding/ }).click();
  const preview = (await state(page)).preview!;
  expect(preview.seed).toBe(before.seed);
  expect(preview.sailings).not.toEqual(before.sailings);
  await results.getByRole('button', { name: 'Next shift' }).click();
  expect(await state(page)).toMatchObject({ lanes: 2, levels: { shelter: 1, boarding: 1 } });
  const incoming = preview.sailings.find((s) =>
    s.seats >= 10 && s.leave - s.at >= s.seats * TUNING.upgrades.boarding.values[1])!;
  await advanceTo(page, incoming.at + 20);
  const arrival = await state(page);
  expect(arrival.waiting[incoming.dock]).toBe(10);
  expect(arrival.crowdOverflow[incoming.dock]).toBe('+2 more');
});

test('keeps one song playing from the board through pause, rush, results and the next shift', { tag: '@manual' }, async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
    shifts: 1, introSeen: true,
  })), progressKey);
  await boot(page);
  const board = page.getByRole('dialog', { name: 'Today at the harbor' });
  await expect(board).toBeVisible();
  expect((await state(page)).music).toMatchObject({ bpm: 76, running: false, schedulers: 0 });
  await board.getByRole('heading', { name: 'Today at the harbor' }).click();
  await expect.poll(async () => (await state(page)).music.running).toBe(true);
  const { level } = (await state(page)).music;
  expect(level).toBeGreaterThan(0);

  let lastStep = (await state(page)).music.step;
  const keepsPlaying = async () => {
    expect((await state(page)).music.step).toBeGreaterThanOrEqual(lastStep);
    await expect.poll(async () => (await state(page)).music.step).toBeGreaterThan(lastStep);
    const music = (await state(page)).music;
    expect(music).toMatchObject({ bpm: 76, running: true, schedulers: 1, level });
    expect(music.pass).toBe(Math.floor(music.step / (24 * 16)));
    lastStep = music.step;
  };
  await keepsPlaying();
  await board.getByRole('button', { name: 'Regular shift' }).click();
  await keepsPlaying();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const pause = page.getByRole('dialog', { name: 'Shift paused' });
  await expect(pause).toBeVisible();
  await keepsPlaying();
  await pause.getByRole('button', { name: 'Restart shift' }).click();
  await keepsPlaying();

  for (const [at, label] of [[75_040, 'Rush in 5'], [80_040, 'DEPARTURE RUSH'], [95_040, 'DEPARTURE RUSH']] as const) {
    await advanceTo(page, at);
    expect((await state(page)).rushLabel).toBe(label);
    await keepsPlaying();
  }
  await advanceTo(page, TUNING.runMs);
  await keepsPlaying();
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  await keepsPlaying();
  await results.getByRole('button', { name: 'Next shift' }).click();
  await keepsPlaying();

  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => performance.getEntriesByName('harbor-first-screen').length === 1);
  await board.getByRole('button', { name: 'Regular shift' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
});

test('pauses on Escape without native dialog cancel immediately resuming', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 450 });
  await boot(page);
  await expect.poll(async () => (await state(page)).elapsed).toBeGreaterThan(0);

  await page.keyboard.press('Escape');
  const pause = page.getByRole('dialog', { name: 'Shift paused' });
  await expect(pause).toBeVisible();
  const frozenElapsed = (await state(page)).elapsed;
  await page.waitForTimeout(250);
  await advance(page, 2000);
  await expect(pause).toBeVisible();
  expect((await state(page)).elapsed).toBe(frozenElapsed);

  await page.keyboard.press('Escape');
  await expect(pause).toBeHidden();
  await expect.poll(async () => (await state(page)).elapsed).toBeGreaterThan(frozenElapsed);
});

test.describe('Harbor touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('taps and drags on a phone, pauses and restarts after rotation, and links back to the lobby', async ({ page }) => {
    await boot(page);
    // Tap Dock 0's ferry via touch
    const harbor = await state(page);
    const ferryPt = await canvasPoint(page, harbor.docks[0]!, harbor.fleetY);
    await page.touchscreen.tap(ferryPt.x, ferryPt.y);
    await expect.poll(async () => (await state(page)).music.running).toBe(true);
    await expect.poll(async () => (await state(page)).boarded[0], { timeout: process.env.CI ? 60_000 : 15_000 }).toBeGreaterThan(0);

    // Drag handle to Dock 1 via touch
    const { x, y, target } = await handleAndDock(page, 1);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await state(page)).connected, { timeout: 15_000 }).toBe(1);

    await page.getByRole('button', { name: 'Pause', exact: true }).tap();
    const pause = page.getByRole('dialog', { name: 'Shift paused' });
    await expect(pause).toBeVisible();
    const elapsed = (await state(page)).elapsed;
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => (await state(page)).width).toBe(960);
    await advance(page, 5000);
    expect((await state(page)).elapsed).toBe(elapsed);
    await pause.getByRole('button', { name: 'Resume' }).tap();
    await expect.poll(async () => (await state(page)).elapsed).toBeGreaterThan(elapsed);
    await page.getByRole('button', { name: 'Pause', exact: true }).tap();
    await pause.getByRole('button', { name: 'Restart shift' }).tap();
    expect((await state(page)).elapsed).toBeLessThan(elapsed);
    expect((await state(page)).seed).toBe(harbor.seed);
    expect((await state(page)).hint).toBe(false);
    await page.route('https://games.kymistudio.tw/', (route) => route.fulfill({ body: 'Lobby' }));
    await page.getByRole('button', { name: 'Pause', exact: true }).tap();
    await pause.getByRole('button', { name: 'Back to lobby' }).tap();
    await expect(page).toHaveURL('https://games.kymistudio.tw/');
  });
});

test('opens the idle daily board, pays once, and rolls missions over at UTC midnight', { tag: '@manual' }, async ({ page }) => {
  if (!process.env.CI) test.setTimeout(60_000);
  await setDate(page, '2026-12-16T23:59:40Z');
  await page.addInitScript(({ progressKey, oldBestKey }) => {
    if (!localStorage.getItem(progressKey)) {
      localStorage.setItem(progressKey, JSON.stringify({ shifts: 2, stamps: 40, introSeen: true, levels: { gangway: 3 } }));
      localStorage.setItem(oldBestKey, '25');
    }
  }, { progressKey, oldBestKey });
  await boot(page);
  const board = page.getByRole('dialog', { name: 'Today at the harbor' });
  const daily = board.getByRole('button', { name: 'Daily Challenge', exact: true });
  await expect(daily).toBeFocused();
  await expect(board.getByText('Standard crew: all upgrades at level 1')).toBeVisible();
  await expect(board.locator('.daily-history li')).toHaveCount(7);
  await expect(board.locator('.mission-list li')).toHaveCount(3);
  for (const font of ['', 'Verdana, sans-serif']) {
    if (font) await page.addStyleTag({ content: `.harbor-dialog, .harbor-dialog * { font-family: ${font} !important; }` });
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      expect(await board.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      expect(await board.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
  await advance(page, 5000);
  expect((await state(page)).elapsed).toBe(0);
  expect(await page.evaluate(() => (window as Window & { __gk: { state: string } }).__gk.state)).toBe('ready');
  await page.keyboard.press('Enter');
  await expect(board).toBeHidden();
  expect(await state(page)).toMatchObject({
    wharf: 'express', lanes: 2, rushLabel: 'CHALLENGE · DEC 16',
    levels: { gangway: 1, boarding: 1, shelter: 1 }, ownedLevels: { gangway: 3, boarding: 0, shelter: 0 },
  });
  const start = await state(page);
  await setDate(page, '2026-12-17T00:00:10Z');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Shift paused' }).getByRole('button', { name: 'Restart shift' }).click();
  expect(await state(page)).toMatchObject({ sailings: start.sailings, shifts: start.shifts });
  await finishWithPlanner(page);
  const results = page.getByRole('dialog', { name: 'Challenge done · Dec 16' });
  await expect(results).toBeVisible();
  await expect(results.getByText(/\+\d+ stamps · \+50 mission/)).toBeVisible();
  await expect(results.getByText(/^✓ Done/)).toHaveCount(1);
  for (const viewport of viewports) await assertResultsFitWithoutScroll(page, viewport, 'Challenge done · Dec 16');
  await expect(results.locator('.mission-list li')).toHaveCount(3);
  const crossed = await state(page);
  expect(await kitBest(page)).toBe(25);
  await results.getByRole('button', { name: 'Daily Challenge', exact: true }).click();
  expect((await state(page)).wharf).toBe('market');
  await finishWithPlanner(page);
  const nextDay = page.getByRole('dialog', { name: 'Challenge done · Dec 17' });
  await expect(nextDay).toBeVisible();
  const newDay = await state(page);
  const rewards = 30 * Number(crossed.delivered + newDay.delivered >= 120)
    + 80 * Number(crossed.fullFerries + newDay.fullFerries >= 18);
  await expect(nextDay.getByText(`+${newDay.score} stamps · +${rewards} mission`, { exact: false })).toBeVisible();
  await boot(page);
  await expect(board.getByRole('button', { name: 'Regular shift' })).toBeFocused();
  await expect(board.getByText('Replay mode · beat your best', { exact: true })).toBeVisible();
  await board.getByRole('button', { name: 'Replay challenge' }).click();
  await advanceTo(page, TUNING.runMs);
  const practice = page.getByRole('dialog', { name: 'Replay done · Dec 17' });
  await expect(practice.getByText(/\+0 stamps · \+0 mission/)).toBeVisible();
  expect(await kitBest(page)).toBe(25);
});

test('spaces portrait chips and the two-digit Express queue with three icons', { tag: '@manual' }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
    shifts: 2, introSeen: true, expressWharf: true, levels: { gangway: 3, boarding: 3, shelter: 3 },
  })), progressKey);
  await boot(page);
  await page.getByRole('button', { name: 'Regular shift' }).click();
  await forceSeed(page, 18);
  await advanceTo(page, 34_420);
  const harbor = await state(page);
  const canvas = (await page.locator('canvas').boundingBox())!;
  const scale = canvas.width / harbor.width;
  expect(harbor.wharf).toBe('express');
  expect(harbor.waiting[1]).toBe(14);
  expect(harbor.queueRouteCounts[1]).toBe(3);
  expect(harbor.queueIconGaps[1]! * scale).toBeGreaterThanOrEqual(5);
  const assertGaps = (labels: string[], widths: number[]) => {
    let adjacent = 0;
    for (let i = 0; i < 2; i++) {
      if (!labels[i] || !labels[i + 1]) continue;
      adjacent++;
      const distance = harbor.docks[i + 1]! - harbor.docks[i]!;
      expect((distance - (widths[i]! + widths[i + 1]!) / 2) * scale).toBeGreaterThanOrEqual(6);
    }
    expect(adjacent).toBeGreaterThan(0);
  };
  assertGaps(harbor.forecasts, harbor.forecastWidths);
  assertGaps(harbor.fillCues, harbor.cueWidths);
});

test('shows passengers before the second ferry without boarding them early', { tag: '@manual' }, async ({ page }) => {
  await boot(page);
  await page.keyboard.press('2');
  await advanceTo(page, 1_000);
  const walking = await state(page);
  expect(walking.connected).toBe(1);
  expect(walking.walkers[1]!.length).toBeGreaterThan(0);
  expect(walking.waiting[1]).toBe(0);
  expect(walking.shownWaiting[1]).toBe(0);

  await advanceTo(page, 4_000);
  const growing = await state(page);
  expect(growing.shownWaiting[1]).toBeGreaterThan(0);
  expect(growing.shownWaiting[1]).toBeLessThan(8);
  expect(growing.waiting[1]).toBe(0);
  expect(growing.boarded[1]).toBe(0);
  expect(growing.fillCues[1]).toBe('');

  await advanceTo(page, 8_000);
  const docked = await state(page);
  expect(docked.shownWaiting[1]).toBe(docked.waiting[1]);
  expect(docked.waiting[1]).toBe(8);
  expect(docked.walkers[1]).toEqual([]);
});

test('grows the waiting crowd without drawing walkers in reduced motion', { tag: '@manual' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page);
  await advanceTo(page, 4_000);
  const harbor = await state(page);
  expect(harbor.reducedMotion).toBe(true);
  expect(harbor.walkers).toEqual([[], [], []]);
  expect(harbor.shownWaiting[1]).toBeGreaterThan(0);
  expect(harbor.shownWaiting[1]).toBeLessThan(8);
  expect(harbor.waiting[1]).toBe(0);
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`walks four people onto a 4-seat ferry at ${viewport.width}x${viewport.height}`, { tag: '@manual' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
      shifts: 2, introSeen: true, expressWharf: true, levels: { gangway: 3, boarding: 3, shelter: 3 },
    })), progressKey);
    await boot(page);
    await page.getByRole('button', { name: 'Regular shift' }).click();
    await forceSeed(page, 18);
    const { sailings, wharf } = await state(page);
    expect(wharf).toBe('express');
    const ferry = sailings.find(({ seats, at }) => seats === 4 && at > 30_000)!;
    await advanceTo(page, Math.max(0, ferry.at - 1_000));
    await page.keyboard.press(String(ferry.dock + 1));
    await advanceTo(page, ferry.at);
    expect((await state(page)).waiting[ferry.dock]).toBeGreaterThan(4);

    const setOff = new Set<number>();
    for (let now = ferry.at + 100; now < ferry.leave; now += 100) {
      await advanceTo(page, now);
      const { boarded, boardingWalkers } = await state(page);
      boardingWalkers.forEach(({ seat }) => setOff.add(seat));
      expect(boarded[ferry.dock]! + boardingWalkers.length).toBeLessThanOrEqual(4);
      if (boarded[ferry.dock] === 4) break;
    }
    const full = await state(page);
    expect([...setOff]).toEqual([0, 1, 2, 3]);
    expect(full.boarded[ferry.dock]).toBe(4);
    expect(full.boardingWalkers).toEqual([]);
    expect(full.fillCues[ferry.dock]).toBe('4/4 aboard');
  });
}

const ENGLISH = /[A-Za-z]{2,}/;
const CHINESE = /[㐀-鿿]/;

for (const { locale, stored, shown } of [
  { locale: 'zh-TW', stored: null, shown: 'zh-TW' },
  { locale: 'en-US', stored: 'zh-TW', shown: 'zh-TW' },
  { locale: 'zh-TW', stored: 'en', shown: 'en' },
  { locale: 'ja-JP', stored: null, shown: 'en' },
]) {
  test.describe(`browser ${locale}, saved choice ${stored ?? 'none'}`, () => {
    test.use({ locale });

    test(`shows every screen in ${shown} without mixed or overlapping text`, { tag: (locale === 'zh-TW' && !stored) ? [] : '@manual' }, async ({ page }) => {
      test.slow();
      await page.addInitScript(([key, stored]) => {
        if (stored) localStorage.setItem('gk:lang', stored);
        if (!localStorage.getItem(key!)) localStorage.setItem(key!, JSON.stringify({
          shifts: 2, introSeen: true, stamps: 250, expressWharf: true, levels: { gangway: 1, boarding: 1, shelter: 3 },
        }));
      }, [progressKey, stored] as const);
      const wrong = shown === 'en' ? CHINESE : ENGLISH;
      const checkText = (values: string[]) => {
        const read = values.filter((value) => value !== 'Harbor Handoff').map((value) => value.replace(/#[0-9A-F]{8}/, ''));
        expect(read.filter((value) => wrong.test(value))).toEqual([]);
        expect(read.some((value) => (shown === 'en' ? ENGLISH : CHINESE).test(value))).toBe(true);
      };
      const checkPanel = async () => {
        const panel = await page.locator('dialog[open]').evaluate((dialog) => ({
          texts: [...dialog.querySelectorAll('*'), ...document.querySelectorAll('.harbor-tools button')].flatMap((node) => [
            ...[...node.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent!),
            node.getAttribute('aria-label') ?? '', node.getAttribute('title') ?? '',
          ]).filter(Boolean),
          overflow: dialog.scrollHeight - dialog.clientHeight,
        }));
        checkText(panel.texts);
        expect(panel.overflow).toBeLessThanOrEqual(1);
      };

      const phones = stored ? [] : [{ width: 390, height: 844 }, { width: 844, height: 390 }];
      for (const viewport of [{ width: 1280, height: 720 }, ...phones]) {
        await page.setViewportSize(viewport);
        await boot(page);
        await expect(page.locator('html')).toHaveAttribute('lang', shown);
        await checkPanel();
        await page.locator('.result-actions button').nth(1).click();
        await forceSeed(page, 18);
        for (let now = 1_000; now < TUNING.runMs; now += 5_000) {
          await page.keyboard.press(String(1 + (now / 1_000) % 3));
          await advanceTo(page, now);
          const { labels, width, height } = await state(page);
          checkText(labels.map(({ text }) => text));
          for (const [i, a] of labels.entries()) {
            expect(a.left >= 0 && a.top >= 0 && a.right <= width && a.bottom <= height, a.text).toBe(true);
            for (const b of labels.slice(i + 1)) {
              const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              expect(x > 1 && y > 4, `${a.text} over ${b.text}`).toBe(false);
            }
          }
        }
        await advanceTo(page, TUNING.runMs);
        await expect(page.locator('.upgrade-card')).toHaveCount(3);
        await checkPanel();
        await page.locator('.result-actions .main-button').first().click();
        await page.keyboard.press('Escape');
        await checkPanel();
      }
      expect((await state(page)).ownedLevels).toEqual({ gangway: 1, boarding: 1, shelter: 3 });
    });
  });
}

test.describe('Harbor first-run tutorial and challenge history', () => {
  const bubble = (page: Page) => page.getByRole('dialog').and(page.locator('.tutorial-bubble'));
  const firstDock = async (page: Page) => (await state(page)).sailings[0]!.dock;
  const chooseDock = async (page: Page) => page.keyboard.press(String(1 + await firstDock(page)));
  const tutorialStatus = (page: Page) => page.evaluate((key) => localStorage.getItem(key), tutorialKey);
  const skip = (page: Page) => page.getByRole('button', { name: 'Skip tutorial' });

  async function expectStep(page: Page, step: HarborState['tutorial']) {
    await expect.poll(async () => (await state(page)).tutorial).toBe(step);
  }

  async function reachFerry(page: Page) {
    await chooseDock(page);
    await advance(page, 5000);
    await expectStep(page, 'ferry');
  }

  async function expectFrozen(page: Page) {
    const snapshot = async () => {
      const { elapsed, score, waiting, boarded, connected, targetDock, hint, tutorial } = await state(page);
      return { elapsed, score, waiting, boarded, connected, targetDock, hint, tutorial };
    };
    const before = await snapshot();
    expect(before.hint).toBe(false);
    expect(before.tutorial).not.toBeNull();
    await page.waitForTimeout(1500);
    expect(await snapshot()).toEqual(before);
    await advance(page, 5000);
    expect(await snapshot()).toEqual(before);
  }

  for (const hasTouch of [false, true]) {
    test.describe(hasTouch ? 'touch' : 'mouse', () => {
      test.use({ hasTouch, viewport: hasTouch ? { width: 390, height: 844 } : { width: 1280, height: 720 } });

      test('freezes every step and remembers completion', { tag: (hasTouch) ? [] : '@manual' }, async ({ page }) => {
        const click = hasTouch ? page.touchscreen.tap.bind(page.touchscreen) : page.mouse.click.bind(page.mouse);
        await boot(page, true);
        await expectStep(page, 'dock');
        await expect(bubble(page)).toHaveAccessibleName('Tap this dock to slide the gangway over.');
        await expect(bubble(page).getByText('1/4')).toBeVisible();
        expect((await state(page)).elapsed).toBe(0);
        await expect.poll(() => tutorialStatus(page)).toBe('"started"');
        await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeHidden();
        const sound = page.getByRole('button', { name: /^(?:Mute|Unmute) sound$/ });
        const soundLabel = await sound.getAttribute('aria-label');
        await (hasTouch ? sound.tap() : sound.click());
        await expect(sound).not.toHaveAttribute('aria-label', soundLabel!);

        const dock = await firstDock(page);
        const wrongDock = (dock + 1) % 3;
        const harbor = await state(page);
        const wrong = await canvasPoint(page, harbor.docks[wrongDock]!, harbor.fleetY);
        await click(wrong.x, wrong.y);
        await page.keyboard.press(String(wrongDock + 1));
        await page.keyboard.press('Escape');
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        await expectStep(page, 'dock');
        await expectFrozen(page);
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));

        const target = await canvasPoint(page, harbor.docks[dock]!, harbor.fleetY);
        await click(target.x, target.y);
        await advance(page, 5000);
        await expectStep(page, 'ferry');
        expect((await state(page)).boarded[dock]).toBe(1);
        await expect(bubble(page).getByText('2/4')).toBeVisible();
        const gotIt = bubble(page).getByRole('button', { name: 'Got it' });
        await expect(gotIt).toBeFocused();
        await expectFrozen(page);

        const ferryElapsed = (await state(page)).elapsed;
        await (hasTouch ? gotIt.tap() : gotIt.click());
        await expectStep(page, 'next');
        await expect(bubble(page).getByText('3/4')).toBeVisible();
        await expect(gotIt).toBeFocused();
        expect((await state(page)).elapsed).toBe(ferryElapsed);
        await expectFrozen(page);
        await (hasTouch ? gotIt.tap() : gotIt.click());
        await expectStep(page, 'stamps');
        await expect(bubble(page).getByText('4/4')).toBeVisible();
        expect((await state(page)).elapsed).toBe(ferryElapsed);
        const start = bubble(page).getByRole('button', { name: 'Start', exact: true });
        await expect(start).toBeFocused();
        await expectFrozen(page);
        await (hasTouch ? start.tap() : start.click());
        await expectStep(page, null);
        await expect.poll(async () => (await state(page)).elapsed).toBeGreaterThan(ferryElapsed);
        await expect.poll(() => tutorialStatus(page)).toBe('"done"');
        await page.reload();
        await page.waitForFunction(() => performance.getEntriesByName('harbor-first-screen').length === 1);
        await expectStep(page, null);
        await page.goto('about:blank');
        await boot(page, true);
        await expectStep(page, null);
      });
    });
  }

  test('accepts a drag release and a number key, and restarts an unfinished tutorial from pause', { tag: '@manual' }, async ({ page }) => {
    await boot(page, true);
    const harbor = await state(page);
    const { x, y, target } = await handleAndDock(page, await firstDock(page));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(target, y, { steps: 4 });
    expect(await state(page)).toMatchObject({ tutorial: 'dock', elapsed: 0, position: harbor.position });
    await page.mouse.up();
    await expectStep(page, null);
    await page.keyboard.press('Escape');
    const pause = page.getByRole('dialog', { name: 'Shift paused' });
    await expect(pause).toBeVisible();
    await pause.getByRole('button', { name: 'Restart shift' }).click();
    await expectStep(page, 'dock');
    expect((await state(page)).elapsed).toBe(0);

    await chooseDock(page);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(pause).toBeVisible();
    const pausedAt = (await state(page)).elapsed;
    await advance(page, 5000);
    expect((await state(page)).elapsed).toBe(pausedAt);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await pause.getByRole('button', { name: 'Resume' }).click();
    await advance(page, 5000);
    await expectStep(page, 'ferry');
  });

  for (const step of ['dock', 'ferry'] as const) {
    test(`remembers a skip at the ${step} step`, { tag: '@manual' }, async ({ page }) => {
      await boot(page, true);
      if (step === 'ferry') await reachFerry(page);
      await expectStep(page, step);
      await skip(page).click();
      await expectStep(page, null);
      if (step === 'dock') expect((await state(page)).hint).toBe(true);
      await expect.poll(() => tutorialStatus(page)).toBe('"done"');
      await boot(page, true);
      await expectStep(page, null);
    });
  }

  test('starts over after a reload midway through the tutorial', { tag: '@manual' }, async ({ page }) => {
    await boot(page, true);
    await reachFerry(page);
    await expect.poll(() => tutorialStatus(page)).toBe('"started"');
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.introSeen, progressKey)).toBe(true);
    await boot(page, true);
    await expectStep(page, 'dock');
    expect((await state(page)).elapsed).toBe(0);
  });

  test('leaves the tutorial closed for an old zero-shift save', { tag: '@manual' }, async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ shifts: 0, introSeen: false })), progressKey);
    await boot(page, true);
    await expectStep(page, null);
    expect((await state(page)).hint).toBe(true);
    expect(await tutorialStatus(page)).toBeNull();
  });

  const tutorialViewports = [...viewports.slice(0, 4), { width: 360, height: 640 }];
  async function expectFramedLabels(page: Page, harbor: HarborState, dock: number, texts: string[]) {
    const frame = (await page.locator('.tutorial-frame').boundingBox())!;
    const canvas = (await page.locator('canvas').boundingBox())!;
    const sx = canvas.width / harbor.width;
    const sy = canvas.height / harbor.height;
    const bounds = {
      left: (frame.x - canvas.x) / sx,
      right: (frame.x + frame.width - canvas.x) / sx,
      top: (frame.y - canvas.y) / sy,
      bottom: (frame.y + frame.height - canvas.y) / sy,
    };
    for (const text of texts) {
      const label = harbor.labels.find(({ text: value, left, right }) =>
        value === text && Math.abs((left + right) / 2 - harbor.docks[dock]!) < 60);
      expect(label, text).toBeDefined();
      expect(bounds.left).toBeLessThan(label!.left);
      expect(bounds.right).toBeGreaterThan(label!.right);
      expect(bounds.top).toBeLessThan(label!.top);
      expect(bounds.bottom).toBeGreaterThan(label!.bottom);
    }
    return bounds;
  }

  for (const lang of ['en', 'zh-TW']) {
    test(`matches live ferry and forecast labels and fits all four steps at five sizes in ${lang}`, { tag: '@manual' }, async ({ page }) => {
      test.slow();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((locale) => localStorage.setItem('gk:lang', locale), lang);
      await boot(page, true);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      const frame = page.locator('.tutorial-frame');
      const panel = bubble(page);
      const checkSizes = async () => {
        await expect(frame).toHaveCSS('animation-name', 'none');
        for (const viewport of tutorialViewports) {
          await page.setViewportSize(viewport);
          await page.evaluate(() => new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }));
          await expect.poll(async () => (await state(page)).width).toBe(viewport.width > viewport.height ? 960 : 540);
          const [box, target] = await Promise.all([panel.boundingBox(), frame.boundingBox()]);
          expect(box, JSON.stringify(viewport)).not.toBeNull();
          expect(target).not.toBeNull();
          const { x, y, width, height } = box!;
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + width).toBeLessThanOrEqual(viewport.width);
          expect(y + height).toBeLessThanOrEqual(viewport.height);
          expect(x + width <= target!.x || x >= target!.x + target!.width ||
            y + height <= target!.y || y >= target!.y + target!.height).toBe(true);
          const sizes = await panel.evaluate((el) => ({
            font: parseFloat(getComputedStyle(el).fontSize),
            buttonHeights: [...el.querySelectorAll('button:not([hidden])')].map((button) => button.getBoundingClientRect().height),
            overflow: Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth),
          }));
          expect(sizes.font).toBeGreaterThanOrEqual(14);
          expect(sizes.overflow).toBeLessThanOrEqual(1);
          for (const height of sizes.buttonHeights) expect(height).toBeGreaterThanOrEqual(40);
        }
      };
      await expectStep(page, 'dock');
      await checkSizes();
      await reachFerry(page);
      await checkSizes();
      const harbor = await state(page);
      const ferry = harbor.sailings[0]!;
      const clock = harbor.dockClocks[ferry.dock]!;
      const cue = harbor.fillCues[ferry.dock]!;
      const ferryText = await panel.locator('p').innerText();
      const ferryMatch = ferryText.match(lang === 'en'
        ? /^This ferry has (\d+) seats and leaves in (\d+)s\. The ring is the countdown\. On board: (\d+\/\d+)\. Fill every seat for \+(\d+) points\.$/
        : /^這艘 (\d+) 人座，再 (\d+) 秒離港，圓圈就是倒數。已登船 (\d+\/\d+)，坐滿多加 (\d+) 分。$/);
      const count = `${harbor.boarded[ferry.dock]}/${ferry.seats}`;
      expect(ferryMatch?.slice(1)).toEqual([
        String(ferry.seats), String(Math.ceil((ferry.leave - harbor.elapsed) / 1000)), count, String(TUNING.fullBonus),
      ]);
      expect(clock.match(/\d+/)?.[0]).toBe(ferryMatch?.[2]);
      expect(cue).toContain(ferryMatch![3]!);
      const ferryFrame = await expectFramedLabels(page, harbor, ferry.dock, [clock, cue]);
      // The old ship frame started at the funnel, 66 game pixels above fleetY.
      expect(ferryFrame.top).toBeGreaterThan(harbor.fleetY - 45);
      const oldFrameHeight = ferryFrame.bottom - (harbor.fleetY - 66);
      expect(ferryFrame.bottom - ferryFrame.top).toBeLessThan(oldFrameHeight * 0.83);

      await panel.locator('.main-button').click();
      await expectStep(page, 'next');
      await checkSizes();
      const forecast = await state(page);
      expect(forecast.elapsed).toBe(harbor.elapsed);
      const next = forecast.sailings.filter(({ at }) => at > forecast.elapsed).sort((a, b) => a.at - b.at)[0]!;
      const forecastLabel = forecast.forecasts[next.dock]!;
      const nextText = await panel.locator('p').innerText();
      const nextMatch = nextText.match(lang === 'en'
        ? /^The next ferry is shown here: (\d+) seats, arriving in (\d+)s, for (\S+) passengers only\. When two arrive together, pick one you can fill\. If you can fill both, start with the one leaving sooner\.$/
        : /^下一艘看這裡：(\d+) 人座、(\d+) 秒後到港，只載 (\S+) 乘客。兩艘一起來時，挑坐得滿的；都坐得滿，就先載先離港的。$/);
      expect(nextMatch?.slice(1)).toEqual([
        String(next.seats), String(Math.ceil((next.at - forecast.elapsed) / 1000)), ROUTE_SYMBOLS[next.route],
      ]);
      expect(forecastLabel.match(/\d+/g)).toEqual(nextMatch?.slice(1, 3));
      expect(forecastLabel).toContain(nextMatch![3]!);
      await expectFramedLabels(page, forecast, next.dock, [forecastLabel]);
      await panel.locator('.main-button').click();
      await expectStep(page, 'stamps');
      await checkSizes();
    });
  }

  test('lists challenge history from oldest to a highlighted today', { tag: '@manual' }, async ({ page }) => {
    await setDate(page, '2027-01-03T01:00:00Z');
    await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ shifts: 1 })), progressKey);
    await boot(page);
    const history = page.getByRole('list', { name: 'Last seven days' });
    await expect(history).toBeVisible();
    expect(await history.locator('time').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('datetime')))).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
    const current = history.locator('[aria-current="date"]');
    await expect(current).toHaveCount(1);
    await expect(history.getByRole('listitem').last()).toHaveAttribute('aria-current', 'date');
    await expect(current).toHaveCSS('background-color', 'rgb(255, 223, 128)');
  });
});
