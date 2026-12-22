import { describe, expect, it } from 'vitest';
import { PARRY_WINDOWS_MS } from './difficulty.ts';
import {
  addBossParryStun, applyBossDamage, blockEarlyByMs, classifyIncomingHit, chronoBreakChainTarget, chronoBreakEnd, createBossState,
  counterWindowActive, counterWindowUntil, reflectedFireballDamage, shockwaveAffects, shockwaveDamage, stepBossParryStun,
  enemyTimeScale, initialGuard, liveParryChain, parryWindowMs, perfectRate, pressGuard, releaseGuard, timeToContactMs,
  TAP_COOLDOWN_SECONDS,
  type GuardState,
} from './sim.ts';
import { strings } from './strings.ts';

const impact = 1_000;
const windowMs = 160;
const classify = (state: GuardState, impactMs = impact) => classifyIncomingHit({ ...state, impactMs, windowMs });

describe('Chrono Blade timed defense', () => {
  it('opens, consumes by expiry check, and extends a perfect counter window', () => {
    expect(counterWindowUntil(100)).toBe(2100);
    expect(counterWindowUntil(100, true)).toBe(2600);
    expect(counterWindowActive(2100, 2099)).toBe(true);
    expect(counterWindowActive(2100, 2100)).toBe(false);
  });

  it('stacks reflected fireball damage with the counter without consuming its window, and resolves minion shockwaves', () => {
    expect(reflectedFireballDamage(100, false)).toBe(100);
    expect(reflectedFireballDamage(100, true)).toBe(150);
    expect(shockwaveAffects(140)).toBe(true);
    expect(shockwaveAffects(140.1)).toBe(false);
    expect(shockwaveDamage(25)).toBe(10);
  });

  it('applies perfect stun, cooldown and diminishing return, then builds and decays meter', () => {
    let boss = createBossState(1, 'normal');
    let result = addBossParryStun(boss, 20000, true);
    expect(result).toMatchObject({ stunned: true, boss: { parryStunTimer: 1 } });
    boss = result.boss;
    expect(addBossParryStun(boss, 24000, true).stunned).toBe(false);
    result = addBossParryStun(boss, 27000, true);
    expect(result).toMatchObject({ stunned: true, boss: { parryStunTimer: 0.5 } });
    boss = createBossState(1, 'normal');
    boss = addBossParryStun(boss, 0, false).boss;
    expect(boss.parryStunMeter).toBe(50);
    expect(stepBossParryStun(boss, 1, 0).parryStunMeter).toBe(50);
    expect(stepBossParryStun(boss, 1, 1).parryStunMeter).toBe(42);
    const second = addBossParryStun(boss, 3250, false);
    expect(second).toMatchObject({ stunned: true, boss: { parryStunMeter: 0, parryStunTimer: 0.8 } });
    boss = addBossParryStun(second.boss, 6500, false).boss;
    expect(addBossParryStun(boss, 9249, false).stunned).toBe(false);
    expect(addBossParryStun(boss, 9250, false).stunned).toBe(true);
  });
  it('includes both window boundaries and treats an early or expired hold as a block', () => {
    expect(classify(pressGuard(initialGuard(), impact - windowMs))).toBe('parry');
    expect(classify(pressGuard(initialGuard(), impact))).toBe('parry');
    const early = pressGuard(initialGuard(), impact - windowMs - 1);
    expect(classify(early)).toBe('block');
    expect(blockEarlyByMs({ ...early, impactMs: impact, windowMs }, early.lastPressMs)).toBe(1);
    const hold = pressGuard(initialGuard(), 0);
    expect(classify(hold)).toBe('block');
    expect(blockEarlyByMs({ ...hold, impactMs: impact, windowMs }, hold.lastPressMs)).toBeUndefined();
    expect(classify(initialGuard())).toBe('hit');
    expect(classify(releaseGuard(early))).toBe('hit');
  });

  it('keeps the original window after a tap and only refreshes it on a fresh down edge', () => {
    const first = pressGuard(initialGuard(), 0);
    expect(pressGuard(first, 100)).toBe(first);
    const released = releaseGuard(first, true);
    expect(classify(released, windowMs)).toBe('parry');
    expect(classify(released, windowMs + 1)).toBe('hit');
    const ready = pressGuard(released, TAP_COOLDOWN_SECONDS * 1000);
    expect(classify(ready, TAP_COOLDOWN_SECONDS * 1000)).toBe('parry');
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
    const keys = ['guard', 'guardHint', 'guardHintTouch', 'guardBlock', 'guardTooEarly',
      'guardTooLate', 'chronoBreak', 'wavePeak', 'peakReward', 'resultsParry', 'counterLabel', 'counterHint', 'bossStunHint', 'stunLabel', 'perfectParryLabel', 'resultsCounter',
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

it('checks rates for 2000 seeded parryable impacts per profile', () => {
  for (const tier of ['normal', 'demon'] as const) {
    const width = PARRY_WINDOWS_MS[tier];
    for (const profile of profiles) {
      const normal = gaussianRandom(seed);
      let guard = initialGuard();
      let nextMash = 0;
      let tapReady = 0;
      let parries = 0;
      if (profile === 'hold') guard = pressGuard(guard, 0);
      for (let i = 1; i <= eventsPerProfile; i++) {
        const impactMs = 1200 * i;
        if (profile === 'mash') {
          while (nextMash <= impactMs) {
            if (nextMash >= tapReady) {
              guard = releaseGuard(pressGuard(guard, nextMash), true);
              tapReady = nextMash + TAP_COOLDOWN_SECONDS * 1000;
            }
            nextMash += 181;
          }
        } else if (profile !== 'hold') {
          const deviation = profile === 'perfect' ? 25 : profile === 'skilled' ? 60 : 110;
          const lead = profile === 'casual' ? 80 : width / 2;
          const down = impactMs - lead + normal() * deviation;
          if (down <= impactMs) guard = pressGuard(guard, down);
        }
        if (classifyIncomingHit({ ...guard, impactMs, windowMs: width }) === 'parry') parries++;
        if (profile !== 'mash' && profile !== 'hold') guard = releaseGuard(guard);
      }
      const rate = parries / eventsPerProfile;
      if (profile === 'mash') expect(rate).toBeLessThanOrEqual(0.2);
      if (profile === 'hold') expect(rate).toBe(0);
      if (profile === 'perfect' && tier === 'normal') expect(rate).toBeGreaterThanOrEqual(0.9);
    }
  }
});
