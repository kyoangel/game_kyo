import { createSim, choose, results, snapshot, step, TUNING } from './sim.js';
import { SEGMENTS } from './level.js';
import { resolveLang, setLang, t } from './i18n.js';
import { createRenderer } from './render.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const language = resolveLang({ stored: safeGet('gk:lang'), languages: navigator.languages ?? [navigator.language], query });
setLang(language);
document.documentElement.lang = language;
window.lumiT = t;
function safeGet(key) { try { return localStorage.getItem(key); } catch (_error) { return null; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (_error) { /* storage may be unavailable */ } }

const canvas = $('game-canvas');
canvas.setAttribute('aria-label', t('title'));
const renderer = createRenderer(canvas, $('floating-labels'));
const audio = createAudio();
const fx = createFx({ scene: renderer.scene, canvas, labels: $('floating-labels'), audio });
const validStart = ['A', 'B', 'C', 'D', 'E'].includes(query.get('start')) ? query.get('start') : 'A';
let sim = createSim({ start: validStart, seed: Number(query.get('seed')) || 1 });
let active = false, paused = false, modal = 'title', previous = 0, accumulator = 0, fps = 60, fpsFrames = 0, fpsElapsed = 0, debug = query.get('debug') === '1';
let lastRenderInfo = null, lastDeath = null, lastToastAt = 0;
const touchControls = $('touch-controls');
const coarse = window.matchMedia?.('(pointer: coarse)').matches;
if (coarse) touchControls.hidden = false;
const segmentLabelKeys = { A: 'segmentA', B: 'segmentB', T: 'segmentT', C: 'segmentC', D: 'segmentD', E: 'segmentE' };

function fmtTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}
function pct(value) { return Math.round(Math.max(0, Math.min(1, value)) * 100); }
function setText(id, value) { const node = $(id); if (node) node.textContent = value; }
function showToast(text) {
  const el = document.createElement('div'); el.className = 'float-label'; el.textContent = text; el.style.left = '50%'; el.style.top = '22%';
  $('floating-labels').append(el); window.setTimeout(() => el.remove(), 1800); lastToastAt = performance.now();
}
function bestRecord() {
  try { const raw = localStorage.getItem('lumi25:best'); return raw ? JSON.parse(raw) : null; } catch (_error) { return null; }
}
function updateTitleBest() {
  const best = bestRecord();
  setText('title-best', best?.time != null ? t('resultPrevious', { time: fmtTime(best.time) }) : t('resultNoBest'));
}
function updateHud() {
  const hpRatio = sim.player.hp / Math.max(1, sim.player.maxHp);
  $('hp-fill').style.width = Math.max(0, hpRatio * 100) + '%';
  $('hp-wrap')?.classList.toggle('low', hpRatio < 0.3);
  document.querySelector('.hp-wrap').classList.toggle('low', hpRatio < 0.3);
  $('low-hp-vignette').classList.toggle('active', hpRatio < 0.3 && active && !paused);
  setText('hp-label', t('hp'));
  setText('hp-value', Math.ceil(sim.player.hp) + ' / ' + sim.player.maxHp);
  setText('flash-label', t('flash') + ' ' + (sim.player.flashAttack ? '●' : '○'));
  setText('chain-label', t('chain') + ' ' + String(sim.chainTimes.length).padStart(2, '0'));
  setText('segment-label', t(segmentLabelKeys[sim.currentSegment]));
  setText('timer-label', t('timer') + ' ' + fmtTime(sim.time));
  $('mute-button').textContent = audio.muted ? '♪×' : '♪';
  $('mute-button').setAttribute('aria-label', t(audio.muted ? 'unmute' : 'mute'));
  $('pause-button').textContent = 'Ⅱ'; $('pause-button').setAttribute('aria-label', t('pause'));
  const portrait = window.matchMedia?.('(orientation: portrait) and (max-width: 600px)').matches;
  $('rotate-hint').hidden = !active || !portrait;
  setText('rotate-hint', t('rotate'));
  $('game-hint').hidden = !active || sim.currentSegment !== 'A' || sim.time > 12;
  setText('game-hint', t('hintMove') + ' · ' + t('hintJump') + ' · ' + t('hintDodge'));
  $('touch-controls').setAttribute('aria-label', t('touchControls'));
  $('debug-panel').hidden = !debug;
  if (debug) $('debug-panel').textContent = t('debugFps', { n: Math.round(fps) }) + '\n' + t('debugState', { segment: sim.currentSegment, x: sim.player.x.toFixed(2), hp: Math.ceil(sim.player.hp), enemies: sim.enemies.filter((enemy) => enemy.alive).length, time: fmtTime(sim.time) });
}
function showScreen(name) {
  modal = name;
  $('title-screen').hidden = name !== 'title';
  $('pause-screen').hidden = name !== 'pause';
  $('pick-screen').hidden = name !== 'pick';
  $('respawn-screen').hidden = name !== 'respawn';
  $('results-screen').hidden = name !== 'results';
}
function syncStaticText() {
  document.title = t('title') + ' — ' + t('subtitle');
  setText('title-title', t('title')); setText('title-subtitle', t('subtitle')); setText('title-hint', t('hintMove') + ' · ' + t('hintJump') + ' · ' + t('hintAttack') + ' · ' + t('hintDodge'));
  setText('start-button', t('start')); setText('pause-title', t('pause')); setText('pause-hint', t('pauseHint'));
  setText('resume-button', t('resume')); setText('restart-button', t('restart')); setText('pick-title', t('cardPick'));
  setText('respawn-title', t('gameOver')); setText('respawn-continue', t('continue')); setText('results-restart', t('restart'));
  setText('pause-button', 'Ⅱ'); setText('mute-button', audio.muted ? '♪×' : '♪');
  document.querySelectorAll('.touch-controls [data-action]').forEach((button) => {
    const mapping = { left: '◀', right: '▶', jump: t('jump'), attack: t('attack'), dodge: t('dodge') };
    button.textContent = mapping[button.dataset.action]; button.setAttribute('aria-label', button.dataset.action === 'left' ? t('left') : button.dataset.action === 'right' ? t('right') : t(button.dataset.action));
  });
  updateTitleBest(); updateHud();
}
function summaryHtml(includeBest = false) {
  const r = results(sim, bestRecord());
  const lines = [
    t('resultTime', { time: fmtTime(r.time) }),
    t('resultHitRate', { rate: pct(r.hitRate) }),
    t('resultNoDamage', { rate: pct(r.noDamageTime) }),
    t('resultPerfect', { count: r.perfectDodges, rate: pct(r.perfectRate) }),
    t('resultChain', { count: r.bestChain }), t('resultDeaths', { count: r.deaths }),
  ];
  if (r.nearMiss && r.nearMiss.enemy) {
    lines.push(t('nearMiss', { name: t(r.nearMiss.enemy === 'Brute' ? 'enemyBrute' : 'enemyGloom'), n: r.nearMiss.hpPercent }));
    lines.push(t('enemiesLeft', { n: r.nearMiss.enemiesLeft }));
  }
  if (includeBest) {
    const best = bestRecord();
    lines.push(best?.time != null ? t('resultPrevious', { time: fmtTime(best.time) }) : t('resultNoBest'));
  }
  return lines.map((line) => '<p>' + escapeHtml(line) + '</p>').join('');
}
function escapeHtml(text) { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }
function updateResults() {
  const title = sim.won ? t('win') : t('gameOver');
  setText('results-title', title);
  const old = bestRecord();
  let fresh = false;
  if (sim.won && (!old || sim.time < old.time)) { safeSet('lumi25:best', JSON.stringify({ time: sim.time, hitRate: sim.stats.swings ? sim.stats.hitsLanded / sim.stats.swings : 0 })); fresh = true; }
  $('results-content').innerHTML = summaryHtml(false) + '<p>' + t(fresh ? 'resultNewBest' : 'resultPrevious', fresh ? {} : { time: fmtTime(old?.time ?? 0) }) + '</p>';
}
function showPick() {
  const cards = $('cards'); cards.replaceChildren();
  sim.pick.options.forEach((option, index) => {
    const article = document.createElement('button'); article.type = 'button'; article.className = 'card';
    const key = String(index + 1), title = t(option.label), effect = t(option.effect);
    article.innerHTML = '<kbd>' + key + '</kbd><strong>' + escapeHtml(title) + '</strong><p>' + escapeHtml(effect) + '</p>';
    article.addEventListener('click', () => chooseUpgrade(index)); cards.append(article);
  });
  showScreen('pick');
}
function chooseUpgrade(index) {
  if (!choose(sim, index)) return;
  showScreen(null); processEvents(sim.events.splice(0)); sim.events.length = 0;
}
function showRespawnSummary() {
  $('respawn-summary').innerHTML = summaryHtml(false);
  showScreen('respawn'); paused = true;
}
function startRun(start = validStart) {
  audio.unlock(); sim = createSim({ start, seed: Number(query.get('seed')) || 1 });
  active = true; paused = false; accumulator = 0; lastDeath = null; input.clear();
  $('hud').hidden = false; showScreen(null); updateHud();
}
function restartRun() { startRun('A'); }
function togglePause() {
  if (!active || sim.done) return;
  if (modal === 'pick' || modal === 'respawn') return;
  paused = !paused; input.clear(); showScreen(paused ? 'pause' : null); updateHud();
}
function toggleMute() { audio.unlock(); audio.setMuted(!audio.muted); syncStaticText(); }
function processEvents(events) {
  for (const event of events) {
    fx.handle(event, sim, lastRenderInfo?.project);
    switch (event.type) {
      case 'telegraphEnd': if (event.hit) renderer.flashEnemy?.(event.enemyId); break;
      case 'heal': showToast(t('heal', { n: event.amount })); break;
      case 'checkpoint': showToast(t('hintCheckpoint')); break;
      case 'timeBreak': showToast(t('eventTimeBreak')); break;
      case 'pick': showPick(); break;
      case 'death': lastDeath = event.nearest; break;
      case 'respawn': showRespawnSummary(); break;
      case 'win': paused = true; updateResults(); showScreen('results'); break;
      default: break;
    }
  }
}
const input = createInput({ controls: touchControls, canvas, onPause: () => togglePause(), onBlur: () => { if (!paused) togglePause(); }, onMute: () => toggleMute(), onGesture: () => audio.unlock(), onFirstTouch: () => { touchControls.hidden = false; } });
function stepMs(ms, force = false) {
  if (!force && (paused || !active)) return;
  const seconds = Math.max(0, Math.min(0.25, Number(ms) / 1000 || 0));
  const events = [];
  sim.events.length = 0;
  step(sim, input.sample(), seconds);
  events.push(...sim.events);
  processEvents(events);
  sim.events.length = 0;
  audio.update(sim); updateHud();
}

$('start-button').addEventListener('click', () => startRun());
$('pause-button').addEventListener('click', togglePause);
$('mute-button').addEventListener('click', toggleMute);
$('resume-button').addEventListener('click', () => { paused = false; showScreen(null); updateHud(); });
$('restart-button').addEventListener('click', restartRun);
$('results-restart').addEventListener('click', restartRun);
$('respawn-continue').addEventListener('click', () => { paused = false; showScreen(null); updateHud(); });
window.addEventListener('keydown', (event) => {
  if (modal === 'pick' && /^[1-3]$/.test(event.key)) { event.preventDefault(); chooseUpgrade(Number(event.key) - 1); }
  if (event.code === 'Enter' && modal === 'title') startRun();
});
window.addEventListener('resize', () => { updateHud(); });

window.__lumi = {
  state: () => snapshot(sim), get sim() { return sim; },
  setTension(value) { sim.tension = Math.max(-2, Math.min(2, Math.trunc(value))); },
  teleport(x) { sim.player.x = Math.max(0, Math.min(TUNING.levelLength, Number(x) || 0)); sim.player.y = 0; sim.player.vy = 0; sim.player.grounded = true; },
  spawn(kind, dx = 2) {
    const brute = kind === 'Brute'; const hp = brute ? TUNING.bruteHp : TUNING.gloomHp;
    const enemy = { id: 'debug-' + sim.enemySequence++, kind: brute ? 'Brute' : 'Gloom', x: sim.player.x + Number(dx), y: 0, vx: 0, hp, maxHp: hp,
      facing: -1, state: 'approach', stateTimer: 0, attackAt: null, attackStartedAt: null, attackKind: null, attackHits: 0,
      nextAttackIndex: 0, lastMove: -1, poise: brute ? TUNING.brutePoise : 0, staggerUntil: 0, stunnedUntil: 0,
      hitFlash: 0, knockback: 0, alive: true, wave: 0, spawnSegment: sim.currentSegment };
    sim.enemies.push(enemy); return enemy;
  },
  setHp(value) { sim.player.hp = Math.max(0, Math.min(sim.player.maxHp, Number(value) || 0)); },
  step(ms) { stepMs(ms, true); return snapshot(sim); },
};

syncStaticText();
if (query.has('start')) startRun(validStart);
function loop(now) {
  const delta = previous ? Math.min(0.1, (now - previous) / 1000) : 0; previous = now;
  fpsFrames += 1; fpsElapsed += delta; if (fpsElapsed >= 0.5) { fps = fpsFrames / fpsElapsed; fpsFrames = 0; fpsElapsed = 0; }
  if (active && !paused && modal !== 'title' && modal !== 'pause' && modal !== 'pick' && modal !== 'respawn' && modal !== 'results') {
    accumulator += delta;
    while (accumulator >= TUNING.step) { stepMs(TUNING.step * 1000); accumulator -= TUNING.step; }
  }
  fx.update(delta, sim.time);
  lastRenderInfo = renderer.render(sim, delta, fx.trauma, sim.time < (sim.goldMultiplierUntil || 0));
  updateHud(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.addEventListener('pagehide', () => { input.dispose(); fx.dispose(); renderer.dispose(); audio.dispose(); }, { once: true });
