import { resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { legacySave } from '../games/chrono-rush/src/legacySave.fixture.ts';
import { exerciseHud } from './fixtures/chrono-controls.ts';
import { slow } from './fixtures/slow.ts';

/** Plays by wall clock, so it needs a real frame rate: retried on a busy machine, skipped on CI's software rendering. */
const livePlay = () => {
  test.describe.configure({ retries: 2 });
  test.skip(!!process.env.CI, 'needs a real frame rate');
};

test.beforeEach(async ({ page }) => {
  const root = process.env.CHRONO_LOCAL_BUILD;
  if (!root) return;
  await page.route('http://chrono.test/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const file = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(resolve(root) + sep)) return route.abort();
    await route.fulfill({ path: file }).catch(() => route.abort());
  });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, context: string, attrs?: unknown) {
      if (context.startsWith('webgl')) return null;
      return Reflect.apply(getContext, this, [context, attrs]);
    } as typeof getContext;
  });
});

for (const touch of [false, true]) {
  test.describe(touch ? 'touch' : 'mouse', () => {
    test.use({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });
    test('Chrono Rush pauses from the HUD after the camera has scrolled', async ({ page }) => {
      await exerciseHud(page, 'chrono-rush', {
        startY: 317, pauseX: 434, pauseY: touch ? 48 : 42, muteX: 490, resumeY: touch ? 248 : 288,
      }, touch);
    });
  });
}

type RunView = {
  ready: boolean;
  stage: number;
  mode: 'overworld' | 'boss';
  time: number;
  hp: number;
  weapon: number;
  armor: number;
  village?: string;
  kills: number;
  bossHp: number;
  ended: boolean;
  credits: boolean;
  hero: { x: number; y: number };
  enemies: { x: number; y: number; spawnX: number; spent: boolean }[];
};
type ChronoWindow = Window & {
  chronoRun?: () => RunView;
  __gk?: { activeScenes: string[] };
};

const saveKey = 'gk:chrono-rush:v1:meta';
const readRun = (page: Page) => page.evaluate(() => (window as ChronoWindow).chronoRun!());
const inScene = (page: Page, scene: string) =>
  page.waitForFunction((id) => (window as ChronoWindow).__gk?.activeScenes.includes(id), scene);
const waitRun = (page: Page, expression: 'ready' | 'ended') =>
  page.waitForFunction((key) => {
    const run = (window as ChronoWindow).chronoRun?.();
    return key === 'ready' ? run?.ready && !run.ended : run?.ended;
  }, expression);

async function start(page: Page) {
  await page.goto('/chrono-rush/?lang=en');
  await inScene(page, 'GKTitle');
  await page.locator('canvas').click({ position: { x: 640, y: 317 } });
  await waitRun(page, 'ready');
}

async function steer(page: Page, target: (run: RunView) => { x: number; y: number } | undefined, radius: number, hunt = false) {
  const keys = new Set<string>();
  try {
    for (let i = 0; i < 100; i++) {
      const run = await readRun(page);
      if (run.ended) throw new Error('Run ended while steering');
      if (run.mode === 'boss') return;
      const point = target(run);
      if (!point) return;
      const dx = point.x - run.hero.x;
      const dy = point.y - run.hero.y;
      if (!hunt && Math.hypot(dx, dy) < radius) return;
      const next = [
        Math.abs(dx) > radius / 2 ? (dx > 0 ? 'KeyD' : 'KeyA') : '',
        Math.abs(dy) > radius / 2 ? (dy > 0 ? 'KeyS' : 'KeyW') : '',
      ].filter(Boolean);
      for (const key of keys) {
        if (!next.includes(key)) {
          await page.keyboard.up(key);
          keys.delete(key);
        }
      }
      for (const key of next) {
        if (!keys.has(key)) {
          await page.keyboard.down(key);
          keys.add(key);
        }
      }
      if (hunt && i % 6 === 3 && Math.hypot(dx, dy) < 95) await page.keyboard.press('Space');
      await page.waitForTimeout(33);
    }
    throw new Error(`Could not reach target: ${JSON.stringify(await readRun(page))}`);
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
}

const moveTo = (page: Page, x: number, y: number, radius = 24) => steer(page, () => ({ x, y }), radius);
const hunt = (page: Page, spawnX: number) =>
  steer(page, (run) => run.enemies.find((enemy) => enemy.spawnX === spawnX && !enemy.spent), 12, true);

test.describe('first run', { tag: '@live' }, () => {
  livePlay();
  test.use({ viewport: { width: 1280, height: 720 } });

  test('stage one teaches the currency and opens results without credits', async ({ page }) => {
    const tour = process.env.CHRONO_THREE_MINUTES === '1';
    test.setTimeout(tour ? 220000 : 60000);
    const openedAt = Date.now();
    const capture = async (name: string) => {
      const dir = process.env.CHRONO_SCREENSHOTS;
      if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
    };
    await page.goto('/chrono-rush/?lang=en');
    await inScene(page, 'GKTitle');
    await page.waitForTimeout(350);
    await capture('01-title');
    await page.mouse.click(640, 317);
    await waitRun(page, 'ready');
    expect((await readRun(page)).time).toBe(20);
    await capture('02-first-move');
    await hunt(page, 380);
    await hunt(page, 540);
    await hunt(page, 720);
    await moveTo(page, 560, 270, 36);
    await moveTo(page, 746, 314, 45);
    await expect.poll(async () => (await readRun(page)).village).toBe('ironhold');
    await capture('03-stall');

    const before = (await readRun(page)).time;
    await page.waitForTimeout(260);
    const running = await readRun(page);
    expect(running.time).toBeLessThan(before - 0.1);
    await page.keyboard.press('1');
    const sharpened = await readRun(page);
    expect(sharpened.weapon).toBe(1);
    expect(running.time - sharpened.time).toBeGreaterThanOrEqual(2);
    expect(running.time - sharpened.time).toBeLessThan(2.8);
    await page.mouse.click(1118, 190);
    expect((await readRun(page)).weapon).toBe(2);
    await page.keyboard.press('2');
    await page.keyboard.press('4');
    await moveTo(page, 873, 378, 27);
    await expect.poll(async () => (await readRun(page)).village ?? null).toBeNull();
    await hunt(page, 940);
    await hunt(page, 1180);
    await hunt(page, 1390);
    await moveTo(page, 1375, 280, 36);
    await moveTo(page, 1510, 390, 45);
    await moveTo(page, 1685, 480, 30);
    await expect.poll(async () => (await readRun(page)).mode).toBe('boss');
    await capture('04-boss');

    let walking = false;
    try {
      for (let i = 0; i < 145; i++) {
        const run = await readRun(page);
        if (run.ended) break;
        const move = run.hero.x < 870;
        if (move !== walking) {
          if (move) await page.keyboard.down('KeyD');
          else await page.keyboard.up('KeyD');
          walking = move;
        }
        if (run.hero.x >= 820) await page.keyboard.press('Space');
        if (!move && i % 4 === 3) await page.keyboard.press('ArrowUp');
        await page.waitForTimeout(115);
      }
    } finally {
      if (walking) await page.keyboard.up('KeyD');
    }
    await waitRun(page, 'ended');
    const victoryAt = Date.now();
    expect((await readRun(page)).bossHp).toBe(0);
    if (process.env.CHRONO_SCREENSHOTS) await page.waitForTimeout(1050);
    await capture('05-victory');
    await inScene(page, 'GKGameOver');
    expect((await readRun(page)).credits).toBe(false);
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').maxUnlockedLoop, saveKey)).toBe(2);
    const crystals = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).crystals, saveKey);
    expect(crystals).toBeGreaterThanOrEqual(16);
    await capture('06-results');
    await page.mouse.click(640, 606);
    await page.waitForFunction(() => {
      const run = (window as ChronoWindow).chronoRun?.();
      return run?.ready && run.stage === 2;
    });
    expect(Date.now() - victoryAt).toBeLessThan(4000);
    await capture('07-stage-two');
    if (tour) {
      // Use the remaining time to sample an unprepared run, the loss/retry flow and Camp.
      const hold = async (key: string, ms: number) => {
        await page.keyboard.down(key);
        await page.waitForTimeout(ms);
        await page.keyboard.up(key);
      };
      const at = async (seconds: number, name: string) => {
        await page.waitForTimeout(Math.max(0, openedAt + seconds * 1000 - Date.now()));
        await capture(name);
      };
      await hold('KeyD', 2400);
      await at(30, '08-stage-two-route');
      await inScene(page, 'GKGameOver');
      await page.waitForTimeout(5500);
      await capture('09-loss');
      await page.mouse.click(640, 606);
      await waitRun(page, 'ready');
      await moveTo(page, 224, 480, 18);
      await page.keyboard.press('1');
      expect((await readRun(page)).village).toBe('oakvale');
      await at(60, '10-retry-timeout');
      await inScene(page, 'GKGameOver');
      await page.waitForTimeout(5500);
      await page.mouse.click(545, 678);
      await inScene(page, 'Camp');
      await page.waitForTimeout(250);
      await capture('11-camp');
      await page.keyboard.press('KeyR');
      await waitRun(page, 'ready');
      await hold('KeyS', 380);
      await hold('KeyD', 1100);
      await page.keyboard.press('Escape');
      await at(120, '12-stage-two-pause');
      await page.keyboard.press('Escape');
      await hold('KeyD', 2300);
      await inScene(page, 'GKGameOver');
      await page.waitForTimeout(5500);
      await page.mouse.click(545, 678);
      await inScene(page, 'Camp');
      await page.keyboard.press('KeyR');
      await waitRun(page, 'ready');
      await at(180, '13-stage-two-ready');
    }
  });

});

test.describe('old save', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('loads and writes an old save without losing ownership or progress', async ({ page }) => {
    await page.addInitScript(({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    }, { key: saveKey, save: legacySave });
    await start(page);
    const run = await readRun(page);
    expect(run).toMatchObject({ stage: 26, time: 30 });
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey))
      .toEqual({ ...legacySave, activeBoosts: [], lastRunBoosts: ['goldPouch'] });
  });
});

async function canvasPoint(page: Page, x: number, y: number) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement, [x, y]) => {
    const box = canvas.getBoundingClientRect();
    return { x: box.x + x * box.width / canvas.width, y: box.y + y * box.height / canvas.height };
  }, [x, y]);
}

async function tapCanvas(page: Page, x: number, y: number) {
  const point = await canvasPoint(page, x, y);
  await page.touchscreen.tap(point.x, point.y);
}

async function saveShot(page: Page, name: string) {
  const dir = process.env.CHRONO_SCREENSHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test.describe('portrait touch', { tag: '@live' }, () => {
  livePlay();
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('clears the first stage and opens stage two using only touch', async ({ page, context }) => {
    test.setTimeout(75_000);
    await page.goto('/chrono-rush/?lang=en&clean=1');
    await inScene(page, 'GKTitle');
    await saveShot(page, 'portrait-title');
    await tapCanvas(page, 360, 563);
    await waitRun(page, 'ready');
    await saveShot(page, 'portrait-field');
    const cdp = await context.newCDPSession(page);
    const origin = await canvasPoint(page, 107, 1157);
    async function drag(dx: number, dy: number, ms: number) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [origin] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: origin.x + dx, y: origin.y + dy }] });
      await page.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    async function approach(target: (run: RunView) => { x: number; y: number } | undefined, radius: number) {
      for (let step = 0; step < 25; step++) {
        const run = await readRun(page);
        expect(run.ended).toBe(false);
        if (run.mode === 'boss') return;
        const point = target(run);
        if (!point) return;
        const dx = point.x - run.hero.x;
        const dy = point.y - run.hero.y;
        const distance = Math.hypot(dx, dy);
        if (distance < radius) return;
        await drag(44 * dx / distance, 44 * dy / distance, Math.min(420, Math.max(55, distance * 2.5)));
      }
      throw new Error(`Touch could not reach target: ${JSON.stringify(await readRun(page))}`);
    }
    const go = (x: number, y: number, radius = 29) => approach(() => ({ x, y }), radius);
    const kill = (spawn: number) => approach((run) => run.enemies.find((e) => e.spawnX === spawn && !e.spent), 14);
    await kill(380);
    await kill(540);
    await kill(720);
    await go(560, 270, 36);
    await go(746, 314, 67);
    await expect.poll(async () => (await readRun(page)).village).toBe('ironhold');
    await saveShot(page, 'portrait-stall');
    await tapCanvas(page, 360, 782);
    await tapCanvas(page, 360, 782);
    expect((await readRun(page)).weapon).toBe(2);
    await tapCanvas(page, 360, 1052);
    await go(873, 378);
    await kill(940);
    await kill(1180);
    await kill(1390);
    await go(1375, 280, 35);
    await go(1510, 390, 43);
    await go(1685, 480, 30);
    await expect.poll(async () => (await readRun(page)).mode).toBe('boss');
    await saveShot(page, 'portrait-boss');
    await tapCanvas(page, 604, 1100);
    await expect.poll(async () => (await readRun(page)).hero.y).toBeLessThan(520);
    for (let i = 0; i < 46; i++) {
      const run = await readRun(page);
      if (run.ended) break;
      if (run.hero.x >= 790 && run.hero.x < 980) await tapCanvas(page, 604, 1206);
      await drag(44, 0, 290);
    }
    await waitRun(page, 'ended');
    expect((await readRun(page)).bossHp).toBe(0);
    await saveShot(page, 'portrait-celebration');
    await inScene(page, 'GKGameOver');
    await page.waitForTimeout(900);
    await saveShot(page, 'portrait-results');
    await tapCanvas(page, 360, 811);
    await expect.poll(async () => (await readRun(page)).stage).toBe(2);
    await waitRun(page, 'ready');
    await saveShot(page, 'portrait-stage-two');
  });
});

type LayoutWindow = ChronoWindow & {
  chronoArrange?: (screen: string) => void;
  chronoUiBounds?: () => { name: string; left: number; right: number; top: number; bottom: number }[];
  __dd?: { bounds: () => { name: string; left: number; right: number; top: number; bottom: number }[] };
};

const arrange = (page: Page, screen: string) =>
  page.evaluate((state) => (window as LayoutWindow).chronoArrange!(state), screen);

async function checkCanvas(page: Page, label: string, checkText = false) {
  const canvas = page.locator('canvas');
  const box = (await canvas.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x, label).toBeGreaterThanOrEqual(-1);
  expect(box.y, label).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width, label).toBeLessThanOrEqual(view.width + 1);
  expect(box.y + box.height, label).toBeLessThanOrEqual(view.height + 1);
  if (checkText) {
    const [width, height] = await canvas.evaluate((node: HTMLCanvasElement) => [node.width, node.height]);
    const outside = await page.evaluate(([w, h]) => {
      const game = window as LayoutWindow;
      const text = [...(game.__dd?.bounds() ?? []), ...(game.chronoUiBounds?.() ?? [])];
      return text.filter(({ left, right, top, bottom }) => left < -2 || top < -2 || right > w + 2 || bottom > h + 2)
        .map(({ name }) => name);
    }, [width, height]);
    expect(outside, label).toEqual([]);
  }
}

async function rotate(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await expect.poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.height > canvas.width))
    .toBe(height > width);
}

const captureLayout = (page: Page, name: string, checkText = false) =>
  checkCanvas(page, name, checkText).then(() => saveShot(page, name));

test.describe('live rotation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('retains the run, stall, boss, pause, results and Camp across rotation', { tag: '@manual' }, async ({ page }) => {
    test.setTimeout(slow(30_000));
    await page.goto('/chrono-rush/?lang=en&clean=1&layout-test=1');
    await inScene(page, 'GKTitle');
    await tapCanvas(page, 360, 563);
    await waitRun(page, 'ready');
    expect((await readRun(page)).time).toBe(20);
    await rotate(page, 844, 390);
    expect((await readRun(page)).time).toBe(20);
    await arrange(page, 'stall');
    const before = await readRun(page);
    await rotate(page, 390, 844);
    expect((await readRun(page)).village).toBe(before.village);
    expect((await readRun(page)).time).toBeLessThan(before.time);
    await tapCanvas(page, 360, 782);
    expect((await readRun(page)).weapon).toBe(1);
    await tapCanvas(page, 576, 48);
    const paused = await readRun(page);
    expect(paused).toHaveProperty('paused', true);
    await rotate(page, 844, 390);
    expect((await readRun(page)).time).toBe(paused.time);
    await tapCanvas(page, 640, 248);
    await arrange(page, 'boss');
    const boss = await readRun(page);
    await rotate(page, 390, 844);
    expect(await readRun(page)).toMatchObject({ mode: 'boss', weapon: 1, bossHp: boss.bossHp, hp: boss.hp });
    await arrange(page, 'win');
    await inScene(page, 'GKGameOver');
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).crystals, saveKey)).toBeGreaterThan(0);
    const saved = await page.evaluate((key) => localStorage.getItem(key), saveKey);
    await rotate(page, 844, 390);
    await rotate(page, 390, 844);
    expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBe(saved);
    await tapCanvas(page, 171, 930);
    await inScene(page, 'Camp');
    await tapCanvas(page, 271, 175);
    await rotate(page, 844, 390);
    await rotate(page, 390, 844);
    await expect.poll(() => page.evaluate(() => (window as LayoutWindow).__dd?.bounds().some((text) => text.name.includes('Oak Blade'))))
      .toBe(true);
  });
});

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 720 }, { width: 800, height: 450 }]) {
  const portrait = viewport.width < viewport.height;
  const touch = viewport.width === 844 || portrait;
  const dimension = `${viewport.width}x${viewport.height}`;
  test.describe(dimension, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });

    test('keeps the screen tour inside the canvas', { tag: (dimension === '390x844') ? [] : '@manual' }, async ({ page }) => {
      test.setTimeout(slow(60_000));
      const press = async (x: number, y: number) => {
        if (touch) await tapCanvas(page, x, y);
        else {
          const p = await canvasPoint(page, x, y);
          await page.mouse.click(p.x, p.y);
        }
      };
      await page.addInitScript(({ key, save }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, { key: saveKey, save: { ...legacySave, loop: 25, maxUnlockedLoop: 50, bossRushUnlocked: true, goddessIntroSeen: true } });
      const shot = (label: string, checkText = false) => captureLayout(page, `${dimension}-${label}`, checkText);
      await page.goto('/chrono-rush/?lang=en&clean=1&layout-test=1');
      await inScene(page, 'GKTitle');
      await shot('title', true);
      await press(portrait ? 360 : 640, portrait ? 671 : 401);
      await inScene(page, 'Camp');
      for (const [index, tab] of ['talents', 'armory', 'skins', 'stages'].entries()) {
        await press(portrait ? 92 + index * 179 : 206 + index * 136, portrait ? 175 : 45);
        await shot(`camp-${tab}`, true);
        if (touch && tab === 'skins') {
          const labels = await page.evaluate(() => (window as LayoutWindow).__dd?.bounds().map(({ name }) => name) ?? []);
          expect(labels).toContain('EQUIPPED');
          expect(labels.some(label => label.includes('[R]'))).toBe(false);
        }
      }
      await press(portrait ? 604 : 1164, 45);
      await waitRun(page, 'ready');
      await page.waitForTimeout(500);
      await shot('episode-intro', true);
      await page.waitForTimeout(1250);
      await shot('field', true);
      await arrange(page, 'stall');
      await shot('stall', true);
      await press(portrait ? 576 : 434, portrait ? 48 : touch ? 55 : 42);
      await expect.poll(async () => (await readRun(page))).toHaveProperty('paused', true);
      await shot('pause', true);
      await press(portrait ? 360 : 640, portrait ? 528 : touch ? 248 : 288);
      await arrange(page, 'boss');
      await page.waitForTimeout(1000);
      await shot('boss', true);
      await arrange(page, 'win');
      await page.waitForTimeout(780);
      await shot('celebration', true);
      await expect.poll(async () => (await readRun(page)).credits).toBe(true);
      await page.waitForTimeout(1100);
      await shot('credits', true);
      await press(portrait ? 582 : 1142, portrait ? 1228 : 668);
      await inScene(page, 'GKGameOver');
      await page.waitForTimeout(850);
      await shot('victory', true);
      await press(portrait ? 360 : 640, portrait ? 850 : 606);
      await waitRun(page, 'ready');
      await arrange(page, 'loss');
      await page.waitForTimeout(720);
      await shot('defeat-cutscene', true);
      await inScene(page, 'GKGameOver');
      await shot('revive', true);
      if (portrait) {
        await rotate(page, 844, 390);
        await rotate(page, 390, 844);
      }
      await press(portrait ? 360 : 640, portrait ? 640 : 374);
      await page.waitForTimeout(1400);
      await shot('revive-cutscene', true);
      await waitRun(page, 'ready');
      await arrange(page, 'loss');
      await inScene(page, 'GKGameOver');
      await shot('loss', true);
      // The button ignores taps for a moment of game time, which is long on a slow machine.
      await expect(async () => {
        await press(portrait ? 360 : 640, portrait ? 754 : 678);
        await page.waitForFunction(() => (window as ChronoWindow).__gk?.activeScenes.includes('GKTitle'), undefined, { timeout: 1500 });
      }).toPass();
      await page.waitForFunction(() => (window as LayoutWindow).__dd?.bounds().some(({ name }) => name === 'BOSS RUSH'));
      const rush = await page.evaluate(() => (window as LayoutWindow).__dd?.bounds().find(({ name }) => name === 'BOSS RUSH'));
      if (!rush) throw new Error('No Boss Rush control on the title');
      await press((rush.left + rush.right) / 2, (rush.top + rush.bottom) / 2);
      await press(portrait ? 360 : 640, portrait ? 563 : 317);
      await waitRun(page, 'ready');
      expect((await readRun(page)).mode).toBe('boss');
      await page.waitForTimeout(1000);
      await shot('boss-rush', true);
    });
  });
}
