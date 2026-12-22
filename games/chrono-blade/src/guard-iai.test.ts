import { describe, expect, it, vi } from 'vitest';
import { PlayScene } from './PlayScene.ts';
import manifest from '../game.json';
import {
  bossStunAltitude, classifyIncomingHit, computeCleaveDamage, computeHeroStats, createBossState,
  createRunState, DASH_SLASH_RADIUS, FULL_CIRCLE_RADIANS, defaultMeta, guardDamage, initialGuard, minionStrikeConnects, pressGuard,
  releaseGuard, releaseTechnique, strikeTimingMs, summarizeRun,
  WEAPONS, dashSlashHits,
} from './sim.ts';
import { strings } from './strings.ts';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: {
      DegToRad: (degrees: number) => degrees * Math.PI / 180,
      Distance: { Between: (x: number, y: number, tx: number, ty: number) => Math.hypot(tx - x, ty - y) },
      Angle: { Between: (x: number, y: number, tx: number, ty: number) => Math.atan2(ty - y, tx - x) },
      Clamp: (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)),
      Linear: (start: number, end: number, amount: number) => start + (end - start) * amount,
    },
  },
}));
vi.mock('@gf/game-kit', () => ({}));
vi.mock('./ui.ts', () => ({ drawFantasyPanel: () => ({ destroy() {} }) }));

function bossScene(leapTimer: number) {
  const scene = new PlayScene();
  const run = createRunState(defaultMeta());
  run.phase = 'boss';
  const boss = createBossState(1);
  const setY = vi.fn();
  const damageHero = vi.fn();
  const cleave = vi.fn();
  Object.assign(scene, {
    ready: true, run, bossState: boss, bossAiState: 'leapUp', bossAiTimer: leapTimer,
    heroX: 640, heroY: 420, bossSlamTarget: { x: 640, y: 420 },
    bossSprite: { y: -140, setY, setTint: vi.fn(), setScale: vi.fn(), clearTint: vi.fn().mockReturnThis() },
    bossContainer: { setPosition: vi.fn() }, scale: { width: 1280, height: 720 },
    inputCtrl: { vector: () => ({ x: 0, y: 0 }) },
    kit: { t: (key: string) => key, audio: { sfx: vi.fn() }, theme: { font: 'serif' } },
    updateGuardVisuals: vi.fn(), showDefenseLabel: vi.fn(), popFloatingText: vi.fn(),
    executeCleave: cleave, damageHero, subtleFlash: vi.fn(), fx: { burst: vi.fn() },
  });
  const combat = scene as unknown as {
    dashTimer: number;
    worldTime: number;
    invulnTimer: number;
    bossAiTimer: number;
    bossAiState: string;
    pendingBlessingPicks: number;
    openBlessingDraft(): void;
    applyBlessing(id: 'whirlwind'): void;
    updateOverworld(dt: number): void;
    updateMinionProjectiles(dt: number): void;
    updateBossArena(dt: number): void;
    fireBossFan(count: number): void;
    tryAutoCleave(): void;
    executeCleave(direction: number, dash: boolean, echo?: boolean, counter?: boolean, iai?: boolean): void;
    strikeLightning(x: number, y: number, damage: number): void;
    updateGuardVisuals(): void;
    resolveIncomingHit(source: { kind: 'slam' }, damage: number): string;
    cancelGuard(): void;
  };
  return { scene, combat, run, boss, setY, cleave, damageHero };
}

function openDraft(scene: PlayScene, combat: ReturnType<typeof bossScene>['combat']): void {
  const element = {
    setScrollFactor: () => element, setDepth: () => element, setOrigin: () => element,
    setScale: () => element, setInteractive: () => element, setData() {}, on() {}, destroy() {},
  };
  Object.assign(scene, {
    add: { rectangle: () => element, text: () => element, image: () => element, zone: () => element },
  });
  combat.pendingBlessingPicks = 1;
  combat.openBlessingDraft();
}

describe('1.12.0 tap and hold', () => {
  it('starts a fixed cooldown without dashing and can parry after a quick release', () => {
    const { scene, combat, cleave } = bossScene(0.1);
    Object.assign(scene, { meta: { ...defaultMeta(), upgrades: { ...defaultMeta().upgrades, swiftness: 5 } } });
    scene.guardDown();
    combat.worldTime = 0.08;
    scene.guardUp();
    expect(combat.dashTimer).toBe(0);
    expect(cleave).not.toHaveBeenCalled();
    expect(scene.parryDebug?.tapMs).toBe(200);
    expect(scene.parryDebug?.dashCooldownMs).toBe(1000);
    expect(scene.parryDebug?.cooldownType).toBe('tap');
    combat.worldTime = 0.13;
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    combat.worldTime = 0.35;
    scene.guardDown();
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    combat.worldTime = 1.081;
    expect(scene.parryDebug?.guardHeld).toBe(false);
  });

  it('charges for a missed tap and accepts a hold at exactly 200 ms', () => {
    const tap = bossScene(0.5);
    tap.scene.guardDown();
    tap.combat.worldTime = 0.199;
    tap.scene.guardUp();
    expect(tap.scene.parryDebug?.dashCooldownMs).toBe(1000);
    expect(tap.cleave).not.toHaveBeenCalled();
    const hold = bossScene(0.5);
    hold.scene.guardDown();
    hold.combat.worldTime = 0.2;
    hold.scene.guardUp();
    expect(hold.scene.parryDebug?.dashCooldownMs).toBe(3000);
    expect(hold.scene.parryDebug?.cooldownType).toBe('hold');
    expect(hold.cleave).toHaveBeenCalledWith(expect.any(Number), true, false, false, false);
  });

  it('strikes a boss behind the player with the visible 200 px circle', () => {
    const { scene, combat } = bossScene(0.5);
    combat.bossAiState = 'stalk';
    const damageBoss = vi.fn();
    const drawSlashTrail = vi.fn();
    Object.assign(scene, {
      executeCleave: (PlayScene.prototype as unknown as typeof combat).executeCleave,
      damageBoss, drawSlashTrail, bossX: 390, bossY: 420,
      weaponPivot: { setRotation: vi.fn() }, tweens: { add: vi.fn() },
    });
    combat.executeCleave(0, true);
    expect(damageBoss).toHaveBeenCalledTimes(1);
    expect(drawSlashTrail.mock.calls[0]?.slice(3, 5)).toEqual([200, Math.PI * 2]);
  });

  it('gives timed iai half a second of protection and doubles dash damage', () => {
    const { scene, combat, cleave } = bossScene(0.1);
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(cleave).toHaveBeenCalledWith(expect.any(Number), true, false, false, true);
    const { subtleFlash, fx } = scene as unknown as { subtleFlash: ReturnType<typeof vi.fn>; fx: { burst: ReturnType<typeof vi.fn> } };
    expect(subtleFlash).toHaveBeenCalled();
    expect(fx.burst).toHaveBeenCalled();
    combat.dashTimer = 0;
    combat.worldTime = 0.69;
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('iai');
    combat.worldTime = 0.7;
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    const save = defaultMeta();
    expect(computeCleaveDamage(computeHeroStats(createRunState(save), save), { isDash: true, isCrit: true, isIai: true })).toBe(75);
  });

  it('starts the one-second cooldown when a perfect guard is cancelled before 200 ms', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    combat.worldTime = 0.199;
    combat.cancelGuard();
    expect(scene.parryDebug?.dashCooldownMs).toBe(1000);
    expect(cleave).not.toHaveBeenCalled();
  });

  it('preserves timed iai meter during cooldown and stuns from consecutive timed boss releases', () => {
    const { scene, combat, boss, run } = bossScene(0.1);
    const release = (start: number) => {
      combat.worldTime = start;
      combat.bossAiState = 'leapUp';
      combat.bossAiTimer = 0.1;
      scene.guardDown();
      combat.worldTime = start + 0.25;
      scene.guardUp();
      combat.dashTimer = 0;
    };
    release(0);
    expect(boss.parryStunMeter).toBe(50);
    expect(scene.parryDebug?.bossStunMeter).toBe(50);
    combat.bossAiState = 'stalk';
    combat.bossAiTimer = 1;
    combat.worldTime = 1;
    combat.updateBossArena(0.05);
    expect(boss.parryStunMeter).toBe(50);
    combat.worldTime = 3.5;
    combat.updateBossArena(0.25);
    expect(boss.parryStunMeter).toBe(48);
    release(3.5);
    expect(boss.parryStunMeter).toBe(98);
    combat.bossAiState = 'stalk';
    combat.bossAiTimer = 1;
    combat.worldTime = 7;
    combat.updateBossArena(0.25);
    expect(boss.parryStunMeter).toBe(96);
    release(7);
    expect(run.stats.iais).toBe(3);
    expect(run.stats.bossStuns).toBe(1);
    expect(boss.parryStunMeter).toBe(0);
  });
});

describe('shared button cooldown', () => {
  it.each([0, 1])('starts one cooldown when released %s seconds after a perfect guard', (holdSeconds) => {
    const { scene, combat, run, cleave, damageHero } = bossScene(0.5);
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    expect(scene.parryDebug?.dashCooldownMs).toBe(0);
    if (holdSeconds > 0) {
      combat.worldTime = holdSeconds;
      expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('block');
    }
    scene.guardUp();
    const cooldown = holdSeconds === 0 ? 1000 : 3000;
    const slashes = holdSeconds === 0 ? 0 : 1;
    expect(scene.parryDebug?.dashCooldownMs).toBe(cooldown);
    expect(cleave).toHaveBeenCalledTimes(slashes);

    combat.worldTime += 0.5;
    combat.dashTimer = 0;
    combat.bossAiState = 'leapUp';
    combat.bossAiTimer = 0.1;
    scene.guardDown();
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(damageHero).toHaveBeenLastCalledWith(18, 'hit');
    scene.guardUp();
    expect(run.stats.perfectParries).toBe(1);
    expect(run.stats.iais).toBe(0);
    expect(cleave).toHaveBeenCalledTimes(slashes);
    expect(scene.parryDebug?.dashCooldownMs).toBe(cooldown - 500);
  });

  it('starts cooldown without a slash if a perfect-guard hold is cancelled', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    combat.worldTime = 0.2;
    combat.cancelGuard();
    expect(scene.parryDebug?.dashCooldownMs).toBe(3000);
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(cleave).not.toHaveBeenCalled();
    expect(combat.dashTimer).toBe(0);
    combat.worldTime = 0.3;
    combat.cancelGuard();
    scene.guardUp();
    expect(scene.parryDebug?.dashCooldownMs).toBe(2900);
  });

  it('charges the tap cooldown for a cancelled armed hold even after its perfect window expires', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    combat.worldTime = 1;
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('block');
    combat.cancelGuard();
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(scene.parryDebug?.dashCooldownMs).toBe(1000);
    expect(cleave).not.toHaveBeenCalled();
  });

  it('blocks a free re-press after cancelling an unspent perfect-guard window', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    combat.worldTime = 0.05;
    combat.cancelGuard();
    expect(scene.parryDebug?.dashCooldownMs).toBe(1000);
    combat.worldTime = 0.1;
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(scene.parryDebug?.lastPressMs).toBe(0);
    expect(cleave).not.toHaveBeenCalled();
    combat.worldTime = 1.05;
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
  });

  it.each([false, true])('settles a perfect guard on draft entry with release in draft = %s', (releaseInDraft) => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    combat.worldTime = 0.25;
    openDraft(scene, combat);
    expect(scene.parryDebug?.dashCooldownMs).toBe(3000);
    if (releaseInDraft) scene.guardUp();
    combat.applyBlessing('whirlwind');
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(cleave).not.toHaveBeenCalled();
    combat.worldTime = 3.25;
    expect(scene.parryDebug?.guardHeld).toBe(!releaseInDraft);
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe(releaseInDraft ? 'hit' : 'block');
    if (!releaseInDraft) {
      scene.guardUp();
      expect(scene.parryDebug?.guardHeld).toBe(false);
      expect(scene.parryDebug?.dashCooldownMs).toBe(0);
      expect(combat.dashTimer).toBe(0);
      expect(cleave).not.toHaveBeenCalled();
    }
  });

  it('charges for an armed press interrupted by a draft but clears draft-only input for free', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    scene.guardDown();
    combat.worldTime = 0.1;
    openDraft(scene, combat);
    expect(scene.parryDebug?.dashCooldownMs).toBe(1000);
    combat.applyBlessing('whirlwind');
    combat.worldTime = 1.1;
    expect(scene.parryDebug?.guardHeld).toBe(true);
    scene.guardUp();
    expect(scene.parryDebug?.dashCooldownMs).toBe(0);
    expect(combat.dashTimer).toBe(0);
    expect(cleave).not.toHaveBeenCalled();

    openDraft(scene, combat);
    scene.guardDown();
    combat.cancelGuard();
    expect(scene.parryDebug?.dashCooldownMs).toBe(0);
  });

  it('can complete the automatic three-swing counter during button cooldown', () => {
    const { scene, combat, run, cleave } = bossScene(0.5);
    const followUps: Array<() => void> = [];
    Object.assign(scene, {
      bossX: 700, bossY: 420,
      time: { delayedCall: (_ms: number, fn: () => void) => followUps.push(fn) },
    });
    scene.guardDown();
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('parry');
    scene.guardUp();
    combat.worldTime = 0.2;
    combat.dashTimer = 0;
    cleave.mockClear();
    combat.tryAutoCleave();
    followUps.forEach((swing, i) => {
      combat.worldTime = 0.424 + i * 0.225;
      swing();
    });
    expect(scene.parryDebug?.dashCooldownMs).toBeGreaterThan(0);
    expect(run.stats.counterConsumed).toBe(1);
    expect(cleave).toHaveBeenCalledTimes(3);
    expect(cleave).toHaveBeenLastCalledWith(expect.any(Number), false, false, true);
  });
});

describe('one-button combat', () => {
  it('halves damage on a sustained guard and preserves full damage on an unguarded hit', () => {
    const held = pressGuard(initialGuard(), 0);
    const result = classifyIncomingHit({ ...held, impactMs: 900, windowMs: 160 });
    expect(result).toBe('block');
    expect(guardDamage(18, result)).toBe(9);
    expect(guardDamage(18, 'hit')).toBe(18);
  });

  it('preserves a tap window and clears a cancelled press window', () => {
    const impactMs = 1000;
    const classify = (time: number) => classifyIncomingHit({
      ...pressGuard(initialGuard(), time), impactMs, windowMs: 160,
    });
    expect(classify(839)).toBe('block');
    expect(classify(840)).toBe('parry');
    expect(classify(1000)).toBe('parry');
    expect(guardDamage(18, 'parry')).toBe(0);
    const released = releaseGuard(pressGuard(initialGuard(), 900));
    expect(classifyIncomingHit({ ...released, impactMs, windowMs: 160 })).toBe('hit');
    const tapped = releaseGuard(pressGuard(initialGuard(), 900), true);
    expect(classifyIncomingHit({ ...tapped, impactMs, windowMs: 160 })).toBe('parry');
  });

  it('distinguishes a tap from a hold and includes both timed-release boundaries', () => {
    const held = pressGuard(initialGuard(), 100);
    expect(releaseTechnique(held, 0, 299)).toBe('tap');
    expect(releaseTechnique(held, 0, 300)).toBe('iai');
    expect(releaseTechnique(held, 140, 300)).toBe('iai');
    expect(releaseTechnique(held, 141, 300)).toBe('dash');
    expect(releaseTechnique(held, -1, 300)).toBe('dash');
    expect(releaseTechnique(releaseGuard(held), 100, 300)).toBeNull();
  });

  it('allows only an active, unspent minion strike to hurt on overlap', () => {
    expect(minionStrikeConnects({ lungeTimer: 0, stunTimer: 0, strikeSpent: false }, 0)).toBe(false);
    expect(minionStrikeConnects({ lungeTimer: 0.2, stunTimer: 0, strikeSpent: false }, 0)).toBe(true);
    expect(minionStrikeConnects({ lungeTimer: 0.2, stunTimer: 0, strikeSpent: true }, 0)).toBe(false);
    expect(minionStrikeConnects({ lungeTimer: 0.2, stunTimer: 0.5, strikeSpent: false }, 0)).toBe(false);
    expect(minionStrikeConnects({ lungeTimer: 0.2, stunTimer: 0, strikeSpent: false }, 80)).toBe(false);
    expect(strikeTimingMs(20, 0, 400, 0, 32, 0.1, 0.2)).toBe(100);
    expect(strikeTimingMs(160, 0, 400, 0, 32, 0.1, 0.2)).toBeNull();
  });

  it('grounds the boss for a parry stun or armor break', () => {
    const boss = createBossState(1);
    expect(bossStunAltitude(boss, -140)).toBe(-140);
    expect(bossStunAltitude({ ...boss, parryStunTimer: 0.5 }, -140)).toBe(0);
    expect(bossStunAltitude({ ...boss, staggerTimer: 3 }, -140)).toBe(0);
  });

  it('protects timed iai independently of dash movement', () => {
    const early = bossScene(0.5);
    early.scene.guardDown();
    early.combat.worldTime = 0.2;
    early.scene.guardUp();
    expect(early.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(early.damageHero).toHaveBeenCalledWith(18, 'hit');

    const timed = bossScene(0.1);
    timed.scene.guardDown();
    timed.combat.worldTime = 0.2;
    timed.scene.guardUp();
    timed.scene.guardUp();
    expect(timed.cleave).toHaveBeenCalledTimes(1);
    expect(timed.cleave).toHaveBeenCalledWith(expect.any(Number), true, false, false, true);
    expect(timed.scene.parryDebug?.counts.iai).toBe(1);
    expect(timed.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('iai');
    expect(timed.damageHero).not.toHaveBeenCalled();
    timed.combat.dashTimer = 0;
    timed.combat.worldTime = 0.7;
    expect(timed.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(timed.damageHero).toHaveBeenCalledWith(18, 'hit');
  });

  it('lands and cancels an airborne boss leap when iai fills the accumulated stun meter', () => {
    const { scene, combat, run, boss, setY } = bossScene(0.1);
    boss.parryStunMeter = 50;
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(boss.parryStunTimer).toBe(0.8);
    expect(combat.bossAiState).toBe('parryStunned');
    expect(setY).toHaveBeenCalledWith(0);
    expect(run.stats.bossStuns).toBe(1);
    expect(scene.predictNextImpactMs()).toBeNull();
  });

  it('carries both technique counts into the results and keeps both dictionaries complete', () => {
    const save = defaultMeta();
    const run = createRunState(save);
    run.stats.perfectParries = 3;
    run.stats.iais = 2;
    expect(summarizeRun(run, save, 'defeat', 0)).toMatchObject({ perfectParries: 3, iais: 2 });
    const en = strings.en!;
    const zh = strings['zh-TW']!;
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en).filter((key) => key !== 'gk.tapToStart')) {
      expect(en[key]?.trim(), key).toBeTruthy();
      expect(zh[key]?.trim(), key).toBeTruthy();
    }
    for (const dictionary of [en, zh]) {
      expect(dictionary.resultsParry).toContain('{perfect}');
      expect(dictionary.resultsParry).toContain('{iai}');
      for (const key of ['guardHint', 'guardHintTouch', 'iaiLabel', 'iaiTooEarly']) {
        expect(dictionary[key]?.trim(), key).toBeTruthy();
      }
    }
  });
});

describe('combat rulings', () => {
  it('shows the guard ring only during guard, including the gold ready cue', () => {
    const { scene, combat } = bossScene(0.1);
    const ring = { setVisible: vi.fn().mockReturnThis(), setStrokeStyle: vi.fn() };
    Object.assign(scene, {
      updateGuardVisuals: (PlayScene.prototype as unknown as typeof combat).updateGuardVisuals,
      guardRing: ring, breakOverlay: { setVisible: vi.fn() }, chainPips: { setText: vi.fn() },
    });
    combat.updateGuardVisuals();
    expect(ring.setVisible).toHaveBeenLastCalledWith(false);
    scene.guardDown();
    expect(ring.setVisible).toHaveBeenLastCalledWith(true);
    expect(ring.setStrokeStyle).toHaveBeenLastCalledWith(4, 0x42f5ff);
    combat.worldTime = 0.2;
    combat.updateGuardVisuals();
    expect(ring.setStrokeStyle).toHaveBeenLastCalledWith(4, 0xffd95a);
    scene.guardUp();
    expect(ring.setVisible).toHaveBeenLastCalledWith(false);
  });

  it.each([0, 1])('suppresses auto-swings while guarding with %s second elapsed', (elapsed) => {
    const { scene, combat, cleave } = bossScene(0.5);
    Object.assign(scene, { bossX: 700, bossY: 420 });
    combat.bossAiState = 'stalk';
    scene.guardDown();
    combat.worldTime = elapsed;
    combat.tryAutoCleave();
    expect(cleave).not.toHaveBeenCalled();
    Object.assign(scene, { guard: initialGuard() });
    combat.tryAutoCleave();
    expect(cleave).toHaveBeenCalledTimes(1);
  });

  it('uses a bounded circle for dash damage and includes the target radius', () => {
    expect(dashSlashHits(-200, 0)).toBe(true);
    expect(dashSlashHits(0, 200)).toBe(true);
    expect(dashSlashHits(0, 201)).toBe(false);
    expect(dashSlashHits(0, 268, 200, 68)).toBe(true);
    expect(dashSlashHits(0, 269, 200, 68)).toBe(false);
  });

  it('uses the full circle for damage and visuals on dash, iai, and dash follow-ups', () => {
    const { scene, combat, run } = bossScene(0.5);
    combat.bossAiState = 'stalk';
    run.blessings['twin-echo'] = 1;
    const damageBoss = vi.fn();
    const drawSlashTrail = vi.fn();
    const delayed: Array<() => void> = [];
    const graphic = {
      setDepth: () => graphic, setScrollFactor: vi.fn(), lineStyle: vi.fn(), lineBetween: vi.fn(),
      fillStyle: vi.fn(), fillCircle: vi.fn(),
    };
    Object.assign(scene, {
      executeCleave: (PlayScene.prototype as unknown as typeof combat).executeCleave,
      damageBoss, drawSlashTrail, bossX: 540, bossY: 420,
      weaponPivot: { setRotation: vi.fn() }, tweens: { add: vi.fn() },
      time: { delayedCall: (_ms: number, cb: () => void) => delayed.push(cb) },
      add: { graphics: () => graphic },
    });
    combat.executeCleave(0, true);
    delayed.shift()?.();
    combat.executeCleave(0, true, false, false, true);
    combat.strikeLightning(640, 420, 16);
    expect(damageBoss).toHaveBeenCalledTimes(4);
    expect(drawSlashTrail).toHaveBeenCalledTimes(3);
    for (const call of drawSlashTrail.mock.calls) {
      expect(call.slice(2, 5)).toEqual([0, DASH_SLASH_RADIUS, FULL_CIRCLE_RADIANS]);
    }
    Object.assign(scene, { bossX: 910, bossY: 420 });
    combat.executeCleave(0, true);
    delayed.shift()?.();
    combat.executeCleave(0, true, false, false, true);
    combat.strikeLightning(640, 420, 16);
    expect(damageBoss).toHaveBeenCalledTimes(4);
  });

  it.each(['boss', 'overworld'] as const)('marks only the iai-triggering projectile immediately in %s', (phase) => {
    const { scene, combat, run, damageHero } = bossScene(0.5);
    run.phase = phase;
    combat.bossAiState = 'stalk';
    const sprite = { rotation: 0, setPosition: vi.fn().mockReturnThis(), setRotation: vi.fn() };
    const shot = { x: 588, y: 420, vx: 240, vy: 0, lifetime: 1, dmg: 18, parried: false, passedHero: false, sprite };
    const later = { ...shot, x: 550 };
    const key = phase === 'boss' ? 'bossProjectiles' : 'minionProjectiles';
    Object.assign(scene, { [key]: [later, shot] });
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(scene.parryDebug?.counts.iai).toBe(1);
    expect(shot.passedHero).toBe(true);
    expect(later.passedHero).toBe(false);
    if (phase === 'overworld') {
      combat.dashTimer = 0;
      combat.worldTime = 0.71;
      Object.assign(scene, { heroX: shot.x });
      combat.updateMinionProjectiles(0.05);
      expect(damageHero).not.toHaveBeenCalled();
    }
  });

  it('marks the centre fireball when iai anticipates a volley still charging', () => {
    const { scene, combat, run } = bossScene(0.05);
    combat.bossAiState = 'chargeFan';
    const shots: Array<{ passedHero?: boolean }> = [];
    const sprite = { setScale: vi.fn().mockReturnThis(), setScrollFactor: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis() };
    Object.assign(scene, { bossX: 600, bossY: 420, bossProjectiles: shots, add: { image: () => sprite } });
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(run.stats.iais).toBe(1);
    combat.fireBossFan(3);
    expect(shots.map(shot => Boolean(shot.passedHero))).toEqual([false, true, false]);
  });

  it('marks a goblin projectile when iai anticipates its committed throw', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = 'overworld';
    const enemy = {
      kind: 'goblin', ranged: true, alive: true, x: 590, y: 420, vx: 0, vy: 0, chillTimer: 0,
      aiTimer: 0, stunTimer: 0, lungeTimer: 0, telegraphTimer: 0.02, lungeDirX: 1, lungeDirY: 0,
      telegraphLine: { clear: vi.fn() }, container: { setPosition: vi.fn() },
    };
    const shots: Array<{ passedHero?: boolean }> = [];
    const sprite = { setScale: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis() };
    Object.assign(scene, { enemies: [enemy], minionProjectiles: shots, updateWaves: vi.fn(), add: { image: () => sprite } });
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(run.stats.iais).toBe(1);
    combat.updateOverworld(0.03);
    expect(shots).toHaveLength(1);
    expect(shots[0]?.passedHero).toBe(true);
  });

  it('keeps a refused press out of the lockout for the first fresh press after cooldown', () => {
    const { scene, combat } = bossScene(0.5);
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    combat.dashTimer = 0;
    combat.worldTime = 3.19;
    scene.guardDown();
    expect(scene.parryDebug?.lastPressMs).toBe(0);
    scene.guardUp();
    combat.worldTime = 3.2;
    scene.guardDown();
    const { guard } = scene as unknown as { guard: ReturnType<typeof initialGuard> };
    expect(classifyIncomingHit({ ...guard, impactMs: 3240, windowMs: 160 })).toBe('parry');
    combat.bossAiTimer = 0.1;
    combat.worldTime = 3.45;
    scene.guardUp();
    expect(scene.parryDebug?.counts.iai).toBe(1);
  });

  it.each([0.5, 0.1])('locks all button actions for three seconds after a dash with %s attack lead', (timer) => {
    const { scene, combat, cleave, damageHero } = bossScene(timer);
    scene.guardDown();
    combat.worldTime = 0.2;
    scene.guardUp();
    expect(scene.parryDebug?.dashCooldownMs).toBe(3000);
    combat.worldTime = 0.25;
    scene.guardDown();
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(combat.dashTimer).toBeGreaterThan(0);
    scene.guardUp();
    combat.worldTime = 0.8;
    combat.dashTimer = 0;
    combat.bossAiTimer = 0.1;
    scene.guardDown();
    expect(scene.parryDebug?.guardHeld).toBe(false);
    const { showDefenseLabel } = scene as unknown as { showDefenseLabel: ReturnType<typeof vi.fn> };
    expect(showDefenseLabel).toHaveBeenCalledWith('dashRefused', expect.any(String), expect.any(Number), expect.any(Number));
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(damageHero).toHaveBeenCalledWith(18, 'hit');
    scene.guardUp();
    expect(cleave).toHaveBeenCalledTimes(1);
    combat.worldTime = 3.19;
    scene.guardDown();
    combat.worldTime = 3.2;
    expect(scene.parryDebug?.guardHeld).toBe(false);
    expect(combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    scene.guardUp();
    expect(scene.parryDebug?.counts.iai).toBe(Number(timer === 0.1));
  });

  it('doubles every base weapon swing interval', () => {
    expect(WEAPONS.map(({ swingInterval }) => swingInterval)).toEqual([1.08, 0.68, 1.6]);
  });

  it('winds up a ranged goblin before firing a projectile', () => {
    const { scene, combat, run, damageHero } = bossScene(0.5);
    run.phase = 'overworld';
    const enemy = {
      kind: 'goblin', ranged: true, alive: true, x: 500, y: 420, vx: 0, vy: 0, hp: 42, chillTimer: 0,
      aiTimer: 0, stunTimer: 0, lungeTimer: 0, telegraphTimer: 0, strikeSpent: false,
      telegraphLine: { clear: vi.fn() }, container: { setPosition: vi.fn() },
    };
    const sprite = {
      rotation: 0, setScale: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis(),
      setPosition: vi.fn().mockReturnThis(), setRotation: vi.fn(),
    };
    const image = vi.fn(() => sprite);
    Object.assign(scene, { enemies: [enemy], updateWaves: vi.fn(), drawMinionWindup: vi.fn(), add: { image } });
    combat.updateOverworld(0.05);
    expect(enemy.telegraphTimer).toBeGreaterThan(0);
    expect(image).not.toHaveBeenCalled();
    combat.updateOverworld(enemy.telegraphTimer + 0.01);
    expect(image).toHaveBeenCalledTimes(1);
    expect(enemy.lungeTimer).toBe(0);
    expect(damageHero).not.toHaveBeenCalled();
  });

  it.each(['block', 'parry', 'iai'] as const)('resolves a minion projectile with %s', (defense) => {
    const { scene, combat, run, damageHero } = bossScene(0.5);
    run.phase = 'overworld';
    const thrower = { alive: true, x: 550, y: 420, hp: 42, maxHp: 42, hpFill: { width: 42 } };
    const sprite = {
      rotation: 0, setPosition: vi.fn().mockReturnThis(), setRotation: vi.fn(),
      setTexture: vi.fn().mockReturnThis(), setScale: vi.fn(), destroy: vi.fn(),
    };
    const shot = { x: 610, y: 420, vx: 240, vy: 0, lifetime: 1, dmg: 18, parried: false, thrower, sprite };
    const shots = [shot];
    Object.assign(scene, { minionProjectiles: shots });
    scene.guardDown();
    if (defense === 'block') combat.worldTime = 1;
    if (defense === 'iai') {
      combat.worldTime = 0.2;
      scene.guardUp();
    }
    combat.updateMinionProjectiles(0.05);
    if (defense === 'block') {
      expect(damageHero).toHaveBeenCalledWith(9, 'block');
      expect(shots).toHaveLength(0);
    } else {
      expect(damageHero).not.toHaveBeenCalled();
      expect(shots).toHaveLength(1);
      expect(shot.parried).toBe(defense === 'parry');
      if (defense === 'parry') {
        expect(shot.vx).toBeLessThan(0);
        Object.assign(scene, { enemies: [thrower] });
        combat.updateMinionProjectiles(0.2);
        expect(thrower.hp).toBe(24);
        expect(shots).toHaveLength(0);
      } else {
        expect(run.stats.iais).toBe(1);
        combat.dashTimer = 0;
        combat.updateMinionProjectiles(0.05);
        expect(damageHero).not.toHaveBeenCalled();
      }
    }
  });

  it('teaches tap and hold in both locales and publishes version 1.12.0', () => {
    expect(manifest.version).toBe('1.12.0');
    for (const key of ['guardHint', 'guardHintTouch']) {
      expect(strings.en?.[key]).toMatch(/tap.*1s.*hold.*3s/is);
      expect(strings['zh-TW']?.[key]).toMatch(/輕按.*1 秒.*按住.*3 秒/s);
    }
    for (const dictionary of [strings.en, strings['zh-TW']]) {
      expect(dictionary?.tapCooling).toContain('{seconds}');
      expect(dictionary?.dashCooling).toContain('{seconds}');
    }
  });
});

describe('one-button review regressions', () => {
  it('resumes ordinary guard after a blessing draft only if the input is still held', () => {
    const held = bossScene(0.1);
    held.scene.guardDown();
    openDraft(held.scene, held.combat);
    held.combat.applyBlessing('whirlwind');
    expect(held.scene.parryDebug?.guardHeld).toBe(false);
    held.combat.worldTime = 1;
    expect(held.scene.parryDebug?.guardHeld).toBe(true);
    expect(held.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('block');
    held.combat.worldTime = 2;
    held.scene.guardUp();
    expect(held.run.stats.iais).toBe(0);

    const released = bossScene(0.1);
    released.scene.guardDown();
    openDraft(released.scene, released.combat);
    released.scene.guardUp();
    released.combat.applyBlessing('whirlwind');
    expect(released.scene.parryDebug?.guardHeld).toBe(false);
    expect(released.combat.dashTimer).toBe(0);

    const pressedInDraft = bossScene(0.1);
    openDraft(pressedInDraft.scene, pressedInDraft.combat);
    pressedInDraft.scene.guardDown();
    pressedInDraft.combat.applyBlessing('whirlwind');
    pressedInDraft.combat.worldTime = 0.2;
    expect(pressedInDraft.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('block');
  });

  it('awards iai only if the predicted attack can land after current invulnerability', () => {
    const immune = bossScene(0.1);
    immune.combat.invulnTimer = 0.5;
    immune.scene.guardDown();
    immune.combat.worldTime = 0.2;
    immune.scene.guardUp();
    expect(immune.run.stats.iais).toBe(0);

    const vulnerable = bossScene(0.1);
    vulnerable.combat.invulnTimer = 0.05;
    Object.assign(vulnerable.scene, { bossProjectiles: [{ x: 600, y: 420, vx: 400, vy: 0, parried: false }] });
    expect(vulnerable.scene.predictNextImpactMs()).toBeGreaterThan(50);
    vulnerable.scene.guardDown();
    vulnerable.combat.worldTime = 0.2;
    vulnerable.scene.guardUp();
    expect(vulnerable.run.stats.iais).toBe(1);
  });

  it('lets a chilled minion close to its shortened attack range before committing', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = 'overworld';
    run.blessings['chrono-freeze'] = 1;
    const enemy = {
      kind: 'slime', alive: true, x: 540, y: 420, vx: 0, vy: 0, chillTimer: 2,
      aiTimer: 0, stunTimer: 0, lungeTimer: 0, telegraphTimer: 0, strikeSpent: false,
      telegraphLine: { clear: vi.fn() }, container: { setPosition: vi.fn() },
    };
    Object.assign(scene, { enemies: [enemy], updateWaves: vi.fn(), drawMinionWindup: vi.fn() });
    combat.updateOverworld(0.05);
    expect(enemy.telegraphTimer).toBe(0);
    expect(enemy.x).toBeGreaterThan(540);
    enemy.x = 580;
    combat.updateOverworld(0.05);
    expect(enemy.telegraphTimer).toBeGreaterThan(0);
  });
});
