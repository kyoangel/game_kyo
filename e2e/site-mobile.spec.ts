import { devices, expect, test } from '@playwright/test';

const SITE = 'http://localhost:5183';
const { defaultBrowserType: _unused, ...iphone13 } = devices['iPhone 13'];

test.describe('the game lobby on a phone', () => {
  test.use({ ...iphone13, baseURL: SITE });

  test('groups the games and switches card copy, play links and records together', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('gk:dodge-drop:v1:bestTime', '125');
      localStorage.setItem('gk:neon-rush-stages:bestProgress', '237');
      localStorage.setItem('gk:harbor-handoff:v1:best', '152');
      localStorage.setItem('gk:harbor-handoff:v1:best-medal', JSON.stringify({ score: 152, label: 'Gold' }));
      localStorage.setItem('merge10xBestScore4', '100');
      localStorage.setItem('merge10xBestScore5', '250');
      localStorage.setItem('pixelSquad_save_0', '{broken');
      localStorage.setItem('pixelSquad_save_1', JSON.stringify({ bestStarRatings: { a: 3, b: 2 } }));
    });
    await page.goto('/?lang=en');
    await expect(page.getByRole('heading', { name: /^(Action|Casual Simulation|Puzzle|Strategy)$/ })).toHaveCount(4);
    await expect(page.getByText('Start here', { exact: true }).filter({ visible: true })).toHaveCount(1);
    const dodge = page.locator('.card[data-slug="dodge-drop"]');
    await expect(dodge.locator('.best')).toContainText('2:05');
    await expect(page.locator('.card[data-slug="neon-rush-stages"] .best b:visible')).toHaveText('Stage 3 · 37%');
    await expect(page.locator('.card[data-slug="harbor-handoff"] .best b:visible')).toHaveText('152 · Gold');
    await expect(page.locator('.card[href="./merge10x/"] .best')).toContainText('250');
    await expect(page.locator('.card[href="./pixel-squad/"] .best')).toContainText('5');
    await expect(page.locator('.card[data-slug="puffback"] .best')).toBeHidden();

    await page.getByRole('button', { name: '繁中' }).click();
    await expect(page.getByRole('heading', { name: '益智', exact: true })).toBeVisible();
    await expect(dodge).toHaveAttribute('href', './neon-rush/?lang=zh-TW');
    await expect(dodge.getByText('最佳時間')).toBeVisible();
    await expect(page.locator('.card[data-slug="neon-rush-stages"] .best b:visible')).toHaveText('第 3 關 · 37%');
    await expect(page.locator('.card[data-slug="harbor-handoff"] .best b:visible')).toHaveText('152 · 金牌');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault(), { passive: false }));
    await dodge.click();
    await page.locator('.lobby-support a').click();
    const events = await page.evaluate(() => {
      const layer = (window as unknown as { dataLayer: IArguments[] }).dataLayer;
      return layer.map((entry) => Array.from(entry)).filter(([kind]) => kind === 'event');
    });
    expect(events).toContainEqual(['event', 'game_click', { game_name: '霓虹極速' }]);
    expect(events).toContainEqual(['event', 'sponsor_click', { sponsor_location: 'games_lobby', sponsor_provider: 'ecpay' }]);
  });
});

test.describe('site game page on a phone', () => {
  test.use({ ...iphone13, baseURL: SITE });

  test('game fills the first viewport, page does not scroll, back icon is a 44px target', async ({ page }) => {
    await page.goto('/neon-rush/');
    const frame = page.locator('.frame');
    await expect(frame).toBeVisible();
    const vp = page.viewportSize()!;
    const box = (await frame.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    expect(box.height).toBeGreaterThan(vp.height * 0.95);
    const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
    expect(m.sh).toBeLessThanOrEqual(m.ih);
    await expect(page.locator('.game-header h1')).toBeHidden();
    await expect(page.locator('.about')).toBeHidden();
    const back = (await page.locator('.back').boundingBox())!;
    expect(back.width).toBeGreaterThanOrEqual(44);
    expect(back.height).toBeGreaterThanOrEqual(44);
    expect(back.x).toBeLessThan(60);
  });

  test('the canvas inside the iframe is within the first viewport', async ({ page }) => {
    await page.goto('/neon-rush/');
    const canvas = page.frameLocator('iframe').locator('canvas');
    await expect(canvas).toBeVisible();
    const cb = (await canvas.boundingBox())!;
    const vp = page.viewportSize()!;
    expect(cb.y).toBeGreaterThanOrEqual(0);
    expect(cb.y + cb.height).toBeLessThanOrEqual(vp.height + 1);
    expect(cb.x + cb.width).toBeLessThanOrEqual(vp.width + 1);
  });

  for (const via of ['pause', 'results'] as const) {
    test(`the embedded game returns the top-level page to the lobby via ${via}`, async ({ page }) => {
      await page.goto('/neon-rush/?lang=en');
      const canvas = page.frameLocator('iframe').locator('canvas');
      await canvas.click();
      await expect.poll(() => page.evaluate(() => localStorage.getItem('gk:dodge-drop:v1:onboarding'))).toBeTruthy();
      await page.keyboard.press('Escape');
      const box = (await canvas.boundingBox())!;
      const tap = (x: number, y: number) => page.touchscreen.tap(box.x + box.width * x / 720, box.y + box.height * y / 1280);
      if (via === 'results') {
        await tap(360, 760);
        await expect.poll(() => page.evaluate(() => localStorage.getItem('gk:dodge-drop:v1:lossStreak'))).toBeTruthy();
        await tap(470, 1165);
      } else {
        await tap(510, 934);
      }
      await expect(page).toHaveURL(SITE + '/');
      await expect(page.getByRole('heading', { name: 'Action', exact: true })).toBeVisible();
    });
  }
});

test.describe('site game page on desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 }, baseURL: SITE });
  test('keeps the header and about section', async ({ page }) => {
    await page.goto('/neon-rush/');
    await expect(page.locator('.game-header h1')).toBeVisible();
    await expect(page.locator('.about')).toBeVisible();
  });
});
