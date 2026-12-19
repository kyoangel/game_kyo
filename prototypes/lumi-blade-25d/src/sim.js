import { factors, onCleanSegment, onDeath } from './dda.js';
import { LEVEL_LENGTH, SEGMENTS, groundHeightAt, platformAt, segmentAt } from './level.js';

export const TUNING = Object.freeze({
  step: 1 / 60,
  levelLength: 96,
  playerHp: 80,
  gravity: 30,
  moveSpeed: 6,
  moveAcceleration: 0.08,
  jumpVelocity: 11,
  jumpReleaseMultiplier: 0.5,
  coyote: 0.1,
  jumpBuffer: 0.12,
  attackBuffer: 0.15,
  combo: Object.freeze([
    Object.freeze({ windup: 0.08, active: 0.08, recover: 0.16, damage: 10, lunge: 0.35, hitstop: 0.055, knockback: 3, range: 1.7 }),
    Object.freeze({ windup: 0.08, active: 0.08, recover: 0.2, damage: 10, lunge: 0.35, hitstop: 0.055, knockback: 3, range: 1.7 }),
    Object.freeze({ windup: 0.14, active: 0.1, recover: 0.3, damage: 18, lunge: 0.6, hitstop: 0.1, knockback: 6.5, range: 2 }),
  ]),
  playerHitIframes: 0.35,
  playerKnockback: 4,
  playerHitFlash: 0.12,
  dodgeIframes: 0.2,
  dodgeTravel: 3.2,
  dodgeCooldown: 0.45,
  whiffRecover: 0.15,
  perfectWindow: 0.11,
  perfectWindowMin: 0.015,
  perfectFlashScale: 0.3,
  perfectFlashDuration: 1.5,
  perfectStagger: 1.2,
  perfectAttackMultiplier: 2.5,
  perfectHitstop: 0.12,
  perfectChainCount: 3,
  perfectChainWindow: 8,
  timeBreakStun: 2,
  timeBreakGold: 2,
  gloomHp: 45,
  gloomSpeed: 2.2,
  gloomApproachDistance: 1.5,
  gloomAttackDistance: 1.6,
  gloomTelegraph: 0.55,
  gloomActive: 0.12,
  gloomRecover: 0.45,
  gloomDamage: 24,
  bruteHp: 380,
  brutePoise: 3,
  bruteSlamTelegraph: 0.8,
  bruteSlamRadius: 2.2,
  bruteSlamDamage: 34,
  bruteLungeTelegraph: 0.6,
  bruteLungeDistance: 5,
  bruteLungeDuration: 0.25,
  bruteLungeDamage: 28,
  bruteDoubleTelegraph: 0.5,
  bruteDoubleSecondDelay: 0.35,
  bruteDoubleDamage: 20,
  brutePhaseTwoHp: 0.5,
  brutePhaseTwoTelegraphScale: 0.85,
  bruteBackhandTelegraph: 0.45,
  bruteRecover: 0.8,
  telegraphFloor: 0.35,
  bruteHitstop: 0.07,
  knockbackDecay: 0.25,
  pitDamage: 20,
  healPercent: 0.3,
  bladeDamageBonus: 0.25,
  flashWindowBonus: 0.03,
  vitalHpBonus: 25,
  respawnDelay: 5,
  attackWhiffRecover: 0.15,
  hitRange: 1.7,
  finisherRange: 2,
  verticalTolerance: 1.2,
  platforms: Object.freeze({ low: 2, high: 3.5 }),
  segments: Object.freeze({ A: [0, 14], B: [14, 32], T: [32, 38], C: [38, 46], D: [46, 66], E: [66, 96] }),
  pits: Object.freeze([[21, 24]]),
  upgradeCards: Object.freeze(['blade', 'flash', 'vital']),
  dda: Object.freeze({ min: -2, max: 2, perStep: 0.08, windowPerStep: 0.015 }),
  cameraShakeMaxDegrees: 1.2,
  cameraTraumaDecay: 2.2,
  cameraLookahead: 2.5,
  cameraFollowSeconds: 0.25,
  enemyHitFlash: 0.08,
  particleHitCount: Object.freeze([8, 14]),
  perfectParticleCount: 20,
  slashDuration: 0.09,
  lowHpRatio: 0.3,
  targetRunSeconds: Object.freeze([75, 90]),
  touchButtonMinPx: 56,
  mobilePortrait: Object.freeze([390, 844]),
  mobileLandscape: Object.freeze([844, 390]),
  acceptanceFlowChecks: 8,
  bot: Object.freeze({
    perfectSigma: 0.02, skilledSigma: 0.06, casualSigma: 0.11, casualEarlyMean: 0.04,
    mashInterval: 0.5, matrixSeeds: 200, timeLimit: 360,
  }),
});

export const DODGE_RESULT = Object.freeze({ PERFECT: 'perfect', DODGE: 'dodge', TOO_EARLY: 'tooEarly', TOO_LATE: 'tooLate' });
export const CARD_OPTIONS = Object.freeze([
  Object.freeze({ id: 'blade', label: 'cardBlade', effect: 'cardBladeEffect' }),
  Object.freeze({ id: 'flash', label: 'cardFlash', effect: 'cardFlashEffect' }),
  Object.freeze({ id: 'vital', label: 'cardVital', effect: 'cardVitalEffect' }),
]);

const secondsToFrames = (seconds) => Math.round(seconds * 60);
const clone = (value) => value == null ? value : JSON.parse(JSON.stringify(value));

export function classifyDodge(d, perfectWindow = TUNING.perfectWindow) {
  if (d < 0) return DODGE_RESULT.TOO_LATE;
  if (d <= perfectWindow) return DODGE_RESULT.PERFECT;
  if (d <= TUNING.dodgeIframes) return DODGE_RESULT.DODGE;
  return DODGE_RESULT.TOO_EARLY;
}

function perfectWindowFor(sim) {
  return Math.max(TUNING.perfectWindowMin, TUNING.perfectWindow
    + (sim.upgrade === 'flash' ? TUNING.flashWindowBonus : 0)
    + factors(sim.tension).perfectWindowBonus);
}

export function createSim({ seed = 1, tension = 0, upgrade = null, start = 'A' } = {}) {
  const initialSegment = SEGMENTS.find((segment) => segment.id === start) ?? SEGMENTS[0];
  const startX = initialSegment.start;
  const sim = {
    seed: seed >>> 0 || 1,
    rngState: seed >>> 0 || 1,
    time: 0,
    frame: 0,
    accumulator: 0,
    tension: Math.max(-2, Math.min(2, Math.trunc(tension))),
    upgrade: null,
    events: [],
    pick: null,
    done: false,
    won: false,
    paused: false,
    hitstop: 0,
    goldMultiplier: 1,
    goldMultiplierUntil: 0,
    flashUntil: 0,
    chainTimes: [],
    lastDodge: null,
    lastEnemyHitAt: -Infinity,
    attackInputBuffer: 0,
    attackLock: 0,
    enemySequence: 0,
    activatedSegments: new Set(),
    completedSegments: new Set(),
    currentSegment: initialSegment.id,
    segmentDamageAtEntry: 0,
    checkpointX: 0,
    respawnAt: null,
    fallStartX: startX,
    stats: {
      swings: 0, hitsLanded: 0, damageTaken: 0, noDamageTime: 0,
      dodgeAttempts: 0, perfect: 0, dodge: 0, tooEarly: 0, tooLate: 0,
      bestChain: 0, deaths: 0, nearMiss: null, gold: 0,
    },
    player: {
      x: startX, y: 0, z: 0, vx: 0, vy: 0, facing: 1,
      hp: TUNING.playerHp, maxHp: TUNING.playerHp,
      grounded: true, coyoteFrames: secondsToFrames(TUNING.coyote), jumpBufferFrames: 0,
      jumpCutApplied: false,
      dodgeFrames: 0, dodgeCooldownFrames: 0, dodgeStartedAt: null, dodgeDirection: 1,
      iframes: 0, hitFlashFrames: 0, knockback: 0, hurtUntil: 0,
      attack: null, attackIndex: 0, attackHitIds: [],
      flashAttack: false,
    },
    enemies: [],
    healTaken: false,
    picked: false,
    waveState: 0,
    segmentDamage: {},
    _prevHp: TUNING.playerHp,
  };
  if (upgrade) applyUpgrade(sim, upgrade);
  const startingIndex = SEGMENTS.indexOf(initialSegment);
  for (let index = 0; index <= startingIndex; index += 1) {
    const segment = SEGMENTS[index];
    if (segment.id === start || (start === 'A' && segment.id === 'A')) activateSegment(sim, segment);
  }
  sim.currentSegment = initialSegment.id;
  sim.segmentDamageAtEntry = sim.stats.damageTaken;
  if (initialSegment.id === 'C') sim.checkpointX = 38;
  if (initialSegment.id === 'E') sim.checkpointX = 66;
  return sim;
}

function applyUpgrade(sim, id) {
  if (!CARD_OPTIONS.some((option) => option.id === id)) return false;
  sim.upgrade = id;
  if (id === 'vital') {
    sim.player.maxHp += TUNING.vitalHpBonus;
    sim.player.hp = sim.player.maxHp;
  }
  return true;
}

export function choose(sim, index) {
  if (!sim.pick) return false;
  const chosen = sim.pick.options[index];
  if (!chosen) return false;
  applyUpgrade(sim, chosen.id);
  sim.pick = null;
  sim.events.push({ type: 'upgrade', card: chosen.id, x: sim.player.x, y: sim.player.y });
  return true;
}

function random(sim) {
  let state = sim.rngState >>> 0;
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  sim.rngState = state >>> 0 || 1;
  return sim.rngState / 0x100000000;
}

function spawnEnemy(sim, kind, x) {
  const brute = kind === 'Brute';
  const hp = brute ? TUNING.bruteHp : TUNING.gloomHp;
  const enemy = {
    id: `enemy-${sim.enemySequence++}`, kind, x, y: 0, vx: 0, hp, maxHp: hp,
    facing: -1, state: 'approach', stateTimer: 0, attackAt: null, attackStartedAt: null,
    attackKind: null, attackHits: 0, nextAttackIndex: Math.floor(random(sim) * 3),
    lastMove: -1, poise: brute ? TUNING.brutePoise : 0, staggerUntil: 0, stunnedUntil: 0,
    hitFlash: 0, knockback: 0, alive: true, wave: 0, spawnSegment: segmentAt(x).id,
  };
  sim.enemies.push(enemy);
  return enemy;
}

function activateSegment(sim, segment) {
  if (sim.activatedSegments.has(segment.id)) return;
  sim.activatedSegments.add(segment.id);
  if (segment.id === 'E') sim.checkpointX = 66;
  for (const checkpoint of segment.checkpoints) {
    sim.checkpointX = checkpoint.x;
    sim.events.push({ type: 'checkpoint', x: checkpoint.x, y: 0, segment: segment.id });
  }
  if (segment.id === 'D') {
    sim.waveState = 1;
    segment.spawns.filter((spawn) => spawn.wave === 1).forEach((spawn) => spawnEnemy(sim, spawn.kind, spawn.x));
  } else if (segment.id !== 'E') {
    segment.spawns.forEach((spawn) => spawnEnemy(sim, spawn.kind, spawn.x));
  } else {
    segment.spawns.forEach((spawn) => spawnEnemy(sim, spawn.kind, spawn.x));
  }
}

function spawnNextDWave(sim) {
  if (sim.currentSegment !== 'D' || sim.enemies.some((enemy) => enemy.alive && enemy.kind === 'Gloom' && SEGMENTS[4].start <= enemy.x && enemy.x < SEGMENTS[4].end)) return;
  if (sim.waveState >= 3) return;
  sim.waveState += 1;
  for (const spawn of SEGMENTS[4].spawns.filter((item) => item.wave === sim.waveState)) spawnEnemy(sim, spawn.kind, spawn.x);
}

function enterSegment(sim, segment) {
  if (sim.currentSegment !== segment.id) {
    const previous = sim.currentSegment;
    if (previous && !sim.completedSegments.has(previous)) {
      const clear = !sim.enemies.some((enemy) => enemy.alive && enemy.spawnSegment === previous);
      const clean = clear && sim.stats.damageTaken === (sim.segmentDamageAtEntry ?? sim.stats.damageTaken);
      if (clean) sim.tension = onCleanSegment(sim.tension);
      sim.completedSegments.add(previous);
      sim.events.push({ type: 'segmentClear', segment: previous, clear, clean });
    }
    sim.currentSegment = segment.id;
    sim.segmentDamageAtEntry = sim.stats.damageTaken;
    activateSegment(sim, segment);
  }
}

export function telegraphDuration(base, tension = 0, phaseTwo = false) {
  const phaseScale = phaseTwo ? TUNING.brutePhaseTwoTelegraphScale : 1;
  return Math.max(TUNING.telegraphFloor, base * factors(tension).telegraph * phaseScale);
}

function beginTelegraph(sim, enemy, kind, duration) {
  const seconds = telegraphDuration(duration, sim.tension, enemy.kind === 'Brute' && enemy.hp <= enemy.maxHp * TUNING.brutePhaseTwoHp);
  enemy.state = 'telegraph';
  enemy.stateTimer = secondsToFrames(seconds);
  enemy.attackStartedAt = sim.time;
  enemy.attackAt = sim.time + seconds;
  enemy.attackKind = kind;
  enemy.attackHits = kind === 'double' ? 0 : 1;
  sim.events.push({ type: 'telegraphStart', enemyId: enemy.id, kind, x: enemy.x, y: enemy.y, duration: seconds, remaining: seconds });
}

function moveChoice(sim, enemy) {
  const available = enemy.hp <= enemy.maxHp * TUNING.brutePhaseTwoHp ? ['slam', 'lunge', 'double', 'backhand'] : ['slam', 'lunge', 'double'];
  const choices = available.filter((_value, index) => index !== enemy.lastMove);
  const kind = choices[Math.floor(random(sim) * choices.length)] ?? available[0];
  enemy.lastMove = available.indexOf(kind);
  return kind;
}

function startEnemyAttack(sim, enemy) {
  if (enemy.kind === 'Gloom') beginTelegraph(sim, enemy, 'swing', TUNING.gloomTelegraph);
  else {
    const kind = moveChoice(sim, enemy);
    const duration = {
      slam: TUNING.bruteSlamTelegraph,
      lunge: TUNING.bruteLungeTelegraph,
      double: TUNING.bruteDoubleTelegraph,
      backhand: TUNING.bruteBackhandTelegraph,
    }[kind];
    beginTelegraph(sim, enemy, kind, duration);
  }
}

function damageEnemy(sim, enemy, amount, knockback, hitstop, attackIndex) {
  if (!enemy.alive || enemy.stunnedUntil > sim.time) return;
  const damage = amount * (sim.upgrade === 'blade' ? 1 + TUNING.bladeDamageBonus : 1) * (sim.player.flashAttack ? TUNING.perfectAttackMultiplier : 1);
  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.knockback = knockback * (enemy.x >= sim.player.x ? 1 : -1);
  enemy.hitFlash = secondsToFrames(TUNING.enemyHitFlash);
  sim.player.flashAttack = false;
  sim.stats.hitsLanded += 1;
  sim.stats.gold += Math.round(damage * sim.goldMultiplier);
  sim.hitstop = Math.max(sim.hitstop, hitstop);
  sim.events.push({ type: 'hit', target: enemy.kind, enemyId: enemy.id, damage, x: enemy.x, y: enemy.y, attackIndex, hitstop });
  if (enemy.kind === 'Brute') {
    enemy.poise -= 1;
    sim.hitstop = Math.max(sim.hitstop, TUNING.bruteHitstop);
    if (enemy.poise <= 0) {
      enemy.poise = TUNING.brutePoise;
      enemy.staggerUntil = Math.max(enemy.staggerUntil, sim.time + TUNING.perfectStagger);
      enemy.state = 'stagger';
      enemy.stateTimer = secondsToFrames(TUNING.perfectStagger);
      sim.events.push({ type: 'stagger', enemyId: enemy.id, x: enemy.x, y: enemy.y });
    }
  }
  if (enemy.hp <= 0) {
    enemy.alive = false;
    enemy.state = 'dead';
    sim.events.push({ type: 'kill', enemyId: enemy.id, enemy: enemy.kind, x: enemy.x, y: enemy.y });
  }
}

function playerAttackStart(sim) {
  const player = sim.player;
  const frame = sim.frame;
  if (player.attack) {
    if (player.attack.phase === 'recover') {
      sim.attackInputBuffer = secondsToFrames(TUNING.attackBuffer);
    }
    return;
  }
  if (sim.attackLock > 0) return;
  player.attackIndex = player.attackIndex % TUNING.combo.length;
  const data = TUNING.combo[player.attackIndex];
  const phase = { phase: 'windup', frames: secondsToFrames(data.windup), elapsed: 0, hit: false, step: player.attackIndex + 1, startedFrame: frame };
  player.attack = phase;
  player.attackHitIds = [];
  sim.stats.swings += 1;
  player.x = Math.max(0, Math.min(LEVEL_LENGTH, player.x + player.facing * data.lunge));
  sim.events.push({ type: 'attackStart', step: phase.step, x: player.x, y: player.y });
}

function updatePlayerAttack(sim) {
  const player = sim.player;
  const attack = player.attack;
  if (!attack) return;
  const data = TUNING.combo[attack.step - 1];
  attack.elapsed += 1;
  if (attack.phase === 'windup' && attack.elapsed >= secondsToFrames(data.windup)) {
    attack.phase = 'active'; attack.elapsed = 0;
    sim.events.push({ type: 'attackActive', step: attack.step, x: player.x, y: player.y });
  } else if (attack.phase === 'active') {
    const range = data.range;
    for (const enemy of sim.enemies) {
      if (!enemy.alive || player.attackHitIds.includes(enemy.id)) continue;
      const dx = (enemy.x - player.x) * player.facing;
      if (dx >= -0.25 && dx <= range && Math.abs(enemy.y - player.y) <= TUNING.verticalTolerance) {
        player.attackHitIds.push(enemy.id);
        attack.hit = true;
        damageEnemy(sim, enemy, data.damage, data.knockback, data.hitstop, attack.step);
      }
    }
    if (attack.elapsed >= secondsToFrames(data.active)) {
      attack.phase = 'recover'; attack.elapsed = 0;
      if (!attack.hit) sim.attackLock = secondsToFrames(TUNING.attackWhiffRecover);
    }
  } else if (attack.phase === 'recover' && attack.elapsed >= secondsToFrames(data.recover)) {
    player.attack = null;
    player.attackIndex = (player.attackIndex + 1) % TUNING.combo.length;
    if (sim.attackInputBuffer > 0) {
      sim.attackInputBuffer = 0;
      playerAttackStart(sim);
    }
  }
}

function applyPerfect(sim, enemy, d) {
  const player = sim.player;
  if (sim.lastDodge) { sim.lastDodge.avoided = true; sim.lastDodge.classified = true; }
  sim.stats.perfect += 1;
  sim.chainTimes = sim.chainTimes.filter((time) => sim.time - time <= TUNING.perfectChainWindow);
  sim.chainTimes.push(sim.time);
  sim.stats.bestChain = Math.max(sim.stats.bestChain, sim.chainTimes.length);
  sim.flashUntil = Math.max(sim.flashUntil, sim.time + TUNING.perfectFlashDuration);
  player.flashAttack = true;
  if (enemy) {
    enemy.staggerUntil = Math.max(enemy.staggerUntil, sim.time + TUNING.perfectStagger);
    enemy.state = 'stagger';
    enemy.stateTimer = secondsToFrames(TUNING.perfectStagger);
  }
  sim.hitstop = Math.max(sim.hitstop, TUNING.perfectHitstop);
  sim.events.push({ type: 'perfect', enemyId: enemy?.id ?? null, x: player.x, y: player.y, d });
  if (sim.chainTimes.length >= TUNING.perfectChainCount) {
    sim.chainTimes = [];
    sim.goldMultiplier = TUNING.timeBreakGold;
    sim.goldMultiplierUntil = sim.time + TUNING.timeBreakStun;
    for (const target of sim.enemies) {
      if (!target.alive) continue;
      target.stunnedUntil = Math.max(target.stunnedUntil, sim.time + TUNING.timeBreakStun);
    }
    sim.events.push({ type: 'timeBreak', x: player.x, y: player.y, duration: TUNING.timeBreakStun, goldMultiplier: TUNING.timeBreakGold });
  }
}

function enemyInAttackZone(enemy, player) {
  const distance = Math.abs(enemy.x - player.x);
  if (enemy.kind === 'Brute' && enemy.attackKind === 'slam') return distance <= TUNING.bruteSlamRadius && player.y <= TUNING.verticalTolerance;
  if (enemy.kind === 'Brute' && enemy.attackKind === 'lunge') return distance <= 2.5;
  if (enemy.kind === 'Brute' && enemy.attackKind === 'backhand') return distance <= 1.8;
  return distance <= TUNING.gloomAttackDistance && Math.abs(enemy.y - player.y) <= TUNING.verticalTolerance;
}

function hurtPlayer(sim, enemy, amount, kind, d = null) {
  const player = sim.player;
  const classifyThisHit = d != null && !sim.lastDodge?.classified;
  const classification = classifyThisHit ? classifyDodge(d, perfectWindowFor(sim)) : null;
  if (classifyThisHit && sim.lastDodge) sim.lastDodge.classified = true;
  if (classification === DODGE_RESULT.PERFECT) {
    applyPerfect(sim, enemy, d);
    return false;
  }
  if (classification === DODGE_RESULT.DODGE) {
    if (sim.lastDodge) sim.lastDodge.avoided = true;
    sim.stats.dodge += 1;
    sim.events.push({ type: 'dodge', enemyId: enemy.id, result: classification, x: player.x, y: player.y, d });
    return false;
  }
  if (classification === DODGE_RESULT.TOO_EARLY) {
    sim.stats.tooEarly += 1;
    sim.events.push({ type: 'tooEarly', enemyId: enemy.id, x: player.x, y: player.y, d });
  } else if (classification === DODGE_RESULT.TOO_LATE) {
    sim.stats.tooLate += 1;
    sim.events.push({ type: 'tooLate', enemyId: enemy.id, x: player.x, y: player.y, d });
  }
  if (player.iframes > 0) return false;
  const actualDamage = amount * factors(sim.tension).damage;
  player.hp = Math.max(0, player.hp - actualDamage);
  player.iframes = secondsToFrames(TUNING.playerHitIframes);
  player.hitFlashFrames = secondsToFrames(TUNING.playerHitFlash);
  player.hurtUntil = sim.time + TUNING.playerHitIframes;
  player.knockback = (player.x < enemy.x ? -1 : 1) * TUNING.playerKnockback;
  sim.stats.damageTaken += actualDamage;
  sim.lastEnemyHitAt = sim.time;
  sim.hitstop = Math.max(sim.hitstop, kind === 'brute' ? TUNING.bruteHitstop : 0.055);
  sim.events.push({ type: 'hurt', enemyId: enemy.id, damage: actualDamage, x: player.x, y: player.y, kind });
  return true;
}

function resolveEnemyHit(sim, enemy, hitIndex = 0) {
  const player = sim.player;
  if (enemy.kind === 'Brute' && enemy.attackKind === 'lunge') {
    const distance = Math.abs(player.x - enemy.x);
    enemy.x += Math.sign(player.x - enemy.x) * Math.min(distance, TUNING.bruteLungeDistance);
  }
  enemy.attackHits = Math.max(enemy.attackHits, hitIndex + 1);
  const latestDodge = sim.lastDodge;
  const hitTime = sim.time;
  let d = null;
  if (latestDodge) {
    d = hitTime - latestDodge.startedAt;
    if (Math.abs(d) > 1.5) d = null;
  }
  const inRange = enemyInAttackZone(enemy, player);
  const safe = player.iframes > 0;
  if (inRange) {
    if (!safe) hurtPlayer(sim, enemy, enemy.kind === 'Brute'
      ? ({ slam: TUNING.bruteSlamDamage, lunge: TUNING.bruteLungeDamage, double: TUNING.bruteDoubleDamage, backhand: TUNING.bruteDoubleDamage }[enemy.attackKind] ?? TUNING.bruteDoubleDamage)
      : TUNING.gloomDamage, enemy.kind === 'Brute' ? 'brute' : 'gloom', d);
    else if (d != null && !sim.lastDodge?.classified) {
      const result = classifyDodge(d, perfectWindowFor(sim));
      if (result === DODGE_RESULT.PERFECT) applyPerfect(sim, enemy, d);
      else if (result === DODGE_RESULT.DODGE) {
        if (sim.lastDodge) { sim.lastDodge.avoided = true; sim.lastDodge.classified = true; }
        sim.stats.dodge += 1;
        sim.events.push({ type: 'dodge', enemyId: enemy.id, result, x: player.x, y: player.y, d });
      }
    }
  }
  sim.events.push({ type: 'telegraphEnd', enemyId: enemy.id, kind: enemy.attackKind, x: enemy.x, y: enemy.y, hit: inRange });
}

function startDodge(sim) {
  const player = sim.player;
  if (player.dodgeCooldownFrames > 0) return false;
  player.dodgeFrames = secondsToFrames(TUNING.dodgeIframes);
  player.dodgeCooldownFrames = secondsToFrames(TUNING.dodgeCooldown);
  player.dodgeStartedAt = sim.time;
  player.dodgeDirection = player.facing;
  player.iframes = Math.max(player.iframes, player.dodgeFrames);
  sim.lastDodge = { startedAt: sim.time, direction: player.facing, avoided: false };
  sim.stats.dodgeAttempts += 1;
  sim.events.push({ type: 'dodgeStart', x: player.x, y: player.y, startedAt: sim.time });
  const lateBy = sim.lastEnemyHitAt - sim.time;
  if (lateBy < 0 && lateBy >= -1.5) {
    sim.stats.tooLate += 1;
    sim.lastDodge.classified = true;
    sim.events.push({ type: 'tooLate', x: player.x, y: player.y, d: lateBy });
  }
  if (player.attack?.phase === 'recover') player.attack = null;
  return true;
}

function updateEnemies(sim, dt) {
  const player = sim.player;
  for (const enemy of sim.enemies) {
    if (!enemy.alive) continue;
    enemy.hitFlash = Math.max(0, enemy.hitFlash - 1);
    if (enemy.stunnedUntil > sim.time || enemy.staggerUntil > sim.time) {
      enemy.state = enemy.stunnedUntil > sim.time ? 'stunned' : 'stagger';
      enemy.vx = 0;
      continue;
    }
    if (enemy.knockback) {
      enemy.x += enemy.knockback * dt;
      enemy.knockback *= Math.max(0, 1 - dt / TUNING.knockbackDecay);
      if (Math.abs(enemy.knockback) < 0.1) enemy.knockback = 0;
    }
    const scale = sim.flashUntil > sim.time ? TUNING.perfectFlashScale : 1;
    const distance = player.x - enemy.x;
    enemy.facing = distance >= 0 ? 1 : -1;
    if (enemy.state === 'telegraph') {
      enemy.stateTimer -= scale;
      sim.events.push({ type: 'telegraph', enemyId: enemy.id, kind: enemy.attackKind, x: enemy.x, y: enemy.y, remaining: Math.max(0, enemy.stateTimer) / 60 });
      if (enemy.stateTimer <= 0) {
        resolveEnemyHit(sim, enemy);
        if (enemy.attackKind === 'double') {
          enemy.state = 'doubleGap'; enemy.stateTimer = secondsToFrames(TUNING.bruteDoubleSecondDelay);
        } else {
          enemy.state = 'recover';
          enemy.stateTimer = secondsToFrames(enemy.kind === 'Brute' ? TUNING.bruteRecover : TUNING.gloomRecover);
        }
      }
    } else if (enemy.state === 'doubleGap') {
      enemy.stateTimer -= scale;
      if (enemy.stateTimer <= 0) {
        resolveEnemyHit(sim, enemy, 1);
        enemy.state = 'recover'; enemy.stateTimer = secondsToFrames(TUNING.bruteRecover);
      }
    } else if (enemy.state === 'recover') {
      enemy.stateTimer -= scale;
      if (enemy.stateTimer <= 0) { enemy.state = 'approach'; enemy.attackKind = null; }
    } else if (enemy.state === 'stagger') {
      enemy.state = 'approach';
    } else if (enemy.state === 'approach') {
      if (enemy.kind === 'Gloom') {
        if (Math.abs(distance) <= TUNING.gloomAttackDistance) startEnemyAttack(sim, enemy);
        else if (Math.abs(distance) > TUNING.gloomApproachDistance) enemy.x += Math.sign(distance) * TUNING.gloomSpeed * scale * dt;
      } else {
        if (Math.abs(distance) <= 2.6) startEnemyAttack(sim, enemy);
        else enemy.x += Math.sign(distance) * 1.6 * scale * dt;
      }
    }
  }
}

function handleDeath(sim) {
  const player = sim.player;
  const enemies = sim.enemies.filter((enemy) => enemy.alive);
  const nearest = enemies.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
  const hpPercent = nearest ? Math.max(0, Math.round((nearest.hp / nearest.maxHp) * 100)) : 0;
  sim.stats.nearMiss = nearest ? {
    enemy: nearest.kind, hpPercent, enemiesLeft: enemies.length,
  } : { enemy: null, hpPercent: 0, enemiesLeft: 0 };
  sim.stats.deaths += 1;
  sim.tension = onDeath(sim.tension);
  sim.respawnAt = sim.time + TUNING.respawnDelay;
  sim.events.push({ type: 'death', x: player.x, y: player.y, nearest: clone(sim.stats.nearMiss) });
}

function updateRespawn(sim) {
  if (sim.respawnAt == null || sim.time < sim.respawnAt) return;
  const player = sim.player;
  player.x = sim.checkpointX;
  player.y = 0;
  player.vx = 0; player.vy = 0; player.hp = player.maxHp;
  player.iframes = secondsToFrames(TUNING.playerHitIframes);
  player.attack = null;
  player.dodgeFrames = 0;
  sim.respawnAt = null;
  sim.segmentDamageAtEntry = sim.stats.damageTaken;
  sim.events.push({ type: 'respawn', x: player.x, y: player.y, hp: player.hp, checkpointX: sim.checkpointX });
}

function applyInput(sim, input) {
  const player = sim.player;
  if (input.left) player.facing = -1;
  if (input.right) player.facing = 1;
  if (input.jumpPressed) player.jumpBufferFrames = secondsToFrames(TUNING.jumpBuffer);
  if (input.attackPressed) {
    sim.attackInputBuffer = secondsToFrames(TUNING.attackBuffer);
    if (!player.attack || player.attack.phase === 'recover') playerAttackStart(sim);
  }
  if (input.dodgePressed) {
    if (startDodge(sim)) {
      sim.attackInputBuffer = 0;
      if (player.attack?.phase === 'recover') player.attack = null;
    }
  }
}

function updateMovement(sim, input, dt) {
  const player = sim.player;
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = TUNING.moveSpeed / TUNING.moveAcceleration;
  const target = direction * TUNING.moveSpeed;
  player.vx += Math.max(-accel * dt, Math.min(accel * dt, target - player.vx));
  player.vx += player.knockback * dt;
  player.knockback *= Math.max(0, 1 - dt / TUNING.knockbackDecay);
  if (Math.abs(player.knockback) < 0.1) player.knockback = 0;
  if (player.dodgeFrames > 0) player.vx = player.dodgeDirection * (TUNING.dodgeTravel / TUNING.dodgeIframes);
  else if (player.attack?.phase === 'active' || player.attack?.phase === 'windup') player.vx *= 0.8;
  player.x += player.vx * dt;
  player.x = Math.max(0, Math.min(LEVEL_LENGTH, player.x));
  if (sim.currentSegment === 'E' && sim.enemies.some((enemy) => enemy.alive && enemy.kind === 'Brute')) {
    player.x = Math.max(66, Math.min(95, player.x));
  }

  if (player.jumpBufferFrames > 0 && (player.grounded || player.coyoteFrames > 0)) {
    player.vy = TUNING.jumpVelocity;
    player.grounded = false;
    player.coyoteFrames = 0;
    player.jumpBufferFrames = 0;
    player.jumpCutApplied = false;
    sim.events.push({ type: 'jump', x: player.x, y: player.y });
  }
  if (player.grounded) player.coyoteFrames = secondsToFrames(TUNING.coyote);
  else player.coyoteFrames = Math.max(0, player.coyoteFrames - 1);
  if (!input.jumpHeld && player.vy > 0 && !player.grounded && !player.jumpCutApplied) {
    player.vy *= TUNING.jumpReleaseMultiplier;
    player.jumpCutApplied = true;
  }
  const priorY = player.y;
  if (!player.grounded) {
    player.vy -= TUNING.gravity * dt;
    player.y += player.vy * dt;
    const platform = platformAt(player.x);
    const ground = groundHeightAt(player.x);
    const landingPlatform = platform && priorY >= platform.y - 0.02 ? platform : null;
    const landingHeight = landingPlatform?.y ?? ground;
    if (landingHeight != null && player.vy <= 0 && priorY >= landingHeight && player.y <= landingHeight) {
      player.y = landingHeight;
      player.vy = 0;
      player.grounded = true;
      player.jumpCutApplied = false;
      sim.events.push({ type: 'land', x: player.x, y: player.y });
    }
  } else {
    const platform = platformAt(player.x);
    const ground = groundHeightAt(player.x);
    if (platform && ground == null && player.y < platform.y) {
      player.grounded = false;
      player.vy = 0;
      sim.fallStartX = player.x;
    } else if (!platform && player.y > 0) {
      player.grounded = false;
      player.vy = 0;
    } else if (!platform && ground == null) {
      player.grounded = false;
      sim.fallStartX = player.x;
    }
  }
  if (!player.grounded && groundHeightAt(player.x) == null && player.y < -2) {
    const pit = SEGMENTS.flatMap((item) => item.pits).find((item) => player.x >= item.start && player.x <= item.end);
    sim.events.push({ type: 'pit', x: player.x, y: player.y, damage: TUNING.pitDamage });
    player.x = pit ? Math.max(0, pit.start - 0.5) : sim.checkpointX;
    player.y = 0; player.vy = 0; player.grounded = true;
    player.hp = Math.max(0, player.hp - TUNING.pitDamage);
    sim.stats.damageTaken += TUNING.pitDamage;
    if (player.hp <= 0) handleDeath(sim);
  }
}

function tick(sim, input) {
  const dt = TUNING.step;
  sim.time += dt;
  sim.frame += 1;
  sim.events.length || (sim.events.length = 0);
  sim.attackLock = Math.max(0, sim.attackLock - 1);
  sim.attackInputBuffer = Math.max(0, sim.attackInputBuffer - 1);
  const player = sim.player;
  player.dodgeCooldownFrames = Math.max(0, player.dodgeCooldownFrames - 1);
  const dodgeFramesBefore = player.dodgeFrames;
  player.dodgeFrames = Math.max(0, player.dodgeFrames - 1);
  if (dodgeFramesBefore > 0 && player.dodgeFrames === 0 && sim.lastDodge && !sim.lastDodge.avoided) {
    sim.attackLock = Math.max(sim.attackLock, secondsToFrames(TUNING.whiffRecover));
    sim.events.push({ type: 'dodgeWhiff', x: player.x, y: player.y });
  }
  player.iframes = Math.max(0, player.iframes - 1);
  player.hitFlashFrames = Math.max(0, player.hitFlashFrames - 1);
  player.jumpBufferFrames = Math.max(0, player.jumpBufferFrames - 1);

  if (sim.respawnAt != null) {
    updateRespawn(sim);
    if (sim.respawnAt != null) return;
  }
  if (sim.done || sim.pick) return;

  const segment = segmentAt(player.x);
  enterSegment(sim, segment);
  if (sim.goldMultiplierUntil && sim.time >= sim.goldMultiplierUntil) {
    sim.goldMultiplier = 1;
    sim.goldMultiplierUntil = 0;
  }
  if (segment.id === 'C' && !sim.healTaken && player.x >= 39) {
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * TUNING.healPercent));
    sim.healTaken = true;
    sim.events.push({ type: 'heal', amount: player.hp - before, x: player.x, y: player.y });
  }
  if (segment.id === 'C' && !sim.picked && player.x >= 41) {
    sim.picked = true;
    sim.pick = { options: clone(CARD_OPTIONS), x: player.x, y: player.y };
    sim.events.push({ type: 'pick', options: clone(CARD_OPTIONS), x: player.x, y: player.y });
    return;
  }

  applyInput(sim, input);
  const frozeActors = sim.hitstop > 0;
  if (frozeActors) sim.hitstop = Math.max(0, sim.hitstop - dt);
  else {
    updateMovement(sim, input, dt);
    updatePlayerAttack(sim);
    updateEnemies(sim, dt);
  }
  if (sim.stats.damageTaken === sim._prevDamage) sim.stats.noDamageTime += dt;
  sim._prevDamage = sim.stats.damageTaken;
  sim.chainTimes = sim.chainTimes.filter((time) => sim.time - time <= TUNING.perfectChainWindow);
  spawnNextDWave(sim);
  if (player.hp <= 0 && sim.respawnAt == null) handleDeath(sim);
  if (player.x >= LEVEL_LENGTH && !sim.enemies.some((enemy) => enemy.alive && enemy.kind === 'Brute')) {
    sim.done = true; sim.won = true;
    sim.events.push({ type: 'win', x: player.x, y: player.y, time: sim.time });
  }
}

export function step(sim, input = {}, dt = TUNING.step) {
  if (sim.done) return sim;
  const normalized = {
    left: Boolean(input.left), right: Boolean(input.right), jumpPressed: Boolean(input.jumpPressed),
    jumpHeld: Boolean(input.jumpHeld), attackPressed: Boolean(input.attackPressed), dodgePressed: Boolean(input.dodgePressed),
  };
  sim.accumulator += Math.max(0, Math.min(0.25, Number(dt) || 0));
  let first = true;
  while (sim.accumulator + 1e-10 >= TUNING.step && !sim.done) {
    tick(sim, first ? normalized : { ...normalized, jumpPressed: false, attackPressed: false, dodgePressed: false });
    first = false;
    sim.accumulator -= TUNING.step;
  }
  return sim;
}

export function snapshot(sim) {
  const result = {
    seed: sim.seed, time: Number(sim.time.toFixed(6)), frame: sim.frame, tension: sim.tension,
    upgrade: sim.upgrade, done: sim.done, won: sim.won, currentSegment: sim.currentSegment,
    player: clone(sim.player), enemies: clone(sim.enemies), stats: clone(sim.stats), pick: clone(sim.pick),
    events: clone(sim.events), flashUntil: sim.flashUntil, goldMultiplier: sim.goldMultiplier,
  };
  return deepFreeze(result);
}

export function results(sim, previousBest = null) {
  const stats = sim.stats;
  const elapsed = Math.max(0, sim.time);
  return deepFreeze({
    won: sim.won,
    time: elapsed,
    hitRate: stats.swings ? stats.hitsLanded / stats.swings : 0,
    noDamageTime: elapsed ? stats.noDamageTime / elapsed : 0,
    perfectDodges: stats.perfect,
    perfectRate: stats.dodgeAttempts ? stats.perfect / stats.dodgeAttempts : 0,
    bestChain: stats.bestChain,
    deaths: stats.deaths,
    nearMiss: clone(stats.nearMiss),
    previousBest,
    tension: sim.tension,
  });
}

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}
