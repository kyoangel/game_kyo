// Chrono Blade 1.11.1 screenshot verification script.
// Captures all required shots under docs/specs/chrono-blade/1.11.1/shots/ and verifies frontal cone rear-enemy unharmed.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5292/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.11.1/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const browser = await chromium.launch();
const report = { shots: {}, coneCheck: null, errors: [] };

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
  page.on('pageerror', (e) => report.errors.push('pageerror: ' + e));
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(450);
  const b = await page.locator('canvas').boundingBox();
  if (hasTouch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.49);
  else await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

async function moveToward(page, tx, ty, durationMs = 90) {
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

// 1. Tutorials EN & zh-TW
for (const [lang, file] of [['en', '10-tutorial-en.png'], ['zh-TW', '11-tutorial-zh-tw.png']]) {
  const { ctx, page } = await startPlay({ lang });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  report.shots[file] = { lang, captured: true };
  await ctx.close();
}

// 2. Mobile button cooldown (landscape touch emulation)
{
  const { ctx, page } = await startPlay({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, lang: 'en', hideHints: true });
  await page.waitForTimeout(300);
  // Press & release guard to trigger a dash and start the 3s cooldown
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.guardDown();
  });
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.guardUp();
  });
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return {
      isMobile: s.isMobile,
      dashCooldownMs: Math.round(s.parryDebug?.dashCooldownMs ?? 0),
      hasGuardBtn: Boolean(s.children.getByName('cb-guard-button')),
    };
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-cooldown-mobile-btn.png') });
  report.shots['05-cooldown-mobile-btn.png'] = info;
  await ctx.close();
}

// 3. Desktop: idle no ring, guard ring, frontal dash cone (with rear enemy unharmed), desktop HUD cooldown
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(350);

  // Move slightly to dismiss start prompt so idle hero is clean
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(160);
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(120);

  // 01-idle-no-ring.png
  const idleInfo = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return { guardHeld: s.parryDebug?.guardHeld, ringVisible: s.guardRing?.visible ?? null };
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-idle-no-ring.png') });
  report.shots['01-idle-no-ring.png'] = idleInfo;

  // 02-guard-ring.png
  await page.evaluate(() => window.__gk.playScene.guardDown());
  await page.waitForTimeout(120);
  const guardInfo = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return { guardHeld: s.parryDebug?.guardHeld, ringVisible: s.guardRing?.visible ?? null };
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-guard-ring.png') });
  report.shots['02-guard-ring.png'] = guardInfo;

  // 03-frontal-dash-cone.png: position one enemy in front (+110 px right) and one behind (-95 px left), dash right!
  const coneSetup = await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    if (live.length < 2) return null;
    const front = live[0], rear = live[1];
    // Push other enemies out of the way so they don't interfere
    for (let i = 2; i < live.length; i++) {
      live[i].x = s.heroX;
      live[i].y = s.heroY - 450;
    }
    front.x = s.heroX + 105; front.y = s.heroY;
    front.vx = 0; front.vy = 0; front.telegraphTimer = 0; front.lungeTimer = 0;
    rear.x = s.heroX - 95; rear.y = s.heroY;
    rear.vx = 0; rear.vy = 0; rear.telegraphTimer = 0; rear.lungeTimer = 0;
    // Set high HP so front survives to show HP delta cleanly
    front.maxHp = Math.max(front.maxHp, 200); front.hp = front.maxHp;
    rear.maxHp = Math.max(rear.maxHp, 200); rear.hp = rear.maxHp;
    window.__coneFront = front;
    window.__coneRear = rear;
    return { frontBefore: front.hp, rearBefore: rear.hp };
  });
  // Hold D (aim right) and release guard to trigger frontal dash slash right!
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(50);
  await page.evaluate(() => window.__gk.playScene.guardUp());
  await page.waitForTimeout(45);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-frontal-dash-cone.png') });
  await page.keyboard.up('KeyD');
  const coneAfter = await page.evaluate(() => ({
    frontAfter: window.__coneFront?.hp ?? null,
    rearAfter: window.__coneRear?.hp ?? null,
    frontAlive: window.__coneFront?.alive ?? null,
    rearAlive: window.__coneRear?.alive ?? null,
  }));
  report.coneCheck = { ...coneSetup, ...coneAfter, halfAngleDeg: 55, totalAngleDeg: 110, rangePx: 200 };
  report.shots['03-frontal-dash-cone.png'] = report.coneCheck;

  // 04-cooldown-hud-desktop.png (immediately after dash, while dashCooldownMs > 0; also press guardDown to show refused feedback!)
  await page.waitForTimeout(180);
  await page.evaluate(() => window.__gk.playScene.guardDown());
  await page.waitForTimeout(80);
  const cdDesktop = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return { dashCooldownMs: Math.round(s.parryDebug?.dashCooldownMs ?? 0), guardHeld: s.parryDebug?.guardHeld };
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-cooldown-hud-desktop.png') });
  report.shots['04-cooldown-hud-desktop.png'] = cdDesktop;
  await page.evaluate(() => window.__gk.playScene.guardUp());
  await ctx.close();
}

// 4. Goblin throw wind-up, projectile in flight, perfect-guard deflect, iai passing through projectile
{
  const { ctx, page } = await startPlay({ lang: 'en', hideHints: true });
  await page.waitForTimeout(300);

  let gotWindup = false, gotFlight = false, gotDeflect = false, gotIaiPass = false;

  // Helper to keep hero alive and near a ranged goblin
  for (let i = 0; i < 400 && (!gotWindup || !gotFlight || !gotDeflect || !gotIaiPass); i++) {
    const st = await page.evaluate(([w, f, d, ip]) => {
      const s = window.__gk.playScene;
      if (s.run.phase === 'blessing') return { blessing: true };
      s.run.hp = s.run.maxHp; // keep hero alive during shot capture
      const live = (s.enemies || []).filter((e) => e.alive);
      const ranged = live.filter((e) => e.ranged);
      const projs = s.minionProjectiles || [];

      const winding = ranged.find((e) => e.telegraphTimer > 0.12);
      const flying = projs.find((p) => !p.parried && !p.passedHero);
      const deflected = projs.find((p) => p.parried);
      const passed = projs.find((p) => p.passedHero);

      // Keep ranged goblins at ~190px so they throw!
      const target = ranged[0] ?? live[0];
      let tx = s.heroX, ty = s.heroY;
      if (target) {
        const dist = Math.hypot(target.x - s.heroX, target.y - s.heroY);
        if (target.ranged) {
          if (dist > 220) { tx = target.x; ty = target.y; }
          else if (dist < 130) { tx = s.heroX + (s.heroX - target.x); ty = s.heroY + (s.heroY - target.y); }
        } else {
          tx = target.x; ty = target.y;
        }
      }
      return {
        hasWinding: Boolean(winding),
        hasFlying: Boolean(flying),
        hasDeflected: Boolean(deflected),
        hasPassed: Boolean(passed),
        iaiActive: s.parryDebug?.iaiActive ?? false,
        cdMs: s.parryDebug?.dashCooldownMs ?? 0,
        rangedCount: ranged.length,
        projCount: projs.length,
        tx, ty,
      };
    }, [gotWindup, gotFlight, gotDeflect, gotIaiPass]);

    if (st.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }

    if (!gotWindup && st.hasWinding) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '06-goblin-throw-windup.png') });
      report.shots['06-goblin-throw-windup.png'] = { captured: true, rangedCount: st.rangedCount };
      gotWindup = true;
    }

    if (gotWindup && !gotFlight && st.hasFlying) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '07-projectile-in-flight.png') });
      report.shots['07-projectile-in-flight.png'] = { captured: true, projCount: st.projCount };
      gotFlight = true;
      // Arm postupdate hook for perfect-guard deflect!
      await page.evaluate(() => {
        const s = window.__gk.playScene;
        window.__armDeflect = true;
        window.__deflectedShot = false;
        s.events.on('postupdate', () => {
          if (!window.__armDeflect) return;
          if (s.parryDebug.dashCooldownMs > 0) return;
          const projs = (s.minionProjectiles || []).filter((p) => !p.parried && !p.passedHero);
          if (projs.some((p) => Math.hypot(p.x - s.heroX, p.y - s.heroY) <= 58) && !s.parryDebug.guardHeld) {
            s.guardDown();
          }
          if ((s.minionProjectiles || []).some((p) => p.parried)) {
            window.__deflectedShot = true;
            window.__armDeflect = false;
          }
        });
      });
    }

    if (gotFlight && !gotDeflect) {
      const done = await page.evaluate(() => Boolean(window.__deflectedShot));
      if (done) {
        await page.screenshot({ path: path.join(SHOTS_DIR, '08-perfect-guard-deflect.png') });
        report.shots['08-perfect-guard-deflect.png'] = { captured: true, parried: true };
        gotDeflect = true;
        // Release guard and arm iai pass-through hook once cooldown finishes!
        await page.evaluate(() => {
          const s = window.__gk.playScene;
          s.guardUp();
          window.__armIaiProj = true;
          window.__iaiProjDone = false;
          s.events.on('postupdate', () => {
            if (!window.__armIaiProj) return;
            if (s.parryDebug.dashCooldownMs > 0) return;
            const projs = (s.minionProjectiles || []).filter((p) => !p.parried && !p.passedHero);
            const near = projs.find((p) => Math.hypot(p.x - s.heroX, p.y - s.heroY) <= 130);
            const veryNear = projs.find((p) => Math.hypot(p.x - s.heroX, p.y - s.heroY) <= 55);
            if (!s.parryDebug.guardHeld && near && !veryNear) {
              s.guardDown();
            } else if (s.parryDebug.guardHeld && veryNear) {
              s.guardUp();
            }
            if ((s.minionProjectiles || []).some((p) => p.passedHero) && s.parryDebug.iaiActive) {
              window.__iaiProjDone = true;
              window.__armIaiProj = false;
            }
          });
        });
      }
    }

    if (gotDeflect && !gotIaiPass) {
      const done = await page.evaluate(() => Boolean(window.__iaiProjDone));
      if (done) {
        await page.screenshot({ path: path.join(SHOTS_DIR, '09-iai-pass-projectile.png') });
        report.shots['09-iai-pass-projectile.png'] = { captured: true, iaiPassed: true };
        gotIaiPass = true;
        break;
      }
    }

    await moveToward(page, st.tx, st.ty, 75);
  }
  await ctx.close();
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
