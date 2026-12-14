import { test, expect } from '@playwright/test';

test('game loads and shows battle screen with characters', async ({ page }) => {
  await page.goto('/pixel-squad/?e2e=1');
  await page.waitForSelector('canvas', { timeout: 8000 });
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(400);
});

test('battle state is accessible via test helper', async ({ page }) => {
  await page.goto('/pixel-squad/?e2e=1');
  await page.waitForSelector('canvas', { timeout: 8000 });
  await page.waitForTimeout(1500);

  const state = await page.evaluate(
    () => (window as unknown as { __getBattleState: () => unknown }).__getBattleState()
  );
  expect(state).toBeTruthy();
  const s = state as { playerParty: unknown[]; enemyParty: unknown[] };
  expect(s.playerParty.length).toBeGreaterThanOrEqual(1); // new game starts with protagonist
  expect(s.enemyParty).toHaveLength(1); // stage 1-1 has 1 enemy
});

test('player can click 攻擊 during their turn', async ({ page }) => {
  await page.goto('/pixel-squad/?e2e=1');
  await page.waitForSelector('canvas', { timeout: 8000 });
  await page.waitForTimeout(2000); // let first player turn arrive

  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas not found');

  // Action menu at bottom of canvas (~y=590 in 640-tall logical canvas)
  const scale = box.height / 640;
  const clickX = box.x + box.width / 2;
  const clickY = box.y + 590 * scale;
  await page.mouse.click(clickX - 40 * scale, clickY);
  await page.waitForTimeout(1200);

  // Game should still be running (no crash)
  const state = await page.evaluate(
    () => (window as unknown as { __getBattleState?: () => unknown }).__getBattleState?.()
  );
  expect(state).toBeTruthy();
});

test('title shows a single guide and defers audio until a player interacts', async ({ page }) => {
  const audio: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'media' || request.url().endsWith('.mp3')) audio.push(request.url());
  });
  await page.goto('/pixel-squad/');
  const guide = page.locator('#control-guide');
  await expect(guide).toHaveAttribute('open', '', { timeout: 3000 });
  await expect(guide).toContainText('Enter');
  expect(audio).toEqual([]);
  await page.reload();
  await expect(guide).toBeVisible();
  await expect(guide).not.toHaveAttribute('open', '');
  await guide.locator('summary').click();
  await expect(guide).toHaveAttribute('open', '');
  await expect.poll(() => audio.length).toBeGreaterThan(0);
});

test.describe('Pixel Squad on a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('can pause, restart and rotate the battle', async ({ page }) => {
    await page.goto('/pixel-squad/?e2e=1');
    const pauseButton = page.getByRole('button', { name: '暫停' });
    const menu = page.getByRole('dialog', { name: '暫停' });
    await pauseButton.tap();
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link')).toHaveAttribute('href', '../');
    await menu.getByRole('button', { name: '重新開始' }).tap();
    await expect(menu).toBeHidden();
    await expect(pauseButton).toBeVisible();

    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => {
      const box = (await page.locator('canvas').boundingBox())!;
      return box.x > 0 && box.y >= 0 && box.y + box.height <= 391;
    }).toBe(true);
    await pauseButton.tap();
    await menu.getByRole('button', { name: '繼續' }).tap();
    await expect(menu).toBeHidden();
    await expect(pauseButton).toBeVisible();
  });

  test('refits the canvas inside the viewport on portrait to landscape rotation and back', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pixel-squad/?e2e=1');
    await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
    await page.waitForTimeout(300);

    const readRect = () => page.locator('canvas').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });

    await expect.poll(async () => {
      const r = await readRect();
      return r.left >= 0 && r.top >= 0 && r.right <= 391 && r.bottom <= 845;
    }).toBe(true);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => {
      const r = await readRect();
      return r.left >= 0 && r.top >= 0 && r.right <= 845 && r.bottom <= 391 && r.height <= 391 && r.height > 300;
    }).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => {
      const r = await readRect();
      return r.left >= 0 && r.top >= 0 && r.right <= 391 && r.bottom <= 845 && r.width >= 380;
    }).toBe(true);

    expect(errors).toEqual([]);
  });
});
