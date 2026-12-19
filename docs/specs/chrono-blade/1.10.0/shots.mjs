// Chrono Blade 1.10.0 evidence shots. Usage: node shots.mjs <baseUrl> <outDir>. States are forced through scene hooks (not played), real parry code is exercised by the bot matrix.
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
const [url, out] = [process.argv[2], process.argv[3]];
const b = await chromium.launch();
async function open(vp, lang = 'en') {
  const ctx = await b.newContext({ viewport: vp });
  await ctx.addInitScript((l) => { if (!sessionStorage.getItem('i')) { localStorage.clear(); localStorage.setItem('gk:lang', l); sessionStorage.setItem('i', '1'); } }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.__errs = errs;
  await p.goto(url); await p.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 }); await p.waitForTimeout(800);
  const bb = await p.locator('canvas').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height * 0.49);
  await p.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await p.waitForTimeout(500); return p;
}
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
for (const [tag, vp, lang] of [['l1280', { width: 1280, height: 720 }, 'en'], ['l1280zh', { width: 1280, height: 720 }, 'zh-TW']]) {
  let p = await open(vp, lang);
  // 1. enemies inside the former safe zone (plaza)
  await p.evaluate(() => { const s = window.__gk.playScene; const es = s.enemies.filter((e) => e.alive).slice(0, 4); es.forEach((e, i) => { e.x = s.heroX + [-150, 170, -90, 110][i]; e.y = s.heroY + [60, -40, -120, 110][i]; }); });
  await p.waitForTimeout(700); await shot(p, `${tag}-plaza-enemies`);
  // 2. counter window open + enhanced combo
  await p.evaluate(() => { const s = window.__gk.playScene; s.counterWindowUntil = s.guardClockMs + 2000; const e = s.enemies.find((x) => x.alive); if (e) { e.x = s.heroX + 70; e.y = s.heroY; } });
  await p.waitForTimeout(120); await shot(p, `${tag}-counter-window`);
  await p.waitForTimeout(250); await shot(p, `${tag}-counter-combo`);
  await p.close(); p = await open(vp, lang);
  // 3. low HP (fresh page, no level-up draft in the way)
  await p.evaluate(() => { const s = window.__gk.playScene; s.run.hp = Math.round(s.run.maxHp * 0.18); });
  await p.waitForTimeout(600); await shot(p, `${tag}-lowhp`);
  await p.close();
  // 4. boss stun
  p = await open(vp, lang);
  await p.evaluate(() => { const s = window.__gk.playScene; s.enterBossArena(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const s = window.__gk.playScene; s.bossState.parryStunTimer = 1.0; s.bossAiState = 'parryStunned'; s.popFloatingText(s.scale.width / 2, 245, s.kit.t('perfectParryLabel'), '#ffd95a', 32, true, 1500); });
  await p.waitForTimeout(250); await shot(p, `${tag}-boss-stun`);
  console.log(tag, JSON.stringify(p.__errs)); await p.close();
}
await b.close();
