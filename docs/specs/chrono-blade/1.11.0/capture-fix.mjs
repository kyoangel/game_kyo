import { chromium } from 'playwright';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5291/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.11.0/shots');

const browser = await chromium.launch();
const out = {};

async function startPlay(lang = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([l]) => {
    if (sessionStorage.getItem('i')) return;
    localStorage.clear();
    localStorage.setItem('gk:lang', l);
    // Mark hints as seen so tutorial text doesn't obscure the perfect-guard capture
    localStorage.setItem('gk:cb:guardHintRuns', '3');
    localStorage.setItem('gk:cb:counterHintRuns', '3');
    sessionStorage.setItem('i', '1');
  }, [lang]);
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(450);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

async function moveToward(page, tx, ty, durationMs = 80) {
  const pos = await page.evaluate(() => ({ x: window.__gk.playScene.heroX, y: window.__gk.playScene.heroY }));
  const keys = [];
  if (tx - pos.x > 14) keys.push('KeyD');
  if (tx - pos.x < -14) keys.push('KeyA');
  if (ty - pos.y > 14) keys.push('KeyS');
  if (ty - pos.y < -14) keys.push('KeyW');
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(durationMs);
  for (const k of keys) await page.keyboard.up(k);
}

const { ctx, page } = await startPlay('en');
await page.waitForTimeout(250);

// 1. Clean 02-perfect-guard-knockback.png
await page.evaluate(() => {
  const s = window.__gk.playScene;
  window.__wantPG = true;
  window.__pgBefore = s.parryDebug.counts.perfectGuard;
  window.__pgDone = false;
  s.events.on('postupdate', () => {
    if (!window.__wantPG || window.__pgDone) return;
    const p = s.predictNextImpactMs();
    if (p !== null && p <= 110 && !s.parryDebug.guardHeld) s.guardDown();
    if (s.parryDebug.counts.perfectGuard > window.__pgBefore) {
      window.__pgDone = true;
      window.__wantPG = false;
    }
  });
});

for (let i = 0; i < 150; i++) {
  const st = await page.evaluate(() => {
    const s = window.__gk.playScene;
    if (s.run.phase === 'blessing') return { blessing: true };
    const live = (s.enemies || []).filter((e) => e.alive);
    const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
    return { done: window.__pgDone, pg: s.parryDebug.counts.perfectGuard, stunned: live.filter((e) => e.stunTimer > 0).length, tx: near?.x ?? 1000, ty: near?.y ?? 800 };
  });
  if (st.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
  if (st.done) {
    await page.screenshot({ path: path.join(SHOTS_DIR, '02-perfect-guard-knockback.png') });
    out['02-perfect-guard-knockback.png'] = st;
    await page.evaluate(() => window.__gk.playScene.guardUp());
    break;
  }
  await moveToward(page, st.tx, st.ty, 65);
}

// 2. 11-low-hp-warning.png
await page.evaluate(() => {
  const s = window.__gk.playScene;
  s.run.hp = Math.max(1, Math.round(s.run.maxHp * 0.18));
});
await page.waitForTimeout(350);
const lowInfo = await page.evaluate(() => {
  const s = window.__gk.playScene;
  return { hp: s.run.hp, maxHp: s.run.maxHp, dangerVisible: s.dangerVignette?.visible ?? false, alpha: s.dangerVignette?.alpha ?? null };
});
await page.screenshot({ path: path.join(SHOTS_DIR, '11-low-hp-warning.png') });
out['11-low-hp-warning.png'] = lowInfo;

// 3. 09-results-en.png (enter boss and take a lethal hit so boss HP % and perfect-guard counts show in EN)
await page.evaluate(() => {
  const s = window.__gk.playScene;
  s.run.stats.kills = s.gateQuota;
  s.run.stats.iais = 1; // let's actually trigger a real defeat in boss arena
  s.run.hp = 1;
  s.heroX = 1000;
  s.heroY = 235;
});
await moveToward(page, 1000, 190, 300);
for (let i = 0; i < 30; i++) {
  const phase = await page.evaluate(() => window.__gk.playScene.run.phase);
  if (phase === 'bossPrep') { await page.keyboard.press('Digit1'); await page.waitForTimeout(200); }
  else if (phase === 'boss') break;
  else await moveToward(page, 1000, 190, 150);
}
await page.evaluate(() => {
  const s = window.__gk.playScene;
  if (s.parryDebug.guardHeld) s.guardUp();
  s.run.hp = 1;
});
for (let i = 0; i < 120; i++) {
  const over = await page.evaluate(() => window.__gk.activeScenes.includes('GKGameOver'));
  if (over) break;
  const bp = await page.evaluate(() => ({ x: window.__gk.playScene.bossX, y: window.__gk.playScene.bossY }));
  await moveToward(page, bp.x, bp.y, 100);
}
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(SHOTS_DIR, '09-results-en.png') });
out['09-results-en.png'] = { captured: true };

console.log(JSON.stringify(out, null, 2));
await ctx.close();
await browser.close();
