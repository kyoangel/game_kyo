import { describe, expect, it } from 'vitest';
import { ENEMY, HURT_R, LOB_FLIGHT, MINI_SWARM_AT, MINI_SWARM_N, SIM_DT } from '../tuning.ts';
import { World, type SimEvent, type SimInput } from './world.ts';

/**
 * G2 polish of the G1.5 gate concerns (owner 2026-12-12: "I think it's good; keep optimizing"):
 * (1) Lobber shells were the top damage source vs a standing Puffo: the auto-puff now bats (moving) or deflects (still)
 * a shell that is about to land on it; (2) the first 45 s are gently busy: harmless drifting junk (ammo that never
 * hurts), gem trails and a mini-swarm at ~25 s, without raising danger.
 */
const quiet = (seed = 1) => new World({ seed, director: false, opening: false });
function run(w: World, seconds: number, input: SimInput | ((w: World) => SimInput) = {}): SimEvent[] {
  const ev: SimEvent[] = [];
  const n = Math.round(seconds / SIM_DT);
  for (let i = 0; i < n && !w.dead; i++) {
    w.step(typeof input === 'function' ? input(w) : input);
    ev.push(...w.drainEvents());
  }
  return ev;
}

describe('landing shells (G1.5 concern 1)', () => {
  it('a moving Puffo bats a shell out of the air just before it lands on it (no hit; it flies back as a projectile)', () => {
    const w = quiet();
    run(w, 0.4, { kx: 1 });
    const lobber = w.spawnEnemy('lobber', w.player.x + 500, w.player.y - 300)!;
    // aimed where Puffo will be when it lands
    w.throwLob(lobber, w.player.x + 560 * LOB_FLIGHT, w.player.y, 'shell');
    const ev = run(w, LOB_FLIGHT + 0.3, { kx: 1 });
    expect(w.player.hearts).toBe(3);
    const bat = ev.find((e) => e.type === 'bat');
    expect(bat?.kind).toBe('shell');
    expect(w.ents.some((e) => e.type === 'ball' && e.kind === 'shell' && e.owner === lobber.id)).toBe(true);
  });

  it('a standing Puffo deflects a landing shell (shoved away, nothing batted, no hit, no kill)', () => {
    const w = quiet();
    const lobber = w.spawnEnemy('lobber', 400, -300)!;
    w.throwLob(lobber, 0, 0, 'shell');
    const ev = run(w, LOB_FLIGHT + 0.4, {});
    expect(w.player.hearts).toBe(3);
    expect(ev.some((e) => e.type === 'bat')).toBe(false);
    expect(w.stats.kills).toBe(0);
    const shell = w.ents.find((e) => e.type === 'enemy' && e.kind === 'shell')!;
    expect(shell).toBeDefined();
    expect(Math.hypot(shell.x - w.player.x, shell.y - w.player.y)).toBeGreaterThan(HURT_R + shell.r);
    expect(ev.some((e) => e.type === 'knock' && e.kind === 'shell')).toBe(true);
  });

  it('with the puff on cooldown a landing shell still hurts (the telegraph is the warning)', () => {
    const w = quiet();
    w.player.cooldown = 5;
    const lobber = w.spawnEnemy('lobber', 400, -300)!;
    w.throwLob(lobber, 0, 0, 'shell');
    run(w, LOB_FLIGHT + 0.2, {});
    expect(w.player.hearts).toBe(2);
  });
});

describe('a gently busy start (G1.5 concern 3)', () => {
  /** A slow wandering player that never hunts. */
  const drift = (w: World): SimInput => {
    const a = Math.floor(w.t / 2) * 2.3;
    return { mx: Math.cos(a) * 120, my: Math.sin(a) * 120 };
  };

  it('harmless junk drifts in during the first minute: batable ammo that never hurts and is not a director target', () => {
    for (const seed of [1, 2, 3]) {
      const w = new World({ seed, god: true });
      let maxJunk = 0;
      let firstJunk = -1;
      for (let i = 0; i < Math.round(45 / SIM_DT); i++) {
        w.step(drift(w));
        w.drainEvents();
        const junk = w.ents.filter((e) => e.type === 'enemy' && e.kind === 'junk' && !e.dead).length;
        if (junk > 0 && firstJunk < 0) firstJunk = w.t;
        maxJunk = Math.max(maxJunk, junk);
      }
      expect(firstJunk).toBeGreaterThan(0);
      expect(firstJunk).toBeLessThan(12);
      expect(maxJunk).toBeGreaterThanOrEqual(2);
      expect(ENEMY.junk.harmless).toBe(true);
      expect(ENEMY.junk.bat).toBe('yes');
    }
  });

  it('junk never hurts: touching it costs no heart', () => {
    const w = quiet();
    const j = w.spawnEnemy('junk', 20, 0)!;
    j.heading = Math.PI;
    run(w, 1, {});
    expect(w.player.hearts).toBe(3);
  });

  it('a mini-swarm closes in near its scheduled time, with a gem lure', () => {
    for (const seed of [1, 2, 3, 4]) {
      const w = new World({ seed, god: true });
      const swarms: SimEvent[] = [];
      for (let i = 0; i < Math.round(50 / SIM_DT); i++) {
        w.step(drift(w));
        for (const e of w.drainEvents()) if (e.type === 'swarm') swarms.push(e);
      }
      const mini = swarms[0]!;
      expect(mini.t).toBeGreaterThanOrEqual(MINI_SWARM_AT - 0.01);
      expect(mini.t).toBeLessThan(MINI_SWARM_AT + 10);
      expect(mini.n).toBe(MINI_SWARM_N);
      expect(mini.n!).toBeLessThan(16);
    }
  });

  it('following the opening target makes and throws a Wrecker within 10 seconds', () => {
    for (const seed of [1, 5, 42]) {
      const w = new World({ seed, lesson: true });
      let formed = 0;
      let launched = 0;
      for (let i = 0; i < Math.round(10 / SIM_DT); i++) {
        w.step(w.t < 0.65 ? { ky: -1 } : {});
        for (const e of w.drainEvents()) {
          if (e.type === 'wrecker') formed ||= e.t;
          if (e.type === 'launch') launched ||= e.t;
        }
      }
      expect(formed).toBeGreaterThan(0);
      expect(formed).toBeLessThan(3);
      expect(launched).toBeGreaterThan(formed);
      expect(launched).toBeLessThan(10);
    }
  });

  it('gem trails are laid ahead of Puffo in the first 45 s (several separate gems in a line)', () => {
    const w = new World({ seed: 5, god: true });
    let trails = 0;
    let maxGems = 0;
    for (let i = 0; i < Math.round(45 / SIM_DT); i++) {
      w.step(drift(w));
      for (const e of w.drainEvents()) if (e.type === 'spawn' && e.kind === 'trail') trails++;
      maxGems = Math.max(maxGems, w.ents.filter((e) => e.type === 'gem').length);
    }
    expect(trails).toBeGreaterThanOrEqual(3);
    expect(maxGems).toBeGreaterThanOrEqual(4);
    expect(maxGems).toBeLessThanOrEqual(40);
  });
});
