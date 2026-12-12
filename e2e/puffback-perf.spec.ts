import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * PUFFBACK G1 perf probe (spec §8 G1, R35): ?stress=1 = the densest G1 fixture: 160 steering enemies topped up around
 * Puffo, every upgrade at level 4 (spikes, mines, thunder, peas, Heavy Return fragments), the good bot puffing and
 * launching Wreckers, particles at the 250 cap. CDP throttles the CPU 4x; we sample per-frame main-thread work
 * (prestep -> postrender) and frame gaps. Numbers go to docs/specs/puffback/shots/G2/perf.json.
 */
// Headless-shell Chromium renders WebGL with SwiftShader (software), which measures the rasteriser, not the game.
// Use the full Chromium build with the GPU (Metal on macOS); the renderer is recorded.
test.use({ channel: 'chromium', launchOptions: { args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] } });

type W = { __pb?: { state: Record<string, unknown>; perf(): Record<string, number>; perfReset(): void; boss(): void; bossHp(f: number): void } };
const DIR = 'docs/specs/puffback/shots/G2';
const results: Record<string, unknown> = {};

test('puffback perf probe: 160 enemies + 250 particles under 4x CPU throttle', async ({ page }) => {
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
  const out = {
    date: new Date().toISOString(), throttle: 4, viewport: '720x1280', renderer, ...perf, particlesPeak: s.particlesPeak,
    liveEntities: s.entities, liveEnemies: s.enemies, target: { workP95: 16.6 },
  };
  mkdirSync(DIR, { recursive: true });
  results.stress = out;
  writeFileSync(`${DIR}/perf.json`, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`[puffback perf] ${JSON.stringify(out)}`);
  expect(perf.frames).toBeGreaterThan(30);
  expect(s.enemies as number).toBeGreaterThanOrEqual(150);
  expect(s.enemies as number).toBeLessThanOrEqual(160);
  expect(s.entities as number).toBeLessThanOrEqual(300);
  expect(s.particlesPeak as number).toBeLessThanOrEqual(250);
  expect(perf.workP95).toBeLessThanOrEqual(16.6);
});

/**
 * G2 boss fixture (spec §8 G2 "perf at boss phase 3"): the densest stress field (160 steering enemies, every upgrade at
 * level 4, 250 particles) plus Bulk in phase 3 (circling, throwing iron weights in volleys, slamming), held in phase 3
 * for the whole window. CDP 4x CPU throttle.
 */
test('puffback perf probe: Bulk phase 3 + 160 enemies + 250 particles under 4x CPU throttle', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 720, height: 1280 });
  const cdp = await page.context().newCDPSession(page);
  await page.goto('/puffback/?stress=1&seed=5');
  await page.waitForFunction(() => (window as unknown as W).__pb?.state.mode === 'play');
  await page.evaluate(() => (window as unknown as W).__pb!.boss());
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const pb = (window as unknown as W).__pb!;
    pb.bossHp(0.3);
    (window as unknown as { __hold: number }).__hold = window.setInterval(() => pb.bossHp(0.3), 400);
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => (window as unknown as W).__pb!.perfReset());
  await page.waitForTimeout(10_000);
  const perf = await page.evaluate(() => (window as unknown as W).__pb!.perf());
  const s = await page.evaluate(() => (window as unknown as W).__pb!.state);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const boss = s.boss as { phase: number; state: string; done: boolean } | null;
  const out = {
    date: new Date().toISOString(), throttle: 4, viewport: '720x1280', fixture: 'stress + Bulk phase 3', ...perf,
    particlesPeak: s.particlesPeak, liveEntities: s.entities, liveEnemies: s.enemies, boss, target: { workP95: 16.6 },
  };
  mkdirSync(DIR, { recursive: true });
  results.boss = out;
  writeFileSync(`${DIR}/perf.json`, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`[puffback perf boss] ${JSON.stringify(out)}`);
  expect(boss?.phase).toBe(3);
  expect(boss?.done).toBe(false);
  expect(perf.frames).toBeGreaterThan(30);
  expect(s.entities as number).toBeLessThanOrEqual(300);
  expect(s.enemies as number).toBeLessThanOrEqual(160);
  expect(s.particlesPeak as number).toBeLessThanOrEqual(250);
  expect(perf.workP95).toBeLessThanOrEqual(16.6);
});
