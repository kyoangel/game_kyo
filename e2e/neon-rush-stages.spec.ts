import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './fixtures/onboarding.ts';

export const SLUG = 'neon-rush-stages';
type GkHooks = { state: string; activeScenes: string[]; endRound(score?: number): Promise<void> };
export type NW = { __gk?: GkHooks; __dd?: Record<string, any> };

export function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

/** Seeds `gk:neon-rush-stages:<key>` values once per tab; `god` makes hits harmless (test hook). */
export async function seed(page: Page, kv: Record<string, string>, god = false): Promise<void> {
  await page.addInitScript(([entries, g, slug]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(entries as Record<string, string>)) localStorage.setItem(`gk:${slug}:${k}`, v);
    if (g) (window as unknown as NW).__dd = { god: true };
  }, [kv, god, SLUG] as const);
}
export const ls = (page: Page, key: string) => page.evaluate(([k, s]) => localStorage.getItem(`gk:${s}:${k}`), [key, SLUG] as const);

export async function openTitle(page: Page) {
  await page.goto(`/${SLUG}/?layout=portrait`);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKTitle'));
  const box = (await page.locator('canvas').boundingBox())!;
  return { box, at: (gx: number, gy: number) => ({ x: box.x + (gx / 720) * box.width, y: box.y + (gy / 1280) * box.height }) };
}

export async function startRun(page: Page) {
  const { box } = await openTitle(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
}

test('neon-rush-stages: boots to the title and starts a run without errors', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await startRun(page);
  await page.waitForFunction(() => ((window as unknown as NW).__dd?.stats?.().t ?? 0) > 0.5);
  expect(errors).toEqual([]);
});

const stats = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.stats());
const warp = (page: Page, s: number) => page.evaluate((x) => (window as unknown as NW).__dd!.warp(x), s);
const results = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.results);
const waitOver = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKGameOver'), undefined, { timeout: 10_000 });
  await page.waitForFunction(() => (window as unknown as NW).__dd?.results !== undefined);
};

test('stage 1: ramp, three boss phases, clear; results unlock stage 2 and pay the first-clear coins', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true); // god mode: hits are harmless, the test drives the clock with warp
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect(await stats(page)).toMatchObject({ stage: 1, phase: 'ramp', won: false });
  await warp(page, 56); // ramp is 55 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'boss');
  expect(await stats(page)).toMatchObject({ phase: 'boss', bossPhase: 0, bossReached: 1 });
  await warp(page, 11);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 1);
  await warp(page, 10);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 2);
  await warp(page, 10); // past the 30 s boss
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  const r = await results(page);
  expect(r).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2 });
  expect(r.stageCoins).toBeGreaterThanOrEqual(30);
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2 });
  expect(errors).toEqual([]);
});

test('dying keeps the stage selected; Play again restarts it from the stage start, free', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 2, selected: 2, medals: { 1: 3 }, fails: {} }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect(await stats(page)).toMatchObject({ stage: 2, phase: 'ramp' });
  expect((await stats(page)).t).toBeGreaterThanOrEqual(76);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 2, outcome: 'fail', stageCoins: 0 });
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2, fails: { 2: 1 } });
  await page.waitForTimeout(600); // the kit ignores taps for 400 ms after the overlay opens
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect((await stats(page)).t).toBeLessThan(80); // back at the stage-2 start clock (76), not at 0 and not at stage 1
  expect(errors).toEqual([]);
});

type ResultsLayout = {
  canvas: { w: number; h: number };
  texts: { text: string; x0: number; x1: number; y0: number; y1: number }[];
  button: { label: string; x: number; y: number; w: number; h: number } | null;
};
const resultsLayout = (page: Page): Promise<ResultsLayout> => page.evaluate(() => (window as unknown as NW).__dd!.resultsLayout());

async function startAt(page: Page, layout: 'landscape' | 'portrait') {
  await page.goto(`/${SLUG}/?layout=${layout}`);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKTitle'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
}

const VIEWPORTS = [
  { name: '1920x1080', w: 1920, h: 1080, layout: 'landscape' as const },
  { name: '800x450', w: 800, h: 450, layout: 'landscape' as const },
  { name: '720x1280', w: 720, h: 1280, layout: 'portrait' as const },
];
for (const vp of VIEWPORTS) {
  test(`results layout at ${vp.name}: fitted texts, one headline, button present`, async ({ page }, info) => {
    const errors = watch(page);
    await skipOnboarding(page, SLUG);
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await startAt(page, vp.layout);
    await page.evaluate(() => (window as unknown as NW).__dd!.kill());
    await waitOver(page);
    await page.waitForTimeout(700); // score count-up and the settle read-back
    const lay = await resultsLayout(page);
    for (const t of lay.texts) {
      expect(t.x0, `${t.text} left edge`).toBeGreaterThanOrEqual(-1);
      expect(t.x1, `${t.text} right edge`).toBeLessThanOrEqual(lay.canvas.w + 1);
      if (vp.layout === 'landscape' && (t.x0 + t.x1) / 2 < lay.canvas.w * 0.5) expect(t.x1, `${t.text} stays in the left column`).toBeLessThanOrEqual(lay.canvas.w * 0.52);
    }
    expect(lay.button, 'retry button rendered').not.toBeNull();
    expect(lay.button!.label).toBe('Play again');
    expect(lay.button!.y + lay.button!.h / 2).toBeLessThanOrEqual(lay.canvas.h);
    expect(lay.button!.x - lay.button!.w / 2).toBeGreaterThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`results-${vp.name}.png`) });
    expect(errors).toEqual([]);
  });
}

test('a clear shows one headline and a Next stage button', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await startAt(page, 'landscape');
  await warp(page, 90); // old model: past the whole timeline: stage cleared
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  await page.waitForTimeout(700);
  const lay = await resultsLayout(page);
  expect(lay.texts.filter((t) => /clear!$/i.test(t.text))).toHaveLength(1);
  expect(lay.button?.label).toBe('Next stage');
  expect(errors).toEqual([]);
});
