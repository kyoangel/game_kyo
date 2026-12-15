import { expect, test, type Page } from '@playwright/test';

interface HarborState {
  wharf: string;
  elapsed: number;
  connected: number | null;
  targetDock: number | null;
  sliding: boolean;
  position: number;
  visualPosition: number;
  parked: boolean;
  hint: boolean;
  delivered: number;
  medal: string;
  best: number;
  boarded: number[];
  fastSlide: boolean;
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

type HarborWindow = Window & { __harbor?: { state: HarborState; advance(ms: number): void } };

const state = (page: Page) => page.evaluate(() => (window as HarborWindow).__harbor!.state);
const advance = (page: Page, ms: number) => page.evaluate((ms) => (window as HarborWindow).__harbor!.advance(ms), ms);
const boot = async (page: Page) => {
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

async function switchDock(page: Page, dock: number, dwellMs: number) {
  await page.keyboard.press(String(dock + 1));
  await advance(page, dwellMs);
}

async function playDecentMarketShift(page: Page) {
  await switchDock(page, 0, 7000);
  await switchDock(page, 1, 11_000);
  await switchDock(page, 2, 8000);
  await switchDock(page, 0, 14_000);
  await switchDock(page, 2, 13_000);
  await switchDock(page, 1, 15_000);
  await switchDock(page, 0, 40_000);
}

async function assertResultsFitWithoutScroll(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  const nextBtn = results.getByRole('button', { name: 'Next shift' });
  await expect(nextBtn).toBeVisible();

  const metrics = await results.evaluate((dialog) => {
    const dRect = dialog.getBoundingClientRect();
    const btn = dialog.querySelector('button.main-button')!;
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
    };
  });

  expect(metrics.dLeft).toBeGreaterThanOrEqual(0);
  expect(metrics.dTop).toBeGreaterThanOrEqual(0);
  expect(metrics.dRight).toBeLessThanOrEqual(metrics.vw + 1);
  expect(metrics.dBottom).toBeLessThanOrEqual(metrics.vh + 1);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
  // Primary "Next shift" reachable without scrolling
  expect(metrics.bTop).toBeGreaterThanOrEqual(metrics.dTop - 1);
  expect(metrics.bBottom).toBeLessThanOrEqual(metrics.dBottom + 1);
  expect(metrics.bBottom).toBeLessThanOrEqual(metrics.vh + 1);
}

test('boards crowds from parked start, paces unlocks across shifts, switches wharves, and persists progress', async ({ page }) => {
  // Covers two shifts, readable upgrade/challenge cards, viewport fit, and reload persistence.
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  expect(await state(page)).toMatchObject({ hint: true, connected: null, parked: true });
  expect(await page.evaluate(() => performance.getEntriesByName('harbor-first-screen')[0]?.startTime)).toBeLessThan(3000);

  await drag(page, 0);
  await advance(page, 7000);
  expect((await state(page)).boarded[0]).toBe(7);
  expect((await state(page)).hint).toBe(false);
  await switchDock(page, 1, 11_000);
  await switchDock(page, 2, 8000);
  await switchDock(page, 0, 14_000);
  await switchDock(page, 2, 13_000);
  await switchDock(page, 1, 15_000);
  await switchDock(page, 0, 40_000);

  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  const shift1 = await state(page);
  expect(shift1.delivered).toBeGreaterThanOrEqual(55);
  // Medals do not alter stamps earned
  expect(shift1.stamps).toBe(shift1.delivered);
  await expect(results.getByText('Next: Market Pier')).toBeVisible();
  await expect(results.getByText('17 ferries')).toBeVisible();
  await expect(results.getByText('Rush: last 20 s')).toBeVisible();
  await expect(results.getByText('Bronze 60 · Silver 80 · Gold 100 passengers')).toBeVisible();
  await expect(results.getByText('Slide 0.56 s → 0.30 s')).toBeVisible();
  await expect(results.getByText('Shared ▲ queue · 4-seat express ferries')).toBeVisible();
  await expect(results.getByText('Coming soon')).toHaveCount(2);

  // One decent shift can buy Faster gangway, leaving Express Wharf unaffordable until another shift.
  const shop = results.locator('.shop-section');
  const fastBtn = shop.getByRole('button', { name: /Faster gangway/ });
  const expressBtn = shop.getByRole('button', { name: /Express Wharf/ });
  await expect(fastBtn).toContainText('Affordable');
  await fastBtn.click();
  await expect(fastBtn).toContainText('Installed');
  await expect(fastBtn).not.toContainText('stamps');
  await expect(fastBtn).toBeDisabled();
  await expect(expressBtn).toBeDisabled();
  await expect(expressBtn).toContainText(/Need \d+ more/);

  await results.getByRole('button', { name: 'Next shift' }).click();
  await expect(results).toBeHidden();
  expect(await state(page)).toMatchObject({ wharf: 'market', fastSlide: true, hint: false, connected: null });

  await playDecentMarketShift(page);
  await expect(results).toBeVisible();
  await expect(expressBtn).toContainText('Affordable');
  await expressBtn.click();
  await expect(expressBtn).toContainText('Unlocked');
  await expect(results.getByText('Next: Express Wharf')).toBeVisible();
  await expect(results.getByText('20 ferries')).toBeVisible();
  await expect(results.getByText('Bronze 55 · Silver 75 · Gold 95 passengers')).toBeVisible();

  // Wharf selector appears once Express Wharf is unlocked and toggles cleanly between wharves.
  const selector = results.getByRole('group', { name: 'Choose wharf' });
  await expect(selector).toBeVisible();
  await selector.getByRole('button', { name: 'Market Pier' }).click();
  await expect(results.getByText('Next: Market Pier')).toBeVisible();
  await selector.getByRole('button', { name: 'Express Wharf' }).click();
  await expect(results.getByText('Next: Express Wharf')).toBeVisible();

  // Fit without clipping or scroll on all 3 required viewports (even with wharf selector visible!)
  await assertResultsFitWithoutScroll(page, { width: 1280, height: 720 });
  await assertResultsFitWithoutScroll(page, { width: 390, height: 844 });
  await assertResultsFitWithoutScroll(page, { width: 844, height: 390 });
  await page.setViewportSize({ width: 1280, height: 720 });

  await results.getByRole('button', { name: 'Next shift' }).click();
  await expect(results).toBeHidden();
  expect(await state(page)).toMatchObject({ wharf: 'express', fastSlide: true, hint: false });

  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
  await boot(page);
  expect(await state(page)).toMatchObject({ wharf: 'express', fastSlide: true, hint: false });
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('supports tap-to-move on ferry/crowd/dock, mid-slide retargeting, drag cancelling tap-slide, and ignores HUD clicks', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await boot(page);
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

test('keeps AFK earnings at 0 and preserves 0.1.0 saves (stamps, unlocks, and best score)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await boot(page);
  await advance(page, 100_000);
  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  expect(await state(page)).toMatchObject({ delivered: 0, stamps: 0, medal: 'none' });
  await expect(results.getByText('No medal')).toBeVisible();

  // Seed a 0.1.0 save with stamps, unlocks, and best score, then reload and verify preservation
  await page.evaluate(() => {
    const save = JSON.stringify({ stamps: 76, shifts: 3, fastSlide: true, expressWharf: true, introSeen: true });
    localStorage.setItem('gk:harbor-handoff:v1:harbor-progress', save);
    localStorage.setItem('gk:harbor-handoff:harbor-progress', save);
    localStorage.setItem('gk:harbor-handoff:v1:best', '98');
    localStorage.setItem('gk:harbor-handoff:best', '98');
  });
  await boot(page);
  expect(await state(page)).toMatchObject({
    wharf: 'express',
    stamps: 76,
    fastSlide: true,
    hint: false,
    best: 98,
  });
  await advance(page, 100_000);
  await expect(results).toBeVisible();
  await expect(results.getByText(/Best 98/)).toBeVisible();
  await expect(results.getByText(/76 to spend/)).toBeVisible();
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
    await expect.poll(async () => (await state(page)).boarded[0], { timeout: 15_000 }).toBeGreaterThan(0);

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
    expect((await state(page)).hint).toBe(false);
    await page.route('https://games.kymistudio.tw/', (route) => route.fulfill({ body: 'Lobby' }));
    await page.getByRole('button', { name: 'Pause', exact: true }).tap();
    await pause.getByRole('button', { name: 'Back to lobby' }).tap();
    await expect(page).toHaveURL('https://games.kymistudio.tw/');
  });
});
