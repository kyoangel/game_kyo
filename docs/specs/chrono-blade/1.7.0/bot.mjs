// Chrono Blade design-principle bot (1.7.0; copied from 1.6.0/bot.mjs). Derived from overnight/playtest/verify3.mjs ("random" hunt bot).
// BOT_MODE (env):
//   hunt    (default) the 1.6.0 random hunt bot: chases the nearest enemy, dashes (Space) every >= 420 ms when close, random blessings.
//   slow    same movement, attacks at half the rate: every auto-cleave doubles the swing cooldown the game just set, and dashes
//           need >= 840 ms between them. Implemented as a bot-side wrapper on the scene instance (tryAutoCleave); game code is untouched.
//   noparry never reflects a fireball: never picks the fireball-parry blessing; never presses dash in the boss fight while an unreflected
//           fireball is within 320 px; and a wrapper on executeCleave drops any boss-phase cleave/dash-cleave that could reach an
//           unreflected fireball (range + 80 px). Reflects are counted (run.stats.parries during the boss fight) to prove 0.
// Extra metrics (1.7.0): nearDensity = mean live enemies within 450 px (same overworld window as the gap metric); bossReflects;
//   bossHpLostPct = HP actually lost in the boss fight (wrapper on damageHero, before healing) / max HP at boss entry * 100;
//   bossHpLeftPct at the end; ddaDebug min/max per numeric field if window.__gk.playScene.ddaDebug exists.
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
const MODE = process.env.BOT_MODE || 'hunt';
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
  await ctx.addInitScript((mode) => { window.__botMode = mode; }, MODE);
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
    const S = window.__bm = { near: mk(), all: mk(), next: 0, samples: 0, hpMin: Infinity, loop: s.run.loop, densSum: 0, densN: 0, bossLost: 0, dda: null, ddaN: 0, skipped: 0 };
    const mode = window.__botMode;
    // HP actually lost in the boss fight (damage after reduction / shield), healing not subtracted.
    const dmg = s.damageHero;
    s.damageHero = function (...a) { const boss = this.run.phase === 'boss'; const hp = this.run.hp; const r = dmg.apply(this, a); if (boss) S.bossLost += Math.max(0, hp - this.run.hp); return r; };
    if (mode === 'slow') {
      const auto = s.tryAutoCleave;
      s.tryAutoCleave = function (...a) { const before = this.swingCooldown; const r = auto.apply(this, a); if (this.swingCooldown > before) this.swingCooldown *= 2; return r; };
    }
    if (mode === 'noparry') {
      const cleave = s.executeCleave;
      s.executeCleave = function (aim, isDash, isEcho) {
        if (this.run.phase === 'boss' && (isDash || this.run.blessings['fireball-parry'])) {
          const reach = 260 + 80; // generous: dash range (cleaveRange * 1.25) + parry padding stays below this
          if ((this.bossProjectiles || []).some((p) => !p.parried && Math.hypot(p.x - this.heroX, p.y - this.heroY) < reach)) { S.skipped++; return; }
        }
        return cleave.call(this, aim, isDash, isEcho);
      };
    }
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
      S.densSum += live.filter((e) => Math.hypot(e.x - s.heroX, e.y - s.heroY) <= 450).length; S.densN++;
    });
    s.events.on('postupdate', () => {
      const d = s.ddaDebug; if (!d || typeof d !== 'object') return;
      S.dda ||= {}; S.ddaN++;
      for (const [k, v] of Object.entries(d)) if (typeof v === 'number') { const o = (S.dda[k] ||= { min: v, max: v }); o.min = Math.min(o.min, v); o.max = Math.max(o.max, v); }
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
    kills: r.stats.kills, parries: r.stats.parries, quota: s.gateQuota, boss: b?.hp ?? null, bossMax: b?.maxHp ?? null, bx: s.bossX, by: s.bossY, zones,
    enemies: live.map((e) => ({ x: e.x, y: e.y })),
    projs: (s.bossProjectiles || []).filter((p) => !p.parried).map((p) => ({ x: p.x, y: p.y })),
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
  const DASH_GAP = MODE === 'slow' ? 840 : 420;
  while (Date.now() - t0 < 360000) {
    const s = await st(page);
    if (!s.scenes.includes('Play') || s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing') {
      await keys(page, []);
      let idx = Math.floor(Math.random() * Math.max(1, s.zones.length));
      if (MODE === 'noparry') { const ok = s.zones.map((z, i) => [z, i]).filter(([z]) => z !== 'fireball-parry'); if (ok.length) idx = ok[Math.floor(Math.random() * ok.length)][1]; }
      await page.keyboard.press(String(idx + 1)); await page.waitForTimeout(200); continue;
    }
    // PREP OVERLAY (1.6.0): the gate opens run.phase 'bossPrep' with 3 cards; press PREP (default 1). No-op on 1.5.2.
    if (s.phase === 'bossPrep') { if (m.tAtGate == null) m.tAtGate = r1(s.t); await keys(page, []); await page.keyboard.press('Digit' + PREP); await page.waitForTimeout(200); continue; }
    if (m.gateOpenAt === null && s.kills >= s.quota) m.gateOpenAt = r1(s.wt);
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') {
      if (m.bossAt === null) { m.bossAt = r1(s.wt); m.tAtBoss = r1(s.t); m.parriesAtBoss = s.parries; m.maxHpAtBoss = await page.evaluate(() => window.__gk.playScene.run.maxHp); m.hpAtBoss = s.hp; if (m.tAtGate == null) m.tAtGate = m.tAtBoss; m.bossMax = s.bossMax; m.lvAtBoss = s.lv; }
      tx = s.bx - 110; ty = s.by + 90;
      const fbNear = s.projs.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 320);
      if (Date.now() - lastDash > DASH_GAP && Math.hypot(s.bx - s.x, s.by - s.y) < 260 && !(MODE === 'noparry' && fbNear)) { await page.keyboard.press('Space'); lastDash = Date.now(); }
    } else if (s.kills < s.quota) {
      let bd = 1e9; for (const e of s.enemies) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; tx = e.x; ty = e.y; } }
      if (bd === 1e9) { tx = 1000; ty = 800; }
      if (bd < 170 && Date.now() - lastDash > DASH_GAP) { await page.keyboard.press('Space'); lastDash = Date.now(); }
    } else { tx = 1000; ty = 210; }
    await keys(page, dirKeys(tx - s.x, ty - s.y));
    await page.waitForTimeout(60);
  }
  await keys(page, []);
  const e = await page.evaluate(() => {
    const sc = window.__gk.playScene, r = sc.run, B = window.__bm; const prep = r.bossPrep ?? null;
    return { wt: sc.worldTime, t: r.timeLeft, lv: r.level, kills: r.stats.kills, quota: sc.gateQuota, boss: sc.bossState?.hp ?? null, hp: r.hp, maxHp: r.maxHp,
      ranks: { ...r.blessings }, scenes: window.__gk.activeScenes, loop: r.loop, parries: r.stats.parries, bossMaxHp: sc.bossState?.maxHp ?? null, densSum: B.densSum, densN: B.densN, bossLost: B.bossLost, dda: B.dda, ddaN: B.ddaN, skipped: B.skipped, hpMin: B.hpMin, near: B.near, all: B.all, samples: B.samples, firstInputAt: window.__firstInputAt, prep };
  });
  const bossLostPct = m.bossAt !== null && m.maxHpAtBoss ? Math.round(e.bossLost / m.maxHpAtBoss * 1000) / 10 : null;
  const reason = e.scenes.includes('GKGameOver') ? (e.boss === 0 ? 'win' : e.hp <= 0 ? 'defeat' : 'timeout') : 'bot-timeout';
  Object.assign(m, {
    mode: MODE, nearDensity: e.densN ? Math.round(e.densSum / e.densN * 100) / 100 : null,
    bossReflects: m.bossAt !== null ? e.parries - m.parriesAtBoss : null, bossHpLost: e.bossLost, bossHpLostPct: bossLostPct,
    bossHpLeftPct: e.boss != null && e.bossMaxHp ? Math.round(e.boss / e.bossMaxHp * 1000) / 10 : null, noparrySkips: e.skipped, ddaDebug: e.dda, ddaSamples: e.ddaN,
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
