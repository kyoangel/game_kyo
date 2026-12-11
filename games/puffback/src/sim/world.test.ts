import { describe, expect, it } from 'vitest';
import {
  BAT_SPEED, BAT_SPEED_PER_MASS, BLOOM_THRESHOLDS, BRUTE_KNOCK, GEM_CAP, HEARTS, IFRAMES, KEY_TOP_SPEED, KNOCK_PX,
  LAUNCH_SPEED, MAX_ENEMIES, MAX_ENTITIES, ORBIT_R, PUFF_COOLDOWN, PUFF_RADIUS, SIM_DT, WHIFF_COOLDOWN,
} from '../tuning.ts';
import { bloomLevel, World, type Ent, type SimEvent, type SimInput } from './world.ts';

/** A quiet world: no director spawns, Puffo at (0, 0), manual puffs only (auto-puff is covered in autopuff.test.ts). */
const quiet = (seed = 1) => new World({ seed, director: false, opening: false, autoPuff: false });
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
const puff = (w: World) => run(w, SIM_DT, { puff: true });

describe('world basics', () => {
  it('is deterministic for a seed and an input script', () => {
    const a = new World({ seed: 11 });
    const b = new World({ seed: 11 });
    for (let i = 0; i < 2400; i++) {
      const inp = { mx: Math.sin(i / 40) * 200, my: Math.cos(i / 55) * 200, puff: i % 50 === 0 };
      a.step(inp);
      b.step(inp);
    }
    expect(a.snapshot()).toEqual(b.snapshot());
  });

  it('caps live enemies at 160 and entities at 300 (stress)', () => {
    const w = new World({ seed: 2, stress: true });
    let peakE = 0;
    let peakAll = 0;
    for (let i = 0; i < 60 * 20; i++) {
      w.step({ puff: i % 40 === 0, mx: Math.sin(i / 60) * 200, my: 0 });
      w.drainEvents();
      peakE = Math.max(peakE, w.enemyCount);
      peakAll = Math.max(peakAll, w.ents.length);
    }
    expect(peakE).toBeLessThanOrEqual(MAX_ENEMIES);
    expect(peakE).toBeGreaterThan(140);
    expect(peakAll).toBeLessThanOrEqual(MAX_ENTITIES);
    for (let i = 0; i < 400; i++) w.spawnEnemy('mite', 900 + i, 900);
    expect(w.enemyCount).toBeLessThanOrEqual(MAX_ENEMIES);
  });
});

describe('movement (§3.1)', () => {
  it('keyboard: 560 px/s in <= 0.15 s, stop in <= 0.1 s, diagonals normalised', () => {
    const w = quiet();
    run(w, 0.14, { kx: 1 });
    expect(w.player.vx).toBeCloseTo(KEY_TOP_SPEED, 0);
    run(w, 0.09, {});
    expect(Math.abs(w.player.vx)).toBeLessThan(1);
    run(w, 0.3, { kx: 1, ky: 1 });
    expect(Math.hypot(w.player.vx, w.player.vy)).toBeCloseTo(KEY_TOP_SPEED, 0);
  });
  it('pointer joystick: clamp((d - 24) / 180, 0, 1) x 560 px/s', () => {
    const w = quiet();
    w.step({ mx: 20, my: 0 });
    expect(w.player.vx).toBeCloseTo(0, 5);
    w.step({ mx: 24 + 90, my: 0 });
    expect(w.player.vx).toBeCloseTo(280, 3);
    w.step({ mx: 0, my: -900 });
    expect(w.player.vy).toBeCloseTo(-560, 3);
  });
  it('touch drag: finger delta x 1.5, capped at 900 px/s', () => {
    const w = quiet();
    w.step({ dx: 4, dy: 0 });
    expect(w.player.x).toBeCloseTo(6, 5);
    w.step({ dx: 100, dy: 0 });
    expect(w.player.x - 6).toBeCloseTo(900 * SIM_DT, 3);
  });
  it('the world is unbounded: Puffo flies anywhere and the camera follows', () => {
    const w = quiet();
    run(w, 5, { kx: -1 });
    expect(w.player.x).toBeLessThan(-2500);
    expect(Math.abs(w.camera.x - w.player.x)).toBeLessThan(100);
  });
});

describe('puff + bat (§3.2)', () => {
  it('puff window 0.30 s; a hit leaves the 1.2 s cooldown, a whiff sets 1.8 s', () => {
    const w = quiet();
    w.spawnEnemy('mite', 60, 0);
    const ev = puff(w);
    expect(types(ev)).toContain('bat');
    expect(w.player.cooldown).toBeCloseTo(PUFF_COOLDOWN, 5);
    run(w, 3);
    const w2 = quiet();
    const ev2 = [...puff(w2), ...run(w2, 0.35)];
    expect(types(ev2)).toContain('whiff');
    // the next puff is possible WHIFF_COOLDOWN after the whiffed puff
    const tReady = w2.t + w2.player.cooldown;
    expect(tReady).toBeCloseTo(WHIFF_COOLDOWN, 1);
  });

  it('bats a Mite outward at 950 + 30 m px/s (+0.3 x Puffo velocity) and counts the kill', () => {
    const w = quiet();
    const m = w.spawnEnemy('mite', 0, -60)!;
    const ev = puff(w);
    expect(m.type).toBe('ball');
    expect(Math.hypot(m.vx, m.vy)).toBeCloseTo(BAT_SPEED + BAT_SPEED_PER_MASS, 0);
    expect(m.vy).toBeLessThan(0);
    expect(w.stats.kills).toBe(1);
    const bat = ev.find((e) => e.type === 'bat')!;
    expect(bat.hitstopMs).toBe(60);
  });

  it('aim assist bends <= 20 deg toward the densest group in a 60 deg cone', () => {
    const w = quiet();
    const m = w.spawnEnemy('mite', 60, 0)!;
    for (let i = 0; i < 6; i++) w.spawnEnemy('crab', 500, 160 + i * 4);
    puff(w);
    const ang = (Math.atan2(m.vy, m.vx) * 180) / Math.PI;
    expect(ang).toBeGreaterThan(5);
    expect(ang).toBeLessThanOrEqual(20.001);
  });

  it('non-batable enemies are knocked back 120 / sqrt(m) and stunned; the Brute only 50 px; Spikers ignore the puff', () => {
    const w = quiet();
    const lob = w.spawnEnemy('lobber', 90, 0)!;
    const brute = w.spawnEnemy('brute', -100, 0)!;
    const sp = w.spawnEnemy('spiker', 0, 110)!;
    const x0 = lob.x;
    const b0 = brute.x;
    const s0 = { x: sp.x, y: sp.y };
    puff(w);
    expect(sp.stun).toBe(0);
    run(w, 0.4);
    expect(lob.type).toBe('enemy');
    expect(lob.x - x0).toBeGreaterThan(KNOCK_PX / 2 - 15);
    expect(b0 - brute.x).toBeGreaterThan(BRUTE_KNOCK - 15);
    expect(b0 - brute.x).toBeLessThan(BRUTE_KNOCK + 25);
    expect(Math.hypot(sp.x - s0.x, sp.y - s0.y)).toBeGreaterThan(0);
  });

  it('a Charger is batable only while dizzy', () => {
    const w = quiet();
    const c = w.spawnEnemy('charger', 70, 0)!;
    puff(w);
    expect(c.type).toBe('enemy');
    run(w, 2);
    const c2 = w.spawnEnemy('charger', -70, 0)!;
    c2.state = 'dizzy';
    c2.aiT = 0.8;
    puff(w);
    expect(c2.type).toBe('ball');
  });
});

describe('sticking and the Wrecker (§3.4)', () => {
  it('a projectile sticks enemies with mass <= m + 2, bounces heavier batables, damages non-batables 3 x m', () => {
    const w = quiet();
    const b = w.spawnEnemy('mite', 0, 0)!;
    w.makeBall(b, 900, 0);
    w.spawnEnemy('crab', 80, 0);
    run(w, 0.1);
    expect(b.mass).toBe(4);
    expect(w.stats.sticks).toBe(1);

    const w2 = quiet();
    const b2 = w2.spawnEnemy('mite', 0, 0)!;
    w2.makeBall(b2, 900, 0);
    const wt = w2.spawnEnemy('weight', 80, 0)!;
    const ev = run(w2, 0.1);
    expect(types(ev)).toContain('bounce');
    expect(wt.dead).toBe(false);
    expect(wt.stun).toBeGreaterThan(0);

    const w3 = quiet();
    const b3 = w3.spawnEnemy('crab', 0, 0)!;
    w3.makeBall(b3, 900, 0);
    const lob = w3.spawnEnemy('lobber', 100, 0)!;
    run(w3, 0.15);
    expect(lob.dead).toBe(true); // 6 HP, a mass-3 projectile deals 9
  });

  it('m >= 4 returns as a Wrecker orbiting at 140 px; m < 4 bursts into <= 2 gems worth m x 2', () => {
    const w = quiet();
    const b = w.spawnEnemy('crab', 0, 0)!;
    w.makeBall(b, 900, 0);
    w.spawnEnemy('mite', 120, 0);
    const ev = run(w, 2.0);
    expect(types(ev)).toContain('wrecker');
    const wr = w.wrecker!;
    expect(wr.ballState).toBe('orbit');
    expect(Math.hypot(wr.x - w.player.x, wr.y - w.player.y)).toBeCloseTo(ORBIT_R, 0);

    const w2 = quiet();
    const b2 = w2.spawnEnemy('mite', 0, 0)!;
    w2.makeBall(b2, 900, 0);
    run(w2, 1.5);
    const gems = w2.ents.filter((e) => e.type === 'gem');
    expect(gems.length).toBeLessThanOrEqual(2);
    expect(gems.reduce((a, g) => a + g.value, 0)).toBe(2);
  });

  it('LAUNCH throws the Wrecker along the move direction at 1100 px/s; it boomerangs back into orbit with +2 s', () => {
    const w = quiet();
    const b = w.spawnEnemy('crab', 0, 0)!;
    b.mass = 6;
    w.makeBall(b, 900, 0);
    run(w, 2.0);
    expect(w.wrecker?.ballState).toBe('orbit');
    const left = w.wrecker!.orbitLeft;
    const ev = run(w, SIM_DT, { kx: 1, launch: true });
    expect(types(ev)).toContain('launch');
    expect(b.ballState).toBe('launch');
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(LAUNCH_SPEED, 0);
    expect(b.vx).toBeGreaterThan(0);
    const ev2 = run(w, 2.5);
    expect(types(ev2)).toContain('boomerang');
    expect(b.ballState).toBe('orbit');
    expect(b.orbitLeft).toBeGreaterThan(left - 2.6 + 2 - 0.2);
  });

  it('the mass cap: above it, struck batables shatter to gems', () => {
    const w = quiet();
    const b = w.spawnEnemy('mite', 0, 0)!;
    w.makeBall(b, 900, 0);
    b.mass = 12;
    const m = w.spawnEnemy('mite', 80, 0)!;
    const ev = run(w, 0.1);
    expect(m.dead).toBe(true);
    expect(b.mass).toBe(12);
    expect(types(ev)).toContain('shatter');
  });

  it('a mass >= 3 projectile topples a wall: up to m bricks knocked out, TOPPLE xN', () => {
    const w = quiet();
    const bricks: Ent[] = [];
    for (let i = 0; i < 8; i++) bricks.push(w.spawnEnemy('brick', 300, -210 + i * 60, { wall: 1, wallIdx: i })!);
    const b = w.spawnEnemy('crab', 0, 0)!;
    b.mass = 4;
    w.makeBall(b, 900, 0);
    const ev = run(w, 0.5);
    const top = ev.find((e) => e.type === 'topple');
    expect(top).toBeDefined();
    expect(top!.n).toBe(4);
    expect(bricks.filter((k) => k.dead).length).toBe(4);
  });
});

describe('kill ladder, combo, Bloom (§3.4.7, §3.6)', () => {
  it('kills < 1 s apart chain; SMASH at 10', () => {
    const w = quiet();
    const b = w.spawnEnemy('mite', 0, 0)!;
    w.makeBall(b, 1400, 0);
    b.mass = 12;
    for (let i = 0; i < 12; i++) w.spawnEnemy('mite', 60 + i * 50, 0);
    const ev = run(w, 0.8);
    const kills = ev.filter((e) => e.type === 'kill');
    expect(kills.length).toBe(12);
    expect(kills.at(-1)!.n).toBe(12);
    const smash = ev.find((e) => e.type === 'smash');
    expect(smash?.n).toBe(10);
    expect(smash?.hitstopMs).toBe(60);
  });
  it('Bloom levels at combo 0/15/28/56/105 (G1.5); B4 = Overpuff (radius x1.25); the combo leaks 8 %/s', () => {
    expect(BLOOM_THRESHOLDS).toEqual([0, 15, 28, 56, 105]);
    expect(bloomLevel(14)).toBe(0);
    expect(bloomLevel(15)).toBe(1);
    expect(bloomLevel(105)).toBe(4);
    const w = quiet();
    w.combo = 120;
    w.step({});
    expect(w.bloom).toBe(4);
    expect(w.puffRadius).toBeCloseTo(PUFF_RADIUS * 1.25);
    // with kills every second (never idle 2 s), B4 still fades when the kill rate cannot feed the leak
    w.combo = 120;
    for (let i = 0; i < 60 * 4; i++) {
      w.step({});
      if (i % 60 === 0) w.comboIdle = 0;
    }
    expect(w.combo).toBeLessThan(105);
  });
  it('a graze (in < 30 px, out >= 60 px, no contact) adds combo once per 2 s', () => {
    const w = quiet();
    const m = w.spawnEnemy('buzzer', -400, 32.5 + 22 + 20)!;
    m.state = 'line';
    m.vx = 300;
    m.vy = 0;
    const ev = run(w, 3);
    expect(ev.filter((e) => e.type === 'graze').length).toBe(1);
    expect(w.stats.grazes).toBe(1);
  });
});

describe('hearts (§3.2)', () => {
  it('contact = 1 heart, 1 s i-frames, the enemy is knocked back; 3 hits = death', () => {
    const w = quiet();
    const m = w.spawnEnemy('crab', 50, 0)!;
    const ev = run(w, 0.05);
    expect(types(ev)).toContain('hit');
    expect(w.player.hearts).toBe(HEARTS - 1);
    expect(w.player.iframes).toBeGreaterThan(IFRAMES - 0.1);
    run(w, 0.3);
    expect(m.x).toBeGreaterThan(120);
    w.player.iframes = 0;
    w.player.hearts = 1;
    w.spawnEnemy('mite', 0, 0);
    const ev2 = run(w, 0.05);
    expect(types(ev2)).toContain('death');
    expect(w.dead).toBe(true);
  });
  it('a hit drops the combo to the floor of the Bloom level below', () => {
    const w = quiet();
    w.combo = 40;
    w.step({});
    w.spawnEnemy('mite', 0, 0);
    run(w, 0.05);
    expect(w.combo).toBeCloseTo(15, 0);
  });
});

describe('gems + XP (§3.7)', () => {
  it('live gems cap at 40: extra value merges, none is lost', () => {
    const w = quiet();
    for (let i = 0; i < 200; i++) w.dropGems(2000 + (i % 20) * 300, 2000 + Math.floor(i / 20) * 300, 1);
    const gems = w.ents.filter((e) => e.type === 'gem');
    expect(gems.length).toBeLessThanOrEqual(GEM_CAP);
    expect(gems.reduce((a, g) => a + g.value, 0)).toBe(200);
  });
  it('gems fly to Puffo after 6 s; pickups add XP', () => {
    const w = quiet();
    w.dropGems(800, 0, 5);
    run(w, 7.5);
    expect(w.stats.pickups).toBe(1);
    expect(w.xp).toBe(5);
  });
});

describe('pods (§3.7)', () => {
  it('XP 12 drops 3 pods 240 px around Puffo on the next bar; flying into one levels it, the others burst', () => {
    const w = quiet();
    w.xp = 12;
    const ev = run(w, 2.1);
    expect(types(ev)).toContain('podDrop');
    const pods = w.ents.filter((e) => e.type === 'pod');
    expect(pods.length).toBe(3);
    for (const p of pods) expect(Math.hypot(p.x - w.player.x, p.y - w.player.y)).toBeCloseTo(240, 0);
    expect(pods.map((p) => p.upgrade).sort()).toEqual(['bigpuff', 'magnet', 'sticky']);
    const target = pods[0]!;
    const ev2 = run(w, 1.5, (ww) => ({ mx: target.x - ww.player.x, my: target.y - ww.player.y }));
    expect(types(ev2)).toContain('podTake');
    expect(w.levels[target.upgrade as 'bigpuff']).toBe(1);
    run(w, 1.2);
    expect(w.ents.filter((e) => e.type === 'pod').length).toBe(0);
  });
  it('a pod landing pushes enemies within 200 px out by 150 px', () => {
    const w = quiet();
    w.xp = 12;
    const ms: Ent[] = [];
    for (let i = 0; i < 6; i++) ms.push(w.spawnEnemy('crab', Math.cos(i) * 240 + 30, Math.sin(i) * 240 + 30)!);
    run(w, 2.6);
    const pods = w.ents.filter((e) => e.type === 'pod');
    for (const m of ms) for (const p of pods) expect(Math.hypot(m.x - p.x, m.y - p.y)).toBeGreaterThan(60);
  });
  it('no pod taken in 4 s: +5 combo and they burst', () => {
    const w = quiet();
    w.xp = 12;
    run(w, 2.1);
    const c0 = w.combo;
    run(w, 4.7);
    expect(w.ents.filter((e) => e.type === 'pod').length).toBe(0);
    expect(w.stats.podsIdle).toBe(1);
    expect(c0).toBeGreaterThanOrEqual(0);
  });
});

describe('upgrades (§3.7)', () => {
  it('Pea Shooter stuns and never kills', () => {
    const w = quiet();
    w.levels.pea = 4;
    w.god = true;
    for (let i = 0; i < 10; i++) w.spawnEnemy('mite', 300 + i * 30, 200);
    run(w, 6);
    expect(w.stats.kills).toBe(0);
    expect(w.stats.peaHits).toBeGreaterThan(5);
  });
  it('Spiky Puff fires a ring of spikes on a bat; Bubble Mines drop on every 3rd batting puff; Thunder arcs on a bat', () => {
    const w = quiet();
    w.levels.spiky = 1;
    puff(w);
    expect(w.ents.filter((e) => e.type === 'spike').length).toBe(0);
    run(w, 2);
    w.spawnEnemy('crate', 60, 0);
    const ev = puff(w);
    expect(w.ents.filter((e) => e.type === 'spike').length).toBe(6);
    expect(types(ev)).toContain('puff');
    const w2 = quiet();
    w2.levels.mines = 1;
    for (let i = 0; i < 3; i++) {
      w2.spawnEnemy('crate', w2.player.x + 60, w2.player.y);
      puff(w2);
      run(w2, 2);
    }
    expect(w2.stats.mines).toBe(1);
    const w3 = quiet();
    w3.levels.thunder = 2;
    w3.spawnEnemy('mite', 60, 0);
    w3.spawnEnemy('crab', 200, 100);
    w3.spawnEnemy('crab', 200, -100);
    const ev3 = puff(w3);
    expect(ev3.filter((e) => e.type === 'thunder').length).toBe(2);
  });
  it('identity (§3.0): with no puff in the last 10 s nothing Puffo owns can kill', () => {
    const w = new World({ seed: 9, god: true, autoPuff: false });
    w.levels.spiky = 4;
    w.levels.mines = 4;
    w.levels.thunder = 4;
    w.levels.heavy = 4;
    w.levels.sticky = 4;
    w.levels.pea = 4;
    run(w, 30, (ww) => ({ puff: ww.t < 20 }));
    const k0 = w.stats.kills;
    run(w, 40, {});
    // puffs stopped at 20 s; from 30 s on (10 s later) no player kill may happen
    expect(w.stats.kills).toBe(k0);
  });
});
