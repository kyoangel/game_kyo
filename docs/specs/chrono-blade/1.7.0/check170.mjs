// Chrono Blade 1.7.0 checks P3 (skill line on real runs), P4 (forced loss screens), old saves, ddaDebug spot checks.
// Usage: BOT_URL=http://127.0.0.1:5289/ node check170.mjs <p3|p4|saves|dda>
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
const mode = process.argv[2];
const URL = process.env.BOT_URL || 'http://127.0.0.1:5289/';
const OUT = '/Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-blade/overnight/playtest/c170';
mkdirSync(OUT, { recursive: true });
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const errors = [];
const browser = await chromium.launch();
const r1 = (n) => Math.round(n * 10) / 10;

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
  // capture the run summary handed to the results scene (the results scene clears the registry key after reading)
  await page.evaluate(() => { const reg = window.__gk.playScene.game.registry; const set = reg.set.bind(reg); reg.set = (k, v) => { if (k === 'chronoBlade:lastRun' && v) window.__lastSummary = JSON.parse(JSON.stringify(v)); return set(k, v); }; });
  await page.waitForTimeout(300);
  return page;
}
const S = (page, fn, arg) => page.evaluate(fn, arg);
const results = (page) => S(page, () => {
  const sc = window.__gk.playScene.game.scene.getScene('GKGameOver'); const out = {};
  for (const o of sc?.children.list ?? []) if (o.type === 'Text' && o.visible) { if (o.name) out[o.name] = o.text; (out._all ||= []).push(o.text); }
  return out;
});
async function waitResults(page) { await page.waitForFunction(() => window.__gk.activeScenes.includes('GKGameOver'), null, { timeout: 20000 }); await page.waitForTimeout(1800); }

// ---------- P3: real hunt runs, en desktop + zh touch ----------
const held = new Set();
async function keys(page, want) { for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } }
const dirKeys = (dx, dy, tol = 12) => { const k = []; if (dx > tol) k.push('KeyD'); if (dx < -tol) k.push('KeyA'); if (dy > tol) k.push('KeyS'); if (dy < -tol) k.push('KeyW'); return k; };
async function huntRun(page) {
  let lastDash = 0; const t0 = Date.now();
  while (Date.now() - t0 < 300000) {
    const s = await S(page, () => { const g = window.__gk, sc = g.playScene, r = sc.run; return { scenes: g.activeScenes, phase: r.phase, x: sc.heroX, y: sc.heroY, kills: r.stats.kills, quota: sc.gateQuota, bx: sc.bossX, by: sc.bossY, n: (sc.blessingOverlay || []).filter((o) => o.type === 'Zone').length, enemies: sc.enemies.filter((e) => e.alive).map((e) => [e.x, e.y]) }; });
    if (s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing' || s.phase === 'bossPrep') { await keys(page, []); await page.keyboard.press('Digit' + (s.phase === 'bossPrep' ? 1 : 1 + Math.floor(Math.random() * Math.max(1, s.n)))); await page.waitForTimeout(250); continue; }
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') { tx = s.bx - 110; ty = s.by + 90; if (Date.now() - lastDash > 420 && Math.hypot(s.bx - s.x, s.by - s.y) < 260) { await page.keyboard.press('Space'); lastDash = Date.now(); } }
    else if (s.kills < s.quota) { let bd = 1e9; for (const [x, y] of s.enemies) { const d = Math.hypot(x - s.x, y - s.y); if (d < bd) { bd = d; tx = x; ty = y; } } if (bd === 1e9) { tx = 1000; ty = 800; } if (bd < 170 && Date.now() - lastDash > 420) { await page.keyboard.press('Space'); lastDash = Date.now(); } }
    else { tx = 1000; ty = 210; }
    await keys(page, dirKeys(tx - s.x, ty - s.y)); await page.waitForTimeout(60);
  }
  await keys(page, []);
}
if (mode === 'p3') {
  for (const [lang, touch] of [['en', false], ['zh-TW', true], ['zh-TW', false], ['en', true]]) {
    const tag = `${lang}-${touch ? 'touch' : 'desktop'}`;
    const page = await open({ lang, touch });
    await huntRun(page);
    const end = await S(page, () => { const sc = window.__gk.playScene; const st = sc.run.stats; return { parries: st.parries, armorBreaks: st.armorBreaks, longestNoHit: st.longestNoHitSeconds, lastDamageAt: st.lastDamageAt, active: sc.activeSeconds, summary: window.__lastSummary }; });
    await waitResults(page);
    const res = await results(page);
    await page.screenshot({ path: `${OUT}/p3-win-${tag}.png` });
    const sm = end.summary;
    const expect = lang === 'en' ? `Parries ${sm.parries} · Armor breaks ${sm.armorBreaks} · No-hit ${Math.floor(sm.longestNoHitSeconds)}s` : `彈反 ${sm.parries} · 破甲 ${sm.armorBreaks} · 最長無傷 ${Math.floor(sm.longestNoHitSeconds)} 秒`;
    console.log(JSON.stringify({ tag, reason: sm.reason, skillLine: res['cb-results-skill'], expected: expect, match: res['cb-results-skill'] === expect, runStats: { parries: end.parries, armorBreaks: end.armorBreaks, longestNoHit: r1(end.longestNoHit), active: r1(end.active) }, progress: res['cb-results-progress'] ?? null, nearMiss: res['cb-results-near-miss'] ?? null, all: res._all }));
    await page.context().close();
  }
}

// ---------- P4: forced losses ----------
async function toBoss(page) {
  await page.keyboard.press('KeyW');
  await S(page, () => { const s = window.__gk.playScene; s.run.stats.kills = s.gateQuota; s.heroX = 1000; s.heroY = 210; });
  await page.waitForFunction(() => window.__gk.playScene.run.phase === 'bossPrep', null, { timeout: 8000 });
  await page.keyboard.press('Digit1');
  await page.waitForFunction(() => window.__gk.playScene.run.phase === 'boss', null, { timeout: 8000 });
  await page.waitForTimeout(400);
}
if (mode === 'p4') {
  const cases = [
    ['boss-defeat-40', async (p) => { await toBoss(p); await S(p, () => { const s = window.__gk.playScene; s.bossState.hp = Math.round(s.bossState.maxHp * 0.40); s.run.hp = 1; s.invulnTimer = 0; s.damageHero(999); }); }],
    ['boss-defeat-7', async (p) => { await toBoss(p); await S(p, () => { const s = window.__gk.playScene; s.bossState.hp = Math.round(s.bossState.maxHp * 0.07); s.run.hp = 1; s.invulnTimer = 0; s.damageHero(999); }); }],
    ['boss-timeup-7', async (p) => { await toBoss(p); await S(p, () => { const s = window.__gk.playScene; s.bossState.hp = Math.round(s.bossState.maxHp * 0.07); s.invulnTimer = 99; s.run.timeLeft = 0.05; }); }],
    ['boss-defeat-9.6', async (p) => { await toBoss(p); await S(p, () => { const s = window.__gk.playScene; s.bossState.hp = Math.round(s.bossState.maxHp * 0.096); s.run.hp = 1; s.invulnTimer = 0; s.damageHero(999); }); }],
    ['boss-defeat-9.4', async (p) => { await toBoss(p); await S(p, () => { const s = window.__gk.playScene; s.bossState.hp = Math.round(s.bossState.maxHp * 0.094); s.run.hp = 1; s.invulnTimer = 0; s.damageHero(999); }); }],
    ['overworld-defeat', async (p) => { await p.keyboard.press('KeyW'); await p.waitForTimeout(300); await S(p, () => { const s = window.__gk.playScene; s.run.stats.kills = 7; s.run.hp = 1; s.invulnTimer = 0; s.damageHero(999); }); }],
  ];
  for (const [lang, touch] of [['en', false], ['zh-TW', false], ['en', true], ['zh-TW', true]]) {
    for (const [name, fn] of cases) {
      if (name.startsWith('boss-defeat-9') && touch) continue;
      const tag = `${name}-${lang}-${touch ? 'touch' : 'desktop'}`;
      const page = await open({ lang, touch });
      await fn(page);
      await waitResults(page);
      const res = await results(page); const sm = await S(page, () => window.__lastSummary);
      await page.screenshot({ path: `${OUT}/p4-${tag}.png` });
      const all = (res._all || []).join(' | ');
      const latin = lang === 'zh-TW' ? (all.match(/[A-Za-z]+/g) || []) : undefined;
      console.log(JSON.stringify({ tag, reason: sm?.reason, bossHpPct: sm?.bossHpPct, killsToGate: sm?.killsToGate, title: res['cb-results-title'], progress: res['cb-results-progress'] ?? null, nearMiss: res['cb-results-near-miss'] ?? null, skill: res['cb-results-skill'], latin }));
      await page.context().close();
    }
  }
}

if (mode === 'saves') {
  for (const [name, seed] of [
    ['1.0.2', '{"shards":45,"unlockedWeapons":["sunblade"],"equippedWeapon":"sunblade","highestLoop":2,"selectedLoop":2,"upgrades":{"hourglass":1,"whetstone":1,"vitality":1,"greed":1,"swiftness":1}}'],
    ['1.6.0', '{"shards":188,"unlockedWeapons":["sunblade"],"equippedWeapon":"sunblade","highestLoop":2,"selectedLoop":2,"upgrades":{"hourglass":0,"whetstone":0,"vitality":0,"greed":0,"swiftness":0}}'],
    ['1.6.0-loop6', '{"shards":0,"unlockedWeapons":["sunblade"],"equippedWeapon":"sunblade","highestLoop":6,"selectedLoop":6,"upgrades":{"hourglass":5,"whetstone":5,"vitality":4,"greed":4,"swiftness":2}}'],
  ]) {
    const page = await open({ seed });
    const run = await S(page, () => { const s = window.__gk.playScene; return { loop: s.run.loop, t: s.run.timeLeft, maxHp: s.run.maxHp, quota: s.gateQuota, meta: s.meta }; });
    const stored = await S(page, (k) => localStorage.getItem(k), KEY);
    await toBoss(page); await S(page, () => { const s = window.__gk.playScene; s.bossState.hp = 1; s.damageBoss(9999, 'cleave', false); });
    await waitResults(page);
    const after = await S(page, (k) => localStorage.getItem(k), KEY);
    console.log(JSON.stringify({ name, unchangedOnLoad: stored === seed, run, after, extraKeys: Object.keys(JSON.parse(after)).filter((k) => !Object.keys(JSON.parse(seed)).includes(k)) }));
    await page.context().close();
  }
}

if (mode === 'dda') {
  // trace ddaDebug against active seconds since the last reflect, with the hero invulnerable and idle; then reflect once.
  const page = await open(); await toBoss(page);
  const trace = await S(page, async () => {
    const s = window.__gk.playScene; s.invulnTimer = 1e9; const out = [];
    const wait = (sec) => new Promise((ok) => { const t0 = s.activeSeconds; const f = () => (s.activeSeconds >= t0 + sec ? ok() : requestAnimationFrame(f)); f(); });
    const snap = (label) => out.push({ label, sinceReflect: Math.round((s.activeSeconds - s.lastReflectAt) * 10) / 10, t: Math.round(s.run.timeLeft * 10) / 10, armor: Math.round(s.ddaDebug.armorMult * 1000) / 1000, cd: Math.round(s.ddaDebug.cooldownMult * 1000) / 1000 });
    snap('entry');
    for (const sec of [5, 5, 5, 5, 5, 5]) { s.invulnTimer = 1e9; await wait(sec); snap('idle'); }
    // reflect one fireball
    const sprite = s.add.image(s.heroX + 40, s.heroY, 'cb-fireball');
    const fb = { x: s.heroX + 40, y: s.heroY, vx: 0, vy: 0, parried: false, dmg: 1, sprite }; s.bossProjectiles.push(fb); s.executeCleave(0, true);
    await wait(0.2); snap(`after reflect (parried=${fb.parried})`);
    // clock pressure: set timeLeft and read cooldownMult
    for (const t of [90, 65, 45, 40, 30]) { s.run.timeLeft = t; await wait(0.15); snap(`timeLeft set ${t}`); }
    return out;
  });
  for (const r of trace) console.log(JSON.stringify(r));
  await page.context().close();
}

console.log('ERRORS', JSON.stringify(errors));
await browser.close();
