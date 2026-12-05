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
