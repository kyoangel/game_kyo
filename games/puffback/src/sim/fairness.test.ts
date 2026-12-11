import { describe, expect, it } from 'vitest';
import { ESCAPE_HEADINGS } from '../tuning.ts';
import { escapeArc, type Threat } from './fairness.ts';

const seek = (x: number, y: number, speed = 95, r = 20): Threat => ({ kind: 'seek', x, y, r, speed });

describe('escape-arc validator (§3.11)', () => {
  it('open sky: all 16 headings clear', () => {
    const a = escapeArc(0, 0, []);
    expect(a.clear.length).toBe(ESCAPE_HEADINGS);
    expect(a.run).toBe(16);
    expect(a.ok).toBe(true);
  });
  it('a full ring of walkers 260 px away leaves no escape', () => {
    const ring: Threat[] = [];
    for (let i = 0; i < 24; i++) ring.push(seek(Math.cos((i / 24) * Math.PI * 2) * 260, Math.sin((i / 24) * Math.PI * 2) * 260));
    const a = escapeArc(0, 0, ring);
    expect(a.ok).toBe(false);
  });
  it('a 240 deg swarm arc 420 px out keeps >= 3 consecutive headings (the open side)', () => {
    const arc: Threat[] = [];
    for (let i = 0; i < 40; i++) {
      const ang = Math.PI / 2 + ((i / 39) - 0.5) * (240 * Math.PI / 180);
      arc.push(seek(Math.cos(ang) * 420, Math.sin(ang) * 420, 80));
    }
    const a = escapeArc(0, 0, arc);
    expect(a.ok).toBe(true);
    // the open side is up (-y): heading index 12 (270 deg) is clear
    expect(a.clear[12]).toBe(true);
    expect(a.clear[4]).toBe(false);
  });
  it('a blast circle on Puffo: fair when it goes off late, unfair when it goes off at once', () => {
    expect(escapeArc(0, 0, [{ kind: 'zone', x: 0, y: 0, r: 140, from: 0.6, to: 0.7 }]).ok).toBe(true);
    expect(escapeArc(0, 0, [{ kind: 'zone', x: 0, y: 0, r: 140, from: 0.05, to: 0.7 }]).ok).toBe(false);
  });
  it('a dash line blocks the headings along it only', () => {
    const dash: Threat = { kind: 'line', x: 400, y: 0, vx: -560, vy: 0, r: 32, delay: 0.1, dur: 0.6 };
    const a = escapeArc(0, 0, [dash]);
    expect(a.clear[0]).toBe(false);
    expect(a.clear[8]).toBe(true);
    expect(a.ok).toBe(true);
  });
  it('best points into the middle of the longest clear run', () => {
    const wall: Threat[] = [];
    for (let i = -6; i <= 6; i++) wall.push({ kind: 'line', x: 300, y: i * 60, vx: 0, vy: 0, r: 30 });
    const a = escapeArc(0, 0, wall);
    expect(a.ok).toBe(true);
    expect(Math.cos(a.bestAngle)).toBeLessThan(-0.9);
  });
});
