import { choose, createSim, step, TUNING } from './sim.js';
import { SEGMENTS } from './level.js';

function nextRandom(state) {
  let value = state >>> 0 || 1;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  return [value >>> 0 || 1, (value >>> 0) / 0x100000000];
}

function normalNoise(bot) {
  let value;
  [bot.rng, value] = nextRandom(bot.rng); const u1 = Math.max(1e-12, value);
  [bot.rng, value] = nextRandom(bot.rng); const u2 = value;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const PROFILE = Object.freeze({
  perfect: { mean: 0.055, sigma: TUNING.bot.perfectSigma, upgrade: null },
  skilled: { mean: 0.055, sigma: TUNING.bot.skilledSigma, upgrade: 'blade' },
  casual: { mean: TUNING.bot.casualEarlyMean, sigma: TUNING.bot.casualSigma, upgrade: 'vital' },
  mash: { mean: 0, sigma: 0, upgrade: 'vital' },
  none: { mean: 0, sigma: 0, upgrade: null },
});

export function createBot(profile = 'skilled', seed = 1) {
  if (!PROFILE[profile]) throw new Error(`Unknown bot profile: ${profile}`);
  return { profile, rng: (seed >>> 0) || 1, plans: new Map(), nextMashAt: 0, jumpUntil: 0, upgrade: PROFILE[profile].upgrade };
}

export function botInput(bot, sim) {
  if (sim.pick) {
    if (bot.upgrade == null) {
      sim.events.push({ type: 'pickSkipped', cards: sim.pick.options.map((card) => card.id) });
      sim.pick = null;
    } else {
      const option = sim.pick.options.findIndex((card) => card.id === bot.upgrade);
      choose(sim, option < 0 ? 0 : option);
    }
  }
  const input = { left: false, right: false, jumpPressed: false, jumpHeld: false, attackPressed: false, dodgePressed: false };
  if (sim.done || sim.respawnAt != null || sim.pick) return input;
  const player = sim.player;
  const enemies = sim.enemies.filter((enemy) => enemy.alive);
  const nearest = enemies.reduce((best, enemy) => !best || Math.abs(enemy.x - player.x) < Math.abs(best.x - player.x) ? enemy : best, null);
  let targetX = nearest?.x ?? Math.min(TUNING.levelLength, player.x + 10);
  if (nearest && Math.abs(nearest.x - player.x) <= (nearest.kind === 'Brute' ? 2 : 1.65)) input.attackPressed = true;
  else input.attackPressed = Boolean(nearest && Math.abs(nearest.x - player.x) <= 2.5 && sim.frame % 12 === 0);
  const direction = targetX > player.x + 0.05 ? 1 : targetX < player.x - 0.05 ? -1 : 0;
  input.right = direction > 0;
  input.left = direction < 0;
  const onPitApproach = player.x > 19.8 && player.x < 21;
  const onPitExitPlatform = player.x >= 22.8 && player.x < 24;
  if ((onPitApproach || onPitExitPlatform) && player.grounded) {
    input.jumpPressed = true;
    bot.jumpUntil = sim.time + 0.72;
  }
  input.jumpHeld = sim.time < bot.jumpUntil;

  const profile = PROFILE[bot.profile];
  if (bot.profile === 'mash') {
    if (sim.time + 1e-8 >= bot.nextMashAt) {
      input.dodgePressed = true;
      bot.nextMashAt = sim.time + TUNING.bot.mashInterval;
    }
    return input;
  }
  if (bot.profile === 'none') return input;

  const threats = enemies.filter((enemy) => enemy.state === 'telegraph' && enemy.attackAt != null)
    .sort((a, b) => a.attackAt - b.attackAt);
  const liveThreatIds = new Set(threats.map((enemy) => enemy.id));
  for (const id of bot.plans.keys()) if (!liveThreatIds.has(id)) bot.plans.delete(id);
  const threat = threats[0];
  if (threat) {
    let plan = bot.plans.get(threat.id);
    if (!plan) {
      const offset = profile.mean + normalNoise(bot) * profile.sigma;
      plan = { target: threat.attackAt - offset, attempted: false };
      bot.plans.set(threat.id, plan);
    }
    if (!plan.attempted && sim.time >= plan.target && player.dodgeCooldownFrames <= 1) {
      input.dodgePressed = true;
      plan.attempted = true;
    }
  }
  return input;
}

export function runBot({ profile = 'skilled', seed = 1, tension = 0, dda = false, upgrade, timeLimit = TUNING.bot.timeLimit } = {}) {
  const bot = createBot(profile, seed ^ 0x9e3779b9);
  if (upgrade !== undefined) bot.upgrade = upgrade;
  const sim = createSim({ seed, tension, start: 'A' });
  const outcomes = { perfect: 0, dodge: 0, tooEarly: 0, tooLate: 0 };
  const maxFrames = Math.ceil(timeLimit / TUNING.step);
  for (let frame = 0; frame < maxFrames && !sim.done; frame += 1) {
    sim.events.length = 0;
    const input = botInput(bot, sim);
    if (!dda) sim.tension = 0;
    step(sim, input, TUNING.step);
    for (const event of sim.events) {
      if (event.type === 'perfect') outcomes.perfect += 1;
      else if (event.type === 'dodge') outcomes.dodge += 1;
      else if (event.type === 'tooEarly') outcomes.tooEarly += 1;
      else if (event.type === 'tooLate') outcomes.tooLate += 1;
    }
  }
  return {
    profile, seed, won: sim.won, time: sim.time, tension: sim.tension, deaths: sim.stats.deaths,
    stats: { ...sim.stats }, outcomes, upgrade: sim.upgrade,
    nearMiss: sim.stats.nearMiss,
  };
}

export const BOT_PROFILES = Object.freeze(Object.keys(PROFILE));
export const SITE_SEGMENTS = SEGMENTS;
