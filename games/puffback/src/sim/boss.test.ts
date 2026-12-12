import { describe, expect, it } from 'vitest';
import { BOSS_BULK, BOSS_CHEVRON, BOSS_INTRO, DMG_PER_MASS, ENEMY, HURT_R, SIM_DT } from '../tuning.ts';
import { inView } from './view.ts';
import { World, type SimEvent, type SimInput } from './world.ts';

/**
 * G2 boss framework (spec §3.9) and boss 1, Bulk the Crate Crab (2:30), adapted to the arena: it enters from off-screen
 * while the swarm continues (intro <= 1.5 s), circles Puffo at 420 px and physically throws crates (iron weights in
 * phase 3) from its position, claw-slams Puffo's spot (0.8 s red circle) then opens its belly lid for 1.5 s (x2 damage).
 * It takes damage only from batted junk / balls (peas chip), flees after 90 s, and a kill pays a chest.
 */
const S = BOSS_BULK;
function run(w: World, seconds: number, input: SimInput | ((w: World) => SimInput) = {}): SimEvent[] {
  const ev: SimEvent[] = [];
  const n = Math.round(seconds / SIM_DT);
  for (let i = 0; i < n && !w.dead; i++) {
    w.step(typeof input === 'function' ? input(w) : input);
    ev.push(...w.drainEvents());
  }
  return ev;
}
const types = (ev: SimEvent[]) => ev.map((e) => e.type);
/** A boss fight with no other spawns; Puffo is a god unless the test says otherwise. */
const arena = (o: { god?: boolean } = {}) => new World({ seed: 3, director: false, opening: false, bossAt: 0.2, god: o.god ?? true });
const circle = (w: World): SimInput => {
  const a = w.t * 1.1;
  return { mx: Math.cos(a) * 204, my: Math.sin(a) * 204 };
};

describe('boss schedule (§3.9)', () => {
  it('Bulk enters at 2:30 off-screen while the horde keeps spawning; the intro is <= 1.5 s with no attack', () => {
    const w = new World({ seed: 2, god: true });
    const drift = (x: World): SimInput => ({ mx: Math.cos(Math.floor(x.t / 2) * 2.3) * 150, my: Math.sin(Math.floor(x.t / 2) * 2.3) * 150 });
    run(w, S.at - 0.05, drift);
    expect(w.boss).toBeUndefined();
    const ev = run(w, 3, drift);
    const enter = ev.find((e) => e.type === 'bossEnter')!;
    expect(enter).toBeDefined();
    expect(enter.t).toBeGreaterThanOrEqual(S.at - BOSS_CHEVRON - 0.01);
    expect(enter.t).toBeLessThanOrEqual(S.at + 0.05);
    const b = w.boss!;
    expect(b.ent.kind).toBe('bulk');
    // its first throw comes only after the intro
    const firstLob = ev.find((e) => e.type === 'lob' && e.kind !== 'shell');
    if (firstLob) expect(firstLob.t - enter.t).toBeGreaterThanOrEqual(BOSS_INTRO - 0.01);
    // the swarm continues: the director spawned during the intro window
    expect(ev.some((e) => (e.type === 'spawn' || e.type === 'swarm') && e.t >= enter.t && e.t <= enter.t + 3)).toBe(true);
  });

  it('it appears outside the view (an edge chevron, not a pop-in)', () => {
    const w = arena();
    const ev = run(w, 0.25);
    expect(types(ev)).toContain('bossEnter');
    const b = w.boss!;
    expect(inView(w.view, w.camera.x, w.camera.y, b.ent.x, b.ent.y)).toBe(false);
    expect(ENEMY.bulk.tele).toBe(true);
  });
});

describe('Bulk the Crate Crab', () => {
  it('circles Puffo at ~420 px and throws crates from its own position; they land as harmless ammo', () => {
    const w = arena();
    const ev = run(w, 12, circle);
    const b = w.boss!;
    const d = Math.hypot(b.ent.x - w.player.x, b.ent.y - w.player.y);
    expect(d).toBeGreaterThan(S.orbit - 140);
    expect(d).toBeLessThan(S.orbit + 140);
    const lobs = ev.filter((e) => e.type === 'lob');
    expect(lobs.length).toBeGreaterThanOrEqual(3);
    for (const l of lobs.slice(0, 3)) expect(l.kind).toBe('crate');
    const lands = ev.filter((e) => e.type === 'land' && e.kind === 'crate');
    expect(lands.length).toBeGreaterThanOrEqual(2);
    expect(ENEMY.crate.harmless).toBe(true);
  });

  it('phase 3 throws iron weights (the best ammo)', () => {
    const w = arena();
    run(w, 2.5, circle);
    const b = w.boss!;
    b.ent.hp = b.hpMax * (S.phases[1] - 0.05);
    const ev = run(w, 8, circle);
    expect(types(ev)).toContain('bossPhase');
    expect(b.phase).toBe(3);
    expect(ev.some((e) => e.type === 'lob' && e.kind === 'weight')).toBe(true);
  });

  it('takes damage only from batted junk / balls: a still Puffo never hurts it; env blasts do not count', () => {
    const w = new World({ seed: 4, director: false, opening: false, bossAt: 0.2, god: true });
    run(w, 30, {});
    expect(w.boss!.ent.hp).toBe(w.boss!.hpMax);
    expect(w.stats.kills).toBe(0);
    w.damage(w.boss!.ent, 50, 'env');
    expect(w.boss!.ent.hp).toBe(w.boss!.hpMax);
  });

  it('a batted crate hits it for 3 x mass, a crate it threw counts as BACKFIRE (x2); the belly lid doubles it', () => {
    const w = arena();
    run(w, BOSS_INTRO + 0.5, circle);
    const b = w.boss!;
    const hp0 = b.ent.hp;
    const c = w.spawnEnemy('crate', b.ent.x - 120, b.ent.y)!;
    w.makeBall(c, 1200, 0);
    run(w, 0.3, {});
    expect(hp0 - b.ent.hp).toBeCloseTo(DMG_PER_MASS * 3, 5);
    const hp1 = b.ent.hp;
    const own = w.spawnEnemy('crate', b.ent.x - 120, b.ent.y)!;
    own.owner = b.ent.id;
    w.makeBall(own, 1200, 0);
    own.owner = b.ent.id;
    const ev = run(w, 0.3, {});
    expect(types(ev)).toContain('backfire');
    expect(hp1 - b.ent.hp).toBeCloseTo(DMG_PER_MASS * 3 * 2, 5);
    run(w, 0.3, {}); // the boss hit cooldown (0.5 s) passes
    b.forceLid();
    const hp2 = b.ent.hp;
    const c3 = w.spawnEnemy('crate', b.ent.x - 120, b.ent.y)!;
    w.makeBall(c3, 1200, 0);
    run(w, 0.3, {});
    expect(hp2 - b.ent.hp).toBeCloseTo(DMG_PER_MASS * 3 * S.lidMul, 5);
  });

  it('claw slam: a red circle at Puffo\'s spot for 0.8 s; a still Puffo is hit, a Puffo that moves away is not; then the lid opens 1.5 s', () => {
    const still = new World({ seed: 3, director: false, opening: false, bossAt: 0.2 });
    run(still, BOSS_INTRO + 0.4, {});
    still.boss!.forceSlam();
    const ev = run(still, S.slamWind + 0.2, {});
    expect(types(ev)).toContain('bossSlam');
    expect(still.player.hearts).toBeLessThan(3);

    const mover = new World({ seed: 3, director: false, opening: false, bossAt: 0.2 });
    run(mover, BOSS_INTRO + 0.4, {});
    mover.player.cooldown = 99;
    const b = mover.boss!;
    b.forceSlam();
    expect(Math.hypot(b.slamX - mover.player.x, b.slamY - mover.player.y)).toBeLessThan(1);
    // run straight away from the boss
    const away = Math.atan2(mover.player.y - b.ent.y, mover.player.x - b.ent.x);
    const ev2 = run(mover, S.slamWind + 0.2, { kx: Math.cos(away), ky: Math.sin(away) });
    expect(types(ev2)).toContain('bossSlam');
    expect(mover.player.hearts).toBe(3);
    expect(b.lidOpen).toBe(true);
    run(mover, S.lidOpen + 0.2, {});
    expect(b.lidOpen).toBe(false);
  });

  it('flies off after 90 s if not beaten (no chest); the run goes on', () => {
    const w = arena();
    const ev = run(w, S.flee + BOSS_INTRO + 6, circle);
    expect(types(ev)).toContain('bossFlee');
    expect(types(ev)).not.toContain('bossKill');
    expect(w.boss!.done).toBe(true);
    expect(w.boss!.result).toBe('fled');
    expect(w.ents.some((e) => e.kind === 'bulk' && !e.dead)).toBe(false);
    expect(w.dead).toBe(false);
  });

  it('a kill: bossKill (slow-mo in the scene), a chest of gems, every gem vacuumed, a pod drop due', () => {
    const w = arena();
    run(w, BOSS_INTRO + 0.5, circle);
    const b = w.boss!;
    const gemsBefore = w.stats.gemValue;
    b.ent.hp = 4;
    const c = w.spawnEnemy('crate', b.ent.x - 120, b.ent.y)!;
    w.makeBall(c, 1200, 0);
    const ev = run(w, 4, circle);
    const kill = ev.find((e) => e.type === 'bossKill');
    expect(kill).toBeDefined();
    expect(b.result).toBe('killed');
    expect(b.done).toBe(true);
    expect(w.stats.gemValue - gemsBefore).toBeGreaterThanOrEqual(40);
    expect(types(ev)).toContain('podDrop');
    expect(w.stats.bossKills).toBe(1);
  });

  it('aim assist: a crate batted within the cone toward the boss bends onto it', () => {
    const w = arena();
    run(w, BOSS_INTRO + 0.5, {});
    const b = w.boss!;
    // freeze the boss for the geometry
    b.hold = true;
    const p = w.player;
    const toB = Math.atan2(b.ent.y - p.y, b.ent.x - p.x);
    const off = toB + 0.45; // ~26 deg off
    const c = w.spawnEnemy('crate', p.x + Math.cos(off) * 60, p.y + Math.sin(off) * 60)!;
    const hp0 = b.ent.hp;
    w.player.cooldown = 0;
    run(w, 0.05, { puff: true });
    expect(c.type).toBe('ball');
    run(w, 1.0, {});
    expect(b.ent.hp).toBeLessThan(hp0);
  });

  it('peas only chip it', () => {
    const w = arena();
    run(w, BOSS_INTRO + 0.5, {});
    w.levels.pea = 4;
    const b = w.boss!;
    b.hold = true;
    const hp0 = b.ent.hp;
    run(w, 3, {});
    expect(hp0 - b.ent.hp).toBeGreaterThan(0);
    expect(hp0 - b.ent.hp).toBeLessThan(10);
  });

  it('slam and throws are telegraphed threats for the fairness validator', () => {
    const w = arena({ god: false });
    run(w, BOSS_INTRO + 0.4, {});
    w.boss!.forceSlam();
    run(w, 0.1, {});
    const zones = w.threats().filter((t) => t.kind === 'zone');
    expect(zones.some((z) => z.kind === 'zone' && z.r >= S.slamR - HURT_R)).toBe(true);
  });
});
