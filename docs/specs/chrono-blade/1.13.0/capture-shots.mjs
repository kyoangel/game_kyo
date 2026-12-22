// Chrono Blade 1.13.0 screenshot verification script.
// Captures all 11 required shots under docs/specs/chrono-blade/1.13.0/shots/.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.BOT_URL || 'http://127.0.0.1:5295/';
const SHOTS_DIR = path.resolve('docs/specs/chrono-blade/1.13.0/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const browser = await chromium.launch();
const out = { shots: {}, errors: [] };

async function startPlay(lang = 'en', hideHints = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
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
  page.on('pageerror', (e) => out.errors.push('pageerror: ' + e));
  await page.goto(URL);
  await page.waitForFunction(() => window.__gk?.activeScenes?.includes('GKTitle'), null, { timeout: 20000 });
  await page.waitForTimeout(450);
  const b = await page.locator('canvas').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.49);
  await page.waitForFunction(() => window.__gk?.playScene?.ready && window.__gk.activeScenes.includes('Play'), null, { timeout: 10000 });
  return { ctx, page };
}

// 1 & 2. Tutorials EN & zh-TW
for (const [lang, file] of [['en', '10-tutorial-en.png'], ['zh-TW', '11-tutorial-zh-tw.png']]) {
  const { ctx, page } = await startPlay(lang, false);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  out.shots[file] = { lang, captured: true };
  await ctx.close();
}

// 3. Contact hit while guarding (HP goes down)
{
  const { ctx, page } = await startPlay('en', true);
  await page.waitForTimeout(250);
  const t0 = await page.evaluate(() => {
    const s = window.__gk.playScene;
    const live = (s.enemies || []).filter((e) => e.alive);
    const e0 = live[0];
    for (let i = 1; i < live.length; i++) { live[i].x = s.heroX; live[i].y = s.heroY - 600; }
    e0.x = s.heroX + 80; e0.y = s.heroY;
    e0.telegraphTimer = 0; e0.lungeTimer = 0; e0.attackCooldown = 5;
    window.__ce = e0;
    s.guardDown();
    return s.worldTime;
  });
  // Hold >= 250ms so ordinary guard is active (guard ring visible!)
  await page.waitForFunction((start) => window.__gk.playScene.worldTime >= start + 0.25, t0, { timeout: 10000 });
  // Place enemy directly overlapping hero (<= 34 px) while guarding to trigger contact hit!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    window.__hpBefore = s.run.hp;
    window.__ce.x = s.heroX + 12;
    window.__ce.y = s.heroY;
    window.__ce.telegraphTimer = 0;
    window.__ce.lungeTimer = 0;
  });
  await page.waitForFunction(() => window.__gk.playScene.run.hp < window.__hpBefore, null, { timeout: 5000 });
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-contact-hit-while-guarding.png') });
  out.shots['03-contact-hit-while-guarding.png'] = await page.evaluate(() => ({
    hpBefore: window.__hpBefore,
    hpAfter: window.__gk.playScene.run.hp,
    contactDamage: window.__gk.playScene.parryDebug.contactDamage,
    guardHeld: window.__gk.playScene.parryDebug.guardHeld,
  }));
  await ctx.close();
}

// 4-9. Mini-boss HP bar, off-screen arrow, relic pillar, ceremony card, 3 skills HUD, thunder-iai lightning
{
  const { ctx, page } = await startPlay('en', true);
  await page.waitForTimeout(250);
  // Trigger Slime King spawn (at 14% of gateQuota) by setting kills right to threshold and killing 1 enemy or calling spawn check
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.hp = s.run.maxHp;
    s.run.stats.kills = Math.ceil(s.gateQuota * 0.14);
    const live = (s.enemies || []).filter((e) => e.alive);
    if (live[0]) s.killEnemy(live[0], false);
  });
  await page.waitForFunction(() => Boolean(window.__gk.playScene.parryDebug?.miniBoss?.alive), null, { timeout: 10000 });

  // Place hero near mini-boss (160px away) for clean 04-mini-boss-hp-bar.png
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const mb = s.miniBoss;
    s.heroX = Math.max(200, mb.x - 160);
    s.heroY = mb.y;
    s.run.hp = s.run.maxHp;
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-mini-boss-hp-bar.png') });
  out.shots['04-mini-boss-hp-bar.png'] = await page.evaluate(() => ({ miniBoss: window.__gk.playScene.parryDebug.miniBoss }));

  // Move hero far away (850px) so off-screen arrow points to the mini-boss!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const mb = s.miniBoss;
    s.heroX = mb.x > 1000 ? 250 : 1750;
    s.heroY = mb.y > 800 ? 250 : 1350;
    s.run.hp = s.run.maxHp;
  });
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-offscreen-arrow.png') });
  out.shots['05-offscreen-arrow.png'] = await page.evaluate(() => ({
    heroX: Math.round(window.__gk.playScene.heroX),
    heroY: Math.round(window.__gk.playScene.heroY),
    miniBoss: window.__gk.playScene.parryDebug.miniBoss,
  }));

  // Kill Slime King to drop relic with light pillar!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const mb = s.miniBoss;
    s.heroX = Math.max(200, Math.min(1800, mb.x - 140));
    s.heroY = mb.y;
    s.killEnemy(mb, false);
  });
  await page.waitForFunction(() => (window.__gk.playScene.parryDebug?.relics?.length ?? 0) > 0, null, { timeout: 5000 });
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const rel = s.parryDebug.relics[0];
    s.heroX = rel.x - 125;
    s.heroY = rel.y;
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS_DIR, '06-relic-light-pillar.png') });
  out.shots['06-relic-light-pillar.png'] = await page.evaluate(() => ({ relics: window.__gk.playScene.parryDebug.relics }));

  // Walk onto the relic to trigger the skill ceremony card!
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    const rel = s.parryDebug.relics[0];
    s.heroX = rel.x;
    s.heroY = rel.y;
  });
  await page.waitForFunction(() => window.__gk.playScene.parryDebug.skills.length >= 1, null, { timeout: 5000 });
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(SHOTS_DIR, '07-skill-ceremony-card.png') });
  out.shots['07-skill-ceremony-card.png'] = await page.evaluate(() => ({ skills: window.__gk.playScene.parryDebug.skills }));

  // Spawn & kill Goblin Chief and Knight Captain and pick up their relics so HUD shows all 3 skills!
  for (const pctQ of [0.38, 0.65]) {
    await page.evaluate((p) => {
      const s = window.__gk.playScene;
      s.run.hp = s.run.maxHp;
      s.run.stats.kills = Math.ceil(s.gateQuota * p);
      const live = (s.enemies || []).filter((e) => e.alive);
      if (live[0]) s.killEnemy(live[0], false);
    }, pctQ);
    await page.waitForFunction(() => Boolean(window.__gk.playScene.parryDebug?.miniBoss?.alive), null, { timeout: 5000 });
    await page.evaluate(() => {
      const s = window.__gk.playScene;
      s.killEnemy(s.miniBoss, false);
    });
    await page.waitForFunction(() => (window.__gk.playScene.parryDebug?.relics?.length ?? 0) > 0, null, { timeout: 5000 });
    await page.evaluate(() => {
      const s = window.__gk.playScene;
      const rel = s.parryDebug.relics[0];
      s.heroX = rel.x; s.heroY = rel.y;
    });
    await page.waitForTimeout(250);
  }
  await page.waitForFunction(() => window.__gk.playScene.parryDebug.skills.length === 3, null, { timeout: 5000 });
  await page.waitForTimeout(2300); // let ceremony card fade so HUD with 3 skills is unobstructed
  await page.screenshot({ path: path.join(SHOTS_DIR, '08-hud-three-skills.png') });
  out.shots['08-hud-three-skills.png'] = await page.evaluate(() => ({ skills: window.__gk.playScene.parryDebug.skills }));

  // 09-thunder-iai-lightning.png: hold >= 250ms, release near enemies to fire 3 thunder-iai lightning bolts (at 55/110/165ms)!
  const tHold = await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.hp = s.run.maxHp;
    const live = (s.enemies || []).filter((e) => e.alive);
    for (let i = 0; i < Math.min(4, live.length); i++) {
      live[i].x = s.heroX + 80 + i * 25;
      live[i].y = s.heroY + (i - 1.5) * 35;
      live[i].maxHp = 500; live[i].hp = 500;
    }
    s.guardDown();
    return s.worldTime;
  });
  await page.waitForFunction((start) => window.__gk.playScene.worldTime >= start + 0.25, tHold, { timeout: 5000 });
  await page.keyboard.down('KeyD');
  await page.evaluate(() => window.__gk.playScene.guardUp());
  await page.waitForTimeout(105); // right when bolt #2 strikes!
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-thunder-iai-lightning.png') });
  await page.keyboard.up('KeyD');
  out.shots['09-thunder-iai-lightning.png'] = await page.evaluate(() => ({
    skills: window.__gk.playScene.parryDebug.skills,
    cdMs: Math.round(window.__gk.playScene.parryDebug.dashCooldownMs),
  }));
  await ctx.close();
}

// 1 & 2 (Boss): 01-stagger-past-30pct-damage.png & 02-parry-stunned-boss-damage.png
{
  const { ctx, page } = await startPlay('en', true);
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.stats.kills = s.gateQuota;
    s.heroX = 1000; s.heroY = 235;
  });
  for (let i = 0; i < 35; i++) {
    const ph = await page.evaluate(() => window.__gk.playScene.run.phase);
    if (ph === 'bossPrep') { await page.keyboard.press('Digit1'); await page.waitForTimeout(180); }
    else if (ph === 'boss') break;
    else { await page.keyboard.down('KeyW'); await page.waitForTimeout(140); await page.keyboard.up('KeyW'); }
  }

  // 02-parry-stunned-boss-damage.png: put boss into real parry-stun via stunBossFromParry(true), hit it, screenshot the damage number!
  const parryStunRes = await page.evaluate(() => {
    const s = window.__gk.playScene;
    s.run.hp = s.run.maxHp;
    s.stunBossFromParry(true);
    const hpBefore = s.bossState.hp;
    s.heroX = s.bossX - 70;
    s.heroY = s.bossY;
    s.damageBoss(80, 'cleave', true);
    return { hpBefore, hpAfter: s.bossState.hp, delta: hpBefore - s.bossState.hp, parryStunTimer: s.bossState.parryStunTimer, aiState: s.bossAiState };
  });
  await page.waitForTimeout(40);
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-parry-stunned-boss-damage.png') });
  out.shots['02-parry-stunned-boss-damage.png'] = parryStunRes;

  // 01-stagger-past-30pct-damage.png: stagger the boss, deal > 30% max HP during stagger, then land another hit and screenshot the damage number!
  const staggerRes = await page.evaluate(() => {
    const s = window.__gk.playScene;
    const b = s.bossState;
    b.parryStunTimer = 0;
    b.stagger = b.maxStagger;
    b.staggerTimer = 3.5;
    b.staggerDamage = 0;
    s.bossAiState = 'staggered';
    const maxHp = b.maxHp;
    // First hit uses up >30% max HP stagger budget
    const hp0 = b.hp;
    s.damageBoss(Math.ceil(maxHp * 0.35), 'cleave', true);
    const hpAfterBudget = b.hp;
    const spentPct = Math.round(((hp0 - hpAfterBudget) / maxHp) * 1000) / 10;
    // Now land another hit AFTER >30% max HP was dealt in that stagger!
    s.damageBoss(100, 'cleave', true);
    const hpAfterExtra = b.hp;
    return {
      maxHp, hp0, hpAfterBudget, spentPct,
      hpAfterExtra, extraHitDamage: hpAfterBudget - hpAfterExtra,
      staggerTimer: b.staggerTimer,
    };
  });
  await page.waitForTimeout(40);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-stagger-past-30pct-damage.png') });
  out.shots['01-stagger-past-30pct-damage.png'] = staggerRes;
  await ctx.close();
}

console.log(JSON.stringify(out, null, 2));
await browser.close();
