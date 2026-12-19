// Chrono Blade 1.9.0 verifier bot. Movement and metrics are inherited from the difficulty harness.
// BOT_MODE: hunt (default), slow (half attack rate), noparry (defaults to BOT_PARRY=none),
// nopad (disables forge/anvil purchases), humanish (skips selected fans).
// BOT_PARRY: perfect (25 ms timing deviation), skilled (60 ms, default), casual (110 ms, 80 ms early),
// mash (180 ms press cadence), hold (one press), or none. Guard edges run inside the page on postupdate.
// Shift dashes. Per-run parry counts, perfect rate, and Chrono Break count come from the game.
// PADSEEK=1 (env, any mode except nopad): in the overworld, when run gold covers the cheaper affordable forge/anvil rank, walk to that
//   pad and stand on it until bought. Off by default: the 1.6/1.7 hunt bot only bought pads by walking over them, so without PADSEEK
//   the hunt-vs-nopad comparison measures incidental purchases only.
// TIER=easy|beginner|normal|hard|demon (env): writes difficulty = TIER, ddaSteps = {all tiers: 0, TIER: DDA_STEP} and
//   clearedTiers = all five tiers into the seed save (1.8.0 MetaSave fields). DDA_STEP=-2..2, default 0. Without TIER the seed is
//   unchanged. 1.7.1's sanitizeMeta drops these fields, so TIER is ignored there. Fresh camp (loop-1 seed) by default.
// Metrics added (difficulty): shards (results RunSummary.shardsEarned from registry 'chronoBlade:lastRun'), gateOpenAt (s of game time
//   when kills >= quota), hpAtBossPct / hpEndPct (% of max HP), padBuys {forge, anvil}, fans {seen, inReach, ignored, reflected,
//   reflectRate}, tierDebug min/max per numeric field (+ last string fields) if playScene.tierDebug exists, seedTier (difficulty read
//   back from the seeded save before the game loads) and savedTierAfterRun (difficulty in the save after the run; null on 1.7.1).
// After all runs: one "SUMMARY {...}" line for the cell: win %, medians, expected shards per minute = mean shards over all runs /
//   (mean activeSec / 60).
// Usage:  BOT_URL=http://127.0.0.1:5289/ [BOT_MODE=..] [TIER=..] [DDA_STEP=..] node bot.mjs <loop> [runs=3]
//   <loop> is 1 | 3 | 6 | 10 and picks the meta seed below (SEED env, if set, overrides it). Run cells sequentially.
// Overworld empty-gap sampler as before (100 ms game-time grid; phase 'overworld', first input to kills >= gateQuota).
//   hitsWhileOnPad counts damage taken within three seconds after pad purchases.
// PREP OVERLAY (1.6.0+): phase 'bossPrep' -> press PREP env (1/2/3, default 1).
import { chromium } from 'playwright';

const LOOP = Number(process.argv[2] || 1);
const RUNS = Number(process.argv[3] || 3);
const URL = process.env.BOT_URL || 'http://127.0.0.1:5289/';
const MODE = process.env.BOT_MODE || 'hunt';
const BOT_PARRY = process.env.BOT_PARRY || (MODE === 'noparry' ? 'none' : 'skilled');
if (!['perfect', 'skilled', 'casual', 'mash', 'hold', 'none'].includes(BOT_PARRY)) {
  throw new Error('Unknown BOT_PARRY ' + BOT_PARRY);
}
const PREP = process.env.PREP || '1';
const PADSEEK = process.env.PADSEEK === '1' && MODE !== 'nopad';
const HUMANISH_P = Number(process.env.HUMANISH_P ?? 0.4);
const TIERS = ['easy', 'beginner', 'normal', 'hard', 'demon'];
const TIER = process.env.TIER || '';
const DDA_STEP = Number(process.env.DDA_STEP ?? 0);
if (TIER && !TIERS.includes(TIER)) throw new Error('TIER must be one of ' + TIERS.join('|'));
if (!Number.isInteger(DDA_STEP) || DDA_STEP < -2 || DDA_STEP > 2) throw new Error('DDA_STEP must be -2..2');
if (!['hunt', 'slow', 'noparry', 'nopad', 'humanish'].includes(MODE)) throw new Error('unknown BOT_MODE ' + MODE);
const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const metaObj = (loop, u, weapons = ['sunblade']) => ({
  shards: 0, unlockedWeapons: weapons, equippedWeapon: 'sunblade', highestLoop: loop, selectedLoop: loop,
  upgrades: { hourglass: u[0], whetstone: u[1], vitality: u[2], greed: u[3], swiftness: u[4] },
});
const SEEDS = { 1: null, 3: metaObj(3, [2, 2, 2, 2, 1]), 6: metaObj(6, [5, 5, 4, 4, 2]), 10: metaObj(10, [5, 5, 5, 5, 5]) };
let seedObj = process.env.SEED ? JSON.parse(process.env.SEED) : SEEDS[LOOP] ?? null;
if (TIER) {
  seedObj ||= metaObj(1, [0, 0, 0, 0, 0]); // same values as sim.ts defaultMeta()
  seedObj = { ...seedObj, difficulty: TIER, ddaSteps: Object.fromEntries(TIERS.map((t) => [t, t === TIER ? DDA_STEP : 0])), clearedTiers: [...TIERS] };
}
const SEED = seedObj ? JSON.stringify(seedObj) : '';
const FORGE_COSTS = [18, 38, 70, 120], ANVIL_COSTS = [16, 34, 64, 110]; // sim.ts base costs (PADSEEK fallback only)
const PAD_COST_MULT = { easy: 0.8, beginner: 1, normal: 1.5, hard: 2, demon: 2.5 }; // difficulty.ts ruling 11 (fallback only)

const errors = [];
const browser = await chromium.launch();
const r1 = (n) => Math.round(n * 10) / 10;

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([key, seed]) => {
    window.addEventListener('keydown', () => { if (window.__firstInputAt == null) window.__firstInputAt = window.__gk?.playScene?.worldTime ?? 0; }, true);
    if (sessionStorage.getItem('i')) return;
    localStorage.clear(); localStorage.setItem('gk:lang', 'en'); if (seed) localStorage.setItem(key, seed); sessionStorage.setItem('i', '1');
    try { window.__seedTier = JSON.parse(localStorage.getItem(key) || 'null')?.difficulty ?? null; } catch { window.__seedTier = null; }
  }, [KEY, SEED]);
  await ctx.addInitScript(([mode, hp, parry]) => {
    window.__botMode = mode; window.__humanishP = hp; window.__botParry = parry;
  }, [MODE, HUMANISH_P, BOT_PARRY]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const mk = () => ({ cur: 0, list: [] });
    const S = window.__bm = { near: mk(), all: mk(), hitsWhileOnPad: 0, next: 0, samples: 0, hpMin: Infinity, loop: s.run.loop, densSum: 0, densN: 0, bossLost: 0,
      dda: null, ddaN: 0, skipped: 0, tier: null, tierStr: {}, tierN: 0,
      wt0: s.run.weaponTier ?? 0, at0: s.run.armorTier ?? 0, fanSeq: 0, fans: [], padNearSec: 0 };
    const mode = window.__botMode;
    // results.ts reads and clears registry 'chronoBlade:lastRun', so capture the RunSummary when PlayScene writes it.
    const reg = s.game.registry; const set = reg.set;
    reg.set = function (k, v, ...a) { if (k === 'chronoBlade:lastRun' && v) S.summary = { ...v }; return set.call(this, k, v, ...a); };
    const dmg = s.damageHero;
    s.damageHero = function (...a) { const boss = this.run.phase === 'boss'; const hp = this.run.hp; const r = dmg.apply(this, a); if (boss) S.bossLost += Math.max(0, hp - this.run.hp); if (this.activeSeconds - this.lastPadPurchaseAt <= 3 && hp > this.run.hp) S.hitsWhileOnPad++; return r; };
    if (mode === 'slow') {
      const auto = s.tryAutoCleave;
      s.tryAutoCleave = function (...a) { const before = this.swingCooldown; const r = auto.apply(this, a); if (this.swingCooldown > before) this.swingCooldown *= 2; return r; };
    }
    // Fan tracking (all modes): tag the projectiles each fireBossFan call adds; humanish decides to ignore the whole fan here.
    if (typeof s.fireBossFan === 'function') {
      const fan = s.fireBossFan;
      s.fireBossFan = function (...a) {
        const before = new Set(this.bossProjectiles || []);
        const r = fan.apply(this, a);
        const f = { id: ++S.fanSeq, ignored: mode === 'humanish' && Math.random() < window.__humanishP, inReach: false, reflected: false, projs: [] };
        for (const p of this.bossProjectiles || []) if (!before.has(p)) { p.__fan = f.id; p.__ignored = f.ignored; f.projs.push(p); }
        S.fans.push(f);
        return r;
      };
    }
    // Count reflects at the source: a reflected fireball can hit the boss and be spliced out before any postupdate sample sees it.
    if (typeof s.parryProjectile === 'function') {
      const parry = s.parryProjectile;
      s.parryProjectile = function (fb, ...a) {
        const f = fb && fb.__fan ? S.fans.find((x) => x.id === fb.__fan) : null;
        if (f) { f.reflected = true; f.inReach = true; if (f.ignored) S.ignoredReflects = (S.ignoredReflects || 0) + 1; }
        return parry.call(this, fb, ...a);
      };
    }
    const profile = window.__botParry;
    const queryModel = new URLSearchParams(location.search).get('parry');
    const release = (queryModel ?? localStorage.getItem('gk:cb:parryModel')) === 'release';
    const timingSpread = { perfect: 25, skilled: 60, casual: 110 };
    const gaussian = () => Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, Math.random()))) * Math.cos(2 * Math.PI * Math.random());
    let forecast = null;
    let edgeAt = 0;
    let pressAt = 0;
    let attempted = false;
    let pressedForRelease = false;
    let heldOnce = false;
    let nextMash = 0;
    let releaseAt = -Infinity;
    let priorContacts = 0;
    s.events.on('postupdate', () => {
      if (profile === 'none' || s.runEnded || s.pausedByUser
        || !['overworld', 'boss'].includes(s.run.phase)) return;
      const now = s.worldTime * 1000;
      if (s.counterWindowUntil > now) { s.guardUp(); forecast = null; attempted = false; pressedForRelease = false; return; }
      if (profile === 'hold') {
        if (!heldOnce) {
          s.guardDown();
          heldOnce = true;
        }
        return;
      }
      if (profile === 'mash') {
        if (now >= nextMash) {
          s.guardDown();
          nextMash = now + 180;
          releaseAt = now + 30;
        } else if (now >= releaseAt) s.guardUp();
        return;
      }
      const debug = s.parryDebug;
      const contacts = debug.counts.parry + debug.counts.block + debug.counts.hit;
      const predicted = s.predictNextImpactMs();
      const ignored = mode === 'humanish' && s.run.phase === 'boss'
        && s.bossProjectiles.some((p) => p.__ignored && !p.parried && Math.hypot(p.x - s.heroX, p.y - s.heroY) < 200)
        && !s.bossProjectiles.some((p) => !p.__ignored && !p.parried && Math.hypot(p.x - s.heroX, p.y - s.heroY) < 200);
      if (predicted === null || ignored || contacts !== priorContacts) {
        if (ignored && forecast !== null) S.skipped++;
        s.guardUp();
        forecast = null;
        priorContacts = contacts;
        return;
      }
      if (predicted > 650) return;
      const impact = now + predicted;
      if (forecast === null || (!attempted && !pressedForRelease && Math.abs(impact - forecast) > 100)) {
        forecast = impact;
        edgeAt = impact - (profile === 'casual' ? 80 : debug.windowMs / 2) + gaussian() * timingSpread[profile];
        pressAt = edgeAt - (release ? 200 : 0);
        attempted = false;
        pressedForRelease = false;
      }
      if (!attempted && !pressedForRelease && now >= pressAt) {
        s.guardDown();
        if (release) {
          pressedForRelease = true;
          edgeAt = Math.max(edgeAt, now + 200);
        } else attempted = true;
      }
      if (release && pressedForRelease && !attempted && now >= edgeAt) {
        s.guardUp();
        attempted = true;
      }
      if (attempted && now > forecast + 100) {
        s.guardUp();
        forecast = null;
      }
    });
    const close = (k) => { if (k.cur >= 0.1) k.list.push(k.cur); k.cur = 0; };
    let lastPre = null;
    s.events.on('preupdate', () => {
      // padNearSec (all modes): game seconds the hero stood within the 56 px purchase radius of a forge/anvil pad.
      const wt = s.worldTime; const dt = lastPre == null ? 0 : Math.max(0, Math.min(0.1, wt - lastPre)); lastPre = wt;
      if ((s.pads || []).some((p) => p.kind !== 'fountain' && Math.hypot(p.x - s.heroX, p.y - s.heroY) <= 56)) S.padNearSec += dt;
      // nopad: keep forge/anvil pads near the hero on cooldown so the game's canUse check fails (no purchase can complete).
      if (mode !== 'nopad') return;
      for (const p of s.pads || []) if (p.kind !== 'fountain' && Math.hypot(p.x - s.heroX, p.y - s.heroY) < 90) p.cooldown = Math.max(p.cooldown, 1);
    });
    s.events.on('postupdate', () => {
      for (const f of S.fans) {
        if (f.reflected && f.inReach) continue;
        for (const p of f.projs) {
          if (p.parried) f.reflected = true;
          if (!f.inReach && Math.hypot(p.x - s.heroX, p.y - s.heroY) < 340) f.inReach = true;
        }
      }
    });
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
    const minmax = (obj, into) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') { const o = (into[k] ||= { min: v, max: v }); o.min = Math.min(o.min, v); o.max = Math.max(o.max, v); } };
    s.events.on('postupdate', () => {
      const d = s.ddaDebug; if (d && typeof d === 'object') { S.dda ||= {}; S.ddaN++; minmax(d, S.dda); }
      const t = s.tierDebug; if (t && typeof t === 'object') {
        S.tier ||= {}; S.tierN++; minmax(t, S.tier);
        for (const [k, v] of Object.entries(t)) if (typeof v === 'string' || typeof v === 'boolean') S.tierStr[k] = v;
      }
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
    kills: r.stats.kills, parries: r.stats.parries, counterWindows: r.stats.counterWindows, counterConsumed: r.stats.counterConsumed, bossStuns: r.stats.bossStuns, perfectParries: r.stats.perfectParries, shockwaves: r.stats.shockwaves, counterWindowUntil: s.counterWindowUntil, quota: s.gateQuota, boss: b?.hp ?? null, bossMax: b?.maxHp ?? null, bx: s.bossX, by: s.bossY, zones,
    impactMs: s.predictNextImpactMs(), guardHeld: s.parryDebug.guardHeld,
    gold: r.gold, wTier: r.weaponTier, aTier: r.armorTier,
    pads: (s.pads || []).map((p) => { const m = /\d+/.exec(p.costText?.text ?? ''); return { kind: p.kind, x: p.x, y: p.y, cost: m ? Number(m[0]) : null, label: p.costText?.text ?? null }; }),
    padCostMult: s.tierDebug?.padCostMult ?? null,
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
const pct = (a, b) => (a != null && b ? Math.round(a / b * 1000) / 10 : null);

const NOPAD_VISIT = process.env.NOPAD_VISIT === '1' && MODE === 'nopad';
let visit = null; // NOPAD_VISIT state per run: { forge: msOnPad, anvil: msOnPad, last }
function padTarget(s) {
  if (NOPAD_VISIT && s.phase === 'overworld' && s.kills < s.quota && s.gold >= Math.max(FORGE_COSTS[0], ANVIL_COSTS[0])) {
    const now = Date.now();
    for (const kind of ['forge', 'anvil']) {
      if (visit[kind] >= 1500) continue;
      const p = s.pads.find((q) => q.kind === kind); if (!p) continue;
      if (Math.hypot(p.x - s.x, p.y - s.y) <= 40) visit[kind] += visit.last ? now - visit.last : 0;
      visit.last = now;
      return p;
    }
  }
  if (!PADSEEK || s.phase !== 'overworld' || s.kills >= s.quota) return null;
  const opts = [];
  // Price = the game's own pad label (refreshPadLabels -> padUpgradeCost, scaled by the tier's padCostMult); 'MAX' has no digits.
  // Fallback when no label is readable: base cost x (tierDebug.padCostMult ?? PAD_COST_MULT[TIER] ?? 1), rounded like sim.ts.
  const mult = s.padCostMult ?? PAD_COST_MULT[TIER] ?? 1;
  const price = (kind, base) => { const p = s.pads.find((q) => q.kind === kind); if (p && p.label != null) return p.cost; return base == null ? null : Math.round(base * mult); };
  const fc = price('forge', FORGE_COSTS[s.wTier]), ac = price('anvil', ANVIL_COSTS[s.aTier]);
  if (fc != null && s.gold >= fc) opts.push(['forge', fc]);
  if (ac != null && s.gold >= ac) opts.push(['anvil', ac]);
  if (!opts.length) return null;
  opts.sort((a, b) => a[1] - b[1]);
  return s.pads.find((p) => p.kind === opts[0][0]) ?? null;
}

async function runBot(page, run) {
  const m = { loop: LOOP, run, gateOpenAt: null, bossAt: null, tAtBoss: null };
  visit = { forge: 0, anvil: 0, last: 0 };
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
    if (s.phase === 'bossPrep') { if (m.tAtGate == null) m.tAtGate = r1(s.t); await keys(page, []); await page.keyboard.press('Digit' + PREP); await page.waitForTimeout(200); continue; }
    if (m.gateOpenAt === null && s.kills >= s.quota) m.gateOpenAt = r1(s.wt);
    let tx = s.x, ty = s.y;
    if (s.phase === 'boss') {
      if (m.bossAt === null) { m.bossAt = r1(s.wt); m.tAtBoss = r1(s.t); m.maxHpAtBoss = await page.evaluate(() => window.__gk.playScene.run.maxHp); m.hpAtBoss = s.hp; if (m.tAtGate == null) m.tAtGate = m.tAtBoss; m.bossMax = s.bossMax; m.lvAtBoss = s.lv; }
      tx = s.bx - 110; ty = s.by + 90;
      const hold = BOT_PARRY !== 'none' && BOT_PARRY !== 'hold'
        && (s.guardHeld || (s.impactMs !== null && s.impactMs < 230));
      if (Date.now() - lastDash > DASH_GAP && Math.hypot(s.bx - s.x, s.by - s.y) < 260 && !hold) { await page.keyboard.press('Shift'); lastDash = Date.now(); }
    } else if (s.kills < s.quota) {
      const pad = padTarget(s);
      if (pad) { tx = pad.x; ty = pad.y; }
      else {
        let bd = 1e9; for (const e of s.enemies) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; tx = e.x; ty = e.y; } }
        if (bd === 1e9) { tx = 1000; ty = 800; }
        if (bd < 170 && Date.now() - lastDash > DASH_GAP) { await page.keyboard.press('Shift'); lastDash = Date.now(); }
      }
    } else { tx = 1000; ty = 210; }
    await keys(page, dirKeys(tx - s.x, ty - s.y, PADSEEK || NOPAD_VISIT ? 6 : 12));
    await page.waitForTimeout(60);
  }
  await keys(page, []);
  await page.waitForTimeout(800); // let the results summary land in the registry (victory delays gameOver by 650 ms)
  const e = await page.evaluate((key) => {
    const sc = window.__gk.playScene, r = sc.run, B = window.__bm; const prep = r.bossPrep ?? null;
    const sum = B.summary ?? null;
    const seedTier = window.__seedTier ?? null;
    let savedTier = null; try { savedTier = JSON.parse(localStorage.getItem(key) || 'null')?.difficulty ?? null; } catch { /* ignore */ }
    const fans = B.fans;
    return { wt: sc.worldTime, t: r.timeLeft, lv: r.level, kills: r.stats.kills, quota: sc.gateQuota, boss: sc.bossState?.hp ?? null, hp: r.hp, maxHp: r.maxHp,
      ranks: { ...r.blessings }, scenes: window.__gk.activeScenes, loop: r.loop, parries: r.stats.parries, counterWindows: r.stats.counterWindows, counterConsumed: r.stats.counterConsumed, bossStuns: r.stats.bossStuns, perfectParries: r.stats.perfectParries, shockwaves: r.stats.shockwaves, bossMaxHp: sc.bossState?.maxHp ?? null, densSum: B.densSum, densN: B.densN, bossLost: B.bossLost, hitsWhileOnPad: B.hitsWhileOnPad, dda: B.dda, ddaN: B.ddaN, skipped: B.skipped, hpMin: B.hpMin, near: B.near, all: B.all, samples: B.samples, firstInputAt: window.__firstInputAt, prep,
      bossReflects: fans.filter((fan) => fan.reflected).length,
      parry: { ...sc.parryDebug.counts, rate: sum?.perfectRate ?? (r.stats.parries / Math.max(1, r.stats.parries + r.stats.blocks + r.stats.parryableHitsTaken)) },
      chronoBreaks: r.stats.chronoBreaks,
      shards: sum?.shardsEarned ?? null, sumReason: sum?.reason ?? null,
      padBuys: { forge: (r.weaponTier ?? 0) - B.wt0, anvil: (r.armorTier ?? 0) - B.at0 }, padNearSec: Math.round(B.padNearSec * 10) / 10, gold: r.gold,
      fans: { seen: fans.length, inReach: fans.filter((f) => f.inReach).length, ignored: fans.filter((f) => f.ignored).length,
        ignoredInReach: fans.filter((f) => f.ignored && f.inReach).length, reflected: fans.filter((f) => f.reflected).length,
        reflectedInReach: fans.filter((f) => f.reflected && f.inReach).length,
        attemptedInReach: fans.filter((f) => !f.ignored && f.inReach).length, ignoredButReflected: B.ignoredReflects || 0 },
      tier: B.tier, tierStr: B.tierStr, tierN: B.tierN, seedTier, savedTier };
  }, KEY);
  const bossLostPct = m.bossAt !== null && m.maxHpAtBoss ? Math.round(e.bossLost / m.maxHpAtBoss * 1000) / 10 : null;
  const reason = e.scenes.includes('GKGameOver') ? (e.boss === 0 ? 'win' : e.hp <= 0 ? 'defeat' : 'timeout') : 'bot-timeout';
  Object.assign(m, {
    mode: MODE, parryProfile: BOT_PARRY, parry: e.parry, counterWindows: e.counterWindows, counterConsumed: e.counterConsumed, bossStuns: e.bossStuns, perfectParries: e.perfectParries, shockwaves: e.shockwaves, chronoBreaks: e.chronoBreaks, tierEnv: TIER || null, ddaStepEnv: TIER ? DDA_STEP : null, padSeek: PADSEEK, seedTier: e.seedTier, savedTierAfterRun: e.savedTier,
    nearDensity: e.densN ? Math.round(e.densSum / e.densN * 100) / 100 : null,
    bossReflects: m.bossAt !== null ? e.bossReflects : null, bossHpLost: e.bossLost, bossHpLostPct: bossLostPct,
    bossHpLeftPct: pct(e.boss, e.bossMaxHp), noparrySkips: e.skipped, ddaDebug: e.dda, ddaSamples: e.ddaN,
    tierDebug: e.tier ? { ...e.tier, ...e.tierStr } : null, tierSamples: e.tierN,
    gameLoop: e.loop, prep: e.prep, result: reason, activeSec: r1(e.wt), bossFightSec: m.bossAt !== null ? r1(e.wt - m.bossAt) : null,
    hpAtBossPct: pct(m.hpAtBoss, m.maxHpAtBoss), hpEndPct: pct(Math.max(0, e.hp), e.maxHp),
    hpMin: Math.round(e.hpMin), hpEnd: Math.round(e.hp), maxHp: e.maxHp, tLeftEnd: r1(e.t), kills: e.kills, quota: e.quota, lv: e.lv,
    shards: e.shards, summaryReason: e.sumReason, padBuys: e.padBuys, padNearSec: e.padNearSec, goldEnd: e.gold,
    fans: { ...e.fans, reflectRate: e.fans.inReach ? Math.round(e.fans.reflectedInReach / e.fans.inReach * 100) / 100 : null },
    picks: Object.values(e.ranks).reduce((a, b) => a + b, 0), ranks: e.ranks, bossHpLeft: e.boss,
    emptyNear: summ(e.near), hitsWhileOnPad: e.hitsWhileOnPad, emptyAll: summ(e.all), firstInputAt: e.firstInputAt == null ? null : r1(e.firstInputAt), samples: e.samples,
  });
  return m;
}

const med = (a) => { const l = a.filter((v) => v != null).sort((x, y) => x - y); if (!l.length) return null; const h = l.length >> 1; return r1(l.length % 2 ? l[h] : (l[h - 1] + l[h]) / 2); };
const mean = (a) => { const l = a.filter((v) => v != null); return l.length ? l.reduce((x, y) => x + y, 0) / l.length : null; };
const all = [];
for (let i = 1; i <= RUNS; i++) { const page = await open(); const m = await runBot(page, i); all.push(m); console.log(JSON.stringify(m)); await page.context().close(); }
const wins = all.filter((m) => m.result === 'win').length;
const meanShards = mean(all.map((m) => m.shards)), meanSec = mean(all.map((m) => m.activeSec));
const parry = all.reduce((sum, m) => ({
  parry: sum.parry + m.parry.parry, block: sum.block + m.parry.block,
  hit: sum.hit + m.parry.hit, tooLate: sum.tooLate + m.parry.tooLate,
}), { parry: 0, block: 0, hit: 0, tooLate: 0 });
const parryRate = parry.parry / Math.max(1, parry.parry + parry.block + parry.hit);
const fanIn = all.reduce((a, m) => a + m.fans.inReach, 0), fanRef = all.reduce((a, m) => a + m.fans.reflectedInReach, 0);
console.log('SUMMARY ' + JSON.stringify({
  loop: LOOP, mode: MODE, parryProfile: BOT_PARRY, parry: { ...parry, rate: parryRate },
  chronoBreaks: all.reduce((sum, m) => sum + m.chronoBreaks, 0), counterWindows: all.reduce((x, m) => x + m.counterWindows, 0), counterConsumed: all.reduce((x, m) => x + m.counterConsumed, 0), bossStuns: all.reduce((x, m) => x + m.bossStuns, 0), perfectParries: all.reduce((x, m) => x + m.perfectParries, 0), shockwaves: all.reduce((x, m) => x + m.shockwaves, 0), tier: TIER || null, ddaStep: TIER ? DDA_STEP : null, padSeek: PADSEEK, runs: all.length,
  winPct: Math.round(wins / all.length * 1000) / 10, results: all.map((m) => m.result),
  med: { activeSec: med(all.map((m) => m.activeSec)), gateOpenAt: med(all.map((m) => m.gateOpenAt)), hpAtBossPct: med(all.map((m) => m.hpAtBossPct)),
    hpEndPct: med(all.map((m) => m.hpEndPct)), bossFightSec: med(all.map((m) => m.bossFightSec)), shards: med(all.map((m) => m.shards)),
    emptyNearMax: med(all.map((m) => m.emptyNear.max)), nearDensity: med(all.map((m) => m.nearDensity)) },
  maxEmptyNear: Math.max(...all.map((m) => m.emptyNear.max)), 
  padBuysTotal: all.reduce((a, m) => a + m.padBuys.forge + m.padBuys.anvil, 0), padNearSecTotal: r1(all.reduce((a, m) => a + m.padNearSec, 0)),
  fanReflectRate: fanIn ? Math.round(fanRef / fanIn * 100) / 100 : null,
  meanShards: meanShards == null ? null : r1(meanShards), meanActiveSec: meanSec == null ? null : r1(meanSec),
  expectedShardsPerMin: meanShards != null && meanSec ? r1(meanShards / (meanSec / 60)) : null,
}));
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
