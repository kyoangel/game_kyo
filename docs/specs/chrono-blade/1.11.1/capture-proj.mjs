import { chromium } from 'playwright';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5292/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.11.1/shots');

const browser = await chromium.launch();
const out = {};

async function startPlay() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('i')) return;
    localStorage.clear();
    localStorage.setItem('gk:lang', 'en');
    localStorage.setItem('gk:cb:guardHintRuns', '3');
    localStorage.setItem('gk:cb:counterHintRuns', '3');
    sessionStorage.setItem('i', '1');
  });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(400);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await page.waitForTimeout(250);
  // Start clock
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(120);
  await page.keyboard.up('KeyD');
  return { ctx, page };
}

// 1. Sharp 03-frontal-dash-cone.png (0ms wait after guardUp so the cone arc is brightly visible!)
{
  const { ctx, page } = await startPlay();
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    const front = live[0], rear = live[1];
    for (let i = 2; i < live.length; i++) { live[i].x = s.heroX; live[i].y = s.heroY - 500; }
    front.x = s.heroX + 110; front.y = s.heroY;
    front.vx = 0; front.vy = 0; front.telegraphTimer = 0; front.lungeTimer = 0;
    front.maxHp = 200; front.hp = 200;
    rear.x = s.heroX - 95; rear.y = s.heroY;
    rear.vx = 0; rear.vy = 0; rear.telegraphTimer = 0; rear.lungeTimer = 0;
    rear.maxHp = 200; rear.hp = 200;
    window.__f = front; window.__r = rear;
    s.guardDown();
  });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(30);
  await page.evaluate(() => {
    window.__gk.playScene.guardUp();
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-frontal-dash-cone.png') });
  await page.keyboard.up('KeyD');
  out.cone = await page.evaluate(() => ({
    frontAfter: window.__f.hp, rearAfter: window.__r.hp,
  }));
  await ctx.close();
}

// 2. 08-perfect-guard-deflect.png and 09-iai-pass-projectile.png
{
  const { ctx, page } = await startPlay();
  // Isolate one ranged goblin at (heroX + 195, heroY) and push all other enemies far away so it throws cleanly!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    let thrower = live.find((e) => e.ranged);
    if (!thrower) {
      thrower = live.find((e) => e.kind === 'goblin') || live[0];
      thrower.ranged = true;
    }
    for (const e of live) {
      if (e !== thrower) { e.x = s.heroX; e.y = s.heroY - 600; }
    }
    thrower.x = s.heroX + 195;
    thrower.y = s.heroY;
    thrower.maxHp = 500; thrower.hp = 500;
    thrower.telegraphTimer = 0; thrower.lungeTimer = 0; thrower.attackCooldown = 0;
    window.__thrower = thrower;

    window.__stage = 'deflect';
    window.__deflectReady = false;
    window.__iaiReady = false;
    s.events.on('postupdate', () => {
      if (s.runEnded) return;
      s.run.hp = s.run.maxHp;
      // Keep non-throwers away
      for (const e of s.enemies || []) {
        if (e.alive && e !== window.__thrower && Math.hypot(e.x - s.heroX, e.y - s.heroY) < 350) {
          e.x = s.heroX; e.y = s.heroY - 600;
        }
      }
      const projs = (s.minionProjectiles || []).filter((p) => !p.parried && !p.passedHero);
      if (window.__stage === 'deflect') {
        if (s.parryDebug.dashCooldownMs === 0 && !s.parryDebug.guardHeld) {
          const lead = s.predictNextImpactMs();
          if (projs.length > 0 && lead !== null && lead <= 90) s.guardDown();
        }
        if ((s.minionProjectiles || []).some((p) => p.parried)) {
          window.__deflectReady = true;
          window.__stage = 'waitDeflectShot';
        }
      } else if (window.__stage === 'iai') {
        if (s.parryDebug.dashCooldownMs === 0) {
          const lead = s.predictNextImpactMs();
          if (!s.parryDebug.guardHeld && projs.length > 0 && lead !== null && lead >= 150 && lead <= 420) {
            s.guardDown();
          } else if (s.parryDebug.guardHeld && projs.length > 0 && lead !== null && lead <= 85) {
            s.guardUp();
          }
        }
        if ((s.minionProjectiles || []).some((p) => p.passedHero) && s.parryDebug.iaiActive) {
          window.__iaiReady = true;
          window.__stage = 'done';
        }
      }
    });
  });

  for (let i = 0; i < 300; i++) {
    const st = await page.evaluate(() => ({
      stage: window.__stage,
      deflectReady: window.__deflectReady,
      iaiReady: window.__iaiReady,
      projs: (window.__gk.playScene.minionProjectiles || []).map((p) => ({ parried: p.parried, passed: p.passedHero })),
    }));
    if (st.deflectReady && st.stage === 'waitDeflectShot') {
      await page.screenshot({ path: path.join(SHOTS_DIR, '08-perfect-guard-deflect.png') });
      out.deflect = { captured: true, projs: st.projs };
      await page.evaluate(() => {
        window.__gk.playScene.guardUp();
        window.__stage = 'iai';
      });
    }
    if (st.iaiReady) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '09-iai-pass-projectile.png') });
      out.iaiPass = { captured: true, projs: st.projs };
      break;
    }
    await page.waitForTimeout(40);
  }
  await ctx.close();
}

console.log(JSON.stringify(out, null, 2));
await browser.close();
