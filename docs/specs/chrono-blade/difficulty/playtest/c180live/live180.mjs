// Live smoke 1.8.0 (t6n). Read-only against https://games.kymistudio.tw/chrono-blade/ . node live180.mjs <bundle|en|zh|oldsave>
// Same approach as c171live/live171.mjs: the live bundle is fetched and patched in the browser only (route) to expose the Phaser Game
// as window.__live, plus a read-only __gk shim. Nothing is written to the site.
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
const mode = process.argv[2];
const BASE = 'https://games.kymistudio.tw/chrono-blade/';
const GAME = BASE + 'game/?cb=' + Date.now();
const OUT = '/Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-blade/difficulty/playtest/c180live';
mkdirSync(OUT, { recursive: true });
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const BUNDLE = 'index-Cbuml3cP.js';
const errors = [];
const browser = await chromium.launch();
const r1 = (n) => Math.round(n * 10) / 10;
const log = (o) => console.log(JSON.stringify(o));

let patchedCount = 0;
async function prep(ctx) {
  await ctx.route(`**/assets/${BUNDLE}*`, async (route) => {
    const res = await route.fetch(); let body = await res.text();
    patchedCount = body.split('l=new ot.Game(').length - 1;
    body = body.replace('l=new ot.Game(', 'l=window.__live=new ot.Game(');
    await route.fulfill({ response: res, body });
  });
  await ctx.addInitScript(() => { Object.defineProperty(window, '__gk', { get() { const g = window.__live; if (!g) return undefined; return { playScene: g.scene.getScene('Play'), activeScenes: g.scene.getScenes(true).map((x) => x.sys.settings.key), game: g }; } }); });
}
const watch = (page) => { page.on('pageerror', (e) => errors.push('pageerror: ' + e)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); };

if (mode === 'bundle') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await prep(ctx);
  const page = await ctx.newPage(); watch(page);
  const js = [];
  page.on('response', (r) => { if (/\/assets\/index-.*\.js/.test(r.url())) js.push(r.url() + ' ' + r.status()); });
  await page.goto(BASE + '?cb=' + Date.now());
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  await frame.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 30000 });
  const iframeSrc = await page.getAttribute('iframe', 'src');
  const scripts = await frame.evaluate(() => [...document.scripts].map((s) => s.src));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/wrapper-title.png` });
  log({ check: 'bundle', iframeSrc, frameUrl: frame.url(), scripts, js, pass: /\?v=1\.8\.0/.test(iframeSrc) && scripts.some((s) => s.endsWith(BUNDLE)) && js.every((j) => j.includes(BUNDLE)) });
}

async function open({ lang, touch, seed = '' }) {
  const ctx = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }); await prep(ctx);
  await ctx.addInitScript(([lang, seed, key]) => { if (sessionStorage.getItem('i')) return; localStorage.clear(); localStorage.setItem('gk:lang', lang); if (seed) localStorage.setItem(key, seed); sessionStorage.setItem('i', '1'); }, [lang, seed, KEY]);
  const page = await ctx.newPage(); watch(page);
  await page.goto(GAME);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 30000 });
  await page.evaluate(() => { const reg = window.__live.registry; const set = reg.set.bind(reg); reg.set = (k, v) => { if (k === 'chronoBlade:lastRun' && v) window.__lastSummary = JSON.parse(JSON.stringify(v)); return set(k, v); }; });
  await page.waitForTimeout(800);
  return page;
}
async function press(page, x, y, touch) {
  const b = await page.locator('canvas').boundingBox();
  const px = b.x + x * b.width / 1280, py = b.y + y * b.height / 720;
  if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py);
}
async function toCamp(page, touch) {
  await press(page, 640, 446, touch);
  await page.waitForFunction(() => { const c = window.__live.scene.getScene('Camp'); return c && c.ready && window.__gk.activeScenes.includes('Camp'); }, null, { timeout: 10000 });
  await page.waitForTimeout(600);
}
const campState = (page) => page.evaluate(() => {
  const c = window.__live.scene.getScene('Camp');
  const pills = ['easy', 'beginner', 'normal', 'hard', 'demon'].map((id) => {
    const p = c.children.getByName(`cb-tier-${id}`);
    return p ? { id, selected: p.getData('selected'), locked: p.getData('locked'), labels: p.list.filter((x) => x.type === 'Text').map((x) => x.text).join(' | ') } : { id, missing: true };
  });
  return { meta: JSON.parse(JSON.stringify(c.meta)), choice: c.choice, pills };
});
async function startFromCamp(page, touch) {
  if (touch) await press(page, 640, 656, true); else await page.keyboard.press('KeyR');
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 15000 });
  await page.waitForTimeout(400);
}
const st = (page) => page.evaluate(() => {
  const g = window.__gk, s = g.playScene, r = s.run;
  return { scenes: g.activeScenes, phase: r.phase, t: r.timeLeft, wt: s.worldTime, x: s.heroX, y: s.heroY, hp: r.hp, maxHp: r.maxHp, kills: r.stats.kills, quota: s.gateQuota, boss: s.bossState?.hp ?? null, bx: s.bossX, by: s.bossY,
    zones: (s.blessingOverlay || []).filter((o) => o.type === 'Zone').map((z) => ({ x: z.x, y: z.y })), enemies: (s.enemies || []).filter((e) => e.alive).map((e) => ({ x: e.x, y: e.y })) };
});
const held = new Set();
async function keys(page, want) { for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } }
const dirKeys = (dx, dy) => { const k = []; if (dx > 12) k.push('KeyD'); if (dx < -12) k.push('KeyA'); if (dy > 12) k.push('KeyS'); if (dy < -12) k.push('KeyW'); return k; };
async function tapZone(page, z) {
  const b = await page.locator('canvas').boundingBox(); const [w, h] = await page.evaluate(() => [window.__gk.playScene.scale.width, window.__gk.playScene.scale.height]);
  await page.touchscreen.tap(b.x + z.x * b.width / w, b.y + z.y * b.height / h);
}
const sceneTexts = (page) => page.evaluate(() => {
  const out = [], named = {};
  for (const k of window.__gk.activeScenes) {
    const sc = window.__live.scene.getScene(k); if (!sc || k === 'Play') continue;
    const walk = (list) => { for (const o of list) { if (o.type === 'Text' && o.visible) { out.push(o.text); if (o.name) named[o.name] = o.text; } if (o.list) walk(o.list); } };
    walk(sc.children.list);
  }
  return { texts: out, named };
});

async function fullRun(page, tag, touch) {
  let lastDash = 0; const t0 = Date.now(); const m = { tag, drafts: 0 };
  m.hudTier = await page.evaluate(() => window.__gk.playScene.children.getByName('cb-hud-tier')?.text ?? null);
  m.runTier = await page.evaluate(() => window.__gk.playScene.run.tier);
  await page.screenshot({ path: `${OUT}/hud-${tag}.png` });
  while (Date.now() - t0 < 300000) {
    const s = await st(page);
    if (!s.scenes.includes('Play') || s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing') { await keys(page, []); m.drafts++; const z = s.zones[Math.floor(Math.random() * s.zones.length)]; if (touch && z) await tapZone(page, z); else await page.keyboard.press('Digit' + (1 + Math.floor(Math.random() * Math.max(1, s.zones.length)))); await page.waitForTimeout(250); continue; }
    if (s.phase === 'bossPrep') { await keys(page, []); await page.waitForTimeout(300); m.gateAt = r1(s.wt); if (touch && s.zones[0]) await tapZone(page, s.zones[0]); else await page.keyboard.press('Digit1'); await page.waitForTimeout(250); continue; }
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') {
      if (m.bossAt == null) m.bossAt = r1(s.wt);
      tx = s.bx - 110; ty = s.by + 90;
      if (Date.now() - lastDash > 420 && Math.hypot(s.bx - s.x, s.by - s.y) < 260) { await page.keyboard.press('Space'); lastDash = Date.now(); }
    } else if (s.kills < s.quota) {
      let bd = 1e9; for (const e of s.enemies) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; tx = e.x; ty = e.y; } }
      if (bd === 1e9) { tx = 1000; ty = 800; }
      if (bd < 170 && Date.now() - lastDash > 420) { await page.keyboard.press('Space'); lastDash = Date.now(); }
    } else { tx = 1000; ty = 210; }
    await keys(page, dirKeys(tx - s.x, ty - s.y));
    await page.waitForTimeout(60);
  }
  await keys(page, []);
  const e = await page.evaluate(() => { const sc = window.__gk.playScene, r = sc.run; return { wt: sc.worldTime, hp: r.hp, boss: sc.bossState?.hp ?? null, kills: r.stats.kills, quota: sc.gateQuota, scenes: window.__gk.activeScenes }; });
  m.result = e.scenes.includes('GKGameOver') ? (e.boss === 0 ? 'win' : e.hp <= 0 ? 'defeat' : 'timeout') : 'bot-timeout';
  Object.assign(m, { activeSec: r1(e.wt), kills: e.kills, quota: e.quota });
  await page.waitForTimeout(2800);
  const rt = await sceneTexts(page);
  m.resultsTier = rt.named['cb-results-tier'] ?? null;
  m.resultsTexts = rt.texts;
  const sm = await page.evaluate(() => window.__lastSummary);
  m.summaryTier = sm?.tier ?? null;
  await page.screenshot({ path: `${OUT}/results-${tag}.png` });
  m.saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  return m;
}

if (mode === 'en') {
  const page = await open({ lang: 'en', touch: false });
  await toCamp(page, false);
  const fresh = await campState(page);
  await page.screenshot({ path: `${OUT}/camp-en-desktop.png` });
  await page.keyboard.press('Digit3'); await page.waitForTimeout(400);
  const picked = await campState(page);
  await page.screenshot({ path: `${OUT}/camp-en-desktop-normal.png` });
  log({ check: 'camp-en', pillCount: fresh.pills.filter((p) => !p.missing).length, preselected: fresh.choice, locked: fresh.pills.filter((p) => p.locked).map((p) => p.id), labels: fresh.pills.map((p) => p.labels), afterKey3: picked.choice,
    pass: fresh.pills.filter((p) => !p.missing).length === 5 && fresh.choice === 'beginner' && JSON.stringify(fresh.pills.filter((p) => p.locked).map((p) => p.id)) === '["hard","demon"]' && picked.choice === 'normal' });
  await startFromCamp(page, false);
  const m = await fullRun(page, 'en-desktop', false);
  log({ check: 'run-en', ...m, savedDifficulty: m.saved?.difficulty, pass: m.runTier === 'normal' && m.hudTier === 'Normal' && m.resultsTier === 'Normal' && m.saved?.difficulty === 'normal' });
  await page.context().close();
}

if (mode === 'zh') {
  const page = await open({ lang: 'zh-TW', touch: true });
  await toCamp(page, true);
  const before = await campState(page);
  await press(page, 152, 557, true); await page.waitForTimeout(400);
  const after = await campState(page);
  await page.screenshot({ path: `${OUT}/camp-zh-TW-touch.png` });
  const pillText = after.pills.map((p) => p.labels).join(' ');
  log({ check: 'camp-zh', preselected: before.choice, afterTapEasy: after.choice, labels: after.pills.map((p) => p.labels), latin: pillText.match(/[A-Za-z]+/g) || [], pass: after.choice === 'easy' && !/[A-Za-z]/.test(pillText) });
  await startFromCamp(page, true);
  const m = await fullRun(page, 'zh-TW-touch', true);
  const latin = (m.resultsTexts.join(' ') + ' ' + (m.hudTier ?? '')).match(/[A-Za-z]+/g) || [];
  log({ check: 'run-zh', ...m, savedDifficulty: m.saved?.difficulty, latin, pass: m.runTier === 'easy' && m.saved?.difficulty === 'easy' && latin.length === 0 });
  await page.context().close();
}

if (mode === 'oldsave') {
  const save = { shards: 1450, unlockedWeapons: ['sunblade', 'twin-daggers', 'crimson-greatsword'], equippedWeapon: 'crimson-greatsword', highestLoop: 7, selectedLoop: 6, upgrades: { hourglass: 5, whetstone: 5, vitality: 4, greed: 4, swiftness: 2 } };
  const seed = JSON.stringify(save);
  const page = await open({ lang: 'en', touch: false, seed });
  const atTitle = await page.evaluate((k) => localStorage.getItem(k), KEY);
  await toCamp(page, false);
  const s = await campState(page);
  await page.screenshot({ path: `${OUT}/oldsave-camp.png` });
  const changed = Object.keys(save).filter((k) => JSON.stringify(s.meta[k]) !== JSON.stringify(save[k]));
  const added = Object.keys(s.meta).filter((k) => !(k in save));
  const atCamp = await page.evaluate((k) => localStorage.getItem(k), KEY);
  await startFromCamp(page, false);
  const run = await page.evaluate(() => { const p = window.__gk.playScene; return { tier: p.run.tier, loop: p.run.loop, hud: p.children.getByName('cb-hud-tier')?.text ?? null }; });
  log({ check: 'oldsave', difficulty: s.meta.difficulty, ddaSteps: s.meta.ddaSteps, clearedTiers: s.meta.clearedTiers, choice: s.choice, legacyFieldsChanged: changed, addedFields: added,
    storageUntouchedAtTitle: atTitle === seed, storageUntouchedAtCamp: atCamp === seed, run,
    pass: s.meta.difficulty === 'beginner' && s.choice === 'beginner' && changed.length === 0 && Object.values(s.meta.ddaSteps).every((v) => v === 0) && s.meta.clearedTiers.length === 0 && run.tier === 'beginner' && run.loop === 6 });
  await page.context().close();
}
console.log('PATCHED', patchedCount); console.log('ERRORS', JSON.stringify(errors));
await browser.close();
