import { describe, expect, it } from 'vitest';
import {
  BAT_SPEED, BAT_SPEED_PER_MASS, BLOOM_THRESHOLDS, COMBO_DECAY, HEARTS, IFRAMES, KEY_TOP_SPEED, LAUNCH_SPEED,
  MAX_ENTITIES, ORBIT_R, PUFF_COOLDOWN, SIM_DT,
} from '../tuning.ts';
import { bloomLevel, World, type SimEvent } from './world.ts';

const quiet = () => new World({ seed: 1, rain: false });
function run(w: World, seconds: number, input = {}): SimEvent[] {
  const ev: SimEvent[] = [];
  const n = Math.round(seconds / SIM_DT);
  for (let i = 0; i < n; i++) {
    w.step(input);
    ev.push(...w.drainEvents());
  }
  return ev;
}

describe('World basics', () => {
  it('caps live entities at MAX_ENTITIES', () => {
    const w = quiet();
    for (let i = 0; i < 1000; i++) w.spawnJunk('pebble', 50 + (i % 600), -40, 10);
    for (let i = 0; i < 100; i++) w.spawnGem(100, 100, 0, 0);
    expect(w.ents.length).toBe(MAX_ENTITIES);
    const s = new World({ seed: 2, stress: true });
    for (let i = 0; i < 300; i++) {
      s.step({ puff: i % 30 === 0 });
      expect(s.ents.length).toBeLessThanOrEqual(MAX_ENTITIES);
    }
    expect(s.ents.length).toBeGreaterThan(250);
  });

  it('scheduled junk crosses the band top within one step of its beat-grid arrival', () => {
    const w = new World({ seed: 4, god: true });
    const crossed = new Map<number, number>();
    const prevY = new Map<number, number>();
    for (let i = 0; i < 60 * 30; i++) {
      w.step({});
      for (const e of w.ents) {
        if (e.type !== 'junk' || e.arriveAt === undefined) continue;
        const p = prevY.get(e.id);
        if (p !== undefined && p < w.field.bandTop && e.y >= w.field.bandTop && !crossed.has(e.id)) {
          crossed.set(e.id, w.t - (e.y - w.field.bandTop) / e.vy - e.arriveAt);
        }
        prevY.set(e.id, e.y);
      }
    }
    expect(crossed.size).toBeGreaterThan(40);
    for (const err of crossed.values()) expect(Math.abs(err)).toBeLessThan(1e-6);
  });

  it('is deterministic for a seed and an input script', () => {
    const a = new World({ seed: 11 });
    const b = new World({ seed: 11 });
    for (let i = 0; i < 1200; i++) {
      const inp = { tx: 360 + Math.sin(i / 30) * 250, ty: 1000, maxSpeed: 900, puff: i % 50 === 0 };
      a.step(inp);
      b.step(inp);
    }
    expect(a.snapshot()).toEqual(b.snapshot());
  });
});

describe('movement', () => {
  it('keyboard reaches top speed in <= 0.15 s and stops in <= 0.1 s (R11)', () => {
    const w = quiet();
    w.player.x = 100;
    run(w, 0.14, { kx: 1 });
    expect(w.player.vx).toBeCloseTo(KEY_TOP_SPEED, 0);
    run(w, 0.09, {});
    expect(Math.abs(w.player.vx)).toBeLessThan(1);
  });
  it('mouse follow is capped at maxSpeed and clamped to the band', () => {
    const w = quiet();
    const x0 = w.player.x;
    w.step({ tx: x0 + 500, ty: w.player.y, maxSpeed: 1800 });
    expect(w.player.x - x0).toBeCloseTo(1800 * SIM_DT, 3);
    run(w, 1, { tx: 99999, ty: -500 });
    expect(w.player.x).toBe(w.field.playerSpan.xMax);
    expect(w.player.y).toBe(w.field.minY);
  });
});

describe('puff, bat, stick, Wrecker', () => {
  it('a puff bats junk inside the radius straight up at 950 + 30 x mass px/s and turns it friendly', () => {
    const w = quiet();
    const { x, y } = w.player;
    const crate = w.spawnJunk('crate', x, y - 110, 400)!;
    const ev = run(w, 0.1, { puff: true });
    expect(ev.some((e) => e.type === 'puff')).toBe(true);
    expect(ev.some((e) => e.type === 'bat' && e.mass === 3)).toBe(true);
    expect(crate.type).toBe('ball');
    expect(Math.hypot(crate.vx, crate.vy)).toBeCloseTo(BAT_SPEED + BAT_SPEED_PER_MASS * 3, 0);
    expect(crate.vy).toBeLessThan(0);
  });

  it('cooldown blocks a second puff for 1.2 s; the hurtbox never grows', () => {
    const w = quiet();
    run(w, 0.05, { puff: true });
    let ev = run(w, PUFF_COOLDOWN - 0.2, { puff: true });
    expect(ev.filter((e) => e.type === 'puff').length).toBe(0);
    ev = run(w, 0.3, { puff: true });
    expect(ev.filter((e) => e.type === 'puff').length).toBe(1);
  });

  it('a pebble outside the puff radius is not batted and a whiff is reported', () => {
    const w = quiet();
    w.spawnJunk('pebble', w.player.x + 300, w.player.y - 400, 10);
    const ev = run(w, 0.5, { puff: true });
    expect(ev.some((e) => e.type === 'bat')).toBe(false);
    expect(ev.some((e) => e.type === 'whiff')).toBe(true);
  });

  it('a ball sticks junk up to its mass + 2 and bounces off heavier junk', () => {
    const w = quiet();
    const ball = w.spawnJunk('crate', 300, 600, 0)!;
    w.makeBall(ball, 0, -900);
    w.spawnJunk('pebble', 300, 540, 0);
    let ev = run(w, 0.1);
    expect(ev.some((e) => e.type === 'stick')).toBe(true);
    expect(ball.mass).toBe(4);
    expect(ball.chunks.length).toBe(2);

    const w2 = quiet();
    const pebble = w2.spawnJunk('pebble', 300, 600, 0)!;
    w2.makeBall(pebble, 0, -900);
    const iron = w2.spawnJunk('iron', 300, 520, 0)!;
    ev = run(w2, 0.15);
    expect(ev.some((e) => e.type === 'bounce')).toBe(true);
    expect(pebble.mass).toBe(1);
    expect(iron.stun).toBeGreaterThan(0);
  });

  it('a ball of mass >= 4 leaving the top becomes a Wrecker orbiting Puffo; puff launches it; it bursts into gems', () => {
    const w = quiet();
    const ball = w.spawnJunk('crate', w.player.x, 300, 0)!;
    w.makeBall(ball, 0, -1000);
    ball.mass = 5;
    let ev = run(w, 0.6);
    expect(ev.some((e) => e.type === 'wrecker')).toBe(true);
    ev = run(w, 1.0);
    expect(ball.ballState).toBe('orbit');
    expect(Math.hypot(ball.x - w.player.x, ball.y - w.player.y)).toBeCloseTo(ORBIT_R, 0);
    ev = run(w, 0.05, { puff: true });
    expect(ev.some((e) => e.type === 'launch')).toBe(true);
    expect(ball.ballState).toBe('fly');
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(LAUNCH_SPEED, 0);
    ev = run(w, 2);
    const burst = ev.find((e) => e.type === 'burst');
    expect(burst?.n).toBe(10);
    expect(w.ents.filter((e) => e.type === 'gem').length).toBeGreaterThan(0);
  });

  it('a light ball (mass < 4) bursts into mass x 2 gems at the top', () => {
    const w = quiet();
    const ball = w.spawnJunk('pebble', 300, 200, 0)!;
    w.makeBall(ball, 0, -1000);
    const ev = run(w, 0.5);
    expect(ev.find((e) => e.type === 'burst')?.n).toBe(2);
  });

  it('an orbit that runs out unlaunched bursts into gems', () => {
    const w = quiet();
    const ball = w.spawnJunk('crate', w.player.x, 300, 0)!;
    w.makeBall(ball, 0, -1000);
    ball.mass = 4;
    const ev = run(w, 8);
    expect(ev.some((e) => e.type === 'wrecker')).toBe(true);
    expect(ev.some((e) => e.type === 'burst' && e.n === 8)).toBe(true);
    expect(w.ents.some((e) => e.type === 'ball')).toBe(false);
  });
});

describe('hearts, graze, combo, Bloom, gems', () => {
  it('a hit costs a heart, gives 1 s i-frames, and 3 hits kill', () => {
    const w = quiet();
    const hit = () => w.spawnJunk('pebble', w.player.x, w.player.y - 30, 600);
    hit();
    let ev = run(w, 0.2);
    expect(ev.filter((e) => e.type === 'hit').length).toBe(1);
    expect(w.player.hearts).toBe(HEARTS - 1);
    hit();
    ev = run(w, 0.2);
    expect(ev.filter((e) => e.type === 'hit').length).toBe(0);
    run(w, IFRAMES);
    hit();
    run(w, 0.2);
    run(w, IFRAMES);
    hit();
    ev = run(w, 0.2);
    expect(ev.some((e) => e.type === 'death')).toBe(true);
    expect(w.dead).toBe(true);
  });

  it('god mode never loses hearts', () => {
    const w = new World({ seed: 1, rain: false, god: true });
    w.spawnJunk('pebble', w.player.x, w.player.y - 30, 600);
    run(w, 0.3);
    expect(w.player.hearts).toBe(HEARTS);
  });

  it('a near miss within 30 px of the hurtbox is a graze and adds combo', () => {
    const w = quiet();
    w.spawnJunk('pebble', w.player.x + 32.5 + 15.3 + 12, w.player.y - 200, 600);
    const ev = run(w, 0.8);
    expect(ev.filter((e) => e.type === 'graze').length).toBe(1);
    expect(w.combo).toBe(1);
    run(w, COMBO_DECAY + 0.1);
    expect(w.combo).toBe(0);
  });

  it('Bloom levels follow combo thresholds; a hit drops to the floor of the level below', () => {
    expect(BLOOM_THRESHOLDS.map((c) => bloomLevel(c))).toEqual([0, 1, 2, 3, 4]);
    expect(bloomLevel(9)).toBe(0);
    expect(bloomLevel(999)).toBe(4);
    const w = quiet();
    w.combo = 25;
    w.step({});
    expect(w.bloom).toBe(2);
    w.spawnJunk('pebble', w.player.x, w.player.y - 30, 600);
    const ev = run(w, 0.2);
    expect(w.combo).toBe(BLOOM_THRESHOLDS[1]);
    expect(ev.some((e) => e.type === 'bloomDown')).toBe(true);
  });

  it('bloomVis eases toward the level over about one bar', () => {
    const w = quiet();
    w.combo = 12;
    w.step({});
    expect(w.bloom).toBe(1);
    expect(w.bloomVis).toBeLessThan(0.1);
    run(w, 1.0);
    expect(w.bloomVis).toBeGreaterThan(0.3);
    expect(w.bloomVis).toBeLessThan(0.7);
    w.comboIdle = 0;
    run(w, 1.2);
    expect(w.bloomVis).toBeCloseTo(1, 5);
  });

  it('touching a gem collects it', () => {
    const w = quiet();
    w.spawnGem(w.player.x + 20, w.player.y, 0, 0);
    const ev = run(w, 0.1);
    expect(ev.some((e) => e.type === 'gem')).toBe(true);
    expect(w.stats.gems).toBe(1);
  });
});
