// Chrono Blade 1.6.0 checks 2, 3 and 5 (boss clock, gate prep overlay, saves, screenshots). Usage: BOT_URL=http://127.0.0.1:5289/ node check.mjs
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
const URL = process.env.BOT_URL || 'http://127.0.0.1:5289/';
const OUT = '/Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-blade/overnight/playtest/c160';
mkdirSync(OUT, { recursive: true });
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const errors = [];
const out = {};
const browser = await chromium.launch();
const r2 = (n) => Math.round(n * 100) / 100;

async function open({ lang = 'en', touch = false, seed = '' } = {}) {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([lang, seed, key]) => { if (sessionStorage.getItem('i')) return; localStorage.clear(); localStorage.setItem('gk:lang', lang); if (seed) localStorage.setItem(key, seed); sessionStorage.setItem('i', '1'); }, [lang, seed, KEY]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const b = await page.locator('canvas').boundingBox();
  if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.49); else await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  return page;
}
const S = (page, fn, arg) => page.evaluate(fn, arg);
const phase = (page) => S(page, () => window.__gk.playScene.run.phase);
async function waitPhase(page, ph, ms = 5000) { await page.waitForFunction((ph) => window.__gk.playScene.run.phase === ph, ph, { timeout: ms }); }
async function gameWait(page, sec) { const t0 = await S(page, () => window.__gk.playScene.worldTime); await page.waitForFunction(([t0, s]) => window.__gk.playScene.worldTime >= t0 + s, [t0, sec], { timeout: 60000 }); }
async function toGate(page, left) {
  await page.keyboard.press('KeyW'); // first input
  await S(page, (left) => { const s = window.__gk.playScene; s.run.stats.kills = s.gateQuota; s.run.timeLeft = left; s.heroX = 1000; s.heroY = 210; }, left);
  await waitPhase(page, 'bossPrep');
}
const overlay = (page) => S(page, () => {
  const s = window.__gk.playScene;
  return { texts: s.blessingOverlay.filter((o) => o.type === 'Text').map((o) => o.text), zones: s.blessingOverlay.filter((o) => o.type === 'Zone').map((z) => ({ x: z.x, y: z.y, w: z.width, h: z.height })) };
});
async function noticeNow(page) { return S(page, () => window.__gk.playScene.children.list.filter((o) => o.type === 'Text' && /Boss time|魔王時間/.test(o.text)).map((o) => ({ text: o.text, alpha: Math.round(o.alpha * 100) / 100, fontSize: o.style.fontSize }))); }
const hud = (page) => S(page, () => ({ timer: window.__gk.playScene.timerText.text, t: window.__gk.playScene.run.timeLeft }));

// ---------- 2. Boss clock ----------
out.bossClock = [];
for (const [lang, left] of [['en', 5.3], ['en', 20], ['zh-TW', 20.7], ['en', 45], ['zh-TW', 45]]) {
  const page = await open({ lang });
  await toGate(page, left);
  const before = await S(page, () => window.__gk.playScene.run.timeLeft);
  await page.keyboard.press('Digit1');
  await waitPhase(page, 'boss');
  const t = await S(page, () => window.__gk.playScene.run.timeLeft);
  await page.waitForTimeout(500);
  const n = await noticeNow(page); const h = await hud(page);
  if (left === 20 || (lang === 'zh-TW' && left === 20.7)) await page.screenshot({ path: `${OUT}/boss-entry-notice-${lang}.png` });
  await gameWait(page, 2.5); const n25 = await noticeNow(page);
  await gameWait(page, 1.2); const n37 = await noticeNow(page);
  out.bossClock.push({ lang, leftAtGate: r2(before), timeOnEntry: r2(t), notice: n.map((x) => x.text), noticeAlpha_0_5s: n[0]?.alpha, fontSize: n[0]?.fontSize, alpha_3s: n25[0]?.alpha ?? 'gone', alpha_4_2s: n37[0]?.alpha ?? 'gone', hud: h.timer });
  if (left === 20) {
    // parry +2 above 45 and near the 90 cap: a reflected fireball touching the boss
    const parry = [];
    for (const start of [60, 89.5]) {
      const res = await S(page, async (start) => {
        const s = window.__gk.playScene; s.invulnTimer = 99; s.run.timeLeft = start;
        const sprite = s.add.image(s.bossX, s.bossY, 'cb-fireball-parried');
        s.bossProjectiles.push({ x: s.bossX + 20, y: s.bossY, vx: 0, vy: 0, parried: true, dmg: 1, sprite });
        const t0 = s.worldTime; await new Promise((ok) => { const f = () => (s.worldTime > t0 + 0.05 ? ok() : requestAnimationFrame(f)); f(); });
        return { start, after: Math.round(s.run.timeLeft * 100) / 100, elapsed: Math.round((s.worldTime - t0) * 100) / 100 };
      }, start);
      parry.push(res);
    }
    out.bossClock[out.bossClock.length - 1].parry = parry;
    await page.screenshot({ path: `${OUT}/boss-hud-after-parry-${lang}.png` });
  }
  await page.context().close();
}

// ---------- 3. Prep overlay ----------
out.prep = {};
for (const [lang, touch] of [['en', false], ['zh-TW', false], ['zh-TW', true], ['en', true]]) {
  const tag = `${lang}${touch ? '-mobile' : ''}`;
  const page = await open({ lang, touch });
  await toGate(page, 20);
  await page.waitForTimeout(300);
  const o = await overlay(page);
  await page.screenshot({ path: `${OUT}/prep-${tag}.png` });
  const t0 = await S(page, () => ({ t: window.__gk.playScene.run.timeLeft, wt: window.__gk.playScene.worldTime }));
  await page.waitForTimeout(1200);
  const t1 = await S(page, () => ({ t: window.__gk.playScene.run.timeLeft, wt: window.__gk.playScene.worldTime }));
  const rec = { texts: o.texts, cards: o.zones.length, latin: lang === 'zh-TW' ? o.texts.join(' ').match(/[A-Za-z]+/g) : undefined, clockPaused: t0.t === t1.t && t0.wt === t1.wt, t0, t1 };
  // Esc / P while open must not open pause or break the draft
  await page.keyboard.press('Escape'); await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
  rec.afterEsc = await S(page, () => ({ phase: window.__gk.playScene.run.phase, paused: window.__gk.playScene.pausedByUser, zones: window.__gk.playScene.blessingOverlay.filter((o) => o.type === 'Zone').length }));
  // pick card 3 by click / tap at the card center
  const b = await page.locator('canvas').boundingBox();
  const z = o.zones[2]; const gw = await S(page, () => [window.__gk.playScene.scale.width, window.__gk.playScene.scale.height]);
  const px = b.x + z.x * b.width / gw[0], py = b.y + z.y * b.height / gw[1];
  if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py);
  await page.waitForTimeout(300);
  rec.afterPick = await S(page, () => ({ phase: window.__gk.playScene.run.phase, prep: window.__gk.playScene.run.bossPrep, t: Math.round(window.__gk.playScene.run.timeLeft * 10) / 10 }));
  out.prep[tag] = rec;
  if (lang === 'zh-TW' && !touch) { await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/boss-entry-timeshield-zh.png` }); }
  await page.context().close();
}

// keys 1/2/3 and mashing
out.keys = {};
for (const [k, want] of [['Digit1', 'parryFocus'], ['Digit2', 'swiftStep'], ['Digit3', 'timeShield']]) {
  const page = await open(); await toGate(page, 20); await page.keyboard.press(k); await page.waitForTimeout(250);
  out.keys[k] = await S(page, () => ({ phase: window.__gk.playScene.run.phase, prep: window.__gk.playScene.run.bossPrep }));
  out.keys[k].ok = out.keys[k].prep === want && out.keys[k].phase === 'boss';
  await page.context().close();
}
{
  const page = await open(); await toGate(page, 20);
  const ranks0 = await S(page, () => JSON.stringify(window.__gk.playScene.run.blessings));
  await page.keyboard.down('Digit2'); await page.keyboard.down('Digit3'); await page.keyboard.down('Digit1'); await page.keyboard.up('Digit2'); await page.keyboard.up('Digit3'); await page.keyboard.up('Digit1');
  for (const k of ['Digit3', 'Digit1', 'Digit2', 'Space', 'Escape', 'Digit3']) await page.keyboard.press(k);
  await page.waitForTimeout(400);
  out.mash = await S(page, () => ({ phase: window.__gk.playScene.run.phase, prep: window.__gk.playScene.run.bossPrep, blessings: JSON.stringify(window.__gk.playScene.run.blessings), overlay: window.__gk.playScene.blessingOverlay.length, paused: window.__gk.playScene.pausedByUser, t: window.__gk.playScene.run.timeLeft }));
  out.mash.blessingsUnchanged = out.mash.blessings === ranks0;
  await page.context().close();
}
// pending level-up draft at the gate: blessing first, then prep
{
  const page = await open(); await page.keyboard.press('KeyW');
  await S(page, () => { const s = window.__gk.playScene; s.run.stats.kills = s.gateQuota; s.pendingBlessingPicks = 1; s.openBlessingDraft(); s.heroX = 1000; s.heroY = 210; });
  await page.waitForTimeout(200); const p1 = await phase(page);
  await page.keyboard.press('Digit1'); await page.waitForTimeout(400); const p2 = await phase(page);
  await page.keyboard.press('Digit1'); await page.waitForTimeout(300); const p3 = await phase(page);
  out.blessingThenPrep = [p1, p2, p3];
  await page.context().close();
}

// effects
async function speed(page, sec = 0.4) {
  return S(page, async (sec) => {
    const s = window.__gk.playScene; const x0 = s.heroX, y0 = s.heroY, t0 = s.worldTime;
    await new Promise((ok) => { const f = () => (s.worldTime > t0 + sec ? ok() : requestAnimationFrame(f)); f(); });
    return Math.round(Math.hypot(s.heroX - x0, s.heroY - y0) / (s.worldTime - t0));
  }, sec);
}
out.effects = {};
{
  // overworld speed with bossPrep forced to swiftStep vs none (must be equal)
  const page = await open(); await page.keyboard.press('KeyW');
  const ow = {};
  for (const prep of [null, 'swiftStep']) {
    await S(page, (prep) => { const s = window.__gk.playScene; s.run.bossPrep = prep; s.heroX = 500; s.heroY = 700; s.enemies.forEach((e) => { e.x = 2400; e.y = 1400; }); }, prep);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(150); ow[prep ?? 'none'] = await speed(page, 0.3); await page.keyboard.up('KeyD'); await page.waitForTimeout(150);
  }
  out.effects.overworldSpeed = ow;
  await page.context().close();
}
for (const k of ['Digit1', 'Digit2', 'Digit3']) {
  const page = await open(); await toGate(page, 20); await page.keyboard.press(k); await waitPhase(page, 'boss');
  const prep = await S(page, () => window.__gk.playScene.run.bossPrep);
  const e = {};
  // boss speed: hold D from the left edge, boss far away, invulnerable
  await S(page, () => { const s = window.__gk.playScene; s.invulnTimer = 99; s.heroX = 180; s.heroY = s.scale.height - 140; s.bossProjectiles.forEach((p) => p.sprite.destroy()); s.bossProjectiles.length = 0; });
  await page.keyboard.down('KeyD'); await page.waitForTimeout(120); e.bossSpeed = await speed(page, 0.25); await page.keyboard.up('KeyD');
  // parry reach: dash cleave (360deg) against a fireball at range + d
  e.reach = await S(page, () => {
    const s = window.__gk.playScene; const res = {};
    s.heroX = 400; s.heroY = 400; s.bossX = 1100; s.bossY = 200;
    // range used by a dash: cleaveRange * 1.25 (no fever)
    const before = s.run.stats.parries;
    const probe = (d) => {
      s.bossProjectiles.forEach((p) => p.sprite.destroy()); s.bossProjectiles.length = 0;
      const sprite = s.add.image(0, 0, 'cb-fireball');
      const fb = { x: s.heroX + d, y: s.heroY, vx: 0, vy: 0, parried: false, dmg: 1, sprite };
      s.bossProjectiles.push(fb); s.executeCleave(0, true); return fb.parried;
    };
    // find the max distance that still parries (1 px steps)
    let maxD = 0; for (let d = 40; d <= 260; d++) if (probe(d)) maxD = d;
    s.bossProjectiles.forEach((p) => p.sprite.destroy()); s.bossProjectiles.length = 0;
    s.run.stats.parries = before;
    return { maxParryDist: maxD };
  });
  if (prep === 'timeShield') {
    e.shield = await S(page, async () => {
      const s = window.__gk.playScene; const r = {};
      const wait = (sec) => new Promise((ok) => { const t0 = s.worldTime; const f = () => (s.worldTime >= t0 + sec ? ok() : requestAnimationFrame(f)); f(); });
      s.invulnTimer = 0; r.ringStart = s.timeShieldRing?.visible; const hp0 = s.run.hp;
      s.damageHero(10); r.firstHitBlocked = s.run.hp === hp0; r.ringAfterHit = s.timeShieldRing?.visible;
      const hp1 = s.run.hp; s.damageHero(10); r.secondHitDamage = hp1 - s.run.hp;
      s.invulnTimer = 99; await wait(3); r.ringAt3s = s.timeShieldRing?.visible;
      await wait(3.2); r.ringAt6_2s = s.timeShieldRing?.visible; r.cooldown = s.timeShieldCooldown;
      const hp2 = s.run.hp; s.damageHero(10); r.thirdHitBlocked = s.run.hp === hp2;
      return r;
    });
    await page.screenshot({ path: `${OUT}/boss-timeshield-ring-en.png` });
  }
  out.effects[prep] = e;
  await page.context().close();
}

// ---------- old saves ----------
out.saves = {};
for (const [name, seed] of [
  ['1.0.2', '{"shards":45,"unlockedWeapons":["sunblade"],"equippedWeapon":"sunblade","highestLoop":2,"selectedLoop":2,"upgrades":{"hourglass":1,"whetstone":1,"vitality":1,"greed":1,"swiftness":1}}'],
  ['1.5.2', '{"shards":0,"unlockedWeapons":["sunblade"],"equippedWeapon":"sunblade","highestLoop":6,"selectedLoop":6,"upgrades":{"hourglass":5,"whetstone":5,"vitality":4,"greed":4,"swiftness":2}}'],
]) {
  const page = await open({ seed });
  const run = await S(page, () => { const s = window.__gk.playScene; return { loop: s.run.loop, t: s.run.timeLeft, maxHp: s.run.maxHp, quota: s.gateQuota, bossPrep: s.run.bossPrep }; });
  const storedLoad = await S(page, (k) => localStorage.getItem(k), KEY);
  await toGate(page, 20); await page.keyboard.press('Digit3'); await waitPhase(page, 'boss');
  await S(page, () => { const s = window.__gk.playScene; s.bossState.hp = 1; s.damageBoss(9999, 'cleave', false); });
  await page.waitForFunction(() => window.__gk.activeScenes.includes('GKGameOver'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const stored = await S(page, (k) => localStorage.getItem(k), KEY);
  out.saves[name] = { run, loadUnchanged: storedLoad === seed, afterWin: stored, hasBossPrep: /bossPrep/.test(stored || ''), scenes: await S(page, () => window.__gk.activeScenes) };
  await page.context().close();
}

console.log(JSON.stringify(out, null, 1));
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
