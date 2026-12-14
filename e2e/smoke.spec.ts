import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { devices, expect, test } from '@playwright/test';

type GkHooks = { state: string; best: number; activeScenes: string[]; endRound(score?: number): Promise<void> };
declare global {
  interface Window {
    __gk?: GkHooks;
  }
}

const slugs = readdirSync('games')
  .filter((d) => existsSync(join('games', d, 'game.json')))
  .sort();

for (const slug of slugs) {
  test(`${slug}: boots, plays, reaches game over without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });

    await page.goto(`/${slug}/?layout=portrait`);
    // Boot lands on the title, or straight on the live play scene for games with skipTitle (e.g. puffback).
    await page.waitForFunction(() => ['GKTitle', 'Play'].some((k) => window.__gk?.activeScenes.includes(k) === true));

    const box = await page.locator('canvas').boundingBox();
    expect(box).not.toBeNull();
    const { x, y, width, height } = box!;
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForFunction(() => window.__gk?.state === 'playing');

    const keys = ['ArrowLeft', 'ArrowRight', 'Space'];
    for (let i = 0; i < 15; i++) {
      const running = await page.evaluate(() => window.__gk?.state === 'playing' && !window.__gk.activeScenes.includes('GKGameOver'));
      if (!running) break;
      // Exercise steering without clicking HUD, pause or results controls.
      await page.mouse.move(x + ((i * 37) % 100) / 100 * width, y + ((i * 53) % 100) / 100 * height);
      await page.keyboard.press(keys[i % keys.length]!);
      await page.waitForTimeout(150);
    }

    await page.evaluate(async () => {
      if (window.__gk?.state === 'playing') await window.__gk.endRound(7);
    });
    await page.waitForFunction(
      () => window.__gk?.state === 'over' && window.__gk.activeScenes.includes('GKGameOver'),
    );
    expect(await page.evaluate(() => window.__gk?.best ?? -1)).toBeGreaterThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test.describe('Chrono Rush mobile', () => {
  const { defaultBrowserType: _unused, ...phone } = devices['iPhone 13'];
  test.use(phone);

  test('starts from portrait and scales the active canvas when rotated', async ({ page }) => {
    await page.goto('/chrono-rush/');
    await page.waitForFunction(() => window.__gk?.activeScenes.includes('GKTitle'));
    const canvas = page.locator('canvas');
    const portrait = (await canvas.boundingBox())!;
    await canvas.tap({ position: { x: portrait.width / 2, y: portrait.height * 0.44 }, timeout: 5000 });
    await page.waitForFunction(() => window.__gk?.state === 'playing');

    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(portrait.width);
    const landscape = (await canvas.boundingBox())!;
    expect(landscape.y).toBeGreaterThanOrEqual(0);
    expect(landscape.y + landscape.height).toBeLessThanOrEqual(391);
    expect(await page.evaluate(() => window.__gk?.state)).toBe('playing');
  });
});
