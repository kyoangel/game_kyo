import { describe, expect, it } from 'vitest';
import { MAX_PARTICLES } from '../tuning.ts';
import { ParticleBudget, particleGrant } from './budget.ts';

describe('particle budget', () => {
  it('grants up to the cap and never beyond', () => {
    expect(particleGrant(0, 24)).toBe(24);
    expect(particleGrant(240, 24)).toBe(MAX_PARTICLES - 240);
    expect(particleGrant(MAX_PARTICLES, 5)).toBe(0);
    expect(particleGrant(400, 5)).toBe(0);
  });
  it('tracks live particles by lifespan so a flood of bursts stays <= 250 live', () => {
    const b = new ParticleBudget();
    let maxLive = 0;
    for (let ms = 0; ms < 5000; ms += 16) {
      for (let k = 0; k < 6; k++) b.request(30, 600, ms);
      maxLive = Math.max(maxLive, b.live(ms));
    }
    expect(maxLive).toBe(MAX_PARTICLES);
    expect(b.peak).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(b.live(99999)).toBe(0);
  });
});
