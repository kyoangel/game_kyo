// Chrono Blade loop-balance bot (baseline 1.5.2, repeat on 1.6.0). Derived from overnight/playtest/verify3.mjs ("random" hunt bot).
// Usage:  BOT_URL=http://127.0.0.1:5289/ node bot.mjs <loop> [runs=3] [tag]
//   <loop> is one of 1 | 3 | 6 | 10 and picks the meta save seed below (SEED env, if set, overrides it).
//   Prints one JSON line per run, then "ERRORS [...]". Run loops sequentially: parallel runs break the Python http.server.
//
// Metrics are sampled in the page on every Phaser update, once per 100 ms of game time (worldTime; frozen during blessing drafts):
//   emptyNear: stretches with ZERO live enemies within 450 px of the hero; emptyAll: zero live enemies anywhere.
//   Only counted in phase 'overworld', after the first key press and before kills >= gateQuota. A stretch ends when an enemy shows up
//   or the window closes. Reported: max stretch (s), mean stretch (s, over stretches >= 0.1 s), count, and total empty seconds.
//
// 1.6.0 NOTE: if the gate shows a 1/2/3 prep overlay (a choice before the boss), the bot must press "1" to take the first option.
//   Find the hook marked "PREP OVERLAY" below: detect the overlay state (e.g. a new run.phase value such as 'prep', or a scene flag)
//   and press Digit1, the same way the blessing branch presses a digit. Without it the bot stands at the gate until timeUp.
//   Done for 1.6.0: phase 'bossPrep' -> press PREP env (1/2/3, default 1).
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';

const LOOP = Number(process.argv[2] || 1);
const RUNS = Number(process.argv[3] || 3);
const URL = process.env.BOT_URL || 'http://127.0.0.1:5289/';
const PREP = process.env.PREP || '1'; // 1 parryFocus, 2 swiftStep, 3 timeShield (1.6.0 gate prep)
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const meta = (loop, u, weapons = ['sunblade']) => JSON.stringify({
  shards: 0, unlockedWeapons: weapons, equippedWeapon: 'sunblade', highestLoop: loop, selectedLoop: loop,
  upgrades: { hourglass: u[0], whetstone: u[1], vitality: u[2], greed: u[3], swiftness: u[4] },
});
// Upgrade order: hourglass/whetstone/vitality/greed/swiftness (sim.ts UPGRADE_KEYS). loop 6 = the check-7 seed (1.5.1 soak save).
const SEEDS = { 1: '', 3: meta(3, [2, 2, 2, 2, 1]), 6: meta(6, [5, 5, 4, 4, 2]), 10: meta(10, [5, 5, 5, 5, 5]) };
const SEED = process.env.SEED ?? SEEDS[LOOP] ?? '';

const errors = [];
const browser = await chromium.launch();
const r1 = (n) => Math.round(n * 10) / 10;

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([key, seed]) => {
    window.addEventListener('keydown', () => { if (window.__firstInputAt == null) window.__firstInputAt = window.__gk?.playScene?.worldTime ?? 0; }, true);
    if (sessionStorage.getItem('i')) return;
    localStorage.clear(); localStorage.setItem('gk:lang', 'en'); if (seed) localStorage.setItem(key, seed); sessionStorage.setItem('i', '1');
  }, [KEY, SEED]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  // In-page sampler, game time, 100 ms grid.
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const mk = () => ({ cur: 0, list: [] });
    const S = window.__bm = { near: mk(), all: mk(), next: 0, samples: 0, hpMin: Infinity, loop: s.run.loop };
    const close = (k) => { if (k.cur >= 0.1) k.list.push(k.cur); k.cur = 0; };
    s.events.on('postupdate', () => {
      const r = s.run; const wt = s.worldTime;
      if (wt < S.next) return;
      S.next = Math.floor(wt * 10) / 10 + 0.1; S.samples++;
      if (r.phase !== 'blessing') S.hpMin = Math.min(S.hpMin, r.hp);
      const open = r.phase === 'overworld' && window.__firstInputAt != null && r.stats.kills < s.gateQuota;
      if (!open) { close(S.near); close(S.all); return; }
      const live = (s.enemies || []).filter((e) => e.alive);
      const near = live.some((e) => Math.hypot(e.x - s.heroX, e.y - s.heroY) <= 450);
      if (near) close(S.near); else S.near.cur += 0.1;
      if (live.length) close(S.all); else S.all.cur += 0.1;
    });
  });
  await page.waitForTimeout(300);
  return page;
}

const st = (page) => page.evaluate(() => {
  const g = window.__gk, s = g.playScene, r = s.run;
  const live = (s.enemies || []).filter((e) => e.alive);
  const zones = (s.blessingOverlay || []).filter((o) => o.getData && o.getData('blessingId')).map((o) => o.getData('blessingId'));
  const b = s.bossState;
  return {
    scenes: g.activeScenes, phase: r.phase, t: r.timeLeft, wt: s.worldTime, x: s.heroX, y: s.heroY, lv: r.level, hp: r.hp,
    kills: r.stats.kills, quota: s.gateQuota, boss: b?.hp ?? null, bossMax: b?.maxHp ?? null, bx: s.bossX, by: s.bossY, zones,
    enemies: live.map((e) => ({ x: e.x, y: e.y })),
  };
});
const held = new Set();
async function keys(page, want) {
  for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
const dirKeys = (dx, dy, tol = 12) => { const k = []; if (dx > tol) k.push('KeyD'); if (dx < -tol) k.push('KeyA'); if (dy > tol) k.push('KeyS'); if (dy < -tol) k.push('KeyW'); return k; };
const summ = (k) => { const l = [...k.list, ...(k.cur >= 0.1 ? [k.cur] : [])]; return { max: r1(Math.max(0, ...l)), mean: l.length ? r1(l.reduce((a, b) => a + b, 0) / l.length) : 0, n: l.length, total: r1(l.reduce((a, b) => a + b, 0)) }; };

async function runBot(page, run) {
  const m = { loop: LOOP, run, gateOpenAt: null, bossAt: null, tAtBoss: null };
  let lastDash = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 360000) {
    const s = await st(page);
    if (!s.scenes.includes('Play') || s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing') {
      await keys(page, []);
      const idx = Math.floor(Math.random() * Math.max(1, s.zones.length));
      await page.keyboard.press(String(idx + 1)); await page.waitForTimeout(200); continue;
    }
    // PREP OVERLAY (1.6.0): the gate opens run.phase 'bossPrep' with 3 cards; press PREP (default 1). No-op on 1.5.2.
    if (s.phase === 'bossPrep') { if (m.tAtGate == null) m.tAtGate = r1(s.t); await keys(page, []); await page.keyboard.press('Digit' + PREP); await page.waitForTimeout(200); continue; }
    if (m.gateOpenAt === null && s.kills >= s.quota) m.gateOpenAt = r1(s.wt);
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') {
      if (m.bossAt === null) { m.bossAt = r1(s.wt); m.tAtBoss = r1(s.t); if (m.tAtGate == null) m.tAtGate = m.tAtBoss; m.bossMax = s.bossMax; m.lvAtBoss = s.lv; }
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
  const e = await page.evaluate(() => {
    const sc = window.__gk.playScene, r = sc.run, B = window.__bm; const prep = r.bossPrep ?? null;
    return { wt: sc.worldTime, t: r.timeLeft, lv: r.level, kills: r.stats.kills, quota: sc.gateQuota, boss: sc.bossState?.hp ?? null, hp: r.hp, maxHp: r.maxHp,
      ranks: { ...r.blessings }, scenes: window.__gk.activeScenes, loop: r.loop, hpMin: B.hpMin, near: B.near, all: B.all, samples: B.samples, firstInputAt: window.__firstInputAt, prep };
  });
  const reason = e.scenes.includes('GKGameOver') ? (e.boss === 0 ? 'win' : e.hp <= 0 ? 'defeat' : 'timeout') : 'bot-timeout';
  Object.assign(m, {
    gameLoop: e.loop, prep: e.prep, result: reason, activeSec: r1(e.wt), bossFightSec: m.bossAt !== null ? r1(e.wt - m.bossAt) : null,
    hpMin: Math.round(e.hpMin), hpEnd: Math.round(e.hp), maxHp: e.maxHp, tLeftEnd: r1(e.t), kills: e.kills, quota: e.quota, lv: e.lv,
    picks: Object.values(e.ranks).reduce((a, b) => a + b, 0), ranks: e.ranks, bossHpLeft: e.boss,
    emptyNear: summ(e.near), emptyAll: summ(e.all), firstInputAt: e.firstInputAt == null ? null : r1(e.firstInputAt), samples: e.samples,
  });
  return m;
}

for (let i = 1; i <= RUNS; i++) { const page = await open(); console.log(JSON.stringify(await runBot(page, i))); await page.context().close(); }
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
