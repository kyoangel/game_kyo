import { test } from '@playwright/test';
import { exerciseHud } from './fixtures/chrono-controls.ts';

for (const touch of [false, true]) {
  test.describe(touch ? 'touch' : 'mouse', () => {
    test.use({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });
    test('Chrono Blade pauses from the HUD after the camera has scrolled', async ({ page }) => {
      await exerciseHud(page, 'chrono-blade', {
        startY: 353, pauseX: 1222, pauseY: 42, muteX: touch ? 1138 : 1158, resumeY: 328,
      }, touch);
    });
  });
}
