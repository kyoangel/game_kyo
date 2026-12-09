import { expect, test, type Page } from '@playwright/test';

const SLUG = 'puffback';
const SHOTS = 'docs/specs/puffback/shots/G0';
type PbState = {
  mode: 'attract' | 'play' | 'dead'; t: number; hearts: number; entities: number; particlesAlive: number; particlesPeak: number;
  player: { x: number; y: number }; armed: boolean; orientation: string; stats: Record<string, number>;
};
type W = { __pb?: { state: PbState; events: Array<{ type: string; t: number }>; kill(): void; autopilot(on: boolean): void; bloom(l: number): void }; __gk?: { activeScenes: string[]; state: string } };

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const state = (page: Page) => page.evaluate(() => (window as unknown as W).__pb!.state);
const waitMode = (page: Page, mode: string, timeout = 10_000) =>
  page.waitForFunction((m) => (window as unknown as W).__pb?.state.mode === m, mode, { timeout });
const waitT = (page: Page, t: number) =>
  page.waitForFunction((x) => ((window as unknown as W).__pb?.state.t ?? 0) >= x, t, { timeout: 40_000 });

test('puffback: opens on a live field (no title), first input gives control, no console errors', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto(`/${SLUG}/?seed=42`);
  await waitMode(page, 'attract');
  expect(await page.evaluate(() => (window as unknown as W).__gk!.activeScenes)).not.toContain('GKTitle');
  // The field is already live: the attract world advances before any input.
  const t0 = (await state(page)).t;
  await page.waitForTimeout(400);
  expect((await state(page)).t).toBeGreaterThan(t0);

  const box = (await page.locator('canvas').boundingBox())!;
  const at = (gx: number, gy: number) => ({ x: box.x + (gx / 720) * box.width, y: box.y + (gy / 1280) * box.height });
  const c = at(360, 1000);
  await page.mouse.move(c.x, c.y);
  const started = Date.now();
  await page.mouse.down();
  await page.mouse.up();
  await waitMode(page, 'play', 2000);
  expect(Date.now() - started).toBeLessThan(1000);
  expect(await page.evaluate(() => (window as unknown as W).__gk!.state)).toBe('playing');

  // Mouse follow moves Puffo; Space puffs.
  const left = at(120, 1000);
  await page.mouse.move(left.x, left.y);
  await page.waitForTimeout(400);
  expect((await state(page)).player.x).toBeLessThan(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  const events = await page.evaluate(() => (window as unknown as W).__pb!.events.map((e) => e.type));
  expect(events).toContain('puff');
  expect(errors).toEqual([]);
});

test('puffback: death to control <= 1.5 s with one key press', async ({ page }) => {
  const errors = watch(page);
  await page.goto(`/${SLUG}/?seed=3`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowLeft');
  await waitMode(page, 'play');
  await page.evaluate(() => (window as unknown as W).__pb!.kill());
  await waitMode(page, 'dead', 3000);
  const deadAt = Date.now();
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.armed, undefined, { timeout: 3000 });
  await page.keyboard.press('Space');
  await waitMode(page, 'play', 3000);
  const ms = Date.now() - deadAt;
  console.log(`[puffback] death -> control ${ms} ms`);
  expect(ms).toBeLessThanOrEqual(1500);
  expect((await state(page)).hearts).toBe(3);
  expect(errors).toEqual([]);
});

const VIEWPORTS: Array<[number, number]> = [[1920, 1080], [800, 450], [720, 1280], [360, 640]];
for (const [vw, vh] of VIEWPORTS) {
  test(`puffback: screenshots ${vw}x${vh} at t~3 s and t~15 s`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watch(page);
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto(`/${SLUG}/?seed=11&autopilot=1`);
    await waitMode(page, 'attract');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${vw}x${vh}-attract.png` });
    await page.keyboard.press('ArrowRight');
    await waitMode(page, 'play');
    await waitT(page, 3);
    await page.screenshot({ path: `${SHOTS}/${vw}x${vh}-t03.png` });
    await waitT(page, 15);
    await page.screenshot({ path: `${SHOTS}/${vw}x${vh}-t15.png` });
    // Full Bloom (B4) sky, forced through the hook: the muted-visible reward.
    await page.evaluate(() => (window as unknown as W).__pb!.bloom(4));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/${vw}x${vh}-bloom4.png` });
    const s = await state(page);
    expect(s.orientation).toBe(vw / vh >= 1.15 ? 'landscape' : 'portrait');
    expect(s.entities).toBeLessThanOrEqual(300);
    expect(s.particlesPeak).toBeLessThanOrEqual(250);
    expect(errors).toEqual([]);
  });
}

test.describe('puffback touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 640 } });
  test('relative drag moves Puffo and never puffs; a quick tap puffs', async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/${SLUG}/?seed=9&god=1`);
    await waitMode(page, 'attract');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Array<{ x: number; y: number }>) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await page.touchscreen.tap(180, 560);
    await waitMode(page, 'play');
    await page.waitForTimeout(1300); // let the start tap's cooldown-free state settle
    const puffs = async () => (await page.evaluate(() => (window as unknown as W).__pb!.events.filter((e) => e.type === 'puff').length));
    const before = await puffs();
    const x0 = (await state(page)).player.x;
    // A slow 120 px drag to the right over ~300 ms: a re-grip/drag, not a tap.
    await touch('touchStart', [{ x: 100, y: 560 }]);
    for (let i = 1; i <= 12; i++) {
      await touch('touchMove', [{ x: 100 + i * 10, y: 560 }]);
      await page.waitForTimeout(25);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    const x1 = (await state(page)).player.x;
    // 120 css px = 240 logical px at this size, x drag gain 1.5 = 360 px (clamped by the field edge).
    expect(x1 - x0).toBeGreaterThan(200);
    expect(await puffs()).toBe(before);
    // A quick still tap puffs.
    await page.touchscreen.tap(60, 300);
    await page.waitForTimeout(150);
    expect(await puffs()).toBe(before + 1);
    expect(errors).toEqual([]);
  });
});
