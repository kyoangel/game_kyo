// Chrono Blade 1.11.0 screenshot verification script.
// Captures all required shots under docs/specs/chrono-blade/1.11.0/shots/ and verifies boss stun hittability.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5291/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.11.0/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const browser = await chromium.launch();
const report = { shots: {}, bossStunCheck: null, errors: [] };

async function startPlay(opts = {}) {
  const {
    viewport = { width: 1280, height: 720 },
    isMobile = false,
    hasTouch = false,
    lang = 'en',
  } = opts;
  const ctx = await browser.newContext({ viewport, isMobile, hasTouch });
  await ctx.addInitScript(([l]) => {
    if (sessionStorage.getItem('i')) return;
    localStorage.clear();
    localStorage.setItem('gk:lang', l);
    sessionStorage.setItem('i', '1');
  }, [lang]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const b = await page.locator('canvas').boundingBox();
  if (hasTouch) {
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.49);
  } else {
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  }
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

async function moveToward(page, tx, ty, durationMs = 120) {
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

// 1. Tutorial EN & zh-TW
for (const [lang, file] of [['en', '07-tutorial-en.png'], ['zh-TW', '08-tutorial-zh-tw.png']]) {
  const { ctx, page } = await startPlay({ lang });
  await page.waitForTimeout(500);
  const hintVisible = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return Boolean(s.children.getByName('cb-guard-hint'));
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  report.shots[file] = { lang, hintVisible };
  await ctx.close();
}

// 2. Mobile portrait & landscape (touch emulation)
for (const [name, vp] of [
  ['05-mobile-portrait.png', { width: 390, height: 844 }],
  ['06-mobile-landscape.png', { width: 844, height: 390 }],
]) {
  const { ctx, page } = await startPlay({ viewport: vp, isMobile: true, hasTouch: true, lang: 'en' });
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const s = window.__gk.playScene;
    return {
      isMobile: s.isMobile,
      hasGuardBtn: Boolean(s.children.getByName('cb-guard-button')),
      width: s.scale.width,
      height: s.scale.height,
    };
  });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) });
  report.shots[name] = info;
  await ctx.close();
}

// 3. Combat shots: enemy wind-up, perfect-guard knockback, iai slash, low-HP warning, results EN
{
  const { ctx, page } = await startPlay({ lang: 'en' });
  await page.waitForTimeout(300);

  // Move toward nearest enemy until one enters telegraph wind-up
  let gotWindup = false;
  for (let i = 0; i < 120 && !gotWindup; i++) {
    const info = await page.evaluate(() => {
      const s = window.__gk.playScene;
      const live = (s.enemies || []).filter((e) => e.alive);
      const tel = live.find((e) => e.telegraphTimer > 0.08);
      if (tel) return { found: true, kind: tel.kind, telegraphTimer: tel.telegraphTimer };
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return { found: false, tx: near?.x ?? 1000, ty: near?.y ?? 800 };
    });
    if (info.found) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '01-enemy-windup.png') });
      report.shots['01-enemy-windup.png'] = info;
      gotWindup = true;
      break;
    }
    await moveToward(page, info.tx, info.ty, 90);
  }

  // Perfect-guard knockback: arm inside page postupdate to trigger exact perfect guard & pause briefly to capture
  let gotPG = false;
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__wantPG = true;
    window.__pgBefore = s.parryDebug.counts.perfectGuard;
    window.__pgCaptured = false;
    s.events.on('postupdate', () => {
      if (!window.__wantPG || window.__pgCaptured) return;
      const p = s.predictNextImpactMs();
      if (p !== null && p <= 110 && !s.parryDebug.guardHeld) {
        s.guardDown();
      }
      if (s.parryDebug.counts.perfectGuard > window.__pgBefore) {
        window.__pgCaptured = true;
        window.__wantPG = false;
      }
    });
  });
  for (let i = 0; i < 150 && !gotPG; i++) {
    const state = await page.evaluate(() => {
      const s = window.__gk.playScene;
      if (s.run.phase === 'blessing') return { blessing: true };
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return {
        captured: window.__pgCaptured,
        pg: s.parryDebug.counts.perfectGuard,
        stunnedEnemies: live.filter((e) => e.stunTimer > 0).length,
        tx: near?.x ?? 1000, ty: near?.y ?? 800,
      };
    });
    if (state.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
    if (state.captured) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '02-perfect-guard-knockback.png') });
      report.shots['02-perfect-guard-knockback.png'] = state;
      await page.evaluate(() => window.__gk.playScene.guardUp());
      gotPG = true;
      break;
    }
    await moveToward(page, state.tx, state.ty, 70);
  }

  // Iai invulnerable slash: hold guard when impact 180-450ms, release when <= 95ms, screenshot while iaiActive
  let gotIai = false;
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__wantIai = true;
    window.__iaiBefore = s.parryDebug.counts.iai;
    window.__iaiCaptured = false;
    s.events.on('postupdate', () => {
      if (!window.__wantIai || window.__iaiCaptured) return;
      const p = s.predictNextImpactMs();
      const now = s.worldTime * 1000;
      if (!s.parryDebug.guardHeld && p !== null && p >= 160 && p <= 480 && now - s.parryDebug.lastPressMs >= 460) {
        s.guardDown();
      } else if (s.parryDebug.guardHeld && p !== null && p <= 95) {
        s.guardUp();
      }
      if (s.parryDebug.counts.iai > window.__iaiBefore) {
        window.__iaiCaptured = true;
        window.__wantIai = false;
      }
    });
  });
  for (let i = 0; i < 180 && !gotIai; i++) {
    const state = await page.evaluate(() => {
      const s = window.__gk.playScene;
      if (s.run.phase === 'blessing') return { blessing: true };
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return {
        captured: window.__iaiCaptured,
        iai: s.parryDebug.counts.iai,
        iaiActive: s.parryDebug.iaiActive,
        tx: near?.x ?? 1000, ty: near?.y ?? 800,
      };
    });
    if (state.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
    if (state.captured) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '03-iai-slash.png') });
      report.shots['03-iai-slash.png'] = state;
      gotIai = true;
      break;
    }
    await moveToward(page, state.tx, state.ty, 55);
  }

  // Low-HP warning: walk into enemies without guarding until dangerVignette is visible
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    if (s.parryDebug.guardHeld) s.guardUp();
    // Set HP right into low-HP threshold if taking hits takes too long? Wait: let's take real hits first up to 12s!
  });
  let gotLowHp = false;
  for (let i = 0; i < 200 && !gotLowHp; i++) {
    const state = await page.evaluate(() => {
      const s = window.__gk.playScene;
      if (!window.__gk.activeScenes.includes('Play') || s.runEnded) return { ended: true };
      if (s.run.phase === 'blessing') return { blessing: true };
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return {
        danger: s.dangerVignette?.visible ?? false,
        hp: s.run.hp,
        maxHp: s.run.maxHp,
        tx: near?.x ?? 1000, ty: near?.y ?? 800,
      };
    });
    if (state.ended) break;
    if (state.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
    if (state.danger) {
      await page.screenshot({ path: path.join(SHOTS_DIR, '11-low-hp-warning.png') });
      report.shots['11-low-hp-warning.png'] = state;
      gotLowHp = true;
      break;
    }
    await moveToward(page, state.tx, state.ty, 80);
  }

  // Let run end for English results screen (stand next to enemies until HP == 0)
  for (let i = 0; i < 180; i++) {
    const state = await page.evaluate(() => {
      if (window.__gk.activeScenes.includes('GKGameOver')) return { over: true };
      const s = window.__gk.playScene;
      if (s.run.phase === 'blessing') return { blessing: true };
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.sort((a, b) => Math.hypot(a.x - s.heroX, a.y - s.heroY) - Math.hypot(b.x - s.heroX, b.y - s.heroY))[0];
      return { over: false, tx: near?.x ?? 1000, ty: near?.y ?? 800 };
    });
    if (state.over) break;
    if (state.blessing) { await page.keyboard.press('1'); await page.waitForTimeout(150); continue; }
    await moveToward(page, state.tx, state.ty, 90);
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-results-en.png') });
  report.shots['09-results-en.png'] = { captured: true };
  await ctx.close();
}

// 4. Boss stunned on the ground and hittable (+ zh-TW results on boss loss!)
{
  const { ctx, page } = await startPlay({ lang: 'zh-TW' });
  await page.waitForTimeout(300);
  // Open boss gate by reaching quota and walking to the north gate
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.stats.kills = s.gateQuota;
    s.run.hp = s.run.maxHp;
    s.heroX = 1000;
    s.heroY = 235;
  });
  await moveToward(page, 1000, 190, 350);
  // Handle bossPrep overlay
  for (let i = 0; i < 30; i++) {
    const phase = await page.evaluate(() => window.__gk.playScene.run.phase);
    if (phase === 'bossPrep') {
      await page.keyboard.press('Digit1');
      await page.waitForTimeout(250);
    } else if (phase === 'boss') {
      break;
    } else {
      await moveToward(page, 1000, 190, 150);
    }
  }

  // Wait for boss to leapUp (airborne) and perfect-guard the slam to ground-stun it!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__bossSawLeap = false;
    window.__bossGroundedStun = false;
    window.__bossHitVerified = false;
    window.__bossHpAtStun = null;
    window.__bossHpAfterHit = null;
    s.events.on('postupdate', () => {
      if (s.run.phase !== 'boss' || s.runEnded) return;
      if (s.bossAiState === 'leapUp') window.__bossSawLeap = true;
      if (!window.__bossGroundedStun) {
        const p = s.predictNextImpactMs();
        if (s.bossAiState === 'leapUp' && p !== null && p <= 110 && !s.parryDebug.guardHeld) {
          s.guardDown();
        }
        if (s.bossAiState === 'parryStunned') {
          window.__bossGroundedStun = true;
          window.__bossHpAtStun = s.bossState.hp;
          window.__bossStunPos = {
            bossX: s.bossX, bossY: s.bossY,
            spriteY: s.bossContainer?.y ?? s.bossBody?.y ?? null,
            aiState: s.bossAiState,
            sawLeap: window.__bossSawLeap,
          };
        }
      }
    });
  });

  let shotBoss = false;
  for (let i = 0; i < 300 && !shotBoss; i++) {
    const st = await page.evaluate(() => {
      const s = window.__gk.playScene;
      return {
        phase: s.run.phase,
        ai: s.bossAiState,
        stunned: window.__bossGroundedStun,
        stunPos: window.__bossStunPos ?? null,
        bx: s.bossX, by: s.bossY,
        slamX: s.bossSlamTarget?.x ?? s.bossX,
        slamY: s.bossSlamTarget?.y ?? s.bossY,
        hp: s.run.hp, maxHp: s.run.maxHp,
      };
    });
    if (st.phase !== 'boss') break;
    // Keep hero alive while waiting for leapUp
    if (st.hp < st.maxHp * 0.4) {
      await page.evaluate(() => { window.__gk.playScene.run.hp = window.__gk.playScene.run.maxHp; });
    }
    if (st.stunned) {
      // Screenshot the stunned boss on the ground!
      await page.screenshot({ path: path.join(SHOTS_DIR, '04-boss-stunned-ground.png') });
      // Now release guard and move right next to the stunned boss to actually hit it!
      await page.evaluate(() => { window.__gk.playScene.guardUp(); });
      for (let h = 0; h < 12; h++) {
        const cur = await page.evaluate(() => {
          const s = window.__gk.playScene;
          return { bx: s.bossX, by: s.bossY, bhp: s.bossState.hp, ai: s.bossAiState };
        });
        await moveToward(page, cur.bx - 55, cur.by + 20, 60);
        if (cur.bhp < (await page.evaluate(() => window.__bossHpAtStun))) {
          await page.evaluate((hp) => { window.__bossHpAfterHit = hp; window.__bossHitVerified = true; }, cur.bhp);
          break;
        }
      }
      const check = await page.evaluate(() => ({
        sawLeap: window.__bossSawLeap,
        stunPos: window.__bossStunPos,
        bossHpAtStun: window.__bossHpAtStun,
        bossHpAfterHit: window.__bossHpAfterHit,
        hitVerified: window.__bossHitVerified,
        damageDealtWhileStunned: window.__bossHpAfterHit != null ? window.__bossHpAtStun - window.__bossHpAfterHit : 0,
      }));
      report.bossStunCheck = check;
      report.shots['04-boss-stunned-ground.png'] = check;
      shotBoss = true;
      break;
    }
    // Stand in slam target during leapUp so we can perfect-guard the airborne slam!
    const tx = st.ai === 'leapUp' ? st.slamX : st.bx - 90;
    const ty = st.ai === 'leapUp' ? st.slamY : st.by + 80;
    await moveToward(page, tx, ty, 70);
  }

  // Trigger zh-TW results screen (defeat in boss arena so boss HP % is also shown!)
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
  await page.screenshot({ path: path.join(SHOTS_DIR, '10-results-zh-tw.png') });
  report.shots['10-results-zh-tw.png'] = { lang: 'zh-TW', captured: true };
  await ctx.close();
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
