import { describe, expect, it, vi } from 'vitest';
import { PlayScene } from './PlayScene.ts';
import { PARRY_LOCKOUT_MS } from './difficulty.ts';
import {
  bossStunAltitude, classifyIncomingHit, computeCleaveDamage, computeHeroStats, createBossState,
  createRunState, defaultMeta, guardDamage, initialGuard, minionStrikeConnects, ORDINARY_DASH_COOLDOWN_MS, pressGuard,
  receiveDashHit, releaseGuard, releaseTechnique, strikeTimingMs, summarizeRun,
} from './sim.ts';
import { strings } from './strings.ts';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: {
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
    bossSprite: { y: -140, setY }, scale: { width: 1280 },
    inputCtrl: { vector: () => ({ x: 0, y: 0 }) },
    kit: { t: (key: string) => key, audio: { sfx: vi.fn() }, theme: { font: 'serif' } },
    updateGuardVisuals: vi.fn(), showDefenseLabel: vi.fn(), popFloatingText: vi.fn(),
    executeCleave: cleave, damageHero,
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
    resolveIncomingHit(source: { kind: 'slam' }, damage: number): string;
  };
  return { scene, combat, run, boss, setY, cleave, damageHero };
}

describe('one-button combat', () => {
  it('halves damage on a sustained guard and preserves full damage on an unguarded hit', () => {
    const held = pressGuard(initialGuard(), 0);
    const result = classifyIncomingHit({ ...held, impactMs: 900, windowMs: 160 });
    expect(result).toBe('block');
    expect(guardDamage(18, result)).toBe(9);
    expect(guardDamage(18, 'hit')).toBe(18);
  });

  it('perfect guards on the closed press window only while held', () => {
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
  });

  it('awards one higher damage tier for a timed release and restricts i-frames to its dash', () => {
    const held = pressGuard(initialGuard(), 100);
    const released = releaseGuard(held);
    expect(releaseTechnique(held, 0, 100)).toBe('iai');
    expect(releaseTechnique(held, 140, 100)).toBe('iai');
    expect(releaseTechnique(held, 141, 100)).toBe('dash');
    expect(releaseTechnique(held, -1, 100)).toBe('dash');
    expect(releaseTechnique(released, 100, 100)).toBeNull();
    expect(releaseTechnique(pressGuard(released, 200), 100, 200)).toBe('dash');
    expect(receiveDashHit('dash', 0.12)).toBe(true);
    expect(receiveDashHit('iai', 0.12)).toBe(false);
    expect(receiveDashHit('iai', 0)).toBe(true);
    const save = defaultMeta();
    const stats = computeHeroStats(createRunState(save), save);
    expect(computeCleaveDamage(stats, { isDash: true, isCrit: true })).toBe(38);
    expect(computeCleaveDamage(stats, { isDash: true, isCrit: true, isIai: true })).toBe(53);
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

  it('protects only the iai segment through the live scene input and incoming-hit paths', () => {
    const early = bossScene(0.5);
    early.scene.guardDown();
    early.scene.guardUp();
    expect(early.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(early.damageHero).toHaveBeenCalledWith(18, 'hit');

    const timed = bossScene(0.1);
    timed.scene.guardDown();
    timed.scene.guardUp();
    timed.scene.guardUp();
    expect(timed.cleave).toHaveBeenCalledTimes(1);
    expect(timed.cleave).toHaveBeenCalledWith(expect.any(Number), true, false, false, true);
    expect(timed.scene.parryDebug?.counts.iai).toBe(1);
    expect(timed.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('iai');
    expect(timed.damageHero).not.toHaveBeenCalled();
    timed.combat.dashTimer = 0;
    expect(timed.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('hit');
    expect(timed.damageHero).toHaveBeenCalledWith(18, 'hit');
  });

  it('lands and cancels an airborne boss leap when iai fills the accumulated stun meter', () => {
    const { scene, combat, run, boss, setY } = bossScene(0.1);
    boss.parryStunMeter = 70;
    scene.guardDown();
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

describe('one-button review regressions', () => {
  it('allows iai after the lockout expires during a quickly re-pressed hold', () => {
    const held = pressGuard(releaseGuard(pressGuard(initialGuard(), 0)), 100);
    expect(releaseTechnique(held, 100, 100 + PARRY_LOCKOUT_MS - 1)).toBe('dash');
    expect(releaseTechnique(held, 100, 100 + PARRY_LOCKOUT_MS)).toBe('iai');
    expect(releaseTechnique(held, 100, 2100)).toBe('iai');
  });

  it('paces ordinary dash movement and lets iai bypass its cooldown', () => {
    const { scene, combat } = bossScene(0.5);
    scene.guardDown();
    scene.guardUp();
    expect(combat.dashTimer).toBeGreaterThan(0);
    combat.dashTimer = 0;
    combat.worldTime = 0.2;
    scene.guardDown();
    scene.guardUp();
    expect(combat.dashTimer).toBe(0);
    combat.worldTime = ORDINARY_DASH_COOLDOWN_MS / 1000;
    scene.guardDown();
    scene.guardUp();
    expect(combat.dashTimer).toBeGreaterThan(0);

    const bypass = bossScene(0.5);
    bypass.scene.guardDown();
    bypass.combat.worldTime = 2;
    bypass.scene.guardUp();
    bypass.combat.dashTimer = 0;
    bypass.combat.worldTime = 2.2;
    bypass.combat.bossAiTimer = 0.1;
    bypass.scene.guardDown();
    bypass.scene.guardUp();
    expect(bypass.combat.dashTimer).toBeGreaterThan(0);
    expect(bypass.run.stats.iais).toBe(1);
  });

  it('cancels ordinary dash movement on a fresh guard press and opens the perfect window', () => {
    const { scene, combat } = bossScene(0.5);
    scene.guardDown();
    combat.worldTime = 2;
    scene.guardUp();
    combat.worldTime = 2.05;
    scene.guardDown();
    expect(combat.dashTimer).toBe(0);
    expect(scene.parryDebug?.guardHeld).toBe(true);
    const { guard } = scene as unknown as { guard: ReturnType<typeof initialGuard> };
    expect(classifyIncomingHit({ ...guard, impactMs: 2100, windowMs: 160 })).toBe('parry');

    const iai = bossScene(0.1);
    iai.scene.guardDown();
    iai.scene.guardUp();
    iai.scene.guardDown();
    expect(iai.scene.parryDebug?.iaiActive).toBe(true);
  });

  it('resumes ordinary guard after a blessing draft only if the input is still held', () => {
    const openDraft = (scene: PlayScene, combat: ReturnType<typeof bossScene>['combat']) => {
      const element = {
        setScrollFactor: () => element, setDepth: () => element, setOrigin: () => element,
        setScale: () => element, setInteractive: () => element, setData() {}, on() {}, destroy() {},
      };
      Object.assign(scene, {
        add: { rectangle: () => element, text: () => element, image: () => element, zone: () => element },
      });
      combat.pendingBlessingPicks = 1;
      combat.openBlessingDraft();
    };
    const held = bossScene(0.1);
    held.scene.guardDown();
    openDraft(held.scene, held.combat);
    held.combat.applyBlessing('whirlwind');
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
    expect(pressedInDraft.combat.resolveIncomingHit({ kind: 'slam' }, 18)).toBe('block');
  });

  it('awards iai only if the predicted attack can land after current invulnerability', () => {
    const immune = bossScene(0.1);
    immune.combat.invulnTimer = 0.5;
    immune.scene.guardDown();
    immune.scene.guardUp();
    expect(immune.run.stats.iais).toBe(0);

    const vulnerable = bossScene(0.1);
    vulnerable.combat.invulnTimer = 0.05;
    Object.assign(vulnerable.scene, { bossProjectiles: [{ x: 600, y: 420, vx: 400, vy: 0, parried: false }] });
    expect(vulnerable.scene.predictNextImpactMs()).toBeGreaterThan(50);
    vulnerable.scene.guardDown();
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
