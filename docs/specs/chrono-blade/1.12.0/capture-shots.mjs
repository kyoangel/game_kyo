// Chrono Blade 1.12.0 screenshot verification script.
// Captures all required shots under docs/specs/chrono-blade/1.12.0/shots/:
//  1. 01-timed-iai-360-crit.png — timed iai with critical effect & 360 slash, verifying enemy BEHIND is damaged by HP
//  2. 02-plain-hold-release.png — plain hold release (>= 200ms, no timed attack)
//  3. 03-tap-perfect-guard-1s-cd.png — tap perfect guard with 1 s cooldown on HUD
//  4. 04-3s-cooldown-desktop.png — 3 s cooldown on desktop HUD
//  5. 05-3s-cooldown-mobile.png — 3 s cooldown on mobile touch button
//  6. 06-boss-stunned-by-iai.png — boss stunned by timed iai (meter 0 -> 50 -> 100!)
//  7. 07-tutorial-en.png & 08-tutorial-zh-tw.png — EN and zh-TW tutorials
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5294/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.12.0/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const browser = await chromium.launch();
const out = { shots: {}, errors: [] };

async function startPlay(opts = {}) {
  const {
    viewport = { width: 1280, height: 720 },
    isMobile = false,
    hasTouch = false,
    lang = 'en',
    hideHints = false,
  } = opts;
  const ctx = await browser.newContext({ viewport, isMobile, hasTouch });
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
  if (hasTouch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.49);
  else await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

// 1 & 2. Tutorials EN & zh-TW
for (const [lang, file] of [['en', '07-tutorial-en.png'], ['zh-TW', '08-tutorial-zh-tw.png']]) {
  const { ctx, page } = await startPlay({ lang, hideHints: false });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  out.shots[file] = { lang, captured: true };
  await ctx.close();
}

// 3. Mobile 3s cooldown (landscape touch emulation)
{
  const { ctx, page } = await startPlay({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, lang: 'en', hideHints: true });
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__gk.playScene.guardDown());
  await page.waitForTimeout(260); // >= 200ms => hold
  await page.evaluate(() => window.__gk.playScene.guardUp());
  await page.waitForTimeout(180);
  const info = await page.evaluate(() => ({
    isMobile: window.__gk.playScene.isMobile,
    cdMs: Math.round(window.__gk.playScene.parryDebug?.dashCooldownMs ?? 0),
    cdType: window.__gk.playScene.parryDebug?.cooldownType ?? null,
  }));
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-3s-cooldown-mobile.png') });
  out.shots['05-3s-cooldown-mobile.png'] = info;
  await ctx.close();
}

// 4. Plain hold release + 3s desktop cooldown
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(250);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(100); await page.keyboard.up('KeyD');
  // Hold >= 200ms with no incoming attack, then release -> plain hold release + 3s cooldown
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    for (const e of live) { e.telegraphTimer = 0; e.lungeTimer = 0; }
    s.guardDown();
  });
  await page.waitForTimeout(260);
  await page.evaluate(() => window.__gk.playScene.guardUp());
  await page.waitForTimeout(30);
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-plain-hold-release.png') });
  out.shots['02-plain-hold-release.png'] = await page.evaluate(() => ({
    iai: window.__gk.playScene.parryDebug.counts.iai,
    cdMs: Math.round(window.__gk.playScene.parryDebug.dashCooldownMs),
    cdType: window.__gk.playScene.parryDebug.cooldownType,
  }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-3s-cooldown-desktop.png') });
  out.shots['04-3s-cooldown-desktop.png'] = await page.evaluate(() => ({
    cdMs: Math.round(window.__gk.playScene.parryDebug.dashCooldownMs),
    cdType: window.__gk.playScene.parryDebug.cooldownType,
  }));
  await ctx.close();
}

// 5. Tap perfect guard with 1s cooldown on HUD
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    const solo = live[0];
    for (let i = 1; i < live.length; i++) { live[i].x = s.heroX; live[i].y = s.heroY - 600; }
    solo.x = s.heroX + 85; solo.y = s.heroY; solo.maxHp = 500; solo.hp = 500;
    window.__solo = solo;
    window.__tapDownAt = -Infinity;
    window.__tapDone = false;
    s.events.on('postupdate', () => {
      if (s.runEnded || window.__tapDone) return;
      for (const e of s.enemies || []) if (e.alive && e !== window.__solo && Math.hypot(e.x - s.heroX, e.y - s.heroY) < 350) { e.x = s.heroX; e.y = s.heroY - 600; }
      const now = s.worldTime * 1000;
      const p = s.predictNextImpactMs();
      if (!s.parryDebug.guardHeld && s.parryDebug.dashCooldownMs === 0 && p !== null && p <= 110 && window.__tapDownAt < 0) {
        s.guardDown();
        window.__tapDownAt = now;
      } else if (s.parryDebug.guardHeld && window.__tapDownAt >= 0 && now >= window.__tapDownAt + 45) {
        s.guardUp(); // < 200ms => tap, starts 1s cooldown while perfect window stays open!
      }
      if (s.parryDebug.counts.perfectGuard >= 1 && s.parryDebug.dashCooldownMs > 0) {
        window.__tapDone = true;
      }
    });
  });
  await page.keyboard.down('KeyD'); await page.waitForTimeout(60); await page.keyboard.up('KeyD');
  for (let i = 0; i < 150; i++) {
    if (await page.evaluate(() => window.__tapDone)) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '03-tap-perfect-guard-1s-cd.png') });
      out.shots['03-tap-perfect-guard-1s-cd.png'] = await page.evaluate(() => ({
        pg: window.__gk.playScene.parryDebug.counts.perfectGuard,
        cdMs: Math.round(window.__gk.playScene.parryDebug.dashCooldownMs),
        cdType: window.__gk.playScene.parryDebug.cooldownType,
      }));
      break;
    }
    await page.waitForTimeout(35);
  }
  await ctx.close();
}

// 6. Timed iai with critical effect and 360 slash (verify enemy BEHIND is damaged by HP!)
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    const front = live[0], rear = live[1];
    for (let i = 2; i < live.length; i++) { live[i].x = s.heroX; live[i].y = s.heroY - 600; }
    front.x = s.heroX + 85; front.y = s.heroY; front.maxHp = 500; front.hp = 500;
    rear.x = s.heroX - 95; rear.y = s.heroY; rear.maxHp = 500; rear.hp = 500;
    rear.vx = 0; rear.vy = 0; rear.telegraphTimer = 0; rear.lungeTimer = 0;
    window.__f = front; window.__r = rear;
    window.__holdStart = -Infinity;
    window.__iaiDone = false;
    s.events.on('postupdate', () => {
      if (s.runEnded || window.__iaiDone) return;
      for (const e of s.enemies || []) if (e.alive && e !== window.__f && e !== window.__r && Math.hypot(e.x - s.heroX, e.y - s.heroY) < 350) { e.x = s.heroX; e.y = s.heroY - 600; }
      // Keep rear enemy right behind hero (-95 px left) so we verify 360° damage behind!
      window.__r.x = s.heroX - 95; window.__r.y = s.heroY; window.__r.telegraphTimer = 0;
      const now = s.worldTime * 1000;
      const p = s.predictNextImpactMs();
      if (!s.parryDebug.guardHeld && s.parryDebug.dashCooldownMs === 0 && p !== null && p >= 230 && p <= 600) {
        s.guardDown();
        window.__holdStart = now;
      } else if (s.parryDebug.guardHeld && now - window.__holdStart >= 210 && p !== null && p <= 95) {
        s.guardUp(); // timed iai while dashing right (KeyD) -> rear enemy at -95px MUST take damage!
      }
      if (s.parryDebug.counts.iai >= 1) window.__iaiDone = true;
    });
  });
  await page.keyboard.down('KeyD');
  for (let i = 0; i < 180; i++) {
    if (await page.evaluate(() => window.__iaiDone)) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '01-timed-iai-360-crit.png') });
      out.shots['01-timed-iai-360-crit.png'] = await page.evaluate(() => ({
        iai: window.__gk.playScene.parryDebug.counts.iai,
        iaiActive: window.__gk.playScene.parryDebug.iaiActive,
        frontBefore: 500, frontAfter: window.__f.hp,
        rearBefore: 500, rearAfter: window.__r.hp,
      }));
      break;
    }
    await page.waitForTimeout(30);
  }
  await page.keyboard.up('KeyD');
  await ctx.close();
}

// 7. Boss stunned by timed iai (0 -> 50 -> 100!)
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.stats.kills = s.gateQuota;
    s.heroX = 1000; s.heroY = 235;
  });
  for (let i = 0; i < 35; i++) {
    const ph = await page.evaluate(() => window.__gk.playScene.run.phase);
    if (ph === 'blessing') { await page.keyboard.press('1'); await page.waitForTimeout(180); }
    else if (ph === 'bossPrep') { await page.keyboard.press('Digit1'); await page.waitForTimeout(180); }
    else if (ph === 'boss') break;
    else { await page.keyboard.down('KeyW'); await page.waitForTimeout(140); await page.keyboard.up('KeyW'); }
  }
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__bHoldAt = -Infinity;
    window.__bStunnedByIai = false;
    window.__bTrace = [];
    const orig = s.stunBossFromParry;
    s.stunBossFromParry = function (perfect) {
      const bm = this.bossState?.parryStunMeter ?? 0;
      const bs = this.run.stats.bossStuns;
      const r = orig.call(this, perfect);
      const am = this.bossState?.parryStunMeter ?? 0;
      const as = this.run.stats.bossStuns;
      window.__bTrace.push({ perfect, before: bm, after: am, stunned: as > bs });
      if (!perfect && as > bs) window.__bStunnedByIai = true;
      return r;
    };
    s.events.on('postupdate', () => {
      if (s.runEnded || s.run.phase !== 'boss' || window.__bStunnedByIai) return;
      s.run.hp = s.run.maxHp;
      if (s.parryDebug.dashCooldownMs > 0) return;
      const now = s.worldTime * 1000;
      const p = s.predictNextImpactMs();
      if (!s.parryDebug.guardHeld && p !== null && p >= 220 && p <= 650) {
        s.guardDown();
        window.__bHoldAt = now;
      } else if (s.parryDebug.guardHeld && now - window.__bHoldAt >= 210 && p !== null && p <= 105) {
        s.guardUp();
      }
    });
  });
  for (let i = 0; i < 400; i++) {
    const st = await page.evaluate(() => {
      const s = window.__gk.playScene;
      return {
        stunned: window.__bStunnedByIai,
        ai: s.bossAiState,
        bx: s.bossX, by: s.bossY, x: s.heroX, y: s.heroY,
        slamX: s.bossSlamTarget?.x ?? s.bossX, slamY: s.bossSlamTarget?.y ?? s.bossY,
      };
    });
    if (st.stunned) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '06-boss-stunned-by-iai.png') });
      out.shots['06-boss-stunned-by-iai.png'] = await page.evaluate(() => ({
        stunnedByIai: window.__bStunnedByIai,
        iaiCount: window.__gk.playScene.parryDebug.counts.iai,
        pgCount: window.__gk.playScene.parryDebug.counts.perfectGuard,
        aiState: window.__gk.playScene.bossAiState,
        trace: window.__bTrace,
      }));
      break;
    }
    const tx = st.ai === 'leapUp' ? st.slamX : st.bx - 95;
    const ty = st.ai === 'leapUp' ? st.slamY : st.by + 85;
    const ks = [];
    if (tx - st.x > 14) ks.push('KeyD');
    if (tx - st.x < -14) ks.push('KeyA');
    if (ty - st.y > 14) ks.push('KeyS');
    if (ty - st.y < -14) ks.push('KeyW');
    for (const k of ks) await page.keyboard.down(k);
    await page.waitForTimeout(60);
    for (const k of ks) await page.keyboard.up(k);
  }
  await ctx.close();
}

console.log(JSON.stringify(out, null, 2));
await browser.close();
