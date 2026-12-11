import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..', '..');
const SERVE_DIR = join(ROOT, 'dist', 'portals', 'crazygames', 'chrono-blade');
const OUT_DIR = join(ROOT, 'dist', 'store', 'chrono-blade', 'qa');
mkdirSync(OUT_DIR, { recursive: true });

const PORT = 5196;
const URL = `http://localhost:${PORT}/`;

async function run() {
  const server = spawn(process.execPath, [join(ROOT, 'scripts', 'serve-static.ts'), SERVE_DIR, String(PORT)], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const browser = await chromium.launch();
  const errors = [];
  const notFound = [];

  try {
    for (let i = 0; i < 30; i++) {
      try {
        if ((await fetch(URL)).ok) break;
      } catch {
        /* wait */
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('response', (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });

    await page.goto(URL);
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: join(OUT_DIR, '01-title.png') });

    // Open Camp
    await page.mouse.click(640, 446);
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT_DIR, '04-camp.png') });

    // Click PLAY AGAIN top-right
    await page.mouse.click(1164, 43);
    await page.waitForTimeout(700);

    // Move north into Slimes & Dash-Cleave!
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(850);
    await page.keyboard.press('Space');
    await page.waitForTimeout(140);
    await page.screenshot({ path: join(OUT_DIR, '02-village-combat.png') });

    // Keep sprinting north straight into the Demon Gate -> Boss Sanctum!
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(500);
      await page.keyboard.press('Space');
    }
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(950);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(250);
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    await page.screenshot({ path: join(OUT_DIR, '03-boss-arena.png') });
    await page.keyboard.up('KeyW');
    await ctx.close();

    // Test CrazyGames default 907x510 desktop embed!
    const embedCtx = await browser.newContext({ viewport: { width: 907, height: 510 }, locale: 'en-US' });
    const embedPage = await embedCtx.newPage();
    await embedPage.goto(URL);
    await embedPage.waitForSelector('canvas', { timeout: 15000 });
    await embedPage.waitForTimeout(1200);
    await embedPage.mouse.click(453, 250); // Click PLAY
    await embedPage.waitForTimeout(700);
    await embedPage.screenshot({ path: join(OUT_DIR, '05-907x510-embed.png') });
    await embedCtx.close();

    console.log(JSON.stringify({ errors, notFound, outDir: OUT_DIR }, null, 2));
  } finally {
    await browser.close();
    server.kill();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
