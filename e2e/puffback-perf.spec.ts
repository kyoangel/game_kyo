import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * PUFFBACK G0 perf probe (spec §8, R35): ?stress=1 keeps 300 live entities, a bot puffs and launches Wreckers,
 * CDP throttles the CPU 4x, and we sample per-frame main-thread work (prestep -> postrender) and frame gaps.
 * Numbers are written to docs/specs/puffback/shots/G0/perf.json; the target (p95 <= 16.6 ms) is reported, and
 * only the pool caps are asserted (headless rendering differs from a real phone).
 */
// Headless-shell Chromium renders WebGL with SwiftShader (software): ~50 ms frames even unthrottled, which measures
// the rasteriser, not the game. Use the full Chromium build with the GPU (Metal on macOS); the renderer is recorded.
test.use({ channel: 'chromium', launchOptions: { args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] } });

type W = { __pb?: { state: Record<string, unknown>; perf(): Record<string, number>; perfReset(): void } };

test('puffback perf probe: 300 entities under 4x CPU throttle', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 720, height: 1280 });
  const cdp = await page.context().newCDPSession(page);
  await page.goto('/puffback/?stress=1&seed=5');
  await page.waitForFunction(() => (window as unknown as W).__pb?.state.mode === 'play');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => (window as unknown as W).__pb!.perfReset());
  await page.waitForTimeout(10_000);
  const perf = await page.evaluate(() => (window as unknown as W).__pb!.perf());
  const s = await page.evaluate(() => (window as unknown as W).__pb!.state);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const renderer = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl');
    const ext = c?.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(c!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  const out = { date: new Date().toISOString(), throttle: 4, viewport: '720x1280', renderer, ...perf, particlesPeak: s.particlesPeak, liveEntities: s.entities, target: { workP95: 16.6 } };
  writeFileSync('docs/specs/puffback/shots/G0/perf.json', `${JSON.stringify(out, null, 2)}\n`);
  console.log(`[puffback perf] ${JSON.stringify(out)}`);
  test.info().annotations.push({ type: 'perf', description: `work p95 ${perf.workP95?.toFixed(2)} ms, gap p95 ${perf.gapP95?.toFixed(2)} ms` });
  expect(perf.frames).toBeGreaterThan(30);
  expect(s.entities as number).toBeGreaterThanOrEqual(280);
  expect(s.entities as number).toBeLessThanOrEqual(300);
  expect(s.particlesPeak as number).toBeLessThanOrEqual(250);
});
