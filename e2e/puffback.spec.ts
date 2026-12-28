import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

const SLUG = 'puffback';
const SHOTS = 'docs/specs/puffback/shots/G2';
type PbState = {
  mode: 'attract' | 'play' | 'dead'; t: number; hearts: number; entities: number; enemies: number; onScreen: number;
  particlesAlive: number; particlesPeak: number; player: { x: number; y: number }; armed: boolean; orientation: string;
  stats: Record<string, number>; paused: boolean; sfx: Record<string, number>; wrecker: string | null;
  boss: { state: string; hp: number; hpMax: number; phase: number; lid: boolean; done: boolean; result: string | null } | null;
  stems: string[]; layers: Record<string, number>; layerLog: Array<{ t: number; bar: number; layers: string }>; bloom: number;
};
type PbBounds = { left: number; right: number; top: number; bottom: number };
type PbHud = {
  hearts: number; timer: string; pauseVisible: boolean; pauseXY: { x: number; y: number }; strip: number; panel: boolean; card: boolean;
  launchVisible: boolean; launchXY: { x: number; y: number }; launchR: number; hint: boolean; bossBar: boolean; timerVisible: boolean;
  backdrop: { width: number; height: number }[];
  controls: { x: number; y: number; left: number; right: number; top: number; bottom: number; text: string } | null;
  launchCallout: PbBounds | null;
  bestText: string | null;
  podLabels: Array<{ text: string; fontSize: number; bounds: PbBounds }>;
  puffoBounds: PbBounds;
  ladderBounds: PbBounds | null;
  upgradeBubbleBounds: PbBounds[];
  resultTime: string | null;
  cardTop: number | null;
  equipXY: { x: number; y: number } | null;
  timerBottom: number;
  resultEarnings: string | null;
  resultProgress: string | null;
  feathers: number;
};
type W = {
  __pb?: {
    state: PbState; hud: PbHud; events: Array<{ type: string; t: number }>; kill(): void; autopilot(on: boolean): void;
    bloom(l: number): void; swarm(): void; pause(on: boolean): void; wrecker(): void; earnPod(): void; ladderCallout(n: number): void; boss(): void; bossHp(f: number): void; bossLid(): void;
  };
  __gk?: { activeScenes: string[]; state: string };
};

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}
const state = (page: Page) => page.evaluate(() => (window as unknown as W).__pb!.state);
const hud = (page: Page) => page.evaluate(() => (window as unknown as W).__pb!.hud);
const waitMode = (page: Page, mode: string, timeout = 10_000) =>
  page.waitForFunction((m) => (window as unknown as W).__pb?.state.mode === m, mode, { timeout });
const waitT = (page: Page, t: number, timeout = 80_000) =>
  page.waitForFunction((x) => ((window as unknown as W).__pb?.state.t ?? 0) >= x, t, { timeout });
const evTypes = (page: Page) => page.evaluate(() => (window as unknown as W).__pb!.events.map((e) => e.type));

async function canvasMap(page: Page, logicalW: number, logicalH: number) {
  const box = (await page.locator('canvas').boundingBox())!;
  return (gx: number, gy: number) => ({ x: box.x + (gx / logicalW) * box.width, y: box.y + (gy / logicalH) * box.height });
}

test('puffback: opens on a live field (no title), first input gives control, mouse joystick; Puffo puffs with no tap; no console errors', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto(`/${SLUG}/?seed=42`);
  await waitMode(page, 'attract');
  expect(await page.evaluate(() => (window as unknown as W).__gk!.activeScenes)).not.toContain('GKTitle');
  const t0 = (await state(page)).t;
  await page.waitForTimeout(400);
  expect((await state(page)).t).toBeGreaterThan(t0);

  const at = await canvasMap(page, 720, 1280);
  const c = at(360, 640);
  await page.mouse.move(c.x, c.y);
  const started = Date.now();
  await page.mouse.down();
  await page.mouse.up();
  await waitMode(page, 'play', 2000);
  expect(Date.now() - started).toBeLessThan(1000);
  expect(await page.evaluate(() => (window as unknown as W).__gk!.state)).toBe('playing');
  // Pointer as joystick: the mouse far left of Puffo flies it left, anywhere in the unbounded sky.
  const left = at(40, 640);
  await page.mouse.move(left.x, left.y);
  await page.waitForTimeout(600);
  expect((await state(page)).player.x).toBeLessThan(-120);
  // G1.5: no tap, click or key is needed to puff: the opening Mites come in and Puffo puffs by itself.
  const up = at(360, 300);
  await page.mouse.move(up.x, up.y);
  await page.waitForFunction(() => (window as unknown as W).__pb!.events.some((e) => e.type === 'puff'), undefined, { timeout: 12_000 });
  expect((await state(page)).stats.launches).toBe(0);
  expect(errors).toEqual([]);
});

test('puffback: the opening guide leads to a real launch and the previous Best survives', async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(() => localStorage.setItem('gk:puffback:bestTime', '284'));
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto('/puffback/?seed=5');
  await waitMode(page, 'attract');
  await page.keyboard.down('ArrowUp');
  try {
    await waitMode(page, 'play');
    expect((await hud(page)).controls?.text).toContain('Hit the crate');
    await waitT(page, 0.65, 3000);
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await expect.poll(async () => (await hud(page)).controls?.text).toContain('Press Space');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).stats.launches).toBe(1);
  expect((await state(page)).t).toBeLessThan(10);
  expect(await evTypes(page)).toEqual(expect.arrayContaining(['puff', 'bat', 'stick', 'wrecker', 'launch']));
  await page.evaluate(() => (window as unknown as W).__pb!.kill());
  await waitMode(page, 'dead');
  await expect.poll(async () => (await hud(page)).bestText).toBe('Best 4:44');
  expect(await page.evaluate(() => localStorage.getItem('gk:puffback:bestTime'))).toBe('284');
  expect(errors).toEqual([]);
});

for (const [vw, vh] of [[720, 1280], [1280, 720]] as const) {
  test(`puffback: LAUNCH button (${vw}x${vh}) appears with a Wrecker in the thumb zone, a click throws it; Space works too`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto(`/${SLUG}/?seed=6&god=1`);
    await waitMode(page, 'attract');
    await page.keyboard.press('ArrowUp');
    await waitMode(page, 'play');
    await page.waitForTimeout(300);
    expect((await hud(page)).launchVisible).toBe(false);
    const lw = vw > vh ? 1280 : 720;
    const lh = vw > vh ? 720 : 1280;
    for (const how of ['click', 'space'] as const) {
      await page.evaluate(() => (window as unknown as W).__pb!.wrecker());
      await page.waitForFunction(() => (window as unknown as W).__pb!.hud.launchVisible, undefined, { timeout: 5000 });
      const h = await hud(page);
      // >= 88 px logical target, bottom-right (portrait) / right edge (landscape), outside the central 60 % (R25).
      expect(h.launchR * 2).toBeGreaterThanOrEqual(88);
      expect(h.launchXY.x).toBeGreaterThan(lw * 0.8);
      expect(h.launchXY.y).toBeGreaterThan(lh * 0.55);
      const before = (await state(page)).stats.launches;
      if (how === 'click') {
        const at = await canvasMap(page, lw, lh);
        const b = at(h.launchXY.x, h.launchXY.y);
        await page.mouse.click(b.x, b.y);
      } else await page.keyboard.press('Space');
      await page.waitForFunction((n) => (window as unknown as W).__pb!.state.stats.launches > n, before, { timeout: 3000 });
      expect(await evTypes(page)).toContain('launch');
      // wait for this Wrecker to finish (boomerang, orbit end auto-throw, burst) before the next round
      await page.waitForFunction(() => (window as unknown as W).__pb!.state.wrecker === null, undefined, { timeout: 20_000 });
    }
    expect(errors).toEqual([]);
  });
}

test('puffback: death to control <= 1.5 s with one key press', async ({ page }) => {
  const errors = watch(page);
  await page.goto(`/${SLUG}/?seed=3`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowLeft');
  await waitMode(page, 'play');
  await page.evaluate(() => (window as unknown as W).__pb!.kill());
  await waitMode(page, 'dead', 3000);
  const deadAt = Date.now();
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.armed, undefined, { timeout: 3000 });
  await page.keyboard.press('Space');
  await waitMode(page, 'play', 3000);
  const ms = Date.now() - deadAt;
  console.log(`[puffback] death -> control ${ms} ms`);
  expect(ms).toBeLessThanOrEqual(1500);
  expect((await state(page)).hearts).toBe(3);
  expect(errors).toEqual([]);
});

for (const [vw, vh] of [[720, 1280], [1280, 720]] as const) {
  test(`puffback: pause button (${vw}x${vh}) freezes the field; Resume and Esc work`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto(`/${SLUG}/?seed=5&god=1`);
    await waitMode(page, 'attract');
    await page.keyboard.press('ArrowUp');
    await waitMode(page, 'play');
    await page.waitForTimeout(500);
    const h = await hud(page);
    expect(h.pauseVisible).toBe(true);
    const lw = vw > vh ? 1280 : 720;
    const lh = vw > vh ? 720 : 1280;
    // Reachable: inside the top strip, at the right edge, 64 px target.
    expect(h.pauseXY.y).toBeLessThanOrEqual(h.strip);
    expect(h.pauseXY.x).toBeGreaterThan(lw - 80);
    const at = await canvasMap(page, lw, lh);
    const b = at(h.pauseXY.x, h.pauseXY.y);
    await page.mouse.click(b.x, b.y);
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.paused);
    expect((await hud(page)).panel).toBe(true);
    const t1 = (await state(page)).t;
    // Field input is ignored while paused.
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    expect((await state(page)).t).toBeCloseTo(t1, 5);
    // Resume (big button, centre of the panel).
    const r = at(lw / 2, lh / 2 - 90);
    await page.mouse.click(r.x, r.y);
    await page.waitForFunction(() => !(window as unknown as W).__pb!.state.paused);
    await page.waitForTimeout(200);
    expect((await state(page)).t).toBeGreaterThan(t1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.paused);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !(window as unknown as W).__pb!.state.paused);
    expect(errors).toEqual([]);
  });
}

test('puffback: rotating mid-run re-fits the camera without losing the run', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto(`/${SLUG}/?seed=8&god=1&autopilot=1`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowUp');
  await waitMode(page, 'play');
  await waitT(page, 3);
  const before = await state(page);
  expect(before.orientation).toBe('portrait');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.orientation === 'landscape', undefined, { timeout: 5000 });
  const after = await state(page);
  expect(after.mode).toBe('play');
  expect(after.t).toBeGreaterThan(before.t);
  expect(after.stats.kills).toBeGreaterThanOrEqual(before.stats.kills);
  expect(errors).toEqual([]);
});

test('puffback: rotating a paused run fills the viewport and reflows the first-run guide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/${SLUG}/?seed=8&god=1`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowUp');
  await waitMode(page, 'play');
  await expect.poll(async () => (await hud(page)).controls?.x).toBe(640);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).paused).toBe(true);

  await page.setViewportSize({ width: 720, height: 1280 });
  await expect.poll(async () => (await state(page)).orientation).toBe('portrait');
  const { backdrop, controls } = await hud(page);
  expect(backdrop).toEqual(Array.from({ length: 3 }, () => ({ width: 720, height: 1280 })));
  expect(controls).toMatchObject({ x: 360, y: 1280 * 0.24 });
  expect(controls!.left).toBeGreaterThanOrEqual(0);
  expect(controls!.right).toBeLessThanOrEqual(720);
});

test('puffback: restarting from pause resumes simulation in a fresh run', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto('/puffback/?layout=portrait&god=1');
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowRight');
  await waitMode(page, 'play');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).paused).toBe(true);
  const at = await canvasMap(page, 720, 1280);
  const restart = at(360, 662);
  await page.mouse.click(restart.x, restart.y);
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await waitT(page, 0.5, 5000);
});

const VIEWPORTS: Array<[number, number]> = [[1920, 1080], [800, 450], [720, 1280], [360, 640]];
for (const [vw, vh] of VIEWPORTS) {
  test(`puffback: G2 contact sheet ${vw}x${vh} (t03, t25 mini-swarm, boss entry/fight/kill, results)`, async ({ page, browser }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    mkdirSync(SHOTS, { recursive: true });
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto(`/${SLUG}/?seed=11&autopilot=1&god=1`);
    await waitMode(page, 'attract');
    await page.keyboard.press('ArrowRight');
    await waitMode(page, 'play');
    const shots: Array<{ label: string; png: Buffer }> = [];
    const snap = async (label: string) => {
      const png = await page.screenshot({ path: `${SHOTS}/${vw}x${vh}-${label}.png` });
      shots.push({ label, png });
    };
    await waitT(page, 3);
    await snap('t03');
    // The G2 mini-swarm (~0:24-0:34) closing in on a gently busy opening.
    await page.waitForFunction(() => (window as unknown as W).__pb!.events.some((e) => e.type === 'swarm'), undefined, { timeout: 60_000 });
    const ts = (await state(page)).t;
    await waitT(page, ts + 2.4);
    await snap('t25-miniswarm');
    // Boss entry: HP bar replaces the timer while it walks in (the horde keeps coming).
    await page.evaluate(() => (window as unknown as W).__pb!.boss());
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss !== null);
    await page.waitForTimeout(700);
    expect((await hud(page)).bossBar).toBe(true);
    expect((await hud(page)).timerVisible).toBe(false);
    await snap('boss-entry');
    // Boss fight: catch a claw slam in the air (red circle filling at Puffo's spot).
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.state === 'hop', undefined, { timeout: 30_000 });
    await page.waitForTimeout(450);
    await snap('boss-fight');
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.lid === true, undefined, { timeout: 5000 });
    await page.waitForTimeout(250);
    await snap('boss-lid');
    // Boss kill: one more hit finishes it (the bot bats its crates back).
    await page.evaluate(() => (window as unknown as W).__pb!.bossHp(0.01));
    await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.result === 'killed', undefined, { timeout: 60_000 });
    await page.waitForTimeout(300);
    await snap('boss-kill');
    await page.evaluate(() => (window as unknown as W).__pb!.kill());
    await waitMode(page, 'dead', 5000);
    await page.waitForFunction(() => (window as unknown as W).__pb!.hud.card, undefined, { timeout: 5000 });
    await page.waitForTimeout(900);
    await snap('results');
    const s = await state(page);
    expect(s.orientation).toBe(vw / vh >= 1.15 ? 'landscape' : 'portrait');
    expect(s.entities).toBeLessThanOrEqual(300);
    expect(s.enemies).toBeLessThanOrEqual(160);
    expect(s.particlesPeak).toBeLessThanOrEqual(250);
    expect(errors).toEqual([]);
    // Contact sheet: all shots in one image (spec §8).
    const sheet = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
    const cells = shots
      .map((x) => `<figure><img src="data:image/png;base64,${x.png.toString('base64')}"><figcaption>${vw}x${vh} ${x.label}</figcaption></figure>`)
      .join('');
    await sheet.setContent(
      `<html><body style="margin:0;background:#141a33;font:600 18px system-ui;color:#fff">` +
        `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px">${cells}</div>` +
        `<style>figure{margin:0}img{width:100%;display:block;border-radius:8px}figcaption{padding:4px 2px}</style></body></html>`,
    );
    await sheet.screenshot({ path: `${SHOTS}/${vw}x${vh}-sheet.png`, fullPage: true });
    await sheet.close();
  });
}

test('puffback: SFX ids fire on their events (R19: one id per event), incl. the G2 boss ids', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await page.goto(`/${SLUG}/?seed=4&autopilot=1&god=1`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowUp');
  await waitMode(page, 'play');
  await waitT(page, 30);
  await page.evaluate(() => (window as unknown as W).__pb!.boss());
  await page.waitForFunction(() => ((window as unknown as W).__pb!.state.sfx['boss-hit'] ?? 0) > 0, undefined, { timeout: 60_000 });
  await page.evaluate(() => (window as unknown as W).__pb!.bossHp(0.01));
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.result === 'killed', undefined, { timeout: 60_000 });
  const sfx = (await state(page)).sfx;
  console.log(`[puffback sfx] ${JSON.stringify(sfx)}`);
  for (const id of ['puff', 'bat-light', 'stick', 'kill-pop', 'wrecker-form', 'gem', 'bloom-up', 'boss-intro', 'boss-hit', 'boss-kill']) expect(sfx[id], id).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('puffback: Bulk (G2): HP bar replaces the timer, it throws crates, the bot beats it with them; the music swaps in the boss riff', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watch(page);
  await page.setViewportSize({ width: 720, height: 1280 });
  await page.goto(`/${SLUG}/?seed=7&autopilot=1&god=1`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowUp');
  await waitMode(page, 'play');
  await waitT(page, 4);
  expect((await hud(page)).timerVisible).toBe(true);
  await page.evaluate(() => (window as unknown as W).__pb!.boss());
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.state === 'circle', undefined, { timeout: 5000 });
  const h = await hud(page);
  expect(h.bossBar).toBe(true);
  expect(h.timerVisible).toBe(false);
  // the boss riff replaces the lead (on the next bar)
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.layers.boss === 1, undefined, { timeout: 8000 });
  expect((await state(page)).layers.lead ?? 0).toBe(0);
  // it throws crates from its position, and they land as ammo
  await page.waitForFunction(() => (window as unknown as W).__pb!.events.filter((e) => e.type === 'lob').length >= 2, undefined, { timeout: 15_000 });
  // the autopilot (good bot) beats it with its own throws
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.boss?.done === true, undefined, { timeout: 120_000 });
  const s = await state(page);
  console.log(`[puffback boss e2e] result ${s.boss!.result} at t=${s.t.toFixed(1)}`);
  expect(s.boss!.result).toBe('killed');
  expect((await evTypes(page))).toContain('bossKill');
  expect(errors).toEqual([]);
});

test('puffback: audio (G2): stems load (drums + bass first), Bloom layers change only on bar boundaries, B4 adds the bell', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await page.goto(`/${SLUG}/?seed=5&god=1`);
  await waitMode(page, 'attract');
  await page.keyboard.press('ArrowUp');
  await waitMode(page, 'play');
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.stems.length >= 7, undefined, { timeout: 30_000 });
  const st = await state(page);
  expect(st.stems.slice(0, 2).sort()).toEqual(['bass', 'drums']);
  await page.evaluate(() => (window as unknown as W).__pb!.bloom(4));
  await page.waitForFunction(() => (window as unknown as W).__pb!.state.layers.bell === 1, undefined, { timeout: 8000 });
  const log = (await state(page)).layerLog;
  // every layer change is scheduled at a bar start (120 BPM: 2 s bars)
  for (const l of log) expect(Math.abs(l.t / 2 - Math.round(l.t / 2))).toBeLessThan(1e-6);
  expect(log.some((l) => l.layers.includes('bell'))).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('puffback touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 640 } });
  test('relative drag moves Puffo and never LAUNCHes; a tap on the LAUNCH button (second thumb) throws the Wrecker', async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/${SLUG}/?seed=9&god=1`);
    await waitMode(page, 'attract');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Array<{ x: number; y: number; id?: number }>) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await page.touchscreen.tap(180, 560);
    await waitMode(page, 'play');
    await page.evaluate(() => (window as unknown as W).__pb!.wrecker());
    await page.waitForFunction(() => (window as unknown as W).__pb!.hud.launchVisible, undefined, { timeout: 5000 });
    const launches = async () => (await state(page)).stats.launches;
    const x0 = (await state(page)).player.x;
    // A slow 120 px drag to the right over ~300 ms: a re-grip/drag, not a tap.
    await touch('touchStart', [{ x: 100, y: 560 }]);
    for (let i = 1; i <= 12; i++) {
      await touch('touchMove', [{ x: 100 + i * 10, y: 560 }]);
      await page.waitForTimeout(25);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    const x1 = (await state(page)).player.x;
    // 120 css px = 240 logical px at this size, x drag gain 1.5 = 360 px, but capped at 900 px/s (~270 px in 0.3 s).
    expect(x1 - x0).toBeGreaterThan(150);
    expect(await launches()).toBe(0);
    // A drag thumb is down; a second thumb presses LAUNCH (bottom-right): it throws the Wrecker, the drag keeps working.
    const h = await hud(page);
    const box = (await page.locator('canvas').boundingBox())!;
    const bx = box.x + (h.launchXY.x / 720) * box.width;
    const by = box.y + (h.launchXY.y / 1280) * box.height;
    await touch('touchStart', [{ id: 1, x: 80, y: 400 }]);
    await touch('touchStart', [{ id: 1, x: 80, y: 400 }, { id: 2, x: bx, y: by }]);
    await touch('touchEnd', [{ id: 1, x: 80, y: 400 }]);
    for (let i = 1; i <= 6; i++) {
      await touch('touchMove', [{ id: 1, x: 80, y: 400 - i * 10 }]);
      await page.waitForTimeout(25);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    expect(await launches()).toBe(1);
    expect(errors).toEqual([]);
  });
});

const overlap = (a: PbBounds, b: PbBounds): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

for (const [locale, expected] of [
  ['en-US', ['Big Puff\n+15% puff reach', 'Sticky Ball\n+3 mass cap\n+1.5s orbit', 'Magnet Belly\n+30% gem reach']],
  ['zh-TW', ['大膨脹\n膨脹範圍 +15%', '黏黏球\n重量上限 +3\n環繞時間 +1.5 秒', '磁鐵肚\n吸寶石範圍 +30%']],
] as const) {
  test.describe(`PUFFBACK HUD in ${locale}`, () => {
    test.use({ locale });

    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      test(`upgrade bubble labels at ${viewport.width}×${viewport.height}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto('/puffback/?seed=5&god=1');
        await waitMode(page, 'attract');
        await page.keyboard.press('Enter');
        await waitMode(page, 'play');
        await page.evaluate(() => (window as unknown as W).__pb!.earnPod());
        await expect.poll(async () => (await hud(page)).podLabels.map(({ text }) => text)).toEqual(expect.arrayContaining([...expected]));
        await page.evaluate(() => (window as unknown as W).__pb!.ladderCallout(4));
        await expect.poll(async () => {
          const { podLabels, ladderBounds, controls, upgradeBubbleBounds } = await hud(page);
          return !!ladderBounds && !!controls && upgradeBubbleBounds.length === 3 && podLabels.length === 3
            && upgradeBubbleBounds.every((bubble) => !overlap(bubble, controls))
            && podLabels.every(({ bounds }, i) => !overlap(bounds, ladderBounds)
              && !overlap(bounds, controls)
              && podLabels.slice(0, i).every((other) => !overlap(bounds, other.bounds)));
        }, { intervals: [16, 32, 50] }).toBe(true);
        const { podLabels } = await hud(page);
        const portrait = viewport.height > viewport.width;
        const [width, height] = portrait ? [720, 1280] : [1280, 720];
        const canvas = (await page.locator('canvas').boundingBox())!;
        for (const { fontSize, bounds } of podLabels) {
          expect(fontSize * (canvas.width / width)).toBeGreaterThanOrEqual(16);
          expect(bounds.left).toBeGreaterThanOrEqual(0);
          expect(bounds.top).toBeGreaterThanOrEqual(0);
          expect(bounds.right).toBeLessThanOrEqual(width);
          expect(bounds.bottom).toBeLessThanOrEqual(height);
        }
      });
    }

    const [width, height] = locale === 'en-US' ? [390, 844] : [844, 390];
    test(`LAUNCH stays clear of Puffo and the instruction at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/puffback/?seed=5&god=1');
      await waitMode(page, 'attract');
      await page.keyboard.press('Enter');
      await waitMode(page, 'play');
      await page.evaluate(() => (window as unknown as W).__pb!.wrecker());
      await expect.poll(async () => (await hud(page)).launchVisible).toBe(true);
      await page.keyboard.press('Space');
      await expect.poll(async () => {
        const { controls, launchCallout, puffoBounds } = await hud(page);
        return !!controls && !!launchCallout && !overlap(controls, launchCallout) && !overlap(puffoBounds, launchCallout);
      }, { intervals: [16, 32, 50] }).toBe(true);
      expect((await state(page)).stats.launches).toBe(1);
    });
  });
}

test('puffback: landscape results leave the frozen HUD timer visible', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gk:puffback:featherProgress', JSON.stringify({ feathers: 20 })));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/puffback/?seed=5&god=1');
  await waitMode(page, 'attract');
  await page.keyboard.press('Enter');
  await waitMode(page, 'play');
  await waitT(page, 0.85, 3000);
  await page.evaluate(() => (window as unknown as W).__pb!.kill());
  await expect.poll(async () => (await hud(page)).resultEarnings).toBe('+1 Feather · 21 saved');
  expect((await hud(page)).resultProgress).toBe('Next skin ready to unlock');
  await waitT(page, 1.5, 5000);
  const result = await hud(page);
  expect(result.resultTime).toBe(result.timer);
  expect(result.cardTop).toBeGreaterThan(result.timerBottom);
});

test('puffback: tapping a dimmed skin button keeps the results card open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/puffback/?seed=5&god=1');
  await waitMode(page, 'attract');
  await page.keyboard.press('Enter');
  await waitMode(page, 'play');
  await waitT(page, 0.85, 3000);
  await page.evaluate(() => (window as unknown as W).__pb!.kill());
  await expect.poll(async () => (await hud(page)).resultEarnings).not.toBeNull();
  await waitT(page, 1.5, 5000);
  const at = (await hud(page)).equipXY!;
  const point = (await canvasMap(page, 720, 1280))(at.x, at.y);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(500);
  expect((await hud(page)).card).toBe(true);
  expect((await state(page)).mode).toBe('dead');
});

test('puffback: reload recovers an active run exactly once', async ({ page }) => {
  await page.goto('/puffback/?seed=5&god=1');
  await waitMode(page, 'attract');
  await page.keyboard.press('Enter');
  await waitMode(page, 'play');
  await page.reload();
  await waitMode(page, 'attract');
  await expect.poll(async () => (await hud(page)).feathers).toBe(1);
  await page.reload();
  await waitMode(page, 'attract');
  await expect.poll(async () => (await hud(page)).feathers).toBe(1);
});
