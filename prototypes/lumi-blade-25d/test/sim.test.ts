import { describe, expect, it } from 'vitest';
import {
  classifyDodge, choose, createSim, DODGE_RESULT, snapshot, step, telegraphDuration, TUNING,
} from '../src/sim.js';
import { botInput, createBot, runBot } from '../src/bots.js';

function frame(sim: ReturnType<typeof createSim>, input: Parameters<typeof step>[1] = {}) {
  sim.events.length = 0;
  step(sim, input, TUNING.step);
}

function arm(sim: ReturnType<typeof createSim>, enemy: (typeof sim.enemies)[number], delay = TUNING.step) {
  enemy.state = 'telegraph';
  enemy.attackKind = enemy.kind === 'Gloom' ? 'swing' : 'slam';
  enemy.attackAt = sim.time + delay;
  enemy.stateTimer = Math.max(1, Math.round(delay * 60));
}

describe('Flash Step classification', () => {
  it('honors every boundary in the classification table', () => {
    expect(classifyDodge(0)).toBe(DODGE_RESULT.PERFECT);
    expect(classifyDodge(TUNING.perfectWindow)).toBe(DODGE_RESULT.PERFECT);
    expect(classifyDodge(TUNING.perfectWindow + 1e-6)).toBe(DODGE_RESULT.DODGE);
    expect(classifyDodge(TUNING.dodgeIframes)).toBe(DODGE_RESULT.DODGE);
    expect(classifyDodge(TUNING.dodgeIframes + 1e-6)).toBe(DODGE_RESULT.TOO_EARLY);
    expect(classifyDodge(-1e-6)).toBe(DODGE_RESULT.TOO_LATE);
  });

  it('uses the exact dodge cooldown and penalizes an unused dodge with whiff recovery', () => {
    const sim = createSim({ seed: 4 });
    frame(sim, { dodgePressed: true });
    expect(sim.stats.dodgeAttempts).toBe(1);
    expect(sim.player.dodgeFrames).toBe(12);
    expect(sim.player.dodgeCooldownFrames).toBe(27);
    frame(sim, { dodgePressed: true });
    expect(sim.stats.dodgeAttempts).toBe(1);
    for (let i = 0; i < 11; i += 1) frame(sim);
    expect(sim.events.some((event) => event.type === 'dodgeWhiff')).toBe(true);
    expect(sim.attackLock).toBeGreaterThan(0);
    const attacksBefore = sim.events.filter((event) => event.type === 'attackStart').length;
    frame(sim, { attackPressed: true });
    expect(sim.events.filter((event) => event.type === 'attackStart').length).toBe(attacksBefore);
  });

  it('keeps combo timing, damage, lunge, hitstop and recovery buffer exact', () => {
    expect(TUNING.combo.map(({ windup, active, recover, damage, lunge, hitstop }) => [windup, active, recover, damage, lunge, hitstop])).toEqual([
      [0.08, 0.08, 0.16, 10, 0.35, 0.055],
      [0.08, 0.08, 0.2, 10, 0.35, 0.055],
      [0.14, 0.1, 0.3, 18, 0.6, 0.1],
    ]);
    const sim = createSim({ seed: 3 });
    sim.player.x = 8;
    const enemy = sim.enemies[0]!;
    const startX = sim.player.x;
    frame(sim, { attackPressed: true });
    expect(sim.player.x - startX).toBeCloseTo(0.35);
    let sawActive = false;
    let sawHit = false;
    for (let i = 0; i < 6; i += 1) {
      frame(sim);
      sawActive ||= sim.events.some((event) => event.type === 'attackActive');
      sawHit ||= sim.events.some((event) => event.type === 'hit');
    }
    expect(sawActive).toBe(true);
    expect(sawHit).toBe(true);
    expect(enemy.hp).toBe(TUNING.gloomHp - TUNING.combo[0]!.damage);
    expect(sim.hitstop).toBeGreaterThan(0);
    const bufferSim = createSim({ seed: 3 });
    bufferSim.player.attackIndex = 0;
    bufferSim.player.attack = { phase: 'recover', elapsed: 6, hit: true, step: 1, startedFrame: 0 };
    frame(bufferSim, { attackPressed: true }); // buffer during the last frames of recovery
    for (let i = 0; i < 3; i += 1) frame(bufferSim);
    expect(bufferSim.player.attack?.step).toBe(2);
  });

  it('applies Flash and Time Break after three perfect dodges', () => {
    const sim = createSim({ seed: 7 });
    sim.player.x = 8;
    sim.enemies.push({ ...sim.enemies[0]!, id: 'extra-1', x: 8.5 }, { ...sim.enemies[0]!, id: 'extra-2', x: 9 });
    for (const enemy of sim.enemies) { enemy.state = 'recover'; enemy.stateTimer = 200; }
    let sawTimeBreak = false;
    let lastPerfectAt = 0;
    for (const enemy of sim.enemies) {
      sim.player.x = enemy.x - 0.5;
      sim.player.vx = 0;
      sim.player.facing = 1;
      arm(sim, enemy);
      frame(sim, { dodgePressed: true });
      lastPerfectAt = sim.events.some((event) => event.type === 'perfect') ? sim.time : lastPerfectAt;
      sawTimeBreak ||= sim.events.some((event) => event.type === 'timeBreak');
      for (let i = 0; i < 30; i += 1) {
        frame(sim);
        if (sim.events.some((event) => event.type === 'perfect')) lastPerfectAt = sim.time;
        sawTimeBreak ||= sim.events.some((event) => event.type === 'timeBreak');
      }
    }
    expect(sim.stats.perfect).toBe(3);
    expect(sim.flashUntil).toBeCloseTo(lastPerfectAt + 1.5);
    expect(sawTimeBreak).toBe(true);
    expect(sim.enemies.every((enemy) => enemy.stunnedUntil >= lastPerfectAt + 2)).toBe(true);
    expect(sim.goldMultiplier).toBe(2);
  });

  it('applies the telegraph floor after DDA and phase scaling', () => {
    expect(telegraphDuration(0.55, 0)).toBeCloseTo(0.55);
    expect(telegraphDuration(0.45, 2, true)).toBe(0.35);
    expect(telegraphDuration(0.8, -2)).toBeCloseTo(0.928);
  });

  it('runs the Brute telegraph and two-hit double swing with the specified timing', () => {
    const sim = createSim({ seed: 8, start: 'E' });
    sim.player.x = 70;
    const brute = sim.enemies.find((enemy) => enemy.kind === 'Brute')!;
    arm(sim, brute, 0.5);
    brute.attackKind = 'double';
    brute.stateTimer = 30;
    frame(sim);
    for (let i = 0; i < 29; i += 1) frame(sim);
    expect(brute.state).toBe('doubleGap');
    expect(brute.stateTimer).toBe(21);
    for (let i = 0; i < 20; i += 1) frame(sim);
    expect(brute.state).toBe('doubleGap');
    frame(sim);
    expect(brute.state).toBe('recover');
    expect(sim.events.some((event) => event.type === 'telegraphEnd' && event.kind === 'double')).toBe(true);
  });

  it('respawns at the last checkpoint with full HP and records near-miss data', () => {
    const sim = createSim({ seed: 9, start: 'E' });
    sim.player.x = 84;
    sim.player.hp = 1;
    const brute = sim.enemies.find((enemy) => enemy.kind === 'Brute')!;
    arm(sim, brute);
    frame(sim);
    expect(sim.stats.deaths).toBe(1);
    expect(sim.stats.nearMiss?.enemy).toBe('Brute');
    let respawned = false;
    for (let i = 0; i < Math.ceil(TUNING.respawnDelay / TUNING.step) + 10; i += 1) {
      frame(sim); respawned ||= sim.events.some((event) => event.type === 'respawn');
    }
    expect(sim.player.x).toBeCloseTo(66, 1);
    expect(sim.player.hp).toBe(sim.player.maxHp);
    expect(respawned).toBe(true);
  });

  it('is deterministic for identical seeded input streams and returns a frozen snapshot', () => {
    const run = () => {
      const sim = createSim({ seed: 123 });
      for (let i = 0; i < 300; i += 1) {
        sim.events.length = 0;
        step(sim, { right: i < 120, attackPressed: i % 12 === 0, dodgePressed: i % 91 === 0 }, TUNING.step);
      }
      return snapshot(sim);
    };
    const first = run(); const second = run();
    expect(first).toEqual(second);
    expect(Object.isFrozen(first)).toBe(true);
  });

  it('applies a chosen upgrade from the three-card pick', () => {
    const sim = createSim({ seed: 10, start: 'C' });
    sim.player.x = 41;
    frame(sim);
    expect(sim.pick?.options.map((card) => card.id)).toEqual(['blade', 'flash', 'vital']);
    expect(choose(sim, 2)).toBe(true);
    expect(sim.player.maxHp).toBe(TUNING.playerHp + TUNING.vitalHpBonus);
    expect(sim.pick).toBeNull();
  });

  it('keeps the none bot away from perfects and gives skilled a higher perfect share than mash', () => {
    const cases = ['none', 'mash', 'skilled'].map((profile) => Array.from({ length: 6 }, (_, index) =>
      runBot({ profile, seed: index + 1, timeLimit: 120 })));
    expect(cases[0]!.every((run) => run.outcomes.perfect === 0)).toBe(true);
    const share = (runs: typeof cases[number]) => {
      const total = runs.reduce((sum, run) => sum + run.stats.dodgeAttempts, 0);
      return total ? runs.reduce((sum, run) => sum + run.outcomes.perfect, 0) / total : 0;
    };
    expect(share(cases[1]!)).toBeLessThan(share(cases[2]!));
  });

  it('jumps from the pit exit platform as well as the approach', () => {
    const sim = createSim({ seed: 12 });
    const bot = createBot('skilled', 12);
    sim.player.x = 23;
    const input = botInput(bot, sim);
    expect(input.jumpPressed).toBe(true);
    expect(input.jumpHeld).toBe(true);
  });
});
