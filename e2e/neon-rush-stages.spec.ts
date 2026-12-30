import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './fixtures/onboarding.ts';
import { slow } from './fixtures/slow.ts';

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
  const keys: string[] = await page.evaluate(() => (window as unknown as NW).__dd!.textures());
  expect(keys).toEqual(expect.arrayContaining(['dd-bomb', 'dd-slow']));
});

const stats = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.stats());
const warp = (page: Page, s: number) => page.evaluate((x) => (window as unknown as NW).__dd!.warp(x), s);
const results = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.results);
const waitOver = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKGameOver'), undefined, { timeout: slow(10_000) });
  await page.waitForFunction(() => (window as unknown as NW).__dd?.results !== undefined);
};

const plan = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.plan());
/** Jumps the stage clock to an absolute stage second (the clock keeps running while the test talks to the page). */
const warpTo = async (page: Page, target: number) => warp(page, target - (await stats(page)).t);

test('collect phase: the plan drops stars, Shield Drop shields and a support; collecting fills the loot line', { tag: '@manual' }, async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shield: 2, shieldStack: 3 }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.collect).toMatchObject({ stars: 30, shields: 3 });
  expect(p.collect.supports).toBeGreaterThanOrEqual(1);
  expect(p.collect.traps).toBeGreaterThanOrEqual(3);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().pickups > 0, undefined, { timeout: slow(8000) });
  // the plane starts centred: drop one of each kind on its column and wait for them to arrive
  await page.evaluate(() => {
    const d = (window as unknown as NW).__dd!;
    d.spawnPickup('shield', 360);
    d.spawnPickup('bomb', 360);
    d.spawnPickup('slow', 360);
  });
  await page.waitForFunction(() => {
    const s = (window as unknown as NW).__dd!.stats();
    return s.supports.bomb && s.supports.slow && s.shieldHits >= 1;
  }, undefined, { timeout: slow(8000) });
  const line: string = await page.evaluate(() => (window as unknown as NW).__dd!.lootLine());
  expect(line).toMatch(/BOMB/);
  expect(line).toMatch(/SLOW/);
  expect(line).toMatch(/Shields \d\/4/);
  // a second Bomb does not stack: max one of each is held
  await page.evaluate(() => (window as unknown as NW).__dd!.spawnPickup('bomb', 360));
  await page.waitForTimeout(3200);
  expect((await stats(page)).supports).toEqual({ bomb: true, slow: true });
  expect(errors).toEqual([]);
});

test('stars collected in the collect phase count for the wallet and the mission stat', { tag: '@manual' }, async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => (window as unknown as NW).__dd!.spawnPickup('star', 360));
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().stars >= 1, undefined, { timeout: slow(8000) });
  const s = await stats(page);
  expect(s.collectStars).toBe(s.stars);
});

test('stage 1 timeline: 20 s collect, BOSS banner, five named moves, then the stage ends', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true); // god mode: hits are harmless, the test drives the clock with warp
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.collectEnd).toBe(20);
  expect(p.moves.map((m: { pattern: string }) => m.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
  expect(await stats(page)).toMatchObject({ phase: 'collect', moveIndex: -1 });
  await warpTo(page, 20.2);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'intro');
  await warpTo(page, p.moves[0].bannerAt + 0.05); // into the first move's name banner
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'move');
  expect(await stats(page)).toMatchObject({ moveIndex: 0 });
  expect((await page.evaluate(() => (window as unknown as NW).__dd!.stageBar())).mode).toBe('boss');
  await warpTo(page, p.moves[0].throwAt + 0.1); // past the banner: the throw starts
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().blocks > 0 || (window as unknown as NW).__dd!.stats().pending > 0);
  await warp(page, 80); // past every move
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'done');
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2 });
  expect(errors).toEqual([]);
});

test('every block falls at its own move speed: 500 px/s at clock 20, 560 px/s at clock 25', { tag: '@manual' }, async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.moves.map((m: { clock: number }) => m.clock).slice(0, 2)).toEqual([20, 25]);
  await warpTo(page, p.moves[0].throwAt + 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().blocks > 0);
  const first: number[] = await page.evaluate(() => (window as unknown as NW).__dd!.blockSpeeds());
  expect(first.length).toBeGreaterThan(0);
  expect(first.every((s) => Math.abs(s - 500) < 1)).toBe(true);
  await warpTo(page, p.moves[1].throwAt + 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.blockSpeeds().some((s: number) => Math.abs(s - 560) < 1));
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
  test(`results layout at ${vp.name}: fitted texts, one headline, button present`, { tag: (vp.name === '720x1280') ? [] : '@manual' }, async ({ page }, info) => {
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

test('a clear shows one headline and a Next stage button', { tag: '@manual' }, async ({ page }) => {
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

test('each survived move breaks one HP segment; the fifth move wins the stage and unlocks stage 2', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(await stats(page)).toMatchObject({ hp: 5, hpMax: 5, movesSurvived: 0 });
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 1);
  expect(await stats(page)).toMatchObject({ hp: 4, won: false });
  await warpTo(page, p.moves[2].clearAt + 0.05); // moves 1 and 2 pass in the same frame
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 3);
  expect(await stats(page)).toMatchObject({ hp: 2, won: false });
  await warpTo(page, p.moves[4].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  expect(await stats(page)).toMatchObject({ hp: 0, movesSurvived: 5 });
  await waitOver(page);
  const r = await results(page);
  expect(r).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2, movesSurvived: 5, movesTotal: 5, hpLeft: 0 });
  expect(r.runStats).toMatchObject({ bossCleared: 1, flawless: 1, movesSurvived: 5 });
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2 });
  // the always-present button: tap "Next stage" -> stage 2 starts with its own collect phase and 6 HP
  await page.waitForTimeout(700);
  const lay = await resultsLayout(page);
  expect(lay.button?.label).toBe('Next stage');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + (lay.button!.x / lay.canvas.w) * box.width, box.y + (lay.button!.y / lay.canvas.h) * box.height);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect(await stats(page)).toMatchObject({ hpMax: 6, phase: 'collect' });
  expect(errors).toEqual([]);
});

test('death mid-fight: results show the moves survived, HP left, the single headline and Play again', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await warpTo(page, p.moves[1].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 2);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  await page.waitForTimeout(700);
  expect(await results(page)).toMatchObject({ stage: 1, outcome: 'fail', movesSurvived: 2, movesTotal: 5, hpLeft: 3, stageCoins: 0 });
  const lay = await resultsLayout(page);
  const texts = lay.texts.map((t) => t.text);
  expect(texts).toContain('Stage 1 - 2/5 moves');
  expect(texts.some((t) => /Moves 2\/5/.test(t) && /Boss HP left 3/.test(t))).toBe(true);
  expect(lay.button?.label).toBe('Play again');
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
  expect(errors).toEqual([]);
});

test('Play again restarts the same stage from its start (free), not stage 2', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 2, selected: 2, medals: { 1: 3 }, fails: {} }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect((await stats(page)).t).toBeLessThan(5);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 2, outcome: 'fail', stageCoins: 0 });
  // The kit ignores input for 400 ms of game time after the overlay opens, which is far longer on CI's software GL:
  // keep pressing until the retry lands instead of relying on one fixed-delay press.
  const retried = () => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2;
  const deadline = Date.now() + slow(15_000);
  while (!(await page.evaluate(retried)) && Date.now() < deadline) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
  }
  await page.waitForFunction(retried);
  expect((await stats(page)).t).toBeLessThan(5);
});

test('Bomb: a move block about to hit bursts the move, it counts as survived, the shield is kept', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shieldStack: 1 }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => { const d = (window as unknown as NW).__dd!; d.noCamp = true; d.giveShield(); d.giveSupport('bomb'); d.dropBlock(360, 0); });
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().supports.bomb === false, undefined, { timeout: slow(8000) });
  expect(await stats(page)).toMatchObject({ dead: false, shieldHits: 1, movesSurvived: 1, hp: 4 });
  expect(errors).toEqual([]);
});

test('a collect-phase trap does not trigger the Bomb: the shield takes the hit', { tag: '@manual' }, async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shieldStack: 1 }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => { const d = (window as unknown as NW).__dd!; d.giveShield(); d.giveSupport('bomb'); d.dropBlock(360, -1); });
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().shieldHits === 0, undefined, { timeout: slow(8000) });
  expect(await stats(page)).toMatchObject({ dead: false, movesSurvived: 0 });
  expect((await stats(page)).supports.bomb).toBe(true);
});

test('Slow: the next move runs at 0.6x and Slow is spent; the rate returns to 1 when the move is survived', { tag: '@manual' }, async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await page.evaluate(() => (window as unknown as NW).__dd!.giveSupport('slow'));
  await warpTo(page, p.moves[0].throwAt - 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().rate === 0.6);
  expect((await stats(page)).supports.slow).toBe(false);
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().rate === 1);
  expect(await stats(page)).toMatchObject({ movesSurvived: 1 });
});

test('Counter Chomp: the first move is eaten and deals 2 HP; the fight can end one move early', { tag: '@manual' }, async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', boosts: JSON.stringify({ shields: 0, shrink: false, chomp: true }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await warpTo(page, p.moves[0].throwAt + 0.2);
  await warpTo(page, p.moves[0].firstArrival - 0.1);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().chomping === true);
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 1);
  expect(await stats(page)).toMatchObject({ hp: 3, counterChomps: 1 });
  await warpTo(page, p.moves[3].clearAt + 0.05); // moves 1-3 take 3 more HP: 5 - 2 - 3 = 0 before move 4
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  expect(await stats(page)).toMatchObject({ hp: 0, movesSurvived: 4 });
  expect(errors).toEqual([]);
});


test('the boss is on screen from the start, blocks are drawn under it, and its HP follows the fight', { tag: '@manual' }, async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.throwInfo())).toMatchObject({ boss: true });
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.bossHp())).toEqual({ hp: 5, max: 5 });
  const d = await page.evaluate(() => (window as unknown as NW).__dd!.depths());
  expect(d.block).toBeLessThan(d.boss);
  const p = await plan(page);
  await warpTo(page, p.moves[1].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 2);
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.bossHp())).toEqual({ hp: 3, max: 5 });
  expect(errors).toEqual([]);
});