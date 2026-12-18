import { expect, test, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import {
  BLESSING_IDS, defaultMeta, MAX_BLESSING_RANK, MAX_LIVE_ENEMIES,
  waveBuildSpacing, waveSpawnCount, xpForLevel,
  type BlessingId, type BossState, type MetaSave, type RunState,
} from '../games/chrono-blade/src/sim.ts';
import { exerciseHud } from './fixtures/chrono-controls.ts';
import { slow } from './fixtures/slow.ts';

for (const touch of [false, true]) {
  test.describe(touch ? 'touch' : 'mouse', () => {
    test.use({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });
    test('Chrono Blade pauses from the HUD after the camera has scrolled', async ({ page }) => {
      await exerciseHud(page, 'chrono-blade', {
        startY: 353, pauseX: 1222, pauseY: 42, muteX: touch ? 1138 : 1158, resumeY: 328,
      }, touch);
    });
  });
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  pursues: boolean;
  kind: string;
  punishReady: boolean;
  stunTimer: number;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  hpFill: Phaser.GameObjects.Rectangle;
}

interface BladeScene {
  game: Phaser.Game;
  kit: { start(): void; save: { setJSON(key: string, value: unknown): Promise<void> } };
  ready: boolean;
  tierDebug: { tier: RunState['tier']; step: number; quota: number; minionAtkMult: number; effectiveMinionAtkMult: number };
  run: RunState;
  meta: MetaSave;
  enemies: Enemy[];
  pads: { kind: 'forge' | 'anvil' | 'fountain'; x: number; y: number; costText: Phaser.GameObjects.Text; cooldown: number }[];
  cameras: Phaser.Cameras.Scene2D.CameraManager;
  gateQuota: number;
  waveElapsed: number;
  waveDueAt: number;
  wavePhase: string;
  awaitingFirstInput: boolean;
  updateWaves(dt: number): void;
  waveIndex: number;
  waveMarker: Phaser.GameObjects.Graphics;
  pendingBlessingPicks: number;
  blessingOverlay: Phaser.GameObjects.GameObject[];
  time: Phaser.Time.Clock;
  swingCount: number;
  swingCooldown: number;
  dashCooldown: number;
  dashTimer: number;
  dashDir: { x: number; y: number };
  heroX: number;
  heroY: number;
  bossX: number;
  bossY: number;
  bossState?: BossState;
  bossAiState: string;
  bossAiTimer: number;
  activeSeconds: number;
  worldTime: number;
  invulnTimer: number;
  orbs: { kind: string; value: number }[];
  guardDown(): void;
  guardUp(): void;
  strikeLightning(x: number, y: number, damage: number): void;
  resolveIncomingHit(source: { kind: 'minion'; enemy: Enemy }, damage: number): string;
  parryDebug: { guardHeld: boolean; lastPressMs: number; chain: number; counts: { parry: number; block: number; hit: number; tooLate: number } };
  finishRun(reason: 'timeUp'): void;
  updateBossArena(dt: number): void;
  updateOverworld(dt: number): void;
  fireBossFan(count: number): void;
  damageBoss(damage: number, hit: 'dash', isBig: boolean): void;
  killEnemy(enemy: Enemy, isDash: boolean): void;
  damageHero(damage: number): void;
  spawnOrb(kind: 'gold' | 'xp', x: number, y: number, value: number): void;
  openBlessingDraft(): void;
}

type BladeWindow = Window & {
  __gk?: { activeScenes: string[]; gameplayPaused: boolean; playScene: BladeScene };
  bladeTimerElapsed?: boolean;
  releaseBladeSave?: () => void;
  bladeSaves?: number;
  bladeRestarts?: number;
};

const enemyCount = 17;
const metaKey = 'gk:chrono-blade:v1:chronoBlade:meta';
const stepBudget = { timeout: slow(5000) };
const resultsBudget = { timeout: Math.max(35_000, slow(8000)) };

function waitForOverworld(page: Page, budget = stepBudget) {
  return page.waitForFunction(() => {
    const gk = (window as BladeWindow).__gk;
    return gk?.activeScenes.includes('Play') && gk.playScene.ready && gk.playScene.run.phase === 'overworld';
  }, undefined, budget);
}

async function startBlade(page: Page, budget = stepBudget, lang = 'en'): Promise<void> {
  // game-kit reads the language from localStorage, not from the URL. Only set it when asked, so a
  // test's own earlier init script (e.g. zh-TW) is not overwritten by the 'en' default.
  if (lang !== 'en') await page.addInitScript((l) => localStorage.setItem('gk:lang', l), lang);
  await page.goto(`/chrono-blade/?lang=${lang}`);
  await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKTitle'), undefined, budget);
  const canvas = page.locator('canvas');
  const bounds = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: bounds.width / 2, y: bounds.height * 353 / 720 } });
  await waitForOverworld(page, budget);
}

for (const touch of [false, true]) test.describe(`Chrono Blade Camp tier pills on ${touch ? 'touch' : 'desktop'}`, () => {
  const viewport = touch ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  test.use({ viewport, hasTouch: touch, isMobile: touch });

  test('selects unlocked tiers, saves only on Play, and shows the tier in the HUD', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    if (touch) await page.addInitScript(() => localStorage.setItem('gk:lang', 'zh-TW'));
    await page.goto('/chrono-blade/');
    await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKTitle'));
    const pressAt = async (x: number, y: number): Promise<void> => {
      const canvas = (await page.locator('canvas').boundingBox())!;
      const position = { x: canvas.x + x * canvas.width / 1280, y: canvas.y + y * canvas.height / 720 };
      if (touch) await page.touchscreen.tap(position.x, position.y);
      else await page.mouse.click(position.x, position.y);
    };
    await pressAt(640, 446);
    const pills = () => page.evaluate(() => {
      const camp = (window as BladeWindow).__gk!.playScene.game.scene.getScene('Camp');
      const scale = camp.game.canvas.getBoundingClientRect().height / camp.scale.height;
      return ['easy', 'beginner', 'normal', 'hard', 'demon'].flatMap((id) => {
        const pill = camp.children.getByName(`cb-tier-${id}`) as Phaser.GameObjects.Container | null;
        if (!pill) return [];
        const hit = pill.list.find((child): child is Phaser.GameObjects.Zone => child.type === 'Zone')!;
        const labels = pill.list.filter((child): child is Phaser.GameObjects.Text => child.type === 'Text');
        return [{
          id, selected: pill.getData('selected') as boolean, locked: pill.getData('locked') as boolean,
          height: hit.height * scale, inBounds: labels.every((label) =>
            Math.abs(label.x) + label.width / 2 <= hit.width / 2 && Math.abs(label.y) + label.height / 2 <= hit.height / 2 + 1),
          labels: labels.map((label) => label.text).join(' '),
        }];
      });
    });
    await expect.poll(async () => (await pills()).length).toBe(5);
    const selected = async () => (await pills()).find((pill) => pill.selected)?.id;
    expect(await selected()).toBe('beginner');
    expect((await pills()).every((pill) => pill.height >= 56 && pill.inBounds)).toBe(true);
    expect((await pills()).filter((pill) => pill.locked).map((pill) => pill.id)).toEqual(['hard', 'demon']);
    const hard = (await pills())[3]!;
    if (touch) {
      expect(hard.labels).toContain('必須彈反');
      expect(hard.labels).toContain('🔒 通關普通難度');
      expect((await pills()).map((pill) => pill.labels).join(' ')).not.toMatch(/[a-z]/i);
    } else {
      expect(hard.labels).toContain('Parry required');
      expect(hard.labels).toContain('🔒 Win on Normal');
    }
    await pressAt(884, 557);
    expect(await selected()).toBe('beginner');
    if (!touch) {
      await page.keyboard.press('ArrowLeft');
      expect(await selected()).toBe('easy');
      await page.keyboard.press('ArrowRight');
      expect(await selected()).toBe('beginner');
      await page.keyboard.press('3');
      expect(await selected()).toBe('normal');
      await page.keyboard.press('4');
      await page.keyboard.press('ArrowRight');
      expect(await selected()).toBe('normal');
    }
    await pressAt(640, 557);
    await expect.poll(selected).toBe('normal');
    expect(await page.evaluate((key) => localStorage.getItem(key), metaKey)).toBeNull();
    await testInfo.attach('camp.png', { body: await page.screenshot(), contentType: 'image/png' });
    if (touch) await pressAt(640, 656);
    else await page.keyboard.press('r');
    await waitForOverworld(page);
    expect(await page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as MetaSave).difficulty, metaKey)).toBe('normal');
    const hud = await page.evaluate(() => {
      const play = (window as BladeWindow).__gk!.playScene;
      const label = play.game.scene.getScene('Play').children.getByName('cb-hud-tier') as Phaser.GameObjects.Text;
      return { tierDebug: play.tierDebug, label: label.text };
    });
    expect(hud).toMatchObject({ tierDebug: { tier: 'normal', step: 0, quota: 92, minionAtkMult: 1.7, effectiveMinionAtkMult: 1 },
      label: touch ? '普通' : 'Normal' });
    expect(errors).toEqual([]);
  });
});

test('Chrono Blade persists a counted loss streak across reloads and clamps the selected tier', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ difficulty: 'normal' }));
  }, metaKey);
  await startBlade(page, resultsBudget);
  for (const step of [-1, -2, -2]) {
    await page.evaluate(() => {
      const play = (window as BladeWindow).__gk!.playScene;
      play.activeSeconds = 15;
      play.run.stats.kills = Math.ceil(play.gateQuota / 4);
      play.finishRun('timeUp');
    });
    await waitForResultsAction(page);
    expect(await page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as MetaSave).ddaSteps, metaKey))
      .toMatchObject({ normal: step, beginner: 0 });
    await startBlade(page, resultsBudget);
    expect(await page.evaluate(() => (window as BladeWindow).__gk!.playScene.tierDebug))
      .toMatchObject({ tier: 'normal', step, quota: 92 });
  }
});

function waitForResultsAction(page: Page) {
  return page.waitForFunction(() => {
    const gk = (window as BladeWindow).__gk;
    return gk?.activeScenes.includes('GKGameOver')
      && Boolean(gk.playScene.game.scene.getScene('GKGameOver').children.getByName('cb-results-primary'));
  }, undefined, resultsBudget);
}

async function reachBladeGate(page: Page, budget = stepBudget): Promise<void> {
  await page.evaluate(() => {
    const scene = (window as BladeWindow).__gk!.playScene;
    scene.run.stats.kills = scene.gateQuota;
    scene.heroX = 1000;
    scene.heroY = 210;
  });
  await expect.poll(async () => (await readBlade(page)).phase, budget).toBe('bossPrep');
}

async function enterBladeBoss(page: Page, budget = stepBudget): Promise<void> {
  await reachBladeGate(page, budget);
  await page.keyboard.press('1');
  await expect.poll(async () => (await readBlade(page)).phase, budget).toBe('boss');
}

test('Chrono Blade applies tuned fountain recovery and pad prices in the village', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ difficulty: 'normal' }));
  }, metaKey);
  await startBlade(page, resultsBudget, 'zh-TW');
  const result = await page.evaluate(() => {
    const play = (window as BladeWindow).__gk!.playScene;
    const fountain = play.pads.find((pad) => pad.kind === 'fountain')!;
    const forge = play.pads.find((pad) => pad.kind === 'forge')!;
    const anvil = play.pads.find((pad) => pad.kind === 'anvil')!;
    const prices = [forge.costText.text, anvil.costText.text];
    play.run.hp = 20;
    play.run.gold = 44;
    const standOn = (pad: typeof fountain): void => {
      play.heroX = pad.x;
      play.heroY = pad.y;
      for (let i = 0; i < 7; i++) play.updateOverworld(0.05);
    };
    standOn(fountain);
    const healed = play.run.hp;
    const cooldown = fountain.cooldown;
    standOn(forge);
    const beforePurchase = play.run.weaponTier;
    play.run.gold = 45;
    standOn(forge);
    const labels = play.game.scene.getScene('Play').children.list
      .filter((node): node is Phaser.GameObjects.Text => node.type === 'Text').map((node) => node.text);
    return {
      prices, healed, cooldown, labels, beforePurchase, gold: play.run.gold,
      rank: play.run.weaponTier, nextPrice: forge.costText.text,
    };
  });
  expect(result).toMatchObject({
    prices: ['45 金幣', '40 金幣'], healed: 70, cooldown: 15, beforePurchase: 0, gold: 0, rank: 1, nextPrice: '95 金幣',
  });
  expect(result.labels).toContain('+50 生命');
});

test('Space opens a timed parry, then only blocks while held', async ({ page }) => {
  await startBlade(page);
  await page.keyboard.down('Space');
  const result = await page.evaluate(() => {
    const scene = (window as BladeWindow).__gk!.playScene;
    const enemy = scene.enemies[0]!;
    const hp = scene.run.hp;
    const parry = scene.resolveIncomingHit({ kind: 'minion', enemy }, 20);
    const hpAfterParry = scene.run.hp;
    const punish = enemy.punishReady;
    const stun = enemy.stunTimer;
    scene.worldTime += 0.3;
    const block = scene.resolveIncomingHit({ kind: 'minion', enemy }, 20);
    return { parry, block, hp, hpAfterParry, hpAfterBlock: scene.run.hp, punish, stun, counts: scene.parryDebug.counts };
  });
  await page.keyboard.up('Space');
  expect(result).toEqual({
    parry: 'parry', block: 'block', hp: 100, hpAfterParry: 100, hpAfterBlock: 93,
    punish: true, stun: 1.2, counts: { parry: 1, block: 1, hit: 0, tooLate: 0 },
  });
});

test('Beginner parry chain triggers Chrono Break and the punish bonus lasts for one hit', async ({ page }) => {
  await startBlade(page);
  const result = await page.evaluate(() => {
    const play = (window as BladeWindow).__gk!.playScene;
    const [first, second] = play.enemies;
    for (const enemy of [first!, second!]) {
      play.guardDown();
      play.resolveIncomingHit({ kind: 'minion', enemy }, 20);
      play.guardUp();
      play.worldTime += 0.5;
    }
    const startingHp = first!.hp;
    play.strikeLightning(first!.x, first!.y, 1);
    const punished = startingHp - first!.hp;
    play.strikeLightning(first!.x, first!.y, 1);
    const followUp = startingHp - first!.hp - punished;
    play.killEnemy(first!, false);
    return {
      punished, followUp, parries: play.run.stats.parries, breaks: play.run.stats.chronoBreaks,
      goldDrop: play.orbs.find((orb) => orb.kind === 'gold')?.value,
    };
  });
  expect(result).toEqual({ punished: 3, followUp: 1, parries: 2, breaks: 1, goldDrop: 16 });
});

test('Chrono Blade guarantees a fan on Hard even when the boss rolls consecutive leaps', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ difficulty: 'hard', clearedTiers: ['normal'] }));
  }, metaKey);
  await startBlade(page, resultsBudget, 'zh-TW');
  await enterBladeBoss(page, resultsBudget);
  const result = await page.evaluate(() => {
    const play = (window as BladeWindow).__gk!.playScene;
    const scene = play.game.scene.getScene('Play');
    const notice = (scene.children.getByName('cb-boss-entry') as Phaser.GameObjects.Text).text;
    const elapsed: number[] = [];
    const random = Math.random;
    const fireFan = play.fireBossFan;
    let tick = 0;
    try {
      Math.random = () => 0.99;
      play.fireBossFan = () => { elapsed.push(tick / 20); };
      for (tick = 1; tick <= 220; tick++) play.updateBossArena(0.05);
    } finally {
      Math.random = random;
      play.fireBossFan = fireFan;
    }
    return { elapsed, notice };
  });
  expect(result.notice).toContain('彈反火球或震地攻擊即可破甲！');
  expect(result.elapsed.length).toBeGreaterThanOrEqual(3);
  result.elapsed.forEach((time, index) => expect(time - (result.elapsed[index - 1] ?? 0)).toBeLessThanOrEqual(3.500001));
});

function readBlade(page: Page) {
  return page.evaluate(() => {
    const { playScene: scene, gameplayPaused } = (window as BladeWindow).__gk!;
    return {
      phase: scene.run.phase,
      level: scene.run.level,
      kills: scene.run.stats.kills,
      blessings: scene.run.blessings,
      alive: scene.enemies.filter((enemy) => enemy.alive).length,
      enemyHp: scene.enemies[0]?.hp ?? 0,
      waveIndex: scene.waveIndex,
      waveElapsed: scene.waveElapsed,
      waveMarker: scene.waveMarker.visible,
      pendingBlessingPicks: scene.pendingBlessingPicks,
      bossHp: scene.bossState?.hp ?? 0,
      dashCooldown: scene.dashCooldown,
      dashTimer: scene.dashTimer,
      swingCount: scene.swingCount,
      gameplayPaused,
      meta: scene.meta,
    };
  });
}

/** Check the timestamp and a Phaser timer, which integrates smoothed frame deltas. */
async function waitSceneClock(page: Page, millis: number, budget = { timeout: slow(millis + 4000) }): Promise<void> {
  const started = await page.evaluate((duration) => {
    const browser = window as BladeWindow;
    const clock = browser.__gk!.playScene.time;
    browser.bladeTimerElapsed = false;
    clock.delayedCall(duration, () => { browser.bladeTimerElapsed = true; });
    return clock.now;
  }, millis);
  await page.waitForFunction(({ started, millis }) => {
    const browser = window as BladeWindow;
    return browser.bladeTimerElapsed && browser.__gk!.playScene.time.now - started >= millis;
  }, { started, millis }, budget);
}

async function killPack(page: Page, openDraft: boolean): Promise<void> {
  await page.evaluate((draft) => {
    const scene = (window as BladeWindow).__gk!.playScene;
    // Keep the hero away from drops so they cannot open a draft on their own.
    scene.heroX = 1000;
    scene.heroY = 1120;
    for (const enemy of scene.enemies) scene.killEnemy(enemy, false);
    if (draft) {
      scene.pendingBlessingPicks += 1;
      scene.openBlessingDraft();
    }
  }, openDraft);
}

async function pickBlessings(page: Page, ids: readonly BlessingId[]): Promise<void> {
  for (const id of ids) {
    await page.evaluate(({ id, all, rankCap }) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      const pool = all.filter((option) => (scene.run.blessings[option] ?? 0) < rankCap);
      // Fix the first card draw while leaving Phaser's subsequent random calls intact.
      const random = Math.random;
      const firstDraw = (pool.indexOf(id) + 0.5) / pool.length;
      let drewFirst = false;
      try {
        Math.random = () => {
          if (drewFirst) return random();
          drewFirst = true;
          return firstDraw;
        };
        scene.pendingBlessingPicks += 1;
        scene.openBlessingDraft();
      } finally {
        Math.random = random;
      }
    }, { id, all: BLESSING_IDS, rankCap: MAX_BLESSING_RANK });
    await page.keyboard.press('1');
    await expect.poll(async () => (await readBlade(page)).blessings[id], stepBudget).toBe(1);
  }
}

async function aimAtTarget(page: Page, mode: 'auto' | 'dash', target: 'enemy' | 'boss' = 'enemy') {
  return page.evaluate(({ mode, target }) => {
    const scene = (window as BladeWindow).__gk!.playScene;
    scene.swingCooldown = mode === 'auto' ? 0 : 5;
    if (target === 'boss') {
      // Hold the stalk phase so the boss cannot leap out of a melee check.
      scene.bossAiState = 'stalk';
      scene.bossAiTimer = 30;
      scene.heroX = scene.bossX - 100;
      scene.heroY = scene.bossY;
      scene.dashDir = { x: 1, y: 0 };
      return { hp: scene.bossState!.hp, swingCount: scene.swingCount };
    }
    scene.heroX = 790;
    scene.heroY = 1120;
    scene.dashDir = { x: 1, y: 0 };
    const enemy = scene.enemies[0]!;
    Object.assign(enemy, { x: 700, y: 1120, vx: 0, vy: 0 });
    enemy.container.setPosition(enemy.x, enemy.y);
    return { hp: enemy.hp, swingCount: scene.swingCount };
  }, { mode, target });
}

async function stopAutoCleave(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as BladeWindow).__gk!.playScene.swingCooldown = 5;
  });
}

test.describe('Chrono Blade combat and waves', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('XP bursts queue five separate picks and the shrine offers one more past level 9', async ({ page }) => {
    await startBlade(page);
    const firstBurst = xpForLevel(1) + xpForLevel(2) + xpForLevel(3);
    const secondBurst = Array.from({ length: 7 }, (_, i) => xpForLevel(i + 4)).reduce((sum, xp) => sum + xp, 0);
    await page.evaluate(({ first, second }) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.spawnOrb('xp', scene.heroX, scene.heroY, first);
      scene.spawnOrb('xp', scene.heroX, scene.heroY, second);
    }, { first: firstBurst, second: secondBurst });
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('blessing');
    expect(await readBlade(page)).toMatchObject({ level: 11, pendingBlessingPicks: 4, blessings: {} });

    await page.keyboard.press('1');
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', repeat: true })));
    expect(await readBlade(page)).toMatchObject({ phase: 'blessing', pendingBlessingPicks: 3 });
    for (let remaining = 2; remaining >= 0; remaining--) {
      await page.keyboard.press('1');
      expect(await readBlade(page)).toMatchObject({ phase: 'blessing', pendingBlessingPicks: remaining });
    }
    await page.keyboard.press('1');
    expect(await readBlade(page)).toMatchObject({ phase: 'overworld', pendingBlessingPicks: 0 });

    await page.evaluate(() => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.heroX = 1560;
      scene.heroY = 830;
    });
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('blessing');
    await page.keyboard.press('1');
    await waitSceneClock(page, 220);
    const state = await readBlade(page);
    expect(state).toMatchObject({ phase: 'overworld', pendingBlessingPicks: 0 });
    expect(Object.values(state.blessings).reduce((total, rank) => total + rank, 0)).toBe(6);
  });

  for (const draft of [true, false]) {
    test(`the build rhythm pauses for ${draft ? 'a blessing draft' : 'the pause menu'}`, async ({ page }) => {
      const waveBudget = { timeout: Math.max(45_000, slow(12_000)) };
      test.setTimeout(waveBudget.timeout * 3);
      await startBlade(page, waveBudget);
      expect(await readBlade(page)).toMatchObject({ waveElapsed: 0, waveMarker: false, alive: enemyCount });
      await killPack(page, draft);
      if (!draft) await page.keyboard.press('Escape');
      const spacing = waveBuildSpacing('beginner');
      const frozenAt = await page.evaluate((due) => {
        const scene = (window as BladeWindow).__gk!.playScene;
        scene.awaitingFirstInput = false;
        scene.waveElapsed = due - 0.25;
        scene.waveDueAt = due;
        return scene.waveElapsed;
      }, spacing);
      await waitSceneClock(page, 600, waveBudget);
      expect(await readBlade(page)).toMatchObject({ waveElapsed: frozenAt, waveIndex: 0, alive: 0, kills: enemyCount });
      await page.keyboard.press(draft ? '1' : 'Escape');
      await page.waitForFunction(() => (window as BladeWindow).__gk?.playScene.waveMarker.visible, undefined, waveBudget);
      await expect.poll(async () => (await readBlade(page)).waveIndex, waveBudget).toBe(1);
      expect(await readBlade(page)).toMatchObject({ phase: 'overworld', alive: waveSpawnCount(0, 0), kills: enemyCount });
    });
  }

  test('build keeps its live cap and peak and harvest continue after the gate opens', async ({ page }) => {
    await startBlade(page);
    const state = await page.evaluate(() => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.awaitingFirstInput = false;
      scene.updateWaves(0.8);
      const buildCount = scene.enemies.length;
      scene.run.stats.kills = scene.gateQuota;
      scene.run.gold = 100;
      scene.run.timeLeft = 44;
      scene.waveElapsed = 6.99;
      scene.updateWaves(0.02);
      const peakCount = scene.enemies.length;
      const knights = scene.enemies.slice(buildCount).filter((enemy) => enemy.kind === 'knight').length;
      scene.waveElapsed = 10.99;
      scene.updateWaves(0.02);
      const harvest = { phase: scene.wavePhase, alive: scene.enemies.length, gold: scene.run.gold, time: scene.run.timeLeft };
      scene.updateWaves(0.5);
      return { buildCount, peakCount, knights, harvest, duringHarvest: scene.enemies.length };
    });
    expect(state).toEqual({
      buildCount: MAX_LIVE_ENEMIES, peakCount: MAX_LIVE_ENEMIES + 8, knights: 2,
      harvest: { phase: 'harvest', alive: MAX_LIVE_ENEMIES + 8, gold: 115, time: 45 },
      duringHarvest: MAX_LIVE_ENEMIES + 8,
    });
  });

  for (const blessings of [[], ['thunder-dash'], ['twin-echo'], ['thunder-dash', 'twin-echo']] as const) {
    test(`auto-cleave and dash work with ${blessings.join(' + ') || 'no blessings'}`, async ({ page }) => {
      test.setTimeout(slow(20000));
      await startBlade(page);
      await pickBlessings(page, blessings);
      await page.evaluate(() => {
        const target = (window as BladeWindow).__gk!.playScene.enemies[0]!;
        // Leave enough HP on the same enemy for two dashes, lightning, and echoes.
        target.hp = target.maxHp = 1000;
      });

      const beforeCleave = await aimAtTarget(page, 'auto');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeCleave.hp);
      await stopAutoCleave(page);
      await waitSceneClock(page, 220); // The queued 140 ms echo cannot land during the dash check.

      const beforeDash = await aimAtTarget(page, 'dash');
      await page.keyboard.press('Shift');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeDash.hp);
      expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
      await waitSceneClock(page, 220); // Let the dash movement, last lightning strike, and echo settle.
      await expect.poll(async () => (await readBlade(page)).dashTimer, stepBudget).toBe(0);

      const beforeBlocked = await aimAtTarget(page, 'dash');
      const cooldown = await readBlade(page);
      expect(cooldown.dashCooldown).toBeGreaterThan(0);
      await page.keyboard.press('Shift');
      expect(await readBlade(page)).toMatchObject({
        enemyHp: beforeBlocked.hp, dashTimer: 0, swingCount: cooldown.swingCount,
      });

      await expect.poll(async () => (await readBlade(page)).dashCooldown, stepBudget).toBe(0);
      expect(await readBlade(page)).toMatchObject({
        enemyHp: beforeBlocked.hp, swingCount: cooldown.swingCount,
      });
      const beforeSecondDash = await aimAtTarget(page, 'dash');
      await page.keyboard.press('Shift');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeSecondDash.hp);
      expect((await readBlade(page)).swingCount).toBe(beforeSecondDash.swingCount + 1);
    });
  }

  test('auto-cleave and dash both damage the boss with Thunder Dash and Twin Echo', async ({ page }) => {
    test.setTimeout(slow(16000));
    await startBlade(page);
    await pickBlessings(page, ['thunder-dash', 'twin-echo']);
    await enterBladeBoss(page);

    const beforeCleave = await aimAtTarget(page, 'auto', 'boss');
    await expect.poll(async () => (await readBlade(page)).bossHp, stepBudget).toBeLessThan(beforeCleave.hp);
    await stopAutoCleave(page);
    await waitSceneClock(page, 220);
    const beforeDash = await aimAtTarget(page, 'dash', 'boss');
    await page.keyboard.press('Shift');
    await expect.poll(async () => (await readBlade(page)).bossHp, stepBudget).toBeLessThan(beforeDash.hp);
    expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
  });

  test('pause-menu restart clears a drafted blessing and keeps the existing meta save', async ({ page }) => {
    test.setTimeout(slow(16000));
    const saved: MetaSave = {
      ...defaultMeta(),
      shards: 137, unlockedWeapons: ['sunblade', 'twin-daggers'], equippedWeapon: 'sunblade',
      highestLoop: 2, selectedLoop: 2,
      upgrades: { hourglass: 1, whetstone: 1, vitality: 1, greed: 0, swiftness: 0 },
    };
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: metaKey, value: JSON.stringify(saved),
    });
    await startBlade(page);
    expect((await readBlade(page)).meta).toEqual(saved);

    await killPack(page, true);
    await page.keyboard.press('1');
    await expect.poll(async () => Object.keys((await readBlade(page)).blessings).length, stepBudget).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await readBlade(page)).gameplayPaused, stepBudget).toBe(true);
    await page.keyboard.press('r');

    await expect.poll(async () => (await readBlade(page)).alive, stepBudget).toBe(enemyCount);
    const restarted = await readBlade(page);
    expect(restarted).toMatchObject({ phase: 'overworld', gameplayPaused: false, kills: 0, pendingBlessingPicks: 0, meta: saved });
    expect(restarted.blessings).toEqual({});
    const beforeCleave = await aimAtTarget(page, 'auto');
    await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeCleave.hp);
    expect(await page.evaluate((key) => localStorage.getItem(key), metaKey)).toBe(JSON.stringify(saved));
  });
});

for (const touch of [false, true]) test.describe(`Chrono Blade ${touch ? 'touch' : 'desktop'} draft`, () => {
  test.use({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch });

  test('boss prep freezes the clock and accepts a card on the scrolled playfield', async ({ page }) => {
    await startBlade(page, stepBudget, 'zh-TW');
    await reachBladeGate(page);
    const prep = await page.evaluate(() => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.run.timeLeft = 20;
      const labels = scene.blessingOverlay
        .filter((object): object is Phaser.GameObjects.Text => object.type === 'Text')
        .map((object) => object.text);
      return { labels, cards: scene.blessingOverlay.filter((object) => object.type === 'Zone').length };
    });
    expect(prep.cards).toBe(3);
    expect(prep.labels).toEqual(expect.arrayContaining([
      '魔王戰前準備', touch ? '輕觸卡片選擇戰前準備' : '點擊卡片或按對應的數字鍵', '專注彈反', '疾風步', '時光護盾',
    ]));
    expect(prep.labels.join(' ')).not.toMatch(/[a-z]/i);
    await waitSceneClock(page, 300);
    expect(await page.evaluate(() => (window as BladeWindow).__gk!.playScene.run.timeLeft)).toBe(20);

    const canvas = page.locator('canvas');
    const bounds = (await canvas.boundingBox())!;
    const position = { x: bounds.width * 954 / 1280, y: bounds.height * 400 / 720 };
    if (touch) await canvas.tap({ position });
    else await canvas.click({ position });
    const result = await page.evaluate(() => {
      const scene = (window as BladeWindow).__gk!.playScene;
      const hp = scene.run.hp;
      scene.damageHero(10);
      return {
        phase: scene.run.phase,
        prep: scene.run.bossPrep,
        time: scene.run.timeLeft,
        absorbed: scene.run.hp === hp,
        clockText: scene.game.scene.getScene('Play').children.list
          .filter((object): object is Phaser.GameObjects.Text => object.type === 'Text')
          .some((object) => object.text.startsWith('魔王時間 45 + 剩餘 20 = 65 秒')),
      };
    });
    expect(result).toMatchObject({ phase: 'boss', prep: 'timeShield', absorbed: true, clockText: true });
    expect(result.time).toBeGreaterThan(64);
    expect(result.time).toBeLessThanOrEqual(65);
  });

  test('centers the only eligible card and skips the remaining pick when all blessings are maxed', async ({ page }) => {
    await startBlade(page);
    const deck = await page.evaluate(({ all, rankCap }) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      for (const id of all) scene.run.blessings[id] = rankCap;
      scene.run.blessings.whirlwind = rankCap - 1;
      scene.pendingBlessingPicks = 2;
      scene.openBlessingDraft();
      const texts = scene.blessingOverlay.filter((object) => object.type === 'Text') as Phaser.GameObjects.Text[];
      const cards = scene.blessingOverlay.filter((object) => object.type === 'Zone') as Phaser.GameObjects.Zone[];
      return { labels: texts.map((text) => text.text), cards: cards.map(({ x, y }) => ({ x, y })) };
    }, { all: BLESSING_IDS, rankCap: MAX_BLESSING_RANK });
    const prompt = touch ? 'Tap a card' : 'Click a card or press its number';
    expect(deck.labels).toEqual(expect.arrayContaining([prompt, 'Rank 3', expect.stringContaining('48% range')]));
    expect(deck.labels.filter((label) => /^\[/.test(label))).toEqual(touch ? [] : ['[ 1 ]']);
    expect(deck.cards).toEqual([{ x: 640, y: 400 }]);

    const canvas = page.locator('canvas');
    const bounds = (await canvas.boundingBox())!;
    if (touch) await canvas.tap({ position: { x: bounds.width / 2, y: bounds.height * 400 / 720 } });
    else await page.keyboard.press('1');
    expect(await readBlade(page)).toMatchObject({ phase: 'overworld', pendingBlessingPicks: 0, blessings: { whirlwind: 3 } });
  });
});

test.describe('Chrono Blade restarts after the boss', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  for (const route of ['pause menu', 'defeat results'] as const) {
    test(`a meadow draft returns to combat after restarting from the ${route}`, async ({ page }) => {
      test.setTimeout(resultsBudget.timeout * 3);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await startBlade(page, resultsBudget);
      await enterBladeBoss(page, resultsBudget);

      if (route === 'pause menu') {
        await page.keyboard.press('Escape');
        await expect.poll(async () => (await readBlade(page)).gameplayPaused, stepBudget).toBe(true);
      } else {
        await page.evaluate(() => {
          const scene = (window as BladeWindow).__gk!.playScene;
          scene.damageHero(scene.run.hp);
        });
        await waitForResultsAction(page);
      }
      await page.keyboard.press('r');
      await waitForOverworld(page, resultsBudget);
      expect((await readBlade(page)).alive).toBe(enemyCount);

      // Enter the meadow shrine, then take the first card through the real input handler.
      await page.evaluate(() => {
        const scene = (window as BladeWindow).__gk!.playScene;
        scene.heroX = 1560;
        scene.heroY = 830;
      });
      await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('blessing');
      await page.keyboard.press('1');
      await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('overworld');
      const afterDraft = await readBlade(page);
      expect(afterDraft.bossHp).toBe(0);
      expect(Object.keys(afterDraft.blessings)).toHaveLength(1);

      await page.evaluate(() => {
        const enemy = (window as BladeWindow).__gk!.playScene.enemies[0]!;
        enemy.hp = enemy.maxHp = 1000;
      });
      const beforeAuto = await aimAtTarget(page, 'auto');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeAuto.hp);
      await stopAutoCleave(page);
      await waitSceneClock(page, 220);
      const beforeDash = await aimAtTarget(page, 'dash');
      await page.keyboard.press('Shift');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeDash.hp);
      expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
      expect(errors).toEqual([]);
    });
  }

  test('queued level-up drafts in the boss arena return to the boss fight', async ({ page }) => {
    test.setTimeout(slow(12000));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await startBlade(page);
    await enterBladeBoss(page);
    const bossHp = (await readBlade(page)).bossHp;

    // One XP orb crosses both level-2 and level-3 draft milestones.
    await page.evaluate((xp) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.spawnOrb('xp', scene.heroX, scene.heroY, xp);
    }, xpForLevel(1) + xpForLevel(2));
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('blessing');
    expect(await readBlade(page)).toMatchObject({ level: 3, pendingBlessingPicks: 1 });
    await page.keyboard.press('1');
    expect(await readBlade(page)).toMatchObject({ phase: 'blessing', pendingBlessingPicks: 0 });
    await page.keyboard.press('1');
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('boss');
    const afterDraft = await readBlade(page);
    expect(afterDraft.bossHp).toBe(bossHp);
    expect(Object.values(afterDraft.blessings).reduce((total, rank) => total + rank, 0)).toBe(2);
    expect(errors).toEqual([]);
  });
});

test.describe('Chrono Blade custom results', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  for (const { outcome, locale, title, action } of [
    { outcome: 'victory', locale: 'en', title: 'DEMON LORD SLAIN!', action: 'key' },
    { outcome: 'defeat', locale: 'zh-TW', title: '勇者倒下', action: 'button' },
    { outcome: 'timeUp', locale: 'zh-TW', title: '時間耗盡', action: 'key' },
  ] as const) {
    test(`${outcome} waits for the delay and save, then accepts one deliberate restart`, async ({ page }) => {
      test.setTimeout(resultsBudget.timeout * 4);
      await page.addInitScript((lang) => localStorage.setItem('gk:lang', lang), locale);
      await startBlade(page, resultsBudget);
      if (outcome === 'victory') {
        await enterBladeBoss(page, resultsBudget);
        await page.keyboard.down('Shift');
      }
      await page.evaluate((reason) => {
        const browser = window as BladeWindow;
        const play = browser.__gk!.playScene;
        browser.bladeSaves = 0;
        browser.bladeRestarts = 0;
        const start = play.kit.start.bind(play.kit);
        play.kit.start = () => {
          browser.bladeRestarts! += 1;
          start();
        };
        const write = play.kit.save.setJSON.bind(play.kit.save);
        const hold = new Promise<void>((release) => { browser.releaseBladeSave = release; });
        play.kit.save.setJSON = async (key, value) => {
          if (key === 'chronoBlade:meta') await hold;
          await write(key, value);
          if (key === 'chronoBlade:meta') browser.bladeSaves! += 1;
        };
        play.activeSeconds = 65;
        if (reason === 'victory') {
          play.run.timeLeft = 0.01;
          play.damageBoss(100_000, 'dash', true);
        } else if (reason === 'defeat') play.damageHero(play.run.hp * 2);
        else play.finishRun('timeUp');
      }, outcome);
      await page.waitForFunction(() => {
        const gk = (window as BladeWindow).__gk;
        if (!gk?.activeScenes.includes('GKGameOver')) return false;
        const results = gk.playScene.game.scene.getScene('GKGameOver');
        if (!results.children.getByName('cb-results-title')) return false;
        results.time.paused = true;
        return true;
      }, undefined, resultsBudget);
      const state = () => page.evaluate(() => {
        const browser = window as BladeWindow;
        const results = browser.__gk!.playScene.game.scene.getScene('GKGameOver');
        return {
          armed: Boolean(results.children.getByName('cb-results-primary')),
          labels: results.children.list.filter((child) => child.type === 'Text').map((child) => (child as Phaser.GameObjects.Text).text),
          restarts: browser.bladeRestarts, saves: browser.bladeSaves,
        };
      });
      expect(await state()).toMatchObject({ armed: false, restarts: 0, saves: 0 });
      expect((await state()).labels).toEqual(expect.arrayContaining([title, '1:05', locale === 'en' ? 'Beginner' : '新手', locale === 'en' ? 'Best Score' : '最高分']));

      if (outcome === 'victory') {
        await page.keyboard.down('Space');
        await page.keyboard.down('Space');
        await page.keyboard.up('Space');
      }
      await page.keyboard.press('Enter');
      await page.keyboard.press('r');
      await page.locator('canvas').click({ position: { x: 766, y: 522 } });
      expect(await state()).toMatchObject({ armed: false, restarts: 0, saves: 0 });
      await page.evaluate(() => (window as BladeWindow).releaseBladeSave!());
      await expect.poll(async () => (await state()).saves, resultsBudget).toBe(1);
      expect(await state()).toMatchObject({ armed: false, restarts: 0 });
      if (outcome === 'victory') {
        const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as MetaSave, metaKey);
        expect(save).toMatchObject({ ddaSteps: { beginner: 1 }, clearedTiers: ['beginner'] });
        const balance = save.shards;
        expect(balance).toBeGreaterThanOrEqual(40);
        expect(balance).toBeLessThan(120);
        await expect.poll(async () => (await state()).labels, resultsBudget)
          .toContain(`Next: Storm Daggers — ${120 - balance} shards to go`);
      }

      await page.evaluate(() => {
        const gk = (window as BladeWindow).__gk!;
        gk.playScene.game.scene.getScene('GKGameOver').time.paused = false;
      });
      await waitForResultsAction(page);
      await page.keyboard.press('Shift');
      await page.keyboard.press('Enter');
      await page.locator('canvas').click({ position: { x: 1100, y: 575 } });
      expect(await state()).toMatchObject({ armed: true, restarts: 0, saves: 1 });
      if (action === 'button') await page.locator('canvas').click({ position: { x: 766, y: 522 } });
      else await page.keyboard.press('r');
      await waitForOverworld(page, resultsBudget);
      await page.keyboard.press('r');
      expect(await page.evaluate(() => (window as BladeWindow).bladeRestarts)).toBe(1);
      expect((await readBlade(page)).meta.selectedLoop).toBe(outcome === 'victory' ? 2 : 1);
    });
  }
});

const lossScreens = [
  {
    name: 'boss-defeat-40', bossHp: 40, timeUp: false,
    en: ['HERO FALLEN', 'Boss HP left: 40%'], zh: ['勇者倒下', '魔王剩餘血量 40%'],
  },
  {
    name: 'boss-defeat-7', bossHp: 7, timeUp: false,
    en: ['HERO FALLEN', 'Boss HP left: 7%', 'So close! One more push!'],
    zh: ['勇者倒下', '魔王剩餘血量 7%', '差一點！再撐一下就贏了！'],
  },
  {
    name: 'boss-time-up-7', bossHp: 7, timeUp: true,
    en: ['TIME EXPIRED', 'Boss HP left: 7%', 'So close! A few seconds short!'],
    zh: ['時間耗盡', '魔王剩餘血量 7%', '差一點！只差幾秒就贏了！'],
  },
  {
    name: 'overworld-defeat', bossHp: null, timeUp: false,
    en: ['HERO FALLEN', '9 kills to the Demon Gate'], zh: ['勇者倒下', '距離魔王門還差 9 隻'],
  },
] as const;

for (const touch of [false, true]) test.describe(`Chrono Blade ${touch ? 'mobile' : 'desktop'} loss results`, () => {
  const viewport = touch ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  test.use({ viewport, hasTouch: touch, isMobile: touch });

  for (const lang of ['en', 'zh-TW'] as const) for (const screen of lossScreens) {
    test(`${lang} ${screen.name} shows localized skill and progress`, async ({ page }, testInfo) => {
      test.setTimeout(resultsBudget.timeout * 4);
      await startBlade(page, resultsBudget, lang);
      if (screen.bossHp !== null) await enterBladeBoss(page, resultsBudget);
      await page.evaluate(({ bossHp, timeUp }) => {
        const play = (window as BladeWindow).__gk!.playScene;
        if (bossHp === null) play.run.stats.kills = play.gateQuota - 9;
        else play.bossState!.hp = Math.round(play.bossState!.maxHp * bossHp / 100);
        play.activeSeconds = 30;
        Object.assign(play.run.stats, { parries: 5, blocks: 3, chronoBreaks: 2, parryableHitsTaken: 2, armorBreaks: 2, lastDamageAt: 7 });
        if (timeUp) {
          play.run.timeLeft = 0;
          play.finishRun('timeUp');
        } else play.damageHero(play.run.hp * 2);
      }, { bossHp: screen.bossHp, timeUp: screen.timeUp });
      await waitForResultsAction(page);

      const results = await page.evaluate(() => {
        const scene = (window as BladeWindow).__gk!.playScene.game.scene.getScene('GKGameOver');
        const primary = scene.children.getByName('cb-results-primary') as Phaser.GameObjects.Container;
        const lines = scene.children.list
          .filter((object): object is Phaser.GameObjects.Text => object.type === 'Text')
          .map((object) => {
            const { left, right, top, bottom } = object.getBounds();
            return { name: object.name, text: object.text, color: object.style.color, left, right, top, bottom };
          });
        const buttonLabels = primary.list
          .filter((object): object is Phaser.GameObjects.Text => object.type === 'Text')
          .map((text) => text.text);
        return { lines, buttonLabels, width: scene.scale.width, buttonTop: primary.y - 27 };
      });
      const [title, progress, nearMiss] = lang === 'en' ? screen.en : screen.zh;
      const lines = Object.fromEntries(results.lines.filter((line) => line.name).map((line) => [line.name, line]));
      expect(lines['cb-results-title']?.text).toBe(title);
      expect(lines['cb-results-tier']?.text).toBe(lang === 'en' ? 'Beginner' : '新手');
      expect(lines['cb-results-title']!.bottom).toBeLessThan(lines['cb-results-tier']!.top);
      expect(lines['cb-results-tier']!.bottom).toBeLessThan(Math.min(...results.lines.filter((line) => !line.name).map((line) => line.top)));
      expect(lines['cb-results-progress']?.text).toBe(progress);
      expect(lines['cb-results-near-miss']?.text).toBe(nearMiss);
      if (nearMiss) expect(lines['cb-results-near-miss']?.color).toBe('#ffd95a');
      expect(lines['cb-results-skill']?.text).toBe(lang === 'en'
        ? 'Armor breaks 2 · No-hit 23s' : '破甲 2 · 最長無傷 23 秒');
      expect(lines['cb-results-parry']?.text).toBe(lang === 'en'
        ? 'Parries 5 · Blocks 3 · Chrono breaks 2 · Perfect 50%' : '彈反 5 · 格擋 3 · 時光破綻 2 · 完美率 50%');
      expect(lines['cb-results-next-unlock']?.text).toBeTruthy();
      const details = results.lines.filter((line) => ['cb-results-parry', 'cb-results-skill', 'cb-results-progress', 'cb-results-near-miss',
        'cb-results-next-unlock'].includes(line.name)).sort((a, b) => a.top - b.top);
      const rowBottom = Math.max(...results.lines.filter((line) => !line.name).map((line) => line.bottom));
      expect(details[0]!.top).toBeGreaterThan(rowBottom);
      details.forEach((line, i) => {
        expect(line.left).toBeGreaterThan(results.width / 2 - 280);
        expect(line.right).toBeLessThan(results.width / 2 + 280);
        expect(line.bottom).toBeLessThan(details[i + 1]?.top ?? results.buttonTop);
      });
      if (lang === 'zh-TW') expect([...results.lines.map((line) => line.text), ...results.buttonLabels].join(' ')).not.toMatch(/[a-z]/i);
      const screenshot = `${screen.name}-${lang}-${viewport.width}x${viewport.height}.png`;
      await testInfo.attach(screenshot, { body: await page.screenshot(), contentType: 'image/png' });
    });
  }
});

test.describe('portrait phones', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a rotate prompt covers the game in portrait, pauses a live run, and goes away in landscape', async ({ page }) => {
    const prompt = page.locator('#cb-rotate');
    await page.addInitScript(() => localStorage.setItem('gk:lang', 'zh-TW'));
    await page.goto('/chrono-blade/');
    await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKTitle'), undefined, stepBudget);
    await expect(prompt).toBeVisible(stepBudget);
    await expect(prompt).toHaveText('請將手機轉為橫向遊玩');

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(prompt).toBeHidden(stepBudget);
    const canvas = page.locator('canvas');
    const bounds = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: bounds.width / 2, y: bounds.height * 353 / 720 } });
    await waitForOverworld(page);
    await page.keyboard.down('KeyS');
    await expect.poll(async () => (await readBlade(page)).gameplayPaused, stepBudget).toBe(false);
    await page.keyboard.up('KeyS');

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(prompt).toBeVisible(stepBudget);
    await expect.poll(async () => (await readBlade(page)).gameplayPaused, stepBudget).toBe(true);
    const timeLeft = await page.evaluate(() => (window as BladeWindow).__gk!.playScene.run.timeLeft);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as BladeWindow).__gk!.playScene.run.timeLeft)).toBe(timeLeft);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(prompt).toBeHidden(stepBudget);
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 720, height: 1280 } });

  test('never shows the rotate prompt, even in a tall window', async ({ page }) => {
    await page.goto('/chrono-blade/?lang=en');
    await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKTitle'), undefined, stepBudget);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.setViewportSize({ width: 720, height: 1280 });
    await expect(page.locator('#cb-rotate')).toBeHidden();
  });
});
