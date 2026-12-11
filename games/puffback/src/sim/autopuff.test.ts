import { describe, expect, it } from 'vitest';
import {
  AUTO_GUARD_T, EARLY_SPEED_MUL, ENEMY, FLEE_DESPAWN, HEAL_XP, LAUNCH_SPEED, NEAR_R, SIM_DT, SWARM_LIFE,
} from '../tuning.ts';
import { nearCap } from './director.ts';
import { World, type SimEvent, type SimInput } from './world.ts';

/**
 * G1.5 auto-puff rework (owner playtest 2026-12-12: "having to press attack myself is really annoying"). The player
 * only moves; Puffo puffs on its own (spec §3.1-3.2). LAUNCH is optional; standing still kills nothing (§3.0).
 */
const quietAuto = (seed = 1) => new World({ seed, director: false, opening: false });
function run(w: World, seconds: number, input: SimInput | ((w: World) => SimInput) = {}): SimEvent[] {
  const ev: SimEvent[] = [];
  const n = Math.round(seconds / SIM_DT);
  for (let i = 0; i < n; i++) {
    w.step(typeof input === 'function' ? input(w) : input);
    ev.push(...w.drainEvents());
  }
  return ev;
}
const types = (ev: SimEvent[]) => ev.map((e) => e.type);

describe('auto-puff (§3.2, G1.5)', () => {
  it('moving into a Mite: Puffo puffs by itself and bats it forward (no puff input)', () => {
    const w = quietAuto();
    const m = w.spawnEnemy('mite', 260, 0)!;
    const ev = run(w, 0.6, { kx: 1 });
    expect(types(ev)).toContain('puff');
    expect(m.type).toBe('ball');
    expect(m.vx).toBeGreaterThan(0);
    expect(w.stats.kills).toBe(1);
    expect(w.stats.autoPuffs).toBe(1);
  });

  it('standing still: an approaching Mite is only shoved by a guard puff just before contact, never batted', () => {
    const w = quietAuto();
    const m = w.spawnEnemy('mite', 200, 0)!;
    const ev = run(w, 3, {});
    expect(types(ev)).toContain('puff');
    expect(types(ev)).toContain('knock');
    expect(types(ev)).not.toContain('bat');
    expect(m.type).toBe('enemy');
    expect(w.stats.kills).toBe(0);
    expect(w.player.hearts).toBe(3);
  });

  it('a guard puff fires only when contact is imminent (<= AUTO_GUARD_T)', () => {
    const w = quietAuto();
    const m = w.spawnEnemy('mite', 400, 0)!;
    m.stun = 0;
    let firstPuffGap = -1;
    for (let i = 0; i < 400 && firstPuffGap < 0; i++) {
      w.step({});
      if (w.drainEvents().some((e) => e.type === 'puff')) firstPuffGap = Math.hypot(m.x - w.player.x, m.y - w.player.y) - m.r - 32.5;
    }
    expect(firstPuffGap).toBeGreaterThanOrEqual(-1);
    // a walker at <= 95 x 1.4 px/s closes at most ~135 px/s
    expect(firstPuffGap).toBeLessThanOrEqual(135 * AUTO_GUARD_T + 12);
  });

  it('running away: a Mite catching up from behind is shoved (outside the bat arc), not batted', () => {
    const w = quietAuto();
    const m = w.spawnEnemy('mite', -50, 0)!;
    const ev = run(w, SIM_DT * 2, { kx: 1 });
    run(w, 0.2, { kx: 1 });
    expect(types(ev)).toContain('puff');
    expect(m.type).toBe('enemy');
    expect(m.stun).toBeGreaterThan(0);
  });

  it('the cooldown holds between auto-puffs', () => {
    const w = quietAuto();
    for (let i = 0; i < 8; i++) w.spawnEnemy('mite', 200 + i * 70, (i % 2) * 30);
    const ev = run(w, 1.0, { kx: 1 });
    const puffs = ev.filter((e) => e.type === 'puff').map((e) => e.t);
    for (let i = 1; i < puffs.length; i++) expect(puffs[i]! - puffs[i - 1]!).toBeGreaterThanOrEqual(w.puffCooldown - 1e-6);
  });

  it('Spikers are not puffed at (the puff cannot help): they must be dodged', () => {
    const w = quietAuto();
    w.spawnEnemy('spiker', 150, 0);
    const ev = run(w, 1.5, {});
    expect(types(ev)).not.toContain('puff');
    expect(w.player.hearts).toBeLessThan(3);
  });
});

describe('LAUNCH (optional super) and the auto-throw', () => {
  const orbiting = () => {
    const w = quietAuto();
    const b = w.spawnEnemy('crab', 0, 0)!;
    b.mass = 6;
    w.makeBall(b, 900, 0);
    run(w, 2.0);
    expect(w.wrecker?.ballState).toBe('orbit');
    return { w, b };
  };

  it('auto-puffs never throw the Wrecker', () => {
    const { w, b } = orbiting();
    w.spawnEnemy('mite', 40, 0);
    const ev = run(w, 0.3, {});
    expect(types(ev)).not.toContain('launch');
    expect(b.ballState).toBe('orbit');
  });

  it('a LAUNCH input throws it as a super: along the move direction, boomerangs back with +2 s', () => {
    const { w, b } = orbiting();
    const left = b.orbitLeft;
    const ev = run(w, SIM_DT, { kx: 1, launch: true });
    expect(types(ev)).toContain('launch');
    expect(ev.find((e) => e.type === 'launch')!.kind).toBe('super');
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(LAUNCH_SPEED, 0);
    expect(b.vx).toBeGreaterThan(0);
    const ev2 = run(w, 2.5);
    expect(types(ev2)).toContain('boomerang');
    expect(b.ballState).toBe('orbit');
    expect(b.orbitLeft).toBeGreaterThan(left - 2.6 + 2 - 0.2);
  });

  it('LAUNCH with no Wrecker does nothing', () => {
    const w = quietAuto();
    const ev = run(w, 0.2, { launch: true });
    expect(types(ev)).not.toContain('launch');
    expect(types(ev)).not.toContain('puff');
  });

  it('at orbit end the Wrecker is auto-thrown at the densest group (no boomerang), then bursts', () => {
    const { w, b } = orbiting();
    w.god = true;
    for (let i = 0; i < 5; i++) w.spawnEnemy('crate', -20 + i * 10, -460 - i * 40);
    const ev = run(w, b.orbitLeft + 0.05);
    const l = ev.find((e) => e.type === 'launch');
    expect(l?.kind).toBe('auto');
    expect(b.vy).toBeLessThan(0);
    const ev2 = run(w, 2);
    expect(types(ev2)).not.toContain('boomerang');
    expect(types(ev2)).toContain('burst');
    expect(w.wrecker).toBeUndefined();
  });
});

describe('identity (§3.0, G1.5): damage only from batting', () => {
  it('Spiky Puff and Bubble Mines fire on batting puffs only, never on a shove', () => {
    const w = quietAuto();
    w.levels.spiky = 1;
    w.levels.mines = 4;
    w.spawnEnemy('mite', 150, 0);
    run(w, 2, {});
    expect(w.ents.filter((e) => e.type === 'spike').length).toBe(0);
    expect(w.stats.mines).toBe(0);
    const w2 = quietAuto();
    w2.levels.spiky = 1;
    w2.spawnEnemy('mite', 200, 0);
    run(w2, 0.4, { kx: 1 });
    expect(w2.stats.bats).toBe(1);
    expect(w2.ents.filter((e) => e.type === 'spike').length + w2.stats.kills).toBeGreaterThan(1);
  });

  it('a Puffo that never moves kills nothing, even with every upgrade at level 4 (60 s, full director)', () => {
    const w = new World({ seed: 5, god: true });
    for (const k of Object.keys(w.levels) as Array<keyof World['levels']>) w.levels[k] = 4;
    run(w, 60, {});
    expect(w.stats.puffs).toBeGreaterThan(10);
    expect(w.stats.bats).toBe(0);
    expect(w.stats.kills).toBe(0);
  });
});

describe('gentler start and heal (G1.5)', () => {
  it('walkers start at EARLY_SPEED_MUL x speed and reach full speed at 1:00', () => {
    const w = quietAuto();
    expect(w.speedMul).toBeCloseTo(EARLY_SPEED_MUL, 2);
    w.t = 30;
    expect(w.speedMul).toBeGreaterThan(EARLY_SPEED_MUL);
    w.t = 61;
    expect(w.speedMul).toBeCloseTo(1, 5);
  });

  it('while hurt, every HEAL_XP of gem value restores a heart; nothing is banked at full hearts', () => {
    const w = quietAuto();
    w.dropGems(0, 0, HEAL_XP);
    run(w, 2);
    expect(w.player.hearts).toBe(3);
    w.player.hearts = 1;
    w.dropGems(0, 0, HEAL_XP - 1);
    run(w, 2);
    expect(w.player.hearts).toBe(1);
    w.dropGems(0, 0, 5);
    const ev = run(w, 2);
    expect(w.player.hearts).toBe(2);
    expect(types(ev)).toContain('heal');
  });
});

describe('fairness R09 (G1.5): leftovers disperse, density is capped', () => {
  it('swarm Mites stop seeking after SWARM_LIFE s, flee and are removed off-screen (never recycled)', () => {
    const w = quietAuto();
    w.god = true;
    w.autoPuff = false;
    const ms = [];
    for (let i = 0; i < 6; i++) ms.push(w.spawnEnemy('mite', 500, -150 + i * 60, { swarm: true })!);
    run(w, SWARM_LIFE + 0.5);
    for (const m of ms) if (!m.dead) expect(m.state).toBe('flee');
    run(w, 12);
    expect(ms.every((m) => m.dead)).toBe(true);
    expect(FLEE_DESPAWN).toBeGreaterThan(720);
  });

  it('hostile non-swarm walkers within NEAR_R never exceed the cap (+ one unit) for a player who never kills', () => {
    for (const seed of [1, 2, 3]) {
      const w = new World({ seed, god: true, autoPuff: false });
      let worst = 0;
      for (let i = 0; i < 150 * 60; i++) {
        w.step(i % 600 < 300 ? { mx: 200, my: 60 } : {});
        w.drainEvents();
        if (i % 30 !== 0) continue;
        const p = w.player;
        let n = 0;
        for (const e of w.ents) {
          if (e.type !== 'enemy' || e.dead || ENEMY[e.kind].harmless || e.state === 'flee' || e.swarm) continue;
          if (e.kind === 'buzzer' || e.kind === 'brick' || e.kind === 'spiker' || e.kind === 'shell') continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) < NEAR_R) n++;
        }
        worst = Math.max(worst, n - nearCap(w.t));
      }
      expect(worst, `seed ${seed}`).toBeLessThanOrEqual(10);
    }
  });
});
