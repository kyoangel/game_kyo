import { expect, type Page } from '@playwright/test';

type PlayState = {
  activeScenes: string[];
  gameplayPaused: boolean;
  playCamera: { x: number; y: number } | null;
};
type TestWindow = Window & { __gk?: PlayState };

export async function exerciseHud(
  page: Page,
  slug: string,
  position: { startY: number; pauseX: number; pauseY: number; muteX: number; resumeY: number },
  touch: boolean,
): Promise<void> {
  await page.goto(`/${slug}/?lang=en`);
  await page.waitForFunction(() => (window as TestWindow).__gk?.activeScenes.includes('GKTitle'));
  const canvas = page.locator('canvas');
  const box = (await canvas.boundingBox())!;
  const press = (x: number, y: number) => {
    const px = box.x + x * box.width / 1280;
    const py = box.y + y * box.height / 720;
    return touch ? page.touchscreen.tap(px, py) : page.mouse.click(px, py);
  };
  await press(640, position.startY);

  // Both games center the overworld vertically before the first movement. Wait for
  // the follow camera to leave (0, 0) so an incorrect world-space hit area fails.
  await page.waitForFunction(() => {
    const state = (window as TestWindow).__gk;
    return state?.activeScenes.includes('Play') && state.playCamera &&
      Math.abs(state.playCamera.x) + Math.abs(state.playCamera.y) > 50;
  });
  const paused = () => page.evaluate(() => (window as TestWindow).__gk?.gameplayPaused);

  await press(position.pauseX, position.pauseY);
  await expect.poll(paused, { timeout: 2000 }).toBe(true);
  await press(640, position.resumeY);
  await expect.poll(paused, { timeout: 2000 }).toBe(false);
  await press(position.muteX, position.pauseY);
  await expect.poll(() => page.evaluate((id) => localStorage.getItem(`gk:${id}:v1:muted`), slug), { timeout: 2000 }).toBe('1');
}
