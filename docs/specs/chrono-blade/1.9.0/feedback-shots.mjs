// Screenshots of the 1.9.0 guard feedback states (local build). Drives the scene's own guardDown/guardUp and incoming-hit gate.
import { chromium } from '/Users/kyolai/Projects/Personal/game-factory/node_modules/playwright/index.mjs';
const URL = process.env.SHOT_URL || 'http://127.0.0.1:5290/';
const LANG = process.env.SHOT_LANG || 'en';
const OUT = '/Users/kyolai/Projects/Personal/game-factory/docs/specs/chrono-blade/1.9.0/shots';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.route('**/assets/index-*.js', async (r) => { const res = await r.fetch(); const body = (await res.text()).replace(/(\w)=new (\w+)\.Game\(/, '$1=window.__live=new $2.Game('); await r.fulfill({ response: res, body }); });
await ctx.addInitScript((lang) => { if (sessionStorage.getItem('i')) return; localStorage.clear(); localStorage.setItem('gk:lang', lang); sessionStorage.setItem('i', '1'); }, LANG);
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(URL); await page.waitForFunction(() => window.__live?.scene.getScenes(true).some((s) => s.sys.settings.key === 'GKTitle'), null, { timeout: 30000 });
await page.waitForTimeout(800);
const bb = await page.locator('canvas').boundingBox(); await page.mouse.click(bb.x + 640 * bb.width / 1280, bb.y + 353 * bb.height / 720);
await page.waitForFunction(() => window.__live.scene.getScene('Play')?.ready, null, { timeout: 15000 });
await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/${LANG}-0-start-hint.png` });
await page.keyboard.press('KeyD'); await page.waitForTimeout(1500);
for (let i = 0; i < 5; i++) { const ph = await page.evaluate(() => window.__live.scene.getScene('Play').run.phase); if (ph !== 'blessing') break; await page.keyboard.press('Digit1'); await page.waitForTimeout(400); }
// walk out of the village so enemies are around
await page.evaluate(() => { const s = window.__live.scene.getScene('Play'); s.heroX += 420; }); await page.waitForTimeout(600);
const S = (fn) => page.evaluate(fn);
const shot = async (name) => { await S(() => window.__live.scene.getScene('Play').tweens.pauseAll()); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/${LANG}-${name}.png` }); await S(() => window.__live.scene.getScene('Play').tweens.resumeAll()); };
const waitWorld = async (ms) => {
  const t0 = await S(() => window.__live.scene.getScene('Play').worldTime);
  for (let i = 0; i < 200; i++) {
    const st = await S(() => { const s = window.__live.scene.getScene('Play'); return { dt: s.worldTime, draft: s.choosingDraft || s.run.phase === 'blessing', ended: s.runEnded }; });
    if (st.ended) throw new Error('run ended');
    if (st.draft) { await page.keyboard.press('Digit1'); await page.waitForTimeout(250); continue; }
    if ((st.dt - t0) * 1000 >= ms) return;
    await page.waitForTimeout(20);
  }
  throw new Error('world time stuck');
};
const prep = () => S(() => { const s = window.__live.scene.getScene('Play'); s.invulnTimer = 0; s.run.hp = Math.max(s.run.hp, Math.round(s.run.maxHp * 0.8)); s.run.timeLeft = Math.max(s.run.timeLeft, 30); window.__e = s.enemies.find((e) => e.alive) || s.enemies[0]; });
// 1) PARRY: fresh press, hit lands at once
await prep(); await S(() => { const s = window.__live.scene.getScene('Play'); s.guardUp(); s.guardDown(); s.resolveIncomingHit({ kind: 'minion', enemy: window.__e }, 12); });
await waitWorld(40); await shot('1-parry');
// 2) BLOCK + too early: press, wait past window, then hit while held
await page.waitForTimeout(700); await prep(); await S(() => { const s = window.__live.scene.getScene('Play'); s.guardUp(); s.guardDown(); });
await waitWorld(420); await prep(); await S(() => { const s = window.__live.scene.getScene('Play'); s.resolveIncomingHit({ kind: 'minion', enemy: window.__e }, 12); });
await waitWorld(40); await shot('2-block-too-early');
// 3) TOO LATE: not guarding, get hit, press 100 ms later
await S(() => window.__live.scene.getScene('Play').guardUp()); await page.waitForTimeout(700); await prep();
await S(() => { const s = window.__live.scene.getScene('Play'); s.resolveIncomingHit({ kind: 'minion', enemy: window.__e }, 12); });
await page.waitForTimeout(100); await S(() => window.__live.scene.getScene('Play').guardDown());
await waitWorld(40); await shot('3-too-late');
await S(() => window.__live.scene.getScene('Play').guardUp());
// 4) Chrono Break: chain of parries 500 ms apart
for (let i = 0; i < 3; i++) { await waitWorld(520); await prep(); await S(() => { const s = window.__live.scene.getScene('Play'); s.guardUp(); s.guardDown(); s.resolveIncomingHit({ kind: 'minion', enemy: window.__e }, 12); s.guardUp(); }); }
await waitWorld(40); await shot('4-chrono-break');
// 5) Low HP
await page.waitForTimeout(2600); await S(() => { const s = window.__live.scene.getScene('Play'); s.run.hp = Math.max(1, Math.round(s.run.maxHp * 0.12)); s.invulnTimer = 99; });
await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${LANG}-5-low-hp.png` });
console.log(JSON.stringify(await S(() => { const s = window.__live.scene.getScene('Play'); return { tier: s.run.tier, phase: s.run.phase, dbg: s.parryDebug, hp: s.run.hp, maxHp: s.run.maxHp }; })), 'errors', JSON.stringify(errs));
await b.close();
