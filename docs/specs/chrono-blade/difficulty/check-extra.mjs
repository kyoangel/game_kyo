// Chrono Blade 1.8.0 extra acceptance checks (t6n). Read-only on the game; drives a local build through window.__gk.
// Usage: BOT_URL=http://127.0.0.1:5295/ OUT=<dir for screenshots> node check-extra.mjs
//   A. legacy saves (1.0.2 and 1.7.1 MetaSave shape, identical keys) -> Camp: sanitized meta has difficulty beginner, steps all 0,
//      clearedTiers [], every legacy field unchanged; selected pill beginner.
//   B. fresh save -> Camp pills: Hard/Demon locked; en desktop 1280x720 screenshot; zh-TW touch 844x390 screenshot + tap Easy selects it.
//   C. DDA on beginner: 2 counted losses (death after >= 15 active s and >= 25 % quota) -> ddaSteps.beginner -1, -2; tierDebug at -2;
//      a death at ~10 s leaves it at -2; a dominant win (>= 50 % HP) moves it to -1.
// Prints one JSON line per check, then "ERRORS [...]".
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5295/';
const OUT = process.env.OUT || '.';
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const errors = [];
const browser = await chromium.launch();
const log = (o) => console.log(JSON.stringify(o));

async function ctxPage(seed, { lang = 'en', viewport = { width: 1280, height: 720 }, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
  await ctx.addInitScript(([key, seed, lang]) => {
    window.addEventListener('keydown', () => { if (window.__firstInputAt == null) window.__firstInputAt = window.__gk?.playScene?.worldTime ?? 0; }, true);
    if (sessionStorage.getItem('i')) return;
    localStorage.clear(); localStorage.setItem('gk:lang', lang); if (seed) localStorage.setItem(key, seed); sessionStorage.setItem('i', '1');
  }, [KEY, seed, lang]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  return { ctx, page };
}
async function title(page) {
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
}
async function press(page, x, y, touch = false) {
  const b = await page.locator('canvas').boundingBox();
  const px = b.x + x * b.width / 1280, py = b.y + y * b.height / 720;
  if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py);
}
async function toCamp(page, touch = false) {
  await press(page, 640, 446, touch);
  await page.waitForFunction(() => { const c = window.__gk?.playScene?.game?.scene?.getScene('Camp'); return c && c.ready && window.__gk.activeScenes.includes('Camp'); }, null, { timeout: 10000 });
  await page.waitForTimeout(500);
}
const campState = (page) => page.evaluate(() => {
  const c = window.__gk.playScene.game.scene.getScene('Camp');
  const pills = ['easy', 'beginner', 'normal', 'hard', 'demon'].map((id) => {
    const p = c.children.getByName(`cb-tier-${id}`);
    return p ? { id, selected: p.getData('selected'), locked: p.getData('locked'), labels: p.list.filter((x) => x.type === 'Text').map((x) => x.text).join(' | ') } : { id, missing: true };
  });
  return { meta: JSON.parse(JSON.stringify(c.meta)), choice: c.choice, pills };
});

// ---- A. legacy saves
const legacy = {
  '1.0.2': { shards: 312, unlockedWeapons: ['sunblade', 'twin-daggers'], equippedWeapon: 'twin-daggers', highestLoop: 3, selectedLoop: 2,
    upgrades: { hourglass: 1, whetstone: 2, vitality: 0, greed: 3, swiftness: 1 } },
  '1.7.1': { shards: 1450, unlockedWeapons: ['sunblade', 'twin-daggers', 'crimson-greatsword'], equippedWeapon: 'crimson-greatsword', highestLoop: 7,
    selectedLoop: 6, upgrades: { hourglass: 5, whetstone: 5, vitality: 4, greed: 4, swiftness: 2 } },
};
for (const [ver, save] of Object.entries(legacy)) {
  const { ctx, page } = await ctxPage(JSON.stringify(save));
  await title(page); await toCamp(page);
  const s = await campState(page);
  const changed = Object.keys(save).filter((k) => JSON.stringify(s.meta[k]) !== JSON.stringify(save[k]));
  const added = Object.keys(s.meta).filter((k) => !(k in save));
  const raw = await page.evaluate((k) => localStorage.getItem(k), KEY);
  log({ check: 'legacy', ver, difficulty: s.meta.difficulty, ddaSteps: s.meta.ddaSteps, clearedTiers: s.meta.clearedTiers, choice: s.choice,
    legacyFieldsChanged: changed, addedFields: added, storageUntouchedBeforePlay: raw === JSON.stringify(save),
    locked: s.pills.filter((p) => p.locked).map((p) => p.id),
    pass: s.meta.difficulty === 'beginner' && Object.values(s.meta.ddaSteps).every((v) => v === 0) && s.meta.clearedTiers.length === 0 && changed.length === 0 && s.choice === 'beginner' });
  await ctx.close();
}

// ---- B. fresh save: pills, screenshots, touch tap
{
  const { ctx, page } = await ctxPage('');
  await title(page); await toCamp(page);
  const s = await campState(page);
  await page.screenshot({ path: `${OUT}/camp-en-1280.png` });
  log({ check: 'fresh-en', choice: s.choice, locked: s.pills.filter((p) => p.locked).map((p) => p.id), pills: s.pills,
    pass: s.choice === 'beginner' && JSON.stringify(s.pills.filter((p) => p.locked).map((p) => p.id)) === '["hard","demon"]' });
  await ctx.close();
}
{
  const { ctx, page } = await ctxPage('', { lang: 'zh-TW', viewport: { width: 844, height: 390 }, touch: true });
  await title(page); await toCamp(page, true);
  const before = await campState(page);
  await press(page, 152, 557, true); // Easy pill (pills at 152/396/640/884/1128 design px, y 557)
  await page.waitForTimeout(300);
  const afterEasy = await campState(page);
  await press(page, 884, 557, true); // locked Hard: must not select
  await page.waitForTimeout(300);
  const afterHard = await campState(page);
  await page.screenshot({ path: `${OUT}/camp-zh-touch-844.png` });
  const text = before.pills.map((p) => p.labels).join(' ');
  log({ check: 'fresh-zh-touch', choiceBefore: before.choice, afterTapEasy: afterEasy.choice, afterTapLockedHard: afterHard.choice,
    locked: before.pills.filter((p) => p.locked).map((p) => p.id), latinInZhLabels: /[a-z]/i.test(text), labels: before.pills.map((p) => p.labels),
    pass: afterEasy.choice === 'easy' && afterHard.choice === 'easy' && !/[a-z]/i.test(text) });
  await ctx.close();
}

// ---- C. DDA streak on beginner
const st = (page) => page.evaluate(() => {
  const g = window.__gk, s = g.playScene, r = s.run;
  const zones = (s.blessingOverlay || []).filter((o) => o.getData && o.getData('blessingId')).map((o) => o.getData('blessingId'));
  return { scenes: g.activeScenes, phase: r.phase, x: s.heroX, y: s.heroY, hp: r.hp, maxHp: r.maxHp, kills: r.stats.kills, quota: s.gateQuota,
    act: s.activeSeconds, bx: s.bossX, by: s.bossY, zones, enemies: (s.enemies || []).filter((e) => e.alive).map((e) => ({ x: e.x, y: e.y })) };
});
const held = new Set();
async function keys(page, want) {
  for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
const dirKeys = (dx, dy) => { const k = []; if (dx > 12) k.push('KeyD'); if (dx < -12) k.push('KeyA'); if (dy > 12) k.push('KeyS'); if (dy < -12) k.push('KeyW'); return k; };
// Plays like the hunt bot; stopWhen(s) -> true makes the hero die (invuln cleared, damageHero(99999)).
async function playRun(page, stopWhen) {
  await press(page, 640, 353);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const tier = await page.evaluate(() => { const t = window.__gk.playScene.tierDebug; return t ? { ...t } : null; });
  let lastDash = 0; const t0 = Date.now(); let killedAt = null;
  while (Date.now() - t0 < 300000) {
    const s = await st(page);
    if (!s.scenes.includes('Play') || s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing') { await keys(page, []); await page.keyboard.press(String(1 + Math.floor(Math.random() * Math.max(1, s.zones.length)))); await page.waitForTimeout(200); continue; }
    if (s.phase === 'bossPrep') { await keys(page, []); await page.keyboard.press('Digit1'); await page.waitForTimeout(200); continue; }
    if (stopWhen(s)) {
      killedAt = { act: Math.round(s.act * 10) / 10, kills: s.kills, quota: s.quota };
      await keys(page, []);
      await page.evaluate(() => { const p = window.__gk.playScene; for (let i = 0; i < 20 && !p.runEnded; i++) { p.invulnTimer = 0; p.dashTimer = 0; p.damageHero(99999); } });
      await page.waitForTimeout(300); continue;
    }
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') { tx = s.bx - 110; ty = s.by + 90; if (Date.now() - lastDash > 420 && Math.hypot(s.bx - s.x, s.by - s.y) < 260) { await page.keyboard.press('Space'); lastDash = Date.now(); } }
    else if (s.kills < s.quota) {
      let bd = 1e9; for (const e of s.enemies) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; tx = e.x; ty = e.y; } }
      if (bd === 1e9) { tx = 1000; ty = 800; }
      if (bd < 170 && Date.now() - lastDash > 420) { await page.keyboard.press('Space'); lastDash = Date.now(); }
    } else { tx = 1000; ty = 210; }
    await keys(page, dirKeys(tx - s.x, ty - s.y));
    await page.waitForTimeout(60);
  }
  await keys(page, []);
  const end = await page.evaluate(() => { const p = window.__gk.playScene; return { hp: p.run.hp, maxHp: p.run.maxHp, boss: p.bossState?.hp ?? null, act: p.activeSeconds, kills: p.run.stats.kills }; });
  // results.ts saves the rewards asynchronously; wait for the save to settle.
  await page.waitForTimeout(2500);
  const meta = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  return { tierAtStart: tier, killedAt, end: { ...end, hpPct: Math.round(Math.max(0, end.hp) / end.maxHp * 1000) / 10, won: end.boss === 0 }, step: meta?.ddaSteps?.beginner ?? null, cleared: meta?.clearedTiers ?? null };
}
{
  const seed = JSON.stringify({ shards: 0, unlockedWeapons: ['sunblade'], equippedWeapon: 'sunblade', highestLoop: 1, selectedLoop: 1,
    upgrades: { hourglass: 0, whetstone: 0, vitality: 0, greed: 0, swiftness: 0 }, difficulty: 'beginner',
    ddaSteps: { easy: 0, beginner: 0, normal: 0, hard: 0, demon: 0 }, clearedTiers: [] });
  const { ctx, page } = await ctxPage(seed);
  const counted = (s) => s.act >= 16 && s.kills >= Math.ceil(s.quota * 0.25) + 1;
  const plan = [
    ['loss1 (>=15 s, >=25 % quota)', counted, -1],
    ['loss2 (>=15 s, >=25 % quota)', counted, -2],
    ['early death at ~10 s', (s) => s.act >= 10, -2],
    ['dominant win', () => false, -1],
  ];
  for (const [name, stop, expect] of plan) {
    await title(page);
    const r = await playRun(page, stop);
    const t = r.tierAtStart;
    log({ check: 'dda', run: name, expectStepAfter: expect, stepAfter: r.step, killedAt: r.killedAt, end: r.end,
      tierAtStart: t && { step: t.step, minionAtkMult: t.minionAtkMult, bossAtkMult: t.bossAtkMult, waveSizeMult: t.waveSizeMult, bossCooldownMult: t.bossCooldownMult },
      pass: r.step === expect && (name !== 'dominant win' || (r.end.won && r.end.hpPct >= 50)) });
  }
  await ctx.close();
}
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
