import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('i')) { localStorage.clear(); localStorage.setItem('gk:lang', 'en'); sessionStorage.setItem('i', '1'); } });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto('http://127.0.0.1:5289/'); await p.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle')); await p.waitForTimeout(800);
const bb = await p.locator('canvas').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height * 0.49);
await p.waitForFunction(() => window.__gk?.playScene?.ready); await p.waitForTimeout(500);
await p.evaluate(() => { const s = window.__gk.playScene; s.run.stats.parries = 6; s.run.stats.counterWindows = 6; s.run.stats.counterConsumed = 4; s.run.stats.perfectParries = 2; s.run.stats.bossStuns = 1; s.run.hp = 1; s.damageHero(50, 'hit'); });
await p.waitForTimeout(3500); await p.screenshot({ path: 'docs/specs/chrono-blade/1.10.0/shots/results-loss.png' }); console.log(JSON.stringify(errs)); await b.close();
