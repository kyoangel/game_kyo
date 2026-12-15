import { describe, expect, it } from 'vitest';
import { MINI_SWARM_AT, MINI_SWARM_N, ESCALATION, AMMO_RANGE, CHARGER_LINE_SEP_DEG, CHARGER_MAX, CHARGER_WIND, ENEMY, HURT_R, SIM_DT, SPAWN_MIN_DIST, SWARM_ARC_DEG, UNLOCK, WALL_GAP } from '../tuning.ts';
import { isOnGrid } from './beat.ts';
import { escalation } from './director.ts';
import type { Orientation } from './view.ts';
import { World, type SimInput } from './world.ts';

/** A wandering player: changes heading every ~1.5 s, sometimes stops. */
function wander(seed: number, speed = 1): (w: World) => SimInput {
  let h = seed;
  return (w) => {
    const k = Math.floor(w.t / 1.5);
    const a = Math.sin(k * 12.9898 + h) * 43758.5453;
    const ang = (a - Math.floor(a)) * Math.PI * 2;
    if (k % 5 === 4) return {};
    return { mx: Math.cos(ang) * 204 * speed, my: Math.sin(ang) * 204 * speed };
  };
}
/** Emulates a player who kills: keeps the alive count at the escalation target (removes the farthest extras). */
function cull(w: World): void {
  const extra = w.alive - Math.ceil(escalation(w.t).target);
  if (extra <= 0) return;
  const p = w.player;
  const es = w.ents.filter((e) => e.type === 'enemy' && !e.dead && !ENEMY[e.kind].harmless);
  es.sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y));
  for (const e of es.slice(0, extra)) w.killEnemy(e, 'env');
}
function play(w: World, secs: number, input: (w: World) => SimInput, each?: (w: World) => void): void {
  const n = Math.round(secs / SIM_DT);
  for (let i = 0; i < n && !w.dead; i++) {
    w.step(input(w));
    w.drainEvents();
    each?.(w);
  }
}

describe('escalation (§3.8)', () => {
  it('interpolates the alive target and the floor', () => {
    expect(escalation(0).target).toBe(ESCALATION[0]![1]);
    const row = ESCALATION.find((r) => r[0] === 120)!;
    expect(escalation(120)).toEqual({ target: row[1], floor: row[2] });
    expect(escalation(5000)).toEqual({ target: 120, floor: 8 });
  });
});

describe('director spawn rules', { timeout: 60_000 }, () => {
  it('every spawn is on the 8th grid, outside the view, >= 400 px from Puffo (both orientations, moving player)', () => {
    let total = 0;
    for (const mode of ['portrait', 'landscape'] as Orientation[]) {
      for (let seed = 1; seed <= 6; seed++) {
        const w = new World({ seed, mode, god: true });
        play(w, 150, wander(seed, 1.2));
        for (const r of w.director.log) {
          expect(isOnGrid(r.t)).toBe(true);
          expect(r.inView).toBe(false);
          expect(r.dist).toBeGreaterThanOrEqual(SPAWN_MIN_DIST - 1e-6);
        }
        total += w.director.log.length;
      }
    }
    expect(total).toBeGreaterThan(1000);
  });

  it('kinds unlock on schedule; the mini-swarm leads into a full 16-Mite swarm with an escape gap', () => {
    const w = new World({ seed: 3, god: true });
    play(w, 300, wander(3), cull);
    const first = new Map<string, number>();
    for (const r of w.director.log) if (!first.has(r.kind)) first.set(r.kind, r.t);
    for (const [k, t] of first) expect(t).toBeGreaterThanOrEqual(UNLOCK[k as keyof typeof UNLOCK] - 1e-9);
    for (const k of ['crab', 'buzzer', 'lobber', 'beetle', 'charger', 'brute', 'brick', 'spiker', 'splitter']) {
      expect(first.has(k), k).toBe(true);
    }
    const all = w.director.log.filter((r) => r.unit === 'swarm');
    const mini = all.filter((r) => r.t === all[0]!.t);
    expect(all[0]!.t).toBeGreaterThanOrEqual(MINI_SWARM_AT - 1e-9);
    expect(all[0]!.t).toBeLessThan(MINI_SWARM_AT + 10);
    expect(mini.length).toBe(MINI_SWARM_N);
    const swarm = all.filter((r) => r.t >= UNLOCK.swarm - 1e-9);
    const t0 = swarm[0]!.t;
    expect(t0).toBeGreaterThanOrEqual(UNLOCK.swarm - 1e-9);
    const firstArc = swarm.filter((r) => r.t === t0);
    expect(firstArc.length).toBe(16);
    const angs = firstArc.map((r) => Math.atan2(r.y - r.py, r.x - r.px)).sort((a, b) => a - b);
    let maxGap = 0;
    for (let i = 0; i < angs.length; i++) {
      const g = i === angs.length - 1 ? angs[0]! + Math.PI * 2 - angs[i]! : angs[i + 1]! - angs[i]!;
      maxGap = Math.max(maxGap, g);
    }
    // open side >= 360 - 240 deg
    expect((maxGap * 180) / Math.PI).toBeGreaterThanOrEqual(360 - SWARM_ARC_DEG - 1);
  });

  it('brick walls leave a gap >= 160 px', () => {
    let walls = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const w = new World({ seed, god: true });
      play(w, 240, wander(seed), cull);
      const byT = new Map<number, Array<{ x: number; y: number }>>();
      for (const r of w.director.log) if (r.kind === 'brick') byT.set(r.t, [...(byT.get(r.t) ?? []), r]);
      for (const bricks of byT.values()) {
        walls++;
        // bricks lie on a line; the largest centre gap minus a brick is the opening
        const horiz = Math.abs(bricks[0]!.y - bricks[1]!.y) < 1;
        const cs = bricks.map((b) => (horiz ? b.x : b.y)).sort((a, b) => a - b);
        let gap = 0;
        for (let i = 1; i < cs.length; i++) gap = Math.max(gap, cs[i]! - cs[i - 1]! - ENEMY.brick.size);
        expect(gap).toBeGreaterThanOrEqual(WALL_GAP - 1);
        expect(bricks.length).toBeGreaterThanOrEqual(6);
        expect(bricks.length).toBeLessThanOrEqual(10);
      }
    }
    expect(walls).toBeGreaterThan(2);
  });

  it('ammo guarantee: in the first 60 s a batable is within 200 px on >= 1 of every 2 beats (still and slow players)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const speed of [0, 0.35]) {
        // Puff off: the guarantee is about where the director brings ammo (an auto-puff would shove it away again).
        const w = new World({ seed, god: true, autoPuff: false });
        let lastBeat = -1;
        let miss = 0;
        let worst = 0;
        play(w, 60, speed === 0 ? () => ({}) : wander(seed, speed), (ww) => {
          if (ww.beatIndex === lastBeat || ww.t < 1) return;
          lastBeat = ww.beatIndex;
          const p = ww.player;
          const has = ww.ents.some((e) => e.type === 'enemy' && ENEMY[e.kind].bat === 'yes' && Math.hypot(e.x - p.x, e.y - p.y) < AMMO_RANGE);
          miss = has ? 0 : miss + 1;
          worst = Math.max(worst, miss);
        });
        expect(worst, `seed ${seed} speed ${speed}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('telegraphs: a heavy spawn cannot reach Puffo in < 0.6 s', () => {
    const w = new World({ seed: 8, god: true });
    play(w, 240, wander(8));
    for (const r of w.director.log) {
      const spec = ENEMY[r.kind];
      if (!spec.tele) continue;
      const reach = r.dist - (spec.size * 0.45 + HURT_R);
      // walkers hop up to 1.4x; a Charger must first wind up 0.7 s before it can dash
      const tReach = r.kind === 'charger' ? CHARGER_WIND + Math.max(0, reach - CHARGER_MAX) / (spec.speed * 1.4) + Math.min(reach, CHARGER_MAX) / 560 : reach / (spec.speed * 1.4);
      expect(tReach).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('<= 2 Chargers wind up at once, their dash lines >= 30 deg apart', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const w = new World({ seed, god: true });
      play(w, 240, wander(seed, 0.6), (ww) => {
        const wind = ww.ents.filter((e) => e.type === 'enemy' && e.kind === 'charger' && e.state === 'wind');
        expect(wind.length).toBeLessThanOrEqual(2);
        if (wind.length === 2) {
          const a = wind.map((c) => Math.atan2(c.ty - c.oy, c.tx - c.ox));
          let d = Math.abs(a[0]! - a[1]!);
          if (d > Math.PI) d = Math.PI * 2 - d;
          expect((d * 180) / Math.PI).toBeGreaterThanOrEqual(CHARGER_LINE_SEP_DEG - 1e-6);
        }
      });
    }
  });

  it('R08 (revised G1.5): spawns keep >= 60 % of the floor overall over 90 s; the density cap (R09) may hold a window back', () => {
    for (let seed = 1; seed <= 6; seed++) {
      // A player who kills (cull): with nobody dying the density cap (R09) rightly holds new walkers back.
      const w = new World({ seed, god: true, autoPuff: false });
      play(w, 120, () => ({}), cull);
      const bins = new Array(9).fill(0) as number[];
      for (const r of w.director.log) if (r.t < 90 && r.unit !== 'swarm') bins[Math.floor(r.t / 10)]++;
      let floor = 0;
      for (let i = 0; i < 9; i++) floor += escalation(i * 10 + 5).floor * 10;
      const total = bins.reduce((a, b) => a + b, 0);
      expect(total, `seed ${seed} bins ${bins.join(',')}`).toBeGreaterThanOrEqual(floor * 0.6);
      // the opening 10 s (0.6/s floor, gentle start) is the quietest window
      expect(Math.min(...bins.slice(1)), `seed ${seed} bins ${bins.join(',')}`).toBeGreaterThanOrEqual(Math.min(bins[0]!, 4));
      expect(w.alive).toBeGreaterThanOrEqual(Math.min(escalation(120).target, 18) * 0.8);
    }
  });

  it('enemies farther than 1400 px are recycled to the spawn edge', () => {
    const w = new World({ seed: 4, god: true });
    play(w, 20, () => ({ kx: 1 }));
    const p = w.player;
    for (const e of w.ents) if (e.type === 'enemy') expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeLessThan(1500);
    expect(w.enemyCount).toBeGreaterThan(3);
  });
});
