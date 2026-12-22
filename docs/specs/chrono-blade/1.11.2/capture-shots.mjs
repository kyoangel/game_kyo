// Chrono Blade 1.11.2 screenshot verification script.
// Captures EN/zh-TW tutorials and cooldown HUD right after releasing from a perfect guard.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5293/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.11.2/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const browser = await chromium.launch();
const out = { shots: {}, errors: [] };

async function startPlay(lang = 'en', hideHints = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([l, hh]) => {
    if (sessionStorage.getItem('i')) return;
    localStorage.clear();
    localStorage.setItem('gk:lang', l);
    if (hh) {
      localStorage.setItem('gk:cb:guardHintRuns', '3');
      localStorage.setItem('gk:cb:counterHintRuns', '3');
    }
    sessionStorage.setItem('i', '1');
  }, [lang, hideHints]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push('pageerror: ' + e));
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(450);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

// 1 & 2. Tutorials EN & zh-TW
for (const [lang, file] of [['en', '01-tutorial-en.png'], ['zh-TW', '02-tutorial-zh-tw.png']]) {
  const { ctx, page } = await startPlay(lang, false);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  out.shots[file] = { lang, captured: true };
  await ctx.close();
}

// 3. Cooldown HUD right after releasing from a perfect guard
{
  const { ctx, page } = await startPlay('en', true);
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__pgGot = false;
    window.__pgReleased = false;
    window.__pgCdMs = 0;
    s.events.on('postupdate', () => {
      if (s.runEnded || window.__pgReleased) return;
      if (!window.__pgGot) {
        const p = s.predictNextImpactMs();
        if (p !== null && p <= 110 && !s.parryDebug.guardHeld) s.guardDown();
        if (s.parryDebug.counts.perfectGuard >= 1) {
          window.__pgGot = true;
          // Release immediately from the perfect guard -> should start 3000ms cooldown!
          s.guardUp();
          window.__pgCdMs = Math.round(s.parryDebug.dashCooldownMs);
          window.__pgReleased = true;
        }
      }
    });
  });

  for (let i = 0; i < 160; i++) {
    const st = await page.evaluate(() => {
      const s = window.__gk.playScene;
      if (s.run.phase === 'blessing') return { blessing: true };
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return {
        released: window.__pgReleased,
        pg: s.parryDebug.counts.perfectGuard,
        cdMsAtRelease: window.__pgCdMs,
        cdMsNow: Math.round(s.parryDebug.dashCooldownMs),
        tx: near?.x ?? 1000, ty: near?.y ?? 800, x: s.heroX, y: s.heroY,
      };
    });
    if (st.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
    if (st.released) {
      await page.waitForTimeout(60);
      await page.screenshot({ path: path.join(SHOTS_DIR, '03-cooldown-after-perfect-guard.png') });
      out.shots['03-cooldown-after-perfect-guard.png'] = {
        perfectGuards: st.pg,
        cdMsAtRelease: st.cdMsAtRelease,
        cdMsNow: st.cdMsNow,
      };
      break;
    }
    const ks = [];
    if (st.tx - st.x > 14) ks.push('KeyD');
    if (st.tx - st.x < -14) ks.push('KeyA');
    if (st.ty - st.y > 14) ks.push('KeyS');
    if (st.ty - st.y < -14) ks.push('KeyW');
    for (const k of ks) await page.keyboard.down(k);
    await page.waitForTimeout(60);
    for (const k of ks) await page.keyboard.up(k);
  }
  await ctx.close();
}

console.log(JSON.stringify(out, null, 2));
await browser.close();
