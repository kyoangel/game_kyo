import { describe, expect, it, vi } from 'vitest';
import { PlayScene } from './PlayScene.ts';
import manifest from '../game.json';
import {
  bossStunAltitude, classifyIncomingHit, computeCleaveDamage, computeHeroStats, createBossState,
  createRunState, defaultMeta, guardDamage, initialGuard, minionStrikeConnects, pressGuard,
  releaseGuard, releaseTechnique, strikeTimingMs, summarizeRun, MINI_BOSSES, MAX_LIVE_ENEMIES,
  WEAPONS, dashSlashHits,
} from './sim.ts';
import { strings } from './strings.ts';
import { drawFantasyPanel } from './ui.ts';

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
vi.mock('./ui.ts', () => ({ drawFantasyPanel: vi.fn(() => ({ destroy() {} })) }));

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
    updateOverworld(dt: number): void;
    updateMinionProjectiles(dt: number): void;
    updateBossArena(dt: number): void;
    updateMiniBoss(): void;
    updateOrbs(dt: number): void;
    buildOverworld(): void;
    dropRelic(spec: typeof MINI_BOSSES[number], x: number, y: number): void;
    celebrateRelic(spec: typeof MINI_BOSSES[number]): void;
    killEnemy(enemy: object, isDash: boolean): void;
    fireBossFan(count: number): void;
    tryAutoCleave(): void;
    executeCleave(direction: number, dash: boolean, counter?: boolean, iai?: boolean): void;
    strikeLightning(x: number, y: number, damage: number): void;
    updateGuardVisuals(): void;
    resolveIncomingHit(source: { kind: 'slam' }, damage: number): string;
    cancelGuard(): void;
  };
  return { scene, combat, run, boss, setY, cleave, damageHero };
}

describe('1.12.0 tap and hold', () => {
  it('does not spend a greatsword auto-swing outside its actual boss reach', () => {
    const { scene, combat, cleave } = bossScene(0.5);
    combat.bossAiState = 'stalk';
    Object.assign(scene, {
      meta: { ...defaultMeta(), equippedWeapon: 'crimson-greatsword' },
      bossX: 853, bossY: 420,
    });
    combat.tryAutoCleave();
    expect(cleave).not.toHaveBeenCalled();
    Object.assign(scene, { bossX: 850 });
    combat.tryAutoCleave();
    expect(cleave).toHaveBeenCalledTimes(1);
  });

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
    expect(hold.cleave).toHaveBeenCalledWith(expect.any(Number), true, false, false);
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
    expect(cleave).toHaveBeenCalledWith(expect.any(Number), true, false, true);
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

describe('1.13.0 overworld combat', () => {
  it.each(['overworld', 'boss'] as const)('uses the level-up coordinates in %s space', (phase) => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = phase;
    const popFloatingText = vi.fn();
    Object.assign(scene, {
      popFloatingText,
      orbs: [{ kind: 'xp', x: 640, y: 420, vx: 0, vy: 0, age: 0, value: 24, sprite: { setPosition: vi.fn(), destroy: vi.fn() } }],
    });
    combat.updateOrbs(0.01);
    expect(run.level).toBe(2);
    expect(popFloatingText).toHaveBeenCalledWith(640, 364, 'levelUp', '#ffd95a', 28, phase === 'boss');
  });

  it('renders all sixteen perimeter trees using the current biome texture', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.biome = 'tundra';
    const display = {
      setDepth: vi.fn().mockReturnThis(), setOrigin: vi.fn().mockReturnThis(),
      setScale: vi.fn().mockReturnThis(), add: vi.fn(),
    };
    const image = vi.fn((_x: number, _y: number, _texture: string) => display);
    const road = { lineStyle: vi.fn(), lineBetween: vi.fn(), fillStyle: vi.fn(), fillEllipse: vi.fn() };
    Object.assign(scene, {
      add: { container: () => display, tileSprite: () => display, graphics: () => road, image, text: () => display },
      tweens: { add: vi.fn() }, refreshPadLabels: vi.fn(), spawnEnemy: vi.fn(), spawnProp: vi.fn(),
    });
    combat.buildOverworld();
    const trees = image.mock.calls.filter(([, , texture]) => texture === 'cb-tree-tundra');
    expect(trees).toHaveLength(16);
    expect(trees).toContainEqual([180, 220, 'cb-tree-tundra']);
    expect(trees).toContainEqual([1820, 240, 'cb-tree-tundra']);
  });

  it.each([[1000, 210], [1000, 131], [1025, 175], [1960, 1370]])(
    'keeps a relic dropped at (%s, %s) outside the sealed gate and within reach',
    (x, y) => {
      const { scene, combat, run } = bossScene(0.5);
      run.phase = 'overworld';
      const pillar = {
        fillStyle: vi.fn().mockReturnThis(), fillRect: vi.fn(),
        lineStyle: vi.fn().mockReturnThis(), strokeEllipse: vi.fn(),
      };
      const container = vi.fn((_x: number, _y: number) => ({ setDepth: vi.fn() }));
      Object.assign(scene, {
        add: { graphics: () => pillar, image: () => ({ setDisplaySize: vi.fn() }), container },
        tweens: { add: vi.fn() }, createWaveMarker: vi.fn(),
      });
      combat.dropRelic(MINI_BOSSES[0], x, y);
      const relic = scene.parryDebug!.relics[0]!;
      expect(Math.hypot(relic.x - 1000, relic.y - 210)).toBeGreaterThanOrEqual(122);
      expect(relic.x).toBeGreaterThanOrEqual(70);
      expect(relic.x).toBeLessThanOrEqual(1930);
      expect(relic.y).toBeGreaterThanOrEqual(130);
      expect(relic.y).toBeLessThanOrEqual(1330);
      expect(container).toHaveBeenCalledWith(relic.x, relic.y, expect.any(Array));
    },
  );

  it('places the ceremony above the hero and below the HUD', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = 'overworld';
    const card = {
      setScrollFactor: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis(),
      setName: vi.fn().mockReturnThis(), add: vi.fn(),
    };
    const container = vi.fn((_x: number, _y: number) => card);
    Object.assign(scene, {
      add: { container, image: () => ({ setDisplaySize: vi.fn() }), text: vi.fn() },
      time: { delayedCall: vi.fn() },
    });
    combat.celebrateRelic(MINI_BOSSES[0]);
    const y = container.mock.calls[0]![1];
    const cardHeight = vi.mocked(drawFantasyPanel).mock.calls.at(-1)![4];
    expect(y).toBeCloseTo(720 * 0.22, 0);
    expect(y - cardHeight / 2).toBeGreaterThanOrEqual(108);
  });

  it('only exposes relic positions while exploring the overworld', () => {
    const { scene, run } = bossScene(0.5);
    Object.assign(scene, { relics: [{ spec: MINI_BOSSES[0], x: 620, y: 420 }] });
    expect(scene.parryDebug?.relics).toEqual([]);
    run.phase = 'bossPrep';
    expect(scene.parryDebug?.relics).toEqual([]);
    run.phase = 'overworld';
    expect(scene.parryDebug?.relics).toEqual([{ skill: 'whirlwind', x: 620, y: 420 }]);
  });

  it('takes contact damage while guarding and keeps its invulnerability separate from strikes', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = 'overworld';
    const enemy = {
      kind: 'slime', alive: true, x: 640, y: 420, vx: 0, vy: 0, aiTimer: 2,
      stunTimer: 0, lungeTimer: 0, telegraphTimer: 0, strikeSpent: false, strikeGraceUntilMs: 0,
      telegraphLine: { clear: vi.fn() }, container: { setPosition: vi.fn() },
    };
    const actualDamage = (PlayScene.prototype as unknown as { damageHero(raw: number, result: string): boolean }).damageHero;
    Object.assign(scene, { enemies: [enemy], damageHero: actualDamage, updateWaves: vi.fn(), fx: { shake: vi.fn() } });
    scene.guardDown();
    combat.worldTime = 0.25;
    combat.updateOverworld(0.01);
    expect(run.hp).toBe(98);
    expect(scene.parryDebug?.contactDamage).toBe(2);
    expect(run.stats.blocks).toBe(0);
    expect(combat.invulnTimer).toBe(0);
    combat.worldTime = 1.3;
    combat.updateOverworld(0.01);
    expect(run.hp).toBe(96);
    enemy.lungeTimer = 0.2;
    combat.updateOverworld(0.01);
    expect(run.hp).toBe(92);
    expect(run.stats.blocks).toBe(1);
    expect(enemy.strikeGraceUntilMs).toBe(1900);
  });

  it('spawns beyond the live cap and lets a relic be collected with the next mini-boss alive', () => {
    const { scene, combat, run } = bossScene(0.5);
    run.phase = 'overworld';
    run.stats.kills = 10;
    const marker = { destroy: vi.fn(), setVisible: vi.fn() };
    const enemy = {
      kind: 'slime', x: 620, y: 420, alive: true, miniBoss: MINI_BOSSES[0],
      container: { destroy: vi.fn() }, telegraphLine: { destroy: vi.fn() }, gold: 8, xp: 10,
    };
    const chief = { ...enemy, kind: 'goblin', miniBoss: MINI_BOSSES[1], alive: true };
    const spawnEnemy = vi.fn().mockReturnValueOnce(enemy).mockReturnValueOnce(chief);
    const relic = { spec: MINI_BOSSES[0], x: 620, y: 420, marker, art: { destroy: vi.fn() } };
    const relics: typeof relic[] = [];
    const celebrateRelic = vi.fn();
    const dropRelic = vi.fn(() => relics.push(relic));
    Object.assign(scene, {
      gateQuota: 66, enemies: Array.from({ length: MAX_LIVE_ENEMIES }, () => ({ alive: true })),
      cameras: { main: { worldView: { centerX: 640 } } }, spawnEnemy, createWaveMarker: () => marker,
      updateRelicArrow: vi.fn(), updateWaves: vi.fn(), dropRelic, spawnOrb: vi.fn(), relics, celebrateRelic,
    });
    combat.updateMiniBoss();
    expect(spawnEnemy).toHaveBeenCalledWith('slime', expect.any(Number), expect.any(Number), true, false, MINI_BOSSES[0]);
    expect(scene.parryDebug?.miniBoss?.alive).toBe(true);
    combat.killEnemy(enemy, false);
    expect(run).toMatchObject({ timeLeft: 42, stats: { kills: 11 }, skills: [] });
    expect(scene.parryDebug?.relics).toEqual([{ skill: 'whirlwind', x: 620, y: 420 }]);
    run.stats.kills = 26;
    combat.updateMiniBoss();
    expect(scene.parryDebug?.miniBoss).toMatchObject({ kind: 'goblin', alive: true });
    Object.assign(scene, { enemies: [] });
    combat.updateOverworld(0.01);
    expect(celebrateRelic).toHaveBeenCalledWith(MINI_BOSSES[0]);
    expect(scene.parryDebug?.skills).toEqual(['whirlwind']);
    expect(scene.parryDebug?.relics).toEqual([]);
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
    expect(cleave).toHaveBeenLastCalledWith(expect.any(Number), false, true);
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
    expect(timed.cleave).toHaveBeenCalledWith(expect.any(Number), true, false, true);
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

  it.each([false, true])('calls all three Thunder Iai bolts along a release with timed iai = %s', (timed) => {
    for (const phase of ['boss', 'overworld'] as const) {
      const { scene, combat, run, cleave } = bossScene(0.1);
      run.phase = phase;
      run.skills.push('thunder-iai');
      const strikeLightning = vi.fn();
      const delayed: Array<() => void> = [];
      const projectile = { x: 605, y: 420, vx: 240, vy: 0, parried: false, lifetime: 1 };
      Object.assign(scene, {
        strikeLightning, [phase === 'boss' ? 'bossProjectiles' : 'minionProjectiles']: timed ? [projectile] : [],
        time: { delayedCall: (_ms: number, callback: () => void) => delayed.push(callback) },
      });
      if (!timed) combat.bossAiState = 'stalk';
      scene.guardDown();
      combat.worldTime = 0.25;
      scene.guardUp();
      expect(cleave).toHaveBeenCalledWith(expect.any(Number), true, false, timed);
      delayed.forEach(callback => callback());
      expect(strikeLightning).toHaveBeenCalledTimes(3);
      const heights = strikeLightning.mock.calls.map(([, y]) => y);
      expect(heights[0]).toBeLessThan(420);
      expect(heights[2]).toBeLessThan(heights[0]);
      expect(strikeLightning.mock.calls.every(([, , damage]) => damage === 17)).toBe(true);
    }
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
    const thrower = { alive: true, x: 550, y: 420, hp: 42, maxHp: 42, hpBarWidth: 42, hpFill: { width: 42 } };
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

  it('teaches tap and hold in both locales and publishes version 1.13.0', () => {
    expect(manifest.version).toBe('1.13.0');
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

});
