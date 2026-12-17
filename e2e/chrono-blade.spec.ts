import { expect, test, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import { BLESSING_IDS, xpForLevel, type BlessingId, type BossState, type MetaSave, type RunState } from '../games/chrono-blade/src/sim.ts';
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
  respawnTimer: number;
  chillTimer: number;
  telegraphTimer: number;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  hpFill: Phaser.GameObjects.Rectangle;
}

interface BladeScene {
  ready: boolean;
  run: RunState;
  meta: MetaSave;
  enemies: Enemy[];
  gateQuota: number;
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
  killEnemy(enemy: Enemy, isDash: boolean): void;
  damageHero(damage: number): void;
  spawnOrb(kind: 'gold' | 'xp', x: number, y: number, value: number): void;
  openBlessingDraft(): void;
}

type BladeWindow = Window & {
  __gk?: { activeScenes: string[]; gameplayPaused: boolean; playScene: BladeScene };
  bladeTimerElapsed?: boolean;
};

const enemyCount = 17;
const metaKey = 'gk:chrono-blade:v1:chronoBlade:meta';
const stepBudget = { timeout: slow(5000) };
const respawnBudget = { timeout: slow(15000) };

function waitForOverworld(page: Page, budget = stepBudget) {
  return page.waitForFunction(() => {
    const gk = (window as BladeWindow).__gk;
    return gk?.activeScenes.includes('Play') && gk.playScene.ready && gk.playScene.run.phase === 'overworld';
  }, undefined, budget);
}

async function startBlade(page: Page, budget = stepBudget): Promise<void> {
  await page.goto('/chrono-blade/?lang=en');
  await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKTitle'), undefined, budget);
  await page.locator('canvas').click({ position: { x: 640, y: 353 } });
  await waitForOverworld(page, budget);
}

async function enterBladeBoss(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = (window as BladeWindow).__gk!.playScene;
    scene.run.stats.firstSpawnKills = scene.gateQuota;
    scene.heroX = 1000;
    scene.heroY = 210;
  });
  await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('boss');
}

function readBlade(page: Page) {
  return page.evaluate(() => {
    const { playScene: scene, gameplayPaused } = (window as BladeWindow).__gk!;
    return {
      phase: scene.run.phase,
      level: scene.run.level,
      kills: scene.run.stats.kills,
      blessings: scene.run.blessings,
      alive: scene.enemies.filter((enemy) => enemy.alive).length,
      enemyHp: scene.enemies[0]!.hp,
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
async function waitSceneClock(page: Page, millis: number): Promise<void> {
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
  }, { started, millis }, { timeout: slow(millis + 4000) });
}

async function waitPastOldRespawnDeadline(page: Page): Promise<void> {
  const previousScale = await page.evaluate(() => {
    const browser = window as BladeWindow;
    const clock = browser.__gk!.playScene.time;
    const scale = clock.timeScale;
    browser.bladeTimerElapsed = false;
    clock.timeScale = 8;
    // A legacy 8 s delayedCall must fire before this event, regardless of frame rate.
    clock.delayedCall(8100, () => { browser.bladeTimerElapsed = true; });
    return scale;
  });
  try {
    await page.waitForFunction(() => (window as BladeWindow).bladeTimerElapsed, undefined, respawnBudget);
  } finally {
    await page.evaluate((scale) => { (window as BladeWindow).__gk!.playScene.time.timeScale = scale; }, previousScale);
  }
}

async function expectFrozenThenShortenRespawns(page: Page): Promise<void> {
  const state = await page.evaluate(() => {
    const enemies = (window as BladeWindow).__gk!.playScene.enemies;
    return { alive: enemies.filter((enemy) => enemy.alive).length, timers: enemies.map((enemy) => enemy.respawnTimer) };
  });
  expect(state.alive).toBe(0);
  expect(state.timers).toHaveLength(enemyCount);
  for (const timer of state.timers) {
    // Allow some active frames before pausing and between resuming and reading the clock.
    expect(timer).toBeGreaterThanOrEqual(7);
    expect(timer).toBeLessThanOrEqual(8);
  }
  await page.evaluate(() => {
    for (const enemy of (window as BladeWindow).__gk!.playScene.enemies) enemy.respawnTimer = 0.3;
  });
}

async function killPack(page: Page, openDraft: boolean) {
  return page.evaluate((draft) => {
    const scene = (window as BladeWindow).__gk!.playScene;
    // Keep the hero away from the pack and its drops so the returning monsters stay untouched.
    scene.heroX = 1000;
    scene.heroY = 1120;
    const corpses = scene.enemies.map((enemy) => {
      Object.assign(enemy, { hp: 0, vx: 420, vy: 60, chillTimer: 1.6, telegraphTimer: 0.3 });
      enemy.hpFill.width = 0;
      enemy.sprite.setTintFill(0xffffff);
      scene.killEnemy(enemy, false);
      return { x: enemy.x, y: enemy.y };
    });
    if (draft) scene.openBlessingDraft();
    return corpses;
  }, openDraft);
}

async function expectRevived(page: Page, corpses: { x: number; y: number }[]): Promise<void> {
  await expect.poll(async () => (await readBlade(page)).alive, respawnBudget).toBe(enemyCount);
  const revived = await page.evaluate(() => (window as BladeWindow).__gk!.playScene.enemies.map((enemy) => ({
    x: enemy.x, y: enemy.y,
    alive: enemy.alive, fullHp: enemy.hp === enemy.maxHp, healthBar: enemy.hpFill.width,
    visible: enemy.container.visible, tinted: enemy.sprite.isTinted,
    vx: enemy.vx, vy: enemy.vy, chill: enemy.chillTimer, telegraph: enemy.telegraphTimer,
  })));
  expect(revived).toEqual(corpses.map((position) => ({
    ...position, alive: true, fullHp: true, healthBar: 42, visible: true, tinted: false,
    vx: 0, vy: 0, chill: 0, telegraph: 0,
  })));
}

async function pickBlessings(page: Page, ids: readonly BlessingId[]): Promise<void> {
  for (const id of ids) {
    await page.evaluate(({ id, all }) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      const pool = all.filter((option) => !scene.run.blessings[option]);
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
        scene.openBlessingDraft();
      } finally {
        Math.random = random;
      }
    }, { id, all: BLESSING_IDS });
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

test.describe('Chrono Blade combat and respawns', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test.describe('respawn timing', () => {
    test.describe.configure({ retries: 0 });

    test('all monsters revive after the blessing draft outlasts the old timer', async ({ page }) => {
      test.setTimeout(slow(60000));
      await startBlade(page, respawnBudget);
      const corpses = await killPack(page, true);
      expect(corpses).toHaveLength(enemyCount);
      expect(await readBlade(page)).toMatchObject({ phase: 'blessing', alive: 0, kills: enemyCount });

      await waitPastOldRespawnDeadline(page);
      expect(await readBlade(page)).toMatchObject({ phase: 'blessing', alive: 0 });
      await page.keyboard.press('1');
      await expect.poll(async () => (await readBlade(page)).phase, respawnBudget).toBe('overworld');
      await expectFrozenThenShortenRespawns(page);
      await expectRevived(page, corpses);
    });

    test('all monsters stay dead through a long pause and revive after resuming', async ({ page }) => {
      test.setTimeout(slow(60000));
      await startBlade(page, respawnBudget);
      const corpses = await killPack(page, false);
      expect(corpses).toHaveLength(enemyCount);
      await page.keyboard.press('Escape');
      await expect.poll(async () => (await readBlade(page)).gameplayPaused, respawnBudget).toBe(true);

      await waitPastOldRespawnDeadline(page);
      expect(await readBlade(page)).toMatchObject({ gameplayPaused: true, alive: 0 });
      await page.keyboard.press('Escape');
      await expect.poll(async () => (await readBlade(page)).gameplayPaused, respawnBudget).toBe(false);
      await expectFrozenThenShortenRespawns(page);
      await expectRevived(page, corpses);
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
      await page.keyboard.press('Space');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeDash.hp);
      expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
      await waitSceneClock(page, 220); // Let the dash movement, last lightning strike, and echo settle.
      await expect.poll(async () => (await readBlade(page)).dashTimer, stepBudget).toBe(0);

      const beforeBlocked = await aimAtTarget(page, 'dash');
      const cooldown = await readBlade(page);
      expect(cooldown.dashCooldown).toBeGreaterThan(0);
      await page.keyboard.press('Space');
      expect(await readBlade(page)).toMatchObject({
        enemyHp: beforeBlocked.hp, dashTimer: 0, swingCount: cooldown.swingCount,
      });

      await expect.poll(async () => (await readBlade(page)).dashCooldown, stepBudget).toBe(0);
      expect(await readBlade(page)).toMatchObject({
        enemyHp: beforeBlocked.hp, swingCount: cooldown.swingCount,
      });
      const beforeSecondDash = await aimAtTarget(page, 'dash');
      await page.keyboard.press('Space');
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
    await page.keyboard.press('Space');
    await expect.poll(async () => (await readBlade(page)).bossHp, stepBudget).toBeLessThan(beforeDash.hp);
    expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
  });

  test('pause-menu restart clears a drafted blessing and keeps the existing meta save', async ({ page }) => {
    test.setTimeout(slow(16000));
    const saved: MetaSave = {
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
    expect(restarted).toMatchObject({ phase: 'overworld', gameplayPaused: false, kills: 0, meta: saved });
    expect(restarted.blessings).toEqual({});
    const beforeCleave = await aimAtTarget(page, 'auto');
    await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeCleave.hp);
    expect(await page.evaluate((key) => localStorage.getItem(key), metaKey)).toBe(JSON.stringify(saved));
  });
});

test.describe('Chrono Blade restarts after the boss', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  for (const route of ['pause menu', 'defeat results'] as const) {
    test(`a meadow draft returns to combat after restarting from the ${route}`, async ({ page }) => {
      test.setTimeout(slow(16000));
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await startBlade(page);
      await enterBladeBoss(page);

      if (route === 'pause menu') {
        await page.keyboard.press('Escape');
        await expect.poll(async () => (await readBlade(page)).gameplayPaused, stepBudget).toBe(true);
      } else {
        await page.evaluate(() => {
          const scene = (window as BladeWindow).__gk!.playScene;
          scene.damageHero(scene.run.hp);
        });
        await page.waitForFunction(() => (window as BladeWindow).__gk?.activeScenes.includes('GKGameOver'), undefined, stepBudget);
      }
      await page.keyboard.press('r');
      await waitForOverworld(page);
      expect((await readBlade(page)).alive).toBe(enemyCount);

      // Enter the meadow shrine, then take the first card through the real input handler.
      await page.evaluate(() => {
        const scene = (window as BladeWindow).__gk!.playScene;
        scene.heroX = 1580;
        scene.heroY = 690;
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
      await page.keyboard.press('Space');
      await expect.poll(async () => (await readBlade(page)).enemyHp, stepBudget).toBeLessThan(beforeDash.hp);
      expect((await readBlade(page)).swingCount).toBe(beforeDash.swingCount + 1);
      expect(errors).toEqual([]);
    });
  }

  test('a level-up draft in the boss arena returns to the boss fight', async ({ page }) => {
    test.setTimeout(slow(12000));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await startBlade(page);
    await enterBladeBoss(page);
    const bossHp = (await readBlade(page)).bossHp;

    // Collect an orb through updateOrbs so the ordinary level-3 draft opens in the arena.
    await page.evaluate((xp) => {
      const scene = (window as BladeWindow).__gk!.playScene;
      scene.spawnOrb('xp', scene.heroX, scene.heroY, xp);
    }, xpForLevel(1) + xpForLevel(2));
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('blessing');
    expect((await readBlade(page)).level).toBe(3);
    await page.keyboard.press('1');
    await expect.poll(async () => (await readBlade(page)).phase, stepBudget).toBe('boss');
    const afterDraft = await readBlade(page);
    expect(afterDraft.bossHp).toBe(bossHp);
    expect(Object.keys(afterDraft.blessings)).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});
