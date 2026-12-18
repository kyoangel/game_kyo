import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARRY_LOCKOUT_MS, PARRY_RELEASE_HOLD_MS, PARRY_WINDOWS_MS } from './difficulty.ts';
import {
  applyBossDamage, blockEarlyByMs, classifyIncomingHit, chronoBreakChainTarget, chronoBreakEnd, createBossState,
  enemyTimeScale, initialGuard, liveParryChain, parryWindowMs, perfectRate, pressGuard, releaseGuard, timeToContactMs,
  type GuardState,
} from './sim.ts';
import { strings } from './strings.ts';

const impact = 1_000;
const windowMs = 160;
const classify = (state: GuardState, impactMs = impact) => classifyIncomingHit({ ...state, impactMs, windowMs });

describe('Chrono Blade timed defense', () => {
  it('includes both window boundaries and treats an early or expired hold as a block', () => {
    expect(classify(pressGuard(initialGuard(), impact - windowMs, 'press'))).toBe('parry');
    expect(classify(pressGuard(initialGuard(), impact, 'press'))).toBe('parry');
    const early = pressGuard(initialGuard(), impact - windowMs - 1, 'press');
    expect(classify(early)).toBe('block');
    expect(blockEarlyByMs({ ...early, impactMs: impact, windowMs }, early.lastPressMs)).toBe(1);
    const hold = pressGuard(initialGuard(), 0, 'press');
    expect(classify(hold)).toBe('block');
    expect(blockEarlyByMs({ ...hold, impactMs: impact, windowMs }, hold.lastPressMs)).toBeUndefined();
    expect(classify(initialGuard())).toBe('hit');
    expect(classify(releaseGuard(early, impact - 50))).toBe('hit');
  });

  it('requires a fresh down edge and measures mash lockout from every press', () => {
    const first = pressGuard(initialGuard(), 0, 'press');
    expect(pressGuard(first, 100, 'press')).toBe(first);
    const released = releaseGuard(first, 50);
    const locked = pressGuard(released, PARRY_LOCKOUT_MS - 1, 'press');
    expect(classify(locked, PARRY_LOCKOUT_MS)).toBe('block');
    expect(pressGuard(releaseGuard(locked, 470), 800, 'press').lastWindowOpenMs).toBe(-Infinity);
    const ready = pressGuard(released, PARRY_LOCKOUT_MS, 'press');
    expect(classify(ready, PARRY_LOCKOUT_MS)).toBe('parry');
  });

  it('supports release timing, the same closed interval boundaries, and the same lockout', () => {
    const releaseAt = impact - windowMs;
    const held = pressGuard(initialGuard(), releaseAt - PARRY_RELEASE_HOLD_MS, 'release');
    expect(classify(held)).toBe('block');
    expect(classify(releaseGuard(held, releaseAt - 1))).toBe('hit');
    expect(classify(releaseGuard(held, releaseAt))).toBe('parry');
    expect(classify(releaseGuard(held, releaseAt), impact + 1)).toBe('hit');
    expect(classify(releaseGuard(held, impact))).toBe('parry');
    const locked = pressGuard(releaseGuard(held, releaseAt), releaseAt + 20, 'release');
    expect(releaseGuard(locked, releaseAt + 240).lastWindowOpenMs).toBe(-Infinity);
  });

  it('scales windows by tier and adds mastery and parry focus independently', () => {
    expect(Object.keys(PARRY_WINDOWS_MS)).toEqual(['easy', 'beginner', 'normal', 'hard', 'demon']);
    expect(Object.values(PARRY_WINDOWS_MS)).toEqual([260, 220, 160, 120, 90]);
    expect([0, 1, 2, 3].map((rank) => parryWindowMs('demon', rank, 'parryFocus')))
      .toEqual([150, 180, 205, 230]);
    expect(parryWindowMs('normal', 1, 'swiftStep')).toBe(190);
  });

  it('accounts for boss parries, the chain gap, slowdown, and the competence rate', () => {
    const boss = createBossState(1, 'hard');
    expect(applyBossDamage(boss, 0, 'parried-strike', 0, 'hard')).toMatchObject({
      damage: 0, boss: { stagger: 40, hp: boss.maxHp },
    });
    expect(chronoBreakChainTarget('easy')).toBe(2);
    expect(chronoBreakChainTarget('beginner')).toBe(2);
    expect(chronoBreakChainTarget('normal')).toBe(3);
    expect(liveParryChain(2, 0, 6000)).toBe(2);
    expect(liveParryChain(2, 0, 6001)).toBe(0);
    expect(enemyTimeScale(chronoBreakEnd(100), 2599)).toBe(0.35);
    expect(enemyTimeScale(chronoBreakEnd(100), 2600)).toBe(1);
    expect(perfectRate({ parries: 4, blocks: 2, parryableHitsTaken: 2 })).toBe(0.5);
    expect(perfectRate({ parries: 0, blocks: 0, parryableHitsTaken: 0 })).toBe(0);
  });

  it('predicts projectile contact only on an incoming path through the hit radius', () => {
    expect(timeToContactMs(130, 0, 400, 0, 30)).toBe(250);
    expect(timeToContactMs(-130, 0, 400, 0, 30)).toBeNull();
    expect(timeToContactMs(130, 40, 400, 0, 30)).toBeNull();
    expect(timeToContactMs(0, 0, 400, 0, 30)).toBe(0);
  });

  it('provides all new keys in English and Traditional Chinese', () => {
    const keys = ['parryBanner', 'guard', 'guardHint', 'guardHintTouch', 'guardBlock', 'guardTooEarly',
      'guardTooLate', 'chronoBreak', 'wavePeak', 'peakReward', 'resultsParry', 'villageSafety',
      'blessing.fireball-parry.name', 'blessing.fireball-parry.desc', 'bossPrep.parryFocus.desc'];
    for (const key of keys) {
      expect(strings.en?.[key]?.trim(), key).toBeTruthy();
      expect(strings['zh-TW']?.[key]?.trim(), key).toBeTruthy();
    }
  });
});

const eventsPerProfile = 2000;
const seed = 20261218;
const profiles = ['perfect', 'skilled', 'casual', 'mash', 'hold'] as const;

function gaussianRandom(seedValue: number): () => number {
  let state = seedValue;
  const uniform = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state + 1) / 4294967297;
  };
  return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
}

it('simulates 2000 seeded parryable impacts per profile and writes the measured rates', () => {
  const table = (['normal', 'demon'] as const).map((tier) => {
    const width = PARRY_WINDOWS_MS[tier];
    const rows = profiles.map((profile) => {
      const normal = gaussianRandom(seed);
      let guard = initialGuard();
      let nextMash = 0;
      let parries = 0;
      if (profile === 'hold') guard = pressGuard(guard, 0, 'press');
      for (let i = 1; i <= eventsPerProfile; i++) {
        const impactMs = 1200 * i;
        if (profile === 'mash') {
          while (nextMash <= impactMs) {
            guard = pressGuard(releaseGuard(guard, nextMash), nextMash, 'press');
            nextMash += 180;
          }
        } else if (profile !== 'hold') {
          const deviation = profile === 'perfect' ? 25 : profile === 'skilled' ? 60 : 110;
          const lead = profile === 'casual' ? 80 : width / 2;
          const down = impactMs - lead + normal() * deviation;
          if (down <= impactMs) guard = pressGuard(guard, down, 'press');
        }
        if (classifyIncomingHit({ ...guard, impactMs, windowMs: width }) === 'parry') parries++;
        if (profile !== 'mash' && profile !== 'hold') guard = releaseGuard(guard, impactMs + 1);
      }
      const rate = parries / eventsPerProfile;
      if (profile === 'mash') expect(rate).toBeLessThanOrEqual(0.1);
      if (profile === 'hold') expect(rate).toBe(0);
      if (profile === 'perfect' && tier === 'normal') expect(rate).toBeGreaterThanOrEqual(0.9);
      return { profile, parries, rate };
    });
    return { tier, windowMs: width, rows };
  });
  const path = new URL('../../../docs/specs/chrono-blade/1.9.0/parry-mc.json', import.meta.url);
  writeFileSync(path, JSON.stringify({ seed, eventsPerProfile, table }, null, 2) + '\n');
});
