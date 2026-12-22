// Chrono Blade 1.11.2 single-button verifier bot.
// Tracks all 1.11.1 metrics plus releasesStartingCd, pgReleasesStartingCd, damageBySource (counter/dash/iai/auto),
// and supports DISABLE_COUNTER=1 diagnostic mode.
// Saves raw per-run JSONL lines to docs/specs/chrono-blade/1.11.2/matrix-logs/.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const LOOP = Number(process.argv[2] || 1);
const RUNS = Number(process.argv[3] || 3);
const URL = process.env.BOT_URL || 'http://127.0.0.1:5293/';
const PROFILE = process.env.BOT_PROFILE || 'perfect';
if (!['hold', 'perfect', 'iai', 'mash', 'kite'].includes(PROFILE)) {
  throw new Error('Unknown BOT_PROFILE: ' + PROFILE);
}
const TIMING = process.env.TIMING || 'expert';
if (!['expert', 'novice'].includes(TIMING)) {
  throw new Error('Unknown TIMING: ' + TIMING);
}
const DISABLE_COUNTER = process.env.DISABLE_COUNTER === '1';
const UPGRADES = process.env.UPGRADES || 'none';
const PREP = process.env.PREP || '1';
const PADSEEK = process.env.PADSEEK !== '0';
const TIERS = ['easy', 'beginner', 'normal', 'hard', 'demon'];
const TIER = process.env.TIER || 'normal';
const DDA_STEP = Number(process.env.DDA_STEP ?? 0);
const LOG_DIR = process.env.LOG_DIR || path.resolve('docs/specs/chrono-blade/1.11.2/matrix-logs');
const LOG_TAG = process.env.LOG_TAG || `${PROFILE}-${TIMING}${DISABLE_COUNTER ? '-nocounter' : ''}`;
fs.mkdirSync(LOG_DIR, { recursive: true });
const LOG_FILE = path.join(LOG_DIR, `${LOG_TAG}.jsonl`);

const KEY = 'gk:chrono-blade:v1:chronoBlade:meta';
const metaObj = (loop, u, weapons = ['sunblade']) => ({
  shards: 0, unlockedWeapons: weapons, equippedWeapon: 'sunblade', highestLoop: loop, selectedLoop: loop,
  upgrades: { hourglass: u[0], whetstone: u[1], vitality: u[2], greed: u[3], swiftness: u[4] },
});
const uVec = UPGRADES === 'maxed' ? [5, 5, 5, 5, 5] : [0, 0, 0, 0, 0];
let seedObj = process.env.SEED ? JSON.parse(process.env.SEED) : metaObj(LOOP, uVec);
seedObj = {
  ...seedObj,
  difficulty: TIER,
  ddaSteps: Object.fromEntries(TIERS.map((t) => [t, t === TIER ? DDA_STEP : 0])),
  clearedTiers: [...TIERS],
};
const SEED = JSON.stringify(seedObj);
const FORGE_COSTS = [18, 38, 70, 120], ANVIL_COSTS = [16, 34, 64, 110];
const PAD_COST_MULT = { easy: 0.8, beginner: 1, normal: 1.5, hard: 2, demon: 2.5 };

const jsErrors = [];
const netErrors = [];
const browser = await chromium.launch();
const r1 = (n) => Math.round(n * 10) / 10;

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([key, seed]) => {
    window.addEventListener('keydown', () => {
      if (window.__firstInputAt == null) window.__firstInputAt = window.__gk?.playScene?.worldTime ?? 0;
    }, true);
    if (sessionStorage.getItem('i')) return;
    localStorage.clear();
    localStorage.setItem('gk:lang', 'en');
    if (seed) localStorage.setItem(key, seed);
    sessionStorage.setItem('i', '1');
  }, [KEY, SEED]);
  await ctx.addInitScript(([profile, timing, disableCounter]) => {
    window.__botProfile = profile;
    window.__botTiming = timing;
    window.__disableCounter = disableCounter;
  }, [PROFILE, TIMING, DISABLE_COUNTER]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => jsErrors.push('pageerror: ' + e));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      if (txt.includes('ERR_CONNECTION_RESET') || txt.includes('ERR_SOCKET_NOT_CONNECTED')) netErrors.push(txt);
      else jsErrors.push('console: ' + txt);
    }
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(550);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const S = window.__bm = {
      hpMin: Infinity, loop: s.run.loop,
      wt0: s.run.weaponTier ?? 0, at0: s.run.armorTier ?? 0,
      summary: null,
      totalDmg: 0,
      cdDmg: 0,
      diedOnCd: false,
      projHitsTaken: 0,
      projDeflected: 0,
      projIaiPassed: 0,
      releasesStartingCd: 0,
      pgReleasesStartingCd: 0,
      pgEarnedThisHold: false,
      lastPgCount: 0,
      dmgDealt: { counter: 0, dash: 0, iai: 0, auto: 0 },
    };

    const reg = s.game.registry;
    const set = reg.set;
    reg.set = function (k, v, ...a) {
      if (k === 'chronoBlade:lastRun' && v) S.summary = { ...v };
      return set.call(this, k, v, ...a);
    };

    const dmg = s.damageHero;
    s.damageHero = function (...a) {
      const beforeHp = this.run.hp;
      const onCd = (this.parryDebug?.dashCooldownMs ?? 0) > 0;
      const r = dmg.apply(this, a);
      const lost = Math.max(0, beforeHp - this.run.hp);
      if (lost > 0) {
        S.totalDmg += lost;
        if (onCd) S.cdDmg += lost;
        if (this.run.hp <= 0 && onCd) S.diedOnCd = true;
      }
      return r;
    };

    const resHit = s.resolveIncomingHit;
    if (typeof resHit === 'function') {
      s.resolveIncomingHit = function (source, rawDmg) {
        const isProj = source && (source.kind === 'thrown' || source.kind === 'fireball');
        const res = resHit.apply(this, [source, rawDmg]);
        if (window.__disableCounter) this.counterWindowUntil = -Infinity;
        if (isProj) {
          if (res === 'parry') S.projDeflected++;
          else if (res === 'hit' || res === 'block') S.projHitsTaken++;
          else if (res === 'iai') S.projIaiPassed++;
        }
        return res;
      };
    }

    const origGuardUp = s.guardUp;
    s.guardUp = function (...a) {
      const beforeCd = this.parryDebug?.dashCooldownMs ?? 0;
      const r = origGuardUp.apply(this, a);
      const afterCd = this.parryDebug?.dashCooldownMs ?? 0;
      if (beforeCd === 0 && afterCd > 0) {
        S.releasesStartingCd++;
        if (S.pgEarnedThisHold) {
          S.pgReleasesStartingCd++;
          S.pgEarnedThisHold = false;
        }
      }
      return r;
    };

    const origCleave = s.executeCleave;
    if (typeof origCleave === 'function') {
      const totalTargetHp = (sc) => {
        let sum = 0;
        for (const e of sc.enemies || []) if (e.alive && e.hp > 0) sum += e.hp;
        if (sc.bossState && sc.bossState.hp > 0) sum += sc.bossState.hp;
        return sum;
      };
      s.executeCleave = function (aimAngle, isDash, isEcho = false, counterSlash = false, isIai = false) {
        const before = totalTargetHp(this);
        const r = origCleave.call(this, aimAngle, isDash, isEcho, counterSlash, isIai);
        const dealt = Math.max(0, before - totalTargetHp(this));
        if (dealt > 0) {
          const bucket = isIai ? 'iai' : isDash ? 'dash' : counterSlash ? 'counter' : 'auto';
          S.dmgDealt[bucket] += dealt;
        }
        return r;
      };
    }

    const profile = window.__botProfile;
    const timing = window.__botTiming;
    const gaussian = () => Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, Math.random()))) * Math.cos(2 * Math.PI * Math.random());

    let heldOnce = false;
    let nextMash = 0;
    let mashReleaseAt = -Infinity;

    let forecast = null;
    let pressAt = 0;
    let targetLead = 70;
    let attempted = false;
    let priorContacts = 0;

    s.events.on('postupdate', () => {
      if (window.__disableCounter) s.counterWindowUntil = -Infinity;
      if (s.runEnded || s.pausedByUser || !['overworld', 'boss'].includes(s.run.phase)) return;
      const r = s.run;
      if (r.phase !== 'blessing') S.hpMin = Math.min(S.hpMin, r.hp);

      const debug = s.parryDebug;
      if (!debug) return;
      if (debug.counts.perfectGuard > S.lastPgCount) {
        S.pgEarnedThisHold = true;
        S.lastPgCount = debug.counts.perfectGuard;
      }
      const now = s.worldTime * 1000;

      if (profile === 'hold') {
        if (!heldOnce) {
          s.guardDown();
          heldOnce = true;
        }
        return;
      }

      if (profile === 'mash' || profile === 'kite') {
        if (debug.dashCooldownMs > 0) {
          if (s.guard?.guardHeld) s.guardUp();
          return;
        }
        const period = profile === 'kite' ? 240 : 180;
        if (now >= nextMash) {
          s.guardDown();
          nextMash = now + period;
          mashReleaseAt = now + 35;
        } else if (now >= mashReleaseAt && debug.guardHeld) {
          s.guardUp();
        }
        return;
      }

      const contacts = debug.counts.parry + debug.counts.block + debug.counts.hit;
      const predicted = s.predictNextImpactMs();

      if (debug.dashCooldownMs > 0) {
        if (s.guard?.guardHeld) s.guardUp();
        forecast = null;
        attempted = false;
        priorContacts = contacts;
        return;
      }

      if (profile === 'perfect') {
        if (s.counterWindowUntil > now) {
          if (debug.guardHeld) s.guardUp();
          forecast = null;
          attempted = false;
          priorContacts = contacts;
          return;
        }
        if (contacts !== priorContacts) {
          if (debug.guardHeld) s.guardUp();
          forecast = null;
          attempted = false;
          priorContacts = contacts;
          return;
        }
        if (attempted) {
          if (now > forecast + 100 || (predicted === null && now > forecast + 20)) {
            if (debug.guardHeld) s.guardUp();
            forecast = null;
            attempted = false;
          }
          return;
        }
        if (predicted === null || predicted > 650) {
          if (debug.guardHeld) s.guardUp();
          forecast = null;
          return;
        }
        const impact = now + predicted;
        if (forecast === null || Math.abs(impact - forecast) > 100) {
          forecast = impact;
          const offset = timing === 'novice' ? debug.windowMs * 0.5 + 45 : debug.windowMs * 0.5;
          const spread = timing === 'novice' ? 95 : 22;
          pressAt = impact - offset + gaussian() * spread;
        }
        if (now >= pressAt && now - debug.lastPressMs >= 455) {
          s.guardDown();
          attempted = true;
        }
        return;
      }

      if (profile === 'iai') {
        if (contacts !== priorContacts) {
          if (debug.guardHeld) s.guardUp();
          forecast = null;
          attempted = false;
          priorContacts = contacts;
          return;
        }
        if (s.dashTimer > 0) return;

        if (!debug.guardHeld) {
          if (predicted === null || predicted > 500) {
            forecast = null;
            return;
          }
          if (now - debug.lastPressMs >= 455 && predicted >= 150) {
            s.guardDown();
            forecast = now + predicted;
            if (timing === 'expert') {
              targetLead = Math.max(15, Math.min(130, 70 + gaussian() * 22));
            } else {
              targetLead = 95 + gaussian() * 75;
            }
          }
          return;
        }

        if (predicted === null) {
          if (forecast !== null && now > forecast + 60) {
            s.guardUp();
            forecast = null;
          } else if (forecast === null) {
            s.guardUp();
          }
          return;
        }
        forecast = now + predicted;
        if (targetLead >= 0 && predicted <= targetLead) {
          s.guardUp();
          forecast = null;
        } else if (targetLead < 0 && now >= forecast - targetLead) {
          s.guardUp();
          forecast = null;
        }
      }
    });
  });
  await page.waitForTimeout(200);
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
    dashCooldownMs: s.parryDebug?.dashCooldownMs ?? 0,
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
const dirKeys = (dx, dy, tol = 12) => {
  const k = [];
  if (dx > tol) k.push('KeyD');
  if (dx < -tol) k.push('KeyA');
  if (dy > tol) k.push('KeyS');
  if (dy < -tol) k.push('KeyW');
  return k;
};
const pct = (a, b) => (a != null && b ? Math.round(a / b * 1000) / 10 : null);

function padTarget(s) {
  if (!PADSEEK || s.phase !== 'overworld' || s.kills >= s.quota) return null;
  const opts = [];
  const mult = s.padCostMult ?? PAD_COST_MULT[TIER] ?? 1;
  const price = (kind, base) => {
    const p = s.pads.find((q) => q.kind === kind);
    if (p && p.label != null) return p.cost;
    return base == null ? null : Math.round(base * mult);
  };
  const fc = price('forge', FORGE_COSTS[s.wTier]), ac = price('anvil', ANVIL_COSTS[s.aTier]);
  if (fc != null && s.gold >= fc) opts.push(['forge', fc]);
  if (ac != null && s.gold >= ac) opts.push(['anvil', ac]);
  if (!opts.length) return null;
  opts.sort((a, b) => a[1] - b[1]);
  return s.pads.find((p) => p.kind === opts[0][0]) ?? null;
}

function awayVector(x, y, tx, ty, cx, cy, sx, sy) {
  const dx = x - tx, dy = y - ty;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const tangX = -uy, tangY = ux;
  const pullX = (cx - x) / sx, pullY = (cy - y) / sy;
  return {
    tx: x + (ux * 1.0 + tangX * 0.55 + pullX * 0.4) * 150,
    ty: y + (uy * 1.0 + tangY * 0.55 + pullY * 0.4) * 150,
  };
}

async function runBot(page, run) {
  const m = { loop: LOOP, run, gateOpenAt: null, bossAt: null };
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const s = await st(page);
    if (!s.scenes.includes('Play') || s.scenes.includes('GKGameOver')) break;
    if (s.phase === 'blessing') {
      await keys(page, []);
      const idx = Math.floor(Math.random() * Math.max(1, s.zones.length));
      await page.keyboard.press(String(idx + 1));
      await page.waitForTimeout(200);
      continue;
    }
    if (s.phase === 'bossPrep') {
      await keys(page, []);
      await page.keyboard.press('Digit' + PREP);
      await page.waitForTimeout(200);
      continue;
    }
    if (m.gateOpenAt === null && s.kills >= s.quota) m.gateOpenAt = r1(s.wt);
    let tx = s.x, ty = s.y;
    const onCd = s.dashCooldownMs > 0 && PROFILE !== 'hold';

    if (s.phase === 'boss') {
      if (m.bossAt === null) {
        m.bossAt = r1(s.wt);
        m.maxHpAtBoss = await page.evaluate(() => window.__gk.playScene.run.maxHp);
        m.hpAtBoss = s.hp;
      }
      if (onCd || PROFILE === 'kite') {
        const dist = Math.hypot(s.x - s.bx, s.y - s.by);
        if (onCd || dist < 190) {
          const v = awayVector(s.x, s.y, s.bx, s.by, 640, 380, 560, 360);
          tx = v.tx; ty = v.ty;
        } else {
          tx = s.bx - 100; ty = s.by + 85;
        }
      } else {
        tx = s.bx - 95;
        ty = s.by + 85;
      }
    } else if (s.kills < s.quota) {
      const pad = padTarget(s);
      let bd = 1e9, nx = 1000, ny = 800;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - s.x, e.y - s.y);
        if (d < bd) { bd = d; nx = e.x; ny = e.y; }
      }
      if (onCd && bd < 240) {
        const v = awayVector(s.x, s.y, nx, ny, 1000, 800, 900, 700);
        tx = v.tx; ty = v.ty;
      } else if (pad) {
        tx = pad.x; ty = pad.y;
      } else if (bd === 1e9) {
        tx = 1000; ty = 800;
      } else if (PROFILE === 'kite' && bd < 185) {
        const v = awayVector(s.x, s.y, nx, ny, 1000, 800, 900, 700);
        tx = v.tx; ty = v.ty;
      } else {
        tx = nx; ty = ny;
      }
    } else {
      tx = 1000; ty = 210;
    }
    await keys(page, dirKeys(tx - s.x, ty - s.y, PADSEEK ? 6 : 12));
    await page.waitForTimeout(60);
  }
  await keys(page, []);
  await page.waitForTimeout(800);
  const e = await page.evaluate(() => {
    const sc = window.__gk.playScene, r = sc.run, B = window.__bm;
    const sum = B.summary ?? null;
    const counts = sc.parryDebug?.counts ?? {};
    return {
      wt: sc.worldTime, t: r.timeLeft, lv: r.level, kills: r.stats.kills, quota: sc.gateQuota,
      boss: sc.bossState?.hp ?? null, bossMaxHp: sc.bossState?.maxHp ?? null,
      hp: r.hp, maxHp: r.maxHp, hpMin: B.hpMin,
      scenes: window.__gk.activeScenes,
      perfectGuard: counts.perfectGuard ?? r.stats.perfectParries ?? 0,
      iai: counts.iai ?? r.stats.iais ?? 0,
      block: counts.block ?? r.stats.blocks ?? 0,
      hit: counts.hit ?? r.stats.parryableHitsTaken ?? 0,
      tooLate: counts.tooLate ?? 0,
      bossStuns: r.stats.bossStuns ?? 0,
      counterConsumed: r.stats.counterConsumed ?? 0,
      chronoBreaks: r.stats.chronoBreaks ?? 0,
      shards: sum?.shardsEarned ?? null,
      padBuys: { forge: (r.weaponTier ?? 0) - B.wt0, anvil: (r.armorTier ?? 0) - B.at0 },
      totalDmg: B.totalDmg,
      cdDmg: B.cdDmg,
      diedOnCd: B.diedOnCd,
      projHitsTaken: B.projHitsTaken,
      projDeflected: B.projDeflected,
      projIaiPassed: B.projIaiPassed,
      releasesStartingCd: B.releasesStartingCd,
      pgReleasesStartingCd: B.pgReleasesStartingCd,
      dmgDealt: {
        counter: Math.round(B.dmgDealt.counter),
        dash: Math.round(B.dmgDealt.dash),
        iai: Math.round(B.dmgDealt.iai),
        auto: Math.round(B.dmgDealt.auto),
      },
    };
  });
  const reason = e.scenes.includes('GKGameOver')
    ? (e.boss === 0 ? 'win' : e.hp <= 0 ? 'defeat' : 'timeout')
    : 'bot-timeout';
  Object.assign(m, {
    profile: PROFILE, timing: TIMING, disableCounter: DISABLE_COUNTER, upgrades: UPGRADES, tier: TIER,
    result: reason, activeSec: r1(e.wt),
    hpEndPct: pct(Math.max(0, e.hp), e.maxHp),
    bossHpLeftPct: pct(e.boss, e.bossMaxHp),
    kills: e.kills, quota: e.quota,
    perfectGuard: e.perfectGuard, iai: e.iai, block: e.block, hit: e.hit, tooLate: e.tooLate,
    bossStuns: e.bossStuns, counterConsumed: e.counterConsumed, chronoBreaks: e.chronoBreaks,
    releasesStartingCd: e.releasesStartingCd, pgReleasesStartingCd: e.pgReleasesStartingCd,
    dmgDealt: e.dmgDealt,
    totalDmg: e.totalDmg, cdDmg: e.cdDmg,
    cdDmgSharePct: e.totalDmg > 0 ? r1((e.cdDmg / e.totalDmg) * 100) : 0,
    diedOnCd: e.diedOnCd,
    projHitsTaken: e.projHitsTaken, projDeflected: e.projDeflected, projIaiPassed: e.projIaiPassed,
    padBuys: e.padBuys, shards: e.shards,
  });
  return m;
}

const med = (a) => {
  const l = a.filter((v) => v != null).sort((x, y) => x - y);
  if (!l.length) return null;
  const h = l.length >> 1;
  return r1(l.length % 2 ? l[h] : (l[h - 1] + l[h]) / 2);
};
const mean = (a) => {
  const l = a.filter((v) => v != null);
  return l.length ? r1(l.reduce((x, y) => x + y, 0) / l.length) : null;
};

const all = [];
fs.writeFileSync(LOG_FILE, '');
for (let i = 1; i <= RUNS; i++) {
  const page = await open();
  const m = await runBot(page, i);
  all.push(m);
  const line = JSON.stringify(m);
  fs.appendFileSync(LOG_FILE, line + '\n');
  console.log(line);
  await page.context().close();
}
const wins = all.filter((m) => m.result === 'win').length;
const totalDmgSum = all.reduce((a, m) => a + m.totalDmg, 0);
const cdDmgSum = all.reduce((a, m) => a + m.cdDmg, 0);
console.log('SUMMARY ' + JSON.stringify({
  profile: PROFILE, timing: TIMING, disableCounter: DISABLE_COUNTER, tier: TIER, loop: LOOP, runs: all.length,
  winPct: Math.round(wins / all.length * 1000) / 10,
  results: all.map((m) => m.result),
  medTimeSec: med(all.map((m) => m.activeSec)),
  medHpLeftPct: med(all.map((m) => m.hpEndPct)),
  medBossHpLeftPct: med(all.map((m) => m.bossHpLeftPct)),
  meanKills: mean(all.map((m) => m.kills)),
  meanPerfectGuard: mean(all.map((m) => m.perfectGuard)),
  meanIai: mean(all.map((m) => m.iai)),
  meanReleasesStartingCd: mean(all.map((m) => m.releasesStartingCd)),
  meanPgReleasesStartingCd: mean(all.map((m) => m.pgReleasesStartingCd)),
  meanDmgDealt: {
    counter: mean(all.map((m) => m.dmgDealt.counter)),
    dash: mean(all.map((m) => m.dmgDealt.dash)),
    iai: mean(all.map((m) => m.dmgDealt.iai)),
    auto: mean(all.map((m) => m.dmgDealt.auto)),
  },
  deathsOnCd: all.filter((m) => m.diedOnCd).length,
  meanCdDmg: mean(all.map((m) => m.cdDmg)),
  meanTotalDmg: mean(all.map((m) => m.totalDmg)),
  cdDmgSharePct: totalDmgSum > 0 ? r1((cdDmgSum / totalDmgSum) * 100) : 0,
  meanProjHitsTaken: mean(all.map((m) => m.projHitsTaken)),
  meanProjDeflected: mean(all.map((m) => m.projDeflected)),
  meanProjIaiPassed: mean(all.map((m) => m.projIaiPassed)),
  jsErrors: jsErrors.length,
  netErrors: netErrors.length,
}));
if (jsErrors.length) console.log('JS_ERRORS', JSON.stringify(jsErrors));
await browser.close();
