import { expect, test, type Page } from '@playwright/test';

interface HarborState {
  wharf: string;
  elapsed: number;
  connected: number | null;
  hint: boolean;
  delivered: number;
  boarded: number[];
  fastSlide: boolean;
  stamps: number;
  rail: number;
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

async function handleAndDock(page: Page, dock: number) {
  const harbor = await state(page);
  const box = (await page.locator('canvas').boundingBox())!;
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
  await page.mouse.move(target, y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).connected).toBe(dock);
}

test('boards crowds, finishes a shift, buys both unlocks, and persists progress', async ({ page }) => {
  // Covers a whole shift plus two reloads; 30 s is too tight when the smoke suite runs in parallel.
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 800, height: 450 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  expect((await state(page)).hint).toBe(true);
  expect(await page.evaluate(() => performance.getEntriesByName('harbor-first-screen')[0]?.startTime)).toBeLessThan(3000);
  await drag(page, 0);
  await advance(page, 11_000);
  expect((await state(page)).boarded[0]).toBe(6);
  expect((await state(page)).hint).toBe(false);
  await drag(page, 1);
  await advance(page, 8000);
  await drag(page, 2);
  await advance(page, 13_000);
  await drag(page, 0);
  await advance(page, 10_000);
  await advance(page, 100_000);

  const results = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(results).toBeVisible();
  expect((await state(page)).delivered).toBeGreaterThanOrEqual(22);
  await expect(results.getByText('Next: Market Pier')).toBeVisible();
  await expect(results.getByText('Coming soon')).toHaveCount(2);
  await results.getByRole('button', { name: 'Faster gangway · 8 stamps' }).click();
  await results.getByRole('button', { name: 'Express Wharf · 14 stamps' }).click();
  await expect(results.getByText('Next: Express Wharf')).toBeVisible();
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

test.describe('Harbor touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });

  test('drags on a phone, pauses and restarts after rotation, and links back to the lobby', async ({ page }) => {
    await boot(page);
    const { x, y, target } = await handleAndDock(page, 0);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await state(page)).boarded[0], { timeout: 15_000 }).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Pause', exact: true }).tap();
    const pause = page.getByRole('dialog', { name: 'Shift paused' });
    await expect(pause).toBeVisible();
    const elapsed = (await state(page)).elapsed;
    await page.setViewportSize({ width: 640, height: 360 });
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
