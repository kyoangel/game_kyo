import { test } from '@playwright/test';
import { exerciseHud } from './fixtures/chrono-controls.ts';

for (const touch of [false, true]) {
  test.describe(touch ? 'touch' : 'mouse', () => {
    test.use({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });
    test('Chrono Rush pauses from the HUD after the camera has scrolled', async ({ page }) => {
      await exerciseHud(page, 'chrono-rush', {
        startY: 317, pauseX: 434, pauseY: touch ? 48 : 42, muteX: 490, resumeY: 288,
      }, touch);
    });
  });
}
