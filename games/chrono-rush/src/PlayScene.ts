import { buyStallItem, claimMonsterSeconds, STALL_ITEMS, timeCrystalBonus, type StallItem } from './economy.ts';
import { playLayout } from './layout.ts';
import { createStall } from './stall.ts';
import Phaser from 'phaser';
import { addButton, ensureTextures, getKit, type Fx, type GameInput, type Kit } from '@gf/game-kit';
import { ensureBiomeTile, ensureExtraArt } from './art.ts';
import { addRpgButton, drawRpgPanel } from './rpgUi.ts';
import { BALANCE, diagnoseDefeat, FEATURES, medalForTimeLeft } from './balance.ts';
import { createBossEvoRig, formatBossName, getBossEvo, type BossEvoRig, type BossEvoSpec } from './bossEvo.ts';
import { formatChapterTitle, getBossRushStage, getChapterForLoop, resolveObstacleCollision, type ChapterStageInfo, type MapPoiDef, type VillagePlacement } from './chapters.ts';
import { playDefeatJingle, playGoddessReviveChime, playVictoryFanfare } from './fanfare.ts';
import {
  getArmorSpec,
  getWeaponSpec,
} from './gear.ts';
import {
  activeHeroCharacter,
  BOSS_RUSH_UNLOCK_LOOP,
  computeCrystalReward,
  computeScore,
  defaultMeta,
  HARD_MODE_LOOP,
  resolveHeroAppearance,
  sanitizeMeta,
  unlockArmorSkin,
  unlockWeaponSkin,
  type MetaSave,
  type RunSummary,
} from './meta.ts';
import { ensureHeroAppearance, ensurePixelArt, mobTextureKey, type OverworldMobId } from './pixelArt.ts';
import { isTouchMobileViewport } from './mobile.ts';
import {
  applyPrinceKillGrowth,
  bossComboMultiplier,
  bossFireballDamage,
  canEasilyBeatBoss,
  createHeroStats,
  grantXp,
  makeBossRushEnemy,
  makeEnemy,
  prepareBossRushHero,
  needsSharpening,
  resolveBossDashHit,
  resolveBumpClash,
  REVIVE_BONUS_SEC,
  RUN_DURATION_SEC,
  totalAtk,
  totalDef,
  type EnemySpec,
  type HeroStats,
} from './systems.ts';

const WORLD_W = 1860;
const WORLD_H = 960;
const ARENA_GROUND_Y = 560;
/** The wall continues above the 720 px stage because portrait shows more of it. */
const ARENA_WALL_TOP = -420;
const ARENA_BOSS_X = 1040;
const ARENA_BOSS_Y = ARENA_GROUND_Y - 42;

const CASTLE_POS = { x: 1690, y: 480 };

interface EnemyEntity {
  spec: EnemySpec;
  timeClaimed: boolean;
  hp: number;
  maxHp: number;
  homeX: number;
  homeY: number;
  sprite: Phaser.GameObjects.Image;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  timeIcon: Phaser.GameObjects.Image;
  alive: boolean;
  respawnTimer: number;
  wanderPhase: number;
  bumpCooldown: number;
}

interface BossFireball {
  obj: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  vx: number;
}

interface PoiEntity {
  def: MapPoiDef;
  used: boolean;
  ring: Phaser.GameObjects.Arc;
  icon: Phaser.GameObjects.GameObject;
  label: Phaser.GameObjects.Text;
}

export const LAST_RUN_KEY = 'chronoRush:lastRun';
export const META_SAVE_KEY = 'meta';
export const RUN_MODE_KEY = 'chronoRush:runMode';

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private fx!: Fx;
  private inputCtrl!: GameInput;
  private pendingMetaWrite = Promise.resolve();
  private meta: MetaSave = defaultMeta();
  private hero!: HeroStats;
  private heroFrames: [string, string] = ['px-hero-0', 'px-hero-1'];
  private heroSprite!: Phaser.GameObjects.Image;
  private heroShadow!: Phaser.GameObjects.Ellipse;
  private heroHpBg!: Phaser.GameObjects.Rectangle;
  private heroHpFill!: Phaser.GameObjects.Rectangle;
  private heroReadyBang!: Phaser.GameObjects.Text;
  private bossReadyAlerted = false;

  private enemies: EnemyEntity[] = [];
  private pois: PoiEntity[] = [];
  private stage!: ChapterStageInfo;
  private bossSpec!: EnemySpec;
  private bossHp = 1;
  private bossMaxHp = 1;
  private bossPatternFlip = false;

  // Mode: overworld vs horizontal side-view Boss Arena
  private mode: 'overworld' | 'boss' = 'overworld';
  private castleReentryCooldown = 0;
  private arenaHero!: Phaser.GameObjects.Image;
  private arenaHeroShadow!: Phaser.GameObjects.Ellipse;
  private arenaHeroVx = 0;
  private arenaHeroVy = 0;
  private arenaJumpsUsed = 0;
  private arenaTouchUpLatched = false;
  private arenaKnockbackTimer = 0;
  private arenaBoss!: Phaser.GameObjects.Image;
  private arenaBossEvo!: BossEvoSpec;
  private arenaBossEvoRig: BossEvoRig | null = null;
  private arenaBossVolleyCount = 0;
  private arenaBossHpFill!: Phaser.GameObjects.Rectangle;
  private arenaBossHpText!: Phaser.GameObjects.Text;
  private arenaBossAttackTimer = 1.6;
  private arenaBossCharging = 0;
  private arenaBossHitCooldown = 0;
  private arenaBossAnimClock = 0;
  private arenaCombo = 0;
  private arenaComboText?: Phaser.GameObjects.Text;
  private arenaTelegraphLine?: Phaser.GameObjects.Rectangle;
  private arenaTelegraphWarn?: Phaser.GameObjects.Text;
  private arenaPendingOffsetY = 0;
  private fireballs: BossFireball[] = [];

  private timeLeft: number = RUN_DURATION_SEC;
  private awaitingFirstInput = false;
  private dashGhostTimer = 0;
  private muteIcon?: Phaser.GameObjects.Image;
  private realmBarTrack?: Phaser.GameObjects.Container;
  private realmHeroDot?: Phaser.GameObjects.Arc;
  private kills = 0;
  private animClock = 0;
  private dashTimeLeft = 0;
  private dashCooldownLeft = 0;
  private dashDir = { x: 1, y: 0 };
  private dashHitEnemies = new Set<EnemyEntity>();
  private visualControlsOverlay?: Phaser.GameObjects.Container;
  private invulnLeft = 0;
  private villageReentryCooldown = 0;
  private heroPrevX = 0;
  private heroPrevY = 0;
  private stall?: ReturnType<typeof createStall>;
  private stallNotice?: { message: string; until: number };
  private tracker?: Phaser.GameObjects.Text[];
  private trackerStep = 0;
  private activeVillage: VillagePlacement | null = null;
  private pausedByUser = false;
  private pauseOverlay: Phaser.GameObjects.GameObject[] = [];
  private defeatCutsceneObjects: Phaser.GameObjects.GameObject[] = [];
  private skinsUnlockedThisRun: string[] = [];
  private goddessRevivedThisRun = false;
  private isBossRush = false;
  private bossRushWave = 1;
  private bossRushSlain = 0;
  private bossRushTransitioning = false;
  private runEnded = false;
  private ready = false;
  private lastMusicState = '';

  // HUD elements (scrollFactor 0)
  private timerText!: Phaser.GameObjects.Text;
  private timerBadge!: Phaser.GameObjects.Rectangle;
  private lvText!: Phaser.GameObjects.Text;
  private statText!: Phaser.GameObjects.Text;
  private stageHudText!: Phaser.GameObjects.Text;
  private hpBarFill!: Phaser.GameObjects.Rectangle;
  private hpBarText!: Phaser.GameObjects.Text;
  private xpBarFill!: Phaser.GameObjects.Rectangle;
  private bossArrowText!: Phaser.GameObjects.Text;
  private dashBarFill!: Phaser.GameObjects.Rectangle;
  private pausedBanner!: Phaser.GameObjects.Text;
  private controlsHintText!: Phaser.GameObjects.Text;
  private isMobile = false;
  private hudObjects: Phaser.GameObjects.GameObject[] = [];
  private jumpButton?: Phaser.GameObjects.Container;
  private arenaLayer?: Phaser.GameObjects.Container;
  private arenaBackdrop?: Phaser.GameObjects.Rectangle;
  private arenaStatus?: Phaser.GameObjects.Container;

  private get layout() {
    return playLayout(this.scale.width, this.scale.height, this.isMobile);
  }

  private followFrame(object: Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Container | Phaser.GameObjects.Rectangle,
    position: (width: number, height: number) => [number, number], stretch = false): void {
    const reflow = () => {
      object.setPosition(...position(this.scale.width, this.scale.height));
      if (stretch && object instanceof Phaser.GameObjects.Rectangle) object.width = this.scale.width;
    };
    reflow();
    this.scale.on('resize', reflow);
    object.once('destroy', () => this.scale.off('resize', reflow));
  }

  private reflowArena(): void {
    const { arenaY, arenaScale } = this.layout;
    this.arenaLayer?.setPosition(0, arenaY).setScale(arenaScale);
    this.arenaBackdrop?.setDisplaySize(this.scale.width, this.scale.height);
    this.arenaStatus?.setPosition(this.scale.width / 2, this.layout.portrait ? 306 : 122);
    this.arenaBossHpText?.setFontSize(this.isMobile ? 25 : 21);
  }

  private creditsActive = false;
  private armorHintUntil = 0;
  private episodeCard?: Phaser.GameObjects.Container;
  private hudWidth = 0;
  private hudHeight = 0;

  private reflowPlay = (): void => {
    if (!this.ready || (this.hudWidth === this.scale.width && this.hudHeight === this.scale.height)) return;
    this.inputCtrl.resetPointer();
    this.reflowArena();
    this.setupCamera();
    this.dismissVisualControlsGuide();
    const paused = this.pausedByUser;
    if (paused) this.clearPauseMenu();
    this.rebuildHud();
    this.stall?.reflow();
    if (paused) this.openPauseMenu(false);
    this.updateHud();
  };

  private rebuildHud(): void {
    this.hudWidth = this.scale.width;
    this.hudHeight = this.scale.height;
    this.hudObjects.forEach((object) => object.destroy());
    this.tracker = undefined;
    const before = new Set(this.children.list);
    this.buildHud();
    this.hudObjects = this.children.list.filter((object) => !before.has(object));
    if (this.creditsActive) this.hideHud();
  }

  constructor() {
    super('Play');
  }

  create(): void {
    this.kit = getKit(this);
    this.isMobile = isTouchMobileViewport();
    this.hudObjects = [];
    this.creditsActive = false;
    this.armorHintUntil = 0;
    this.episodeCard = undefined;
    this.arenaLayer = undefined;
    this.arenaBackdrop = undefined;
    this.arenaStatus = undefined;
    this.scale.on('resize', this.reflowPlay);
    this.events.once('shutdown', () => this.scale.off('resize', this.reflowPlay));
    // Enable multi-touch (up to 3 simultaneous fingers) so left-thumb joystick + right-thumb DASH work together!
    if (this.input.manager.pointersTotal < 3) {
      this.input.addPointer(3 - this.input.manager.pointersTotal);
    }
    ensureTextures(this, this.kit.theme);
    ensurePixelArt(this);
    ensureExtraArt(this);
    this.fx = this.kit.fx(this);
    this.inputCtrl = this.kit.input(this, {
      joystick: true,
      joystickRadius: 68,
      joystickRegion: (pointer) => !pointer.wasTouch || (
        !this.pausedByUser && !this.runEnded && pointer.x < this.scale.width * 0.45 && pointer.y > this.scale.height - 250
      ),
    });

    this.enemies = [];
    this.pois = [];
    this.pauseOverlay = [];
    this.pausedByUser = false;
    this.fireballs = [];
    this.skinsUnlockedThisRun = [];
    this.goddessRevivedThisRun = false;
    this.isBossRush = this.game.registry.get(RUN_MODE_KEY) === 'bossRush';
    this.bossRushWave = 1;
    this.bossRushSlain = 0;
    this.bossRushTransitioning = false;
    this.activeVillage = null;
    this.stall = undefined;
    this.stallNotice = undefined;
    this.tracker = undefined;
    this.trackerStep = 0;
    this.mode = 'overworld';
    this.castleReentryCooldown = 0;
    this.runEnded = false;
    this.ready = false;
    this.timeLeft = RUN_DURATION_SEC;
    this.awaitingFirstInput = false;
    this.dashGhostTimer = 0;
    this.kills = 0;
    this.animClock = 0;
    this.dashTimeLeft = 0;
    this.dashCooldownLeft = 0;
    this.dashHitEnemies.clear();
    this.visualControlsOverlay = undefined;
    this.invulnLeft = 0;
    this.villageReentryCooldown = 0;
    this.lastMusicState = '';
    this.bossReadyAlerted = false;

    let alive = true;
    if (__GK_TEST_HOOKS__) {
      const browser = window as Window & {
        chronoRun?: () => object;
        chronoArrange?: (screen: string) => void;
        chronoUiBounds?: () => { name: string; left: number; right: number; top: number; bottom: number }[];
      };
      browser.chronoRun = () => ({
        ready: this.ready,
        stage: this.meta.loop,
        mode: this.mode,
        time: this.timeLeft,
        hp: this.hero?.hp,
        weapon: this.hero?.weaponPolishLv,
        armor: this.hero?.armorPolishLv,
        village: this.activeVillage?.id,
        kills: this.kills,
        bossHp: this.bossHp,
        ended: this.runEnded,
        credits: this.children.list.some((child) => child.name === 'credits-roll'),
        paused: this.pausedByUser,
        hero: this.mode === 'boss' ? { x: this.arenaHero?.x, y: this.arenaHero?.y } : { x: this.heroSprite?.x, y: this.heroSprite?.y },
        enemies: this.mode === 'overworld' ? this.enemies.map((enemy, index) => ({
          x: enemy.sprite.x, y: enemy.sprite.y,
          spawnX: this.stage.chapter.enemySpawns[index].x, spent: enemy.timeClaimed,
        })) : [],
      });
      if (new URLSearchParams(window.location.search).has('layout-test')) {
        browser.chronoUiBounds = () => {
          const objects = [...this.hudObjects, ...this.pauseOverlay, ...(this.stall?.objects ?? [])];
          if (this.arenaStatus) objects.push(this.arenaStatus);
          const collect = (items: Phaser.GameObjects.GameObject[]): ReturnType<NonNullable<typeof browser.chronoUiBounds>> =>
            items.flatMap((object) => {
              if (object instanceof Phaser.GameObjects.Container && object.visible) return collect(object.list);
              if (!(object instanceof Phaser.GameObjects.Text) || !object.visible || !object.text) return [];
              const { left, right, top, bottom } = object.getBounds();
              return [{ name: object.text, left, right, top, bottom }];
            });
          return this.scene.isActive() ? collect(objects) : [];
        };
        browser.chronoArrange = (screen) => {
          if (screen === 'stall') {
            this.closeVillage();
            const village = this.stage.chapter.villages[1];
            this.heroSprite.setPosition(village.x, village.y + 45);
            this.awaitingFirstInput = false;
            this.openVillage(village);
          } else if (screen === 'boss') {
            this.enterBossArena();
            this.awaitingFirstInput = false;
          } else if (screen === 'win') {
            this.bossHp = 1;
            this.handleArenaBossCollision();
          } else if (screen === 'loss') {
            this.bossHp = Math.round(this.bossMaxHp * 0.43);
            this.endRun('defeated');
          }
        };
      }
      this.events.once('shutdown', () => {
        delete browser.chronoRun;
        delete browser.chronoArrange;
        delete browser.chronoUiBounds;
      });
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!alive || !this.ready || this.runEnded || this.scene.isPaused()) return;
      if (this.pausedByUser) {
        if (e.code === 'Escape' || e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          this.closePauseMenu();
        } else if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R' || e.key === 'ㄐ') {
          e.preventDefault();
          this.restartFromPause();
        }
        return;
      }
      if (this.activeVillage && !e.repeat) {
        const index = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
        if (index) {
          e.preventDefault();
          this.buyAtStall(STALL_ITEMS[Number(index[1]) - 1]);
          return;
        }
      }
      if (e.code === 'Escape' || e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.openPauseMenu();
        return;
      }
      if (this.mode === 'boss' && (e.code === 'KeyW' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'ㄊ')) {
        e.preventDefault();
        this.tryArenaJump();
        return;
      }
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === ' ') {
        e.preventDefault();
        this.tryDash();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    this.events.once('shutdown', () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown, true);
      this.kit.audio.music.stop();
    });

    const finishSetup = (raw: unknown): void => {
      if (!alive) return;
      this.meta = sanitizeMeta(raw);
      this.stage = getChapterForLoop(this.meta.loop);
      this.bossPatternFlip = false;
      this.hero = createHeroStats(this.meta, { ignoreBoosts: this.isBossRush });
      // Consume armed Pre-Run Boosts only in Adventure Mode (and remember them for Results auto-rebuy!)
      if (!this.isBossRush && FEATURES.preRunBoosts) {
        const usedBoosts = [...this.meta.activeBoosts];
        const changed =
          usedBoosts.length > 0 ||
          this.meta.lastRunBoosts.length > 0;
        if (changed) {
          this.meta = { ...this.meta, activeBoosts: [], lastRunBoosts: usedBoosts };
          this.persistMeta();
        }
      }
      this.timeLeft = this.hero.runDurationSec;
      if (this.isBossRush) {
        prepareBossRushHero(this.hero);
        this.stage = getBossRushStage(1);
        this.bossSpec = makeBossRushEnemy(1);
      } else {
        this.bossSpec = makeEnemy('demonLord', this.meta.loop);
      }
      this.bossHp = this.bossSpec.hp;
      this.bossMaxHp = this.bossSpec.hp;
      const { weaponLook, armorLook, shieldLook } = resolveHeroAppearance(this.meta);
      this.heroFrames = ensureHeroAppearance(
        this,
        weaponLook,
        armorLook,
        shieldLook,
        activeHeroCharacter(this.meta),
      );
      this.buildWorld();
      this.spawnHero();
      if (!this.isBossRush) this.spawnEntities();
      this.rebuildHud();
      this.setupCamera();
      this.ready = true;
      this.kit.audio.music.start();
      if (this.isBossRush) {
        this.enterBossArena(false);
      } else {
        this.awaitingFirstInput = true;
        if (this.meta.loop !== 1) this.showEpisodeTitleCard();
      }
      void this.kit.save.getNumber('controlsSeen', 0).then((seen) => {
        if (!alive || seen === 1) return;
        if (!this.isMobile && this.meta.loop === 1) this.showVisualControlsGuide();
        void this.kit.save.setNumber('controlsSeen', 1);
      });
      this.syncMusicIntensity();
      this.updateHud();
    };

    void this.kit.save
      .getJSON<unknown>(META_SAVE_KEY, null)
      .then(finishSetup)
      .catch(() => finishSetup(null));
  }

  private hideHud(): void {
    this.hudObjects.forEach((object) => {
      if ('setVisible' in object) (object as Phaser.GameObjects.Image).setVisible(false);
    });
  }

  private showEpisodeTitleCard(): void {
    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    const title = `${formatChapterTitle(this.kit.t(`chapter.${this.stage.chapter.id}`), this.stage.isTrueMode, this.kit.t('chapter.truePrefix'))} ${this.stage.roman}`;
    const sub = this.stage.isFinale ? this.kit.t('finaleTag') : `${this.kit.t('loopLabel')} ${this.meta.loop}`;
    const bg = this.add.rectangle(width / 2, height / 2 - 40, 620, 126, 0x09050f, 0.85).setStrokeStyle(4, this.stage.chapter.arenaAccent).setScrollFactor(0).setDepth(180);
    const t1 = this.add
      .text(width / 2, height / 2 - 58, title, {
        fontFamily: font,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#09050f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(181);
    const t2 = this.add
      .text(width / 2, height / 2 - 12, sub, {
        fontFamily: font,
        fontSize: this.isMobile ? 23 : 20,
        fontStyle: 'bold',
        color: this.stage.isFinale ? '#fda4af' : '#bae6fd',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(181);
    bg.setPosition(0, -40);
    t1.setPosition(0, -58);
    t2.setPosition(0, -12);
    const card = this.add.container(width / 2, height / 2, [bg, t1, t2]).setScrollFactor(0).setDepth(180);
    this.episodeCard = card;
    this.followFrame(card, (w, h) => [w / 2, h / 2]);
    this.tweens.add({
      targets: card,
      alpha: 0,
      delay: 1200,
      duration: 500,
      onComplete: () => {
        card.destroy();
        this.episodeCard = undefined;
      },
    });
  }

  private buildWorld(): void {
    const ch = this.stage.chapter;
    const grass = ensureBiomeTile(this, ch.id, 0, ch.zoneColors[0]);
    this.add.tileSprite(0, -590, WORLD_W, WORLD_H + 1180, grass).setOrigin(0, 0).setDepth(-1);

    // 4 Chapter Biome Zones rendered with rich 16-bit procedural pixel ground tiles
    const zoneSpecs: ReadonlyArray<{ x: number; w: number; idx: number }> = [
      { x: 0, w: 620, idx: 0 },
      { x: 620, w: 500, idx: 1 },
      { x: 1120, w: 370, idx: 2 },
      { x: 1490, w: WORLD_W - 1490, idx: 3 },
    ];
    for (const z of zoneSpecs) {
      const tileKey = ensureBiomeTile(this, ch.id, z.idx, ch.zoneColors[z.idx]);
      this.add.tileSprite(z.x, 0, z.w, WORLD_H, tileKey).setOrigin(0, 0).setDepth(0);
    }

    const g = this.add.graphics().setDepth(1);
    // Feathered 16-bit pixel-dithered biome transition edges so zone borders look organic
    const borders: ReadonlyArray<[number, number, number]> = [
      [620, ch.zoneColors[0], ch.zoneColors[1]],
      [1120, ch.zoneColors[1], ch.zoneColors[2]],
      [1490, ch.zoneColors[2], ch.zoneColors[3]],
    ];
    for (const [bx, leftCol, rightCol] of borders) {
      for (let by = 0; by < WORLD_H; by += 16) {
        const jitter = ((by / 16) * 7) % 3;
        g.fillStyle(leftCol, 0.85);
        g.fillRect(bx, by, 8 + jitter * 8, 12);
        g.fillStyle(rightCol, 0.85);
        g.fillRect(bx - (8 + ((jitter + 1) % 3) * 8), by + 4, 12, 12);
      }
    }

    // Layered cobblestone chapter road(s) connecting villages -> Boss Castle
    const drawRoad = (pts: readonly [number, number][], w: number, color: number, alpha: number) => {
      g.lineStyle(w, color, alpha);
      g.beginPath();
      pts.forEach(([rx, ry], idx) => {
        if (idx === 0) g.moveTo(rx, ry);
        else g.lineTo(rx, ry);
      });
      g.strokePath();
      for (const [rx, ry] of pts) {
        g.fillStyle(color, alpha);
        g.fillCircle(rx, ry, w / 2);
      }
    };
    drawRoad(ch.roadPoints, 62, 0x09050f, 0.42);
    drawRoad(ch.roadPoints, 54, ch.roadOuter, 0.92);
    drawRoad(ch.roadPoints, 34, ch.roadInner, 0.78);
    if (ch.secondaryRoadPoints) {
      drawRoad(ch.secondaryRoadPoints, 52, 0x09050f, 0.36);
      drawRoad(ch.secondaryRoadPoints, 46, ch.roadOuter, 0.84);
      drawRoad(ch.secondaryRoadPoints, 28, ch.roadInner, 0.68);
    }

    // Ambient drifting world particles (fireflies / snow / embers / neon sparks / starlight)
    const moteColor =
      ch.id === 'frost-chronicle'
        ? 0xe0f2fe
        : ch.id === 'inferno-saga'
          ? 0xf97316
          : ch.id === 'cyber-neon'
            ? 0x22d3ee
            : ch.id === 'celestial-fall'
              ? 0xfde047
              : 0xfef08a;
    for (let i = 0; i < 24; i++) {
      const mx = 110 + ((i * 157) % (WORLD_W - 220));
      const my = 120 + ((i * 113) % (WORLD_H - 220));
      const mote = this.add.circle(mx, my, i % 3 === 0 ? 3.5 : 2, moteColor, 0.55).setDepth(14);
      this.tweens.add({
        targets: mote,
        x: mx + (i % 2 === 0 ? 34 : -34),
        y: my - 24 - (i % 3) * 12,
        alpha: 0.12,
        duration: 2000 + (i % 5) * 450,
        delay: i * 110,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Route Signposts (Chapter 2+ dual-branch paths)
    if (ch.routeSigns) {
      for (const sign of ch.routeSigns) {
        this.add
          .text(sign.x, sign.y, this.kit.t(sign.labelKey), {
            fontFamily: this.kit.theme.font,
            fontSize: this.isMobile ? 22 : 16,
            fontStyle: 'bold',
            color: sign.color,
            stroke: '#09050f',
            strokeThickness: 4,
            backgroundColor: '#09050faa',
            padding: { x: 8, y: 4 },
          })
          .setOrigin(0.5)
          .setDepth(14);
      }
    }

    // Interactive Map POIs (Pixel-art Time Crystal, Power Shrine, Shortcut Portal)
    if (FEATURES.mapPois && ch.pois) {
      for (const p of ch.pois) {
        const color = p.kind === 'timeCrystal' ? 0x38bdf8 : p.kind === 'powerShrine' ? 0xfacc15 : 0xc084fc;
        const ring = this.add.circle(p.x, p.y, 34, color, 0.24).setStrokeStyle(3, color).setDepth(6);
        this.tweens.add({ targets: ring, scale: 1.18, alpha: 0.58, duration: 520, yoyo: true, repeat: -1 });
        const texKey = p.kind === 'timeCrystal' ? 'px-poi-time' : p.kind === 'powerShrine' ? 'px-poi-shrine' : 'px-poi-portal';
        const icon = this.add.image(p.x, p.y - 2, texKey).setScale(1.05).setDepth(8);
        this.tweens.add({ targets: icon, y: p.y - 9, duration: 680, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        const label = this.add
          .text(p.x, p.y - 46, this.kit.t(`poi.${p.kind}`), {
            fontFamily: this.kit.theme.font,
            fontSize: this.isMobile ? 23 : 15,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#09050f',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(15);
        this.pois.push({ def: p, used: false, ring, icon, label });
      }
    }

    // Impassable Canyon / Magma / Neon / Void Barriers (forces true route commitment!)
    if (ch.barriers) {
      for (const b of ch.barriers) {
        const rimColor =
          b.style === 'glacierCanyon' ? 0x7dd3fc : b.style === 'neonWall' ? 0x22d3ee : b.style === 'voidChasm' ? 0xfacc15 : 0xf97316;
        const wallColor =
          b.style === 'glacierCanyon' ? 0x0c4a6e : b.style === 'neonWall' ? 0x3b0764 : b.style === 'voidChasm' ? 0x312e81 : 0x7c2d12;
        const abyssColor =
          b.style === 'glacierCanyon' ? 0x041224 : b.style === 'neonWall' ? 0x090514 : b.style === 'voidChasm' ? 0x09050f : 0x2a0808;
        g.fillStyle(rimColor, 0.9);
        g.fillRoundedRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8, 18);
        g.fillStyle(wallColor, 1);
        g.fillRoundedRect(b.x, b.y, b.w, b.h, 14);
        g.fillStyle(abyssColor, 1);
        g.fillRoundedRect(b.x + 12, b.y + 18, b.w - 24, b.h - 36, 10);
        // Subtle depth stripes across the chasm
        g.fillStyle(rimColor, 0.14);
        for (let sx = b.x + 36; sx < b.x + b.w - 36; sx += 72) {
          g.fillRect(sx, b.y + 26, 28, b.h - 52);
        }
      }
    }

    // Northern decorative treeline border so the top HUD bar never clips playable space
    const borderTreeKind =
      ch.id === 'frost-chronicle' ? 'px-tree-snow' : ch.id === 'inferno-saga' ? 'px-magma-pillar' : 'px-tree-dark';
    for (let tx = 48; tx < WORLD_W - 40; tx += 96) {
      this.add.image(tx, 102 + ((tx / 96) % 2) * 10, borderTreeKind).setAlpha(0.75).setDepth(3);
    }

    // Solid Chapter Obstacles (trees, rocks, ice crystals, magma pillars)
    for (const ob of ch.obstacles) {
      this.add.ellipse(ob.x, ob.y + 16, 48, 16, 0x000000, 0.32).setDepth(3);
      this.add.image(ob.x, ob.y, `px-${ob.kind}`).setDepth(5);
    }

    for (const v of ch.villages) {
      this.add.ellipse(v.x, v.y + 26, 86, 24, 0x000000, 0.3).setDepth(4);
      this.add.image(v.x, v.y, 'px-village').setDepth(6);
      this.add
        .text(v.x, v.y - 44, this.kit.t(`village.${v.id}`), {
          fontFamily: this.kit.theme.font,
          fontSize: this.isMobile ? 23 : 18,
          fontStyle: 'bold',
          color: '#fef08a',
          stroke: '#120d1d',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(15);
    }

    // Boss Castle with chapter-colored challenge portal
    const portal = this.add.ellipse(CASTLE_POS.x, CASTLE_POS.y + 38, 148, 42, ch.arenaAccent, 0.4).setDepth(4);
    this.tweens.add({ targets: portal, alpha: 0.75, scaleX: 1.08, duration: 550, yoyo: true, repeat: -1 });
    this.add.image(CASTLE_POS.x, CASTLE_POS.y - 12, 'px-castle').setDepth(6);
    this.add
      .text(CASTLE_POS.x, CASTLE_POS.y - 84, `${this.kit.t(`boss.${ch.bossKind}`)} • ${this.kit.t('castleGate')}`, {
        fontFamily: this.kit.theme.font,
        fontSize: this.isMobile ? 23 : 19,
        fontStyle: 'bold',
        color: '#fda4af',
        stroke: '#09050f',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(15);
  }

  private spawnHero(): void {
    const firstV = this.stage.chapter.villages[0];
    const startX = firstV.x + 100;
    const startY = firstV.y;
    const m = this.isMobile;
    this.heroShadow = this.add.ellipse(startX, startY + (m ? 28 : 22), m ? 54 : 42, m ? 18 : 14, 0x000000, 0.35).setDepth(9);
    this.heroSprite = this.add.image(startX, startY, this.heroFrames[0]).setScale(m ? 1.3 : 1).setDepth(12);
    this.heroHpBg = this.add.rectangle(startX, startY - (m ? 46 : 36), 50, m ? 9 : 7, 0x120d1d).setDepth(16);
    this.heroHpFill = this.add.rectangle(startX - 24, startY - (m ? 46 : 36), 48, m ? 7 : 5, 0x22c55e).setOrigin(0, 0.5).setDepth(17);
    this.heroReadyBang = this.add
      .text(startX, startY - (m ? 76 : 62), '!', {
        fontFamily: this.kit.theme.font,
        fontSize: m ? '42px' : '34px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#09050f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);
  }

  private spawnEntities(): void {
    for (const s of this.stage.chapter.enemySpawns) {
      this.enemies.push(this.createEnemyEntity(s.id, s.x, s.y));
    }
  }

  private showVisualControlsGuide(): void {
    if (this.visualControlsOverlay?.active) this.visualControlsOverlay.destroy();
    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    const items: Phaser.GameObjects.GameObject[] = [];
    const panelW = this.isMobile ? 504 : 354;
    const panelH = 104;
    const bg = this.add.rectangle(0, 0, panelW, panelH, 0x09050f, 0.88).setStrokeStyle(3, 0xfacc15);
    items.push(bg);

    const makeKey = (kx: number, ky: number, label: string, kw = 36, kh = 32, accent = 0x38bdf8): void => {
      items.push(this.add.rectangle(kx, ky + 3, kw, kh, 0x0f172a, 1).setStrokeStyle(2, accent));
      items.push(this.add.rectangle(kx, ky, kw, kh - 4, 0x1e293b, 1).setStrokeStyle(2, accent));
      items.push(
        this.add
          .text(kx, ky - 1, label, {
            fontFamily: font,
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#fef9c3',
          })
          .setOrigin(0.5),
      );
    };

    if (window.matchMedia('(pointer: coarse)').matches) {
      items.push(this.add.circle(-197, 0, 28, 0x38bdf8, 0.18).setStrokeStyle(3, 0x38bdf8));
      items.push(this.add.circle(-185, -4, 12, 0xfacc15, 0.9));
      items.push(
        this.add
          .text(-83, 0, this.kit.t('guide.drag'), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#e2e8f0', align: 'center' })
          .setOrigin(0.5),
      );
      items.push(this.add.circle(53, 0, 37, 0xd97706, 0.92).setStrokeStyle(3, 0xfef08a));
      items.push(
        this.add
          .text(53, 0, this.kit.t('dash'), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' })
          .setOrigin(0.5),
      );
      items.push(
        this.add
          .text(167, 0, this.kit.t('guide.slay'), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#facc15' })
          .setOrigin(0.5),
      );
    } else {
      // Tactile WASD keycap cluster + SPACE dash keycap + directional rush chevron
      makeKey(-88, -18, 'W');
      makeKey(-128, 18, 'A');
      makeKey(-88, 18, 'S');
      makeKey(-48, 18, 'D');
      items.push(
        this.add
          .text(-88, 42, this.kit.t('guide.move'), { fontFamily: font, fontSize: '12px', fontStyle: 'bold', color: '#94a3b8' })
          .setOrigin(0.5),
      );
      makeKey(84, 8, 'SPACE', 110, 34, 0xfacc15);
      items.push(
        this.add
          .text(84, 40, this.kit.t('dash'), { fontFamily: font, fontSize: '12px', fontStyle: 'bold', color: '#facc15' })
          .setOrigin(0.5),
      );
    }

    const box = this.add.container(width / 2, height - 118, items).setScrollFactor(0).setDepth(106).setAlpha(0);
    box.setSize(panelW, panelH).setInteractive({ useHandCursor: true });
    box.once('pointerdown', () => this.dismissVisualControlsGuide());
    this.visualControlsOverlay = box;
    this.tweens.add({ targets: box, alpha: 1, y: height - 126, duration: 280, ease: 'Back.easeOut' });
    this.time.delayedCall(6500, () => this.dismissVisualControlsGuide());
  }

  private dismissVisualControlsGuide(): void {
    const box = this.visualControlsOverlay;
    if (!box || !box.active) return;
    this.visualControlsOverlay = undefined;
    this.tweens.add({ targets: box, alpha: 0, duration: 260, onComplete: () => box.destroy() });
  }

  private spawnSlashArc(x: number, y: number, angleRad: number, scale = 1.2, tint = 0xfef08a, isArena = false): void {
    if (!this.textures.exists('px-slash-arc')) return;
    const arc = this.add
      .image(x, y, 'px-slash-arc')
      .setRotation(angleRad)
      .setScale(scale * 0.7)
      .setTint(tint)
      .setDepth(isArena ? 75 : 28);
    if (isArena) this.addArenaEffect(arc.setScrollFactor(0));
    this.tweens.add({
      targets: arc,
      scale: scale * 1.45,
      alpha: 0,
      angle: arc.angle + 28,
      duration: 170,
      ease: 'Cubic.easeOut',
      onComplete: () => arc.destroy(),
    });
  }

  private spawnLevelUpPillar(): void {
    const pillar = this.add
      .rectangle(this.heroSprite.x, this.heroSprite.y - 60, 44, 240, 0xfef08a, 0.45)
      .setDepth(24);
    const ring = this.add
      .circle(this.heroSprite.x, this.heroSprite.y + 8, 18, 0xfacc15, 0.25)
      .setStrokeStyle(4, 0xfef08a)
      .setDepth(24);
    this.tweens.add({
      targets: pillar,
      scaleX: 0.1,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => pillar.destroy(),
    });
    this.tweens.add({
      targets: ring,
      scale: 3.2,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private createEnemyEntity(id: OverworldMobId, x: number, y: number): EnemyEntity {
    const spec = makeEnemy(id, this.meta.loop);
    const m = this.isMobile;
    const sprite = this.add.image(x, y, mobTextureKey(this.stage.chapter.id, id, 0)).setScale(m ? 1.28 : 1).setDepth(10);

    const barW = m ? 56 : 44;
    const barY = y - (m ? 38 : 30);
    const hpBg = this.add.rectangle(x, barY, barW, m ? 8 : 6, 0x09050f).setDepth(15);
    const hpFill = this.add.rectangle(x - barW / 2 + 1, barY, barW - 2, m ? 6 : 4, 0xef4444).setOrigin(0, 0.5).setDepth(16);
    const label = this.add
      .text(x, barY - (m ? 16 : 13), `HP ${spec.hp}`, {
        fontFamily: this.kit.theme.font,
        fontSize: m ? '23px' : '16px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#09050f',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(16);

    return {
      spec,
      timeClaimed: false,
      hp: spec.hp,
      maxHp: spec.hp,
      homeX: x,
      homeY: y,
      sprite,
      hpBg,
      hpFill,
      label,
      timeIcon: this.add.image(x - 36, label.y, 'px-poi-time').setScale(0.40).setDepth(16),
      alive: true,
      respawnTimer: 0,
      wanderPhase: Math.random() * Math.PI * 2,
      bumpCooldown: 0,
    };
  }

  private setupCamera(): void {
    const extraY = this.layout.portrait ? 570 : 0;
    this.cameras.main.setBounds(0, -extraY, WORLD_W, WORLD_H + extraY * 2);
    this.cameras.main.startFollow(this.heroSprite, true, 0.14, 0.14);
  }

  private buildHud(): void {
    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    const m = this.isMobile;
    const { portrait, hudHeight: barH, pauseX, muteX, dashX, dashY, jumpX, jumpY } = this.layout;
    const { timerX, timerY } = this.layout;

    this.add.rectangle(width / 2, barH / 2, width, barH, 0x0e081f, 0.86).setScrollFactor(0).setDepth(100);
    this.add.rectangle(width / 2, barH, width, 3, 0xfacc15, 0.65).setScrollFactor(0).setDepth(100);

    this.lvText = this.add
      .text(24, m ? 14 : 16, '', { fontFamily: font, fontSize: m ? '31px' : '26px', fontStyle: 'bold', color: '#facc15', stroke: '#09050f', strokeThickness: 4 })
      .setScrollFactor(0)
      .setDepth(102);

    this.statText = this.add
      .text(portrait ? 24 : m ? 156 : 145, portrait ? 92 : m ? 21 : 22, '', { fontFamily: font, fontSize: m ? '23px' : '18px', fontStyle: 'bold', color: '#cbd5e1' })
      .setScrollFactor(0)
      .setDepth(102);

    this.add.rectangle(24, portrait ? 143 : m ? 66 : 58, 220, m ? 24 : 20, 0x1e1b4b).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.hpBarFill = this.add.rectangle(26, portrait ? 143 : m ? 66 : 58, 216, m ? 20 : 16, 0x22c55e).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);
    this.hpBarText = this.add
      .text(134, portrait ? 143 : m ? 66 : 58, '', { fontFamily: font, fontSize: m ? '23px' : '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#09050f', strokeThickness: 3 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(103);

    this.add.rectangle(portrait ? 254 : 256, portrait ? 143 : m ? 66 : 58, m && !portrait ? 100 : 134, m ? 18 : 14, 0x1e1b4b).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.xpBarFill = this.add.rectangle(portrait ? 256 : 258, portrait ? 143 : m ? 66 : 58, 0, m ? 14 : 10, 0xa78bfa).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);

    // Beveled RPG Pause + In-Game Mute buttons cleanly between XP bar and center Timer
    addRpgButton(this, pauseX, portrait ? timerY : m ? 55 : timerY, '', {
      width: m ? 84 : 46,
      height: m ? 84 : 46,
      fill: 0x312e81,
      border: 0x818cf8,
      iconKey: 'px-icon-pause',
      iconScale: 1,
      depth: 102,
      scrollFactor: 0,
      onClick: () => {
        if (this.pausedByUser) this.closePauseMenu();
        else if (!this.runEnded) this.openPauseMenu();
      },
    });

    const muteBtn = addRpgButton(this, muteX, portrait ? timerY : m ? 55 : timerY, '', {
      width: m ? 84 : 46,
      height: m ? 84 : 46,
      fill: 0x1e293b,
      border: 0x38bdf8,
      depth: 102,
      scrollFactor: 0,
      onClick: () => {
        void this.kit.audio.toggleMute().then(() => {
          this.muteIcon?.setTexture(this.kit.audio.muted ? 'px-icon-sound-off' : 'px-icon-sound-on');
        });
      },
    });
    this.muteIcon = this.add
      .image(muteX, portrait ? timerY : m ? 55 : timerY, this.kit.audio.muted ? 'px-icon-sound-off' : 'px-icon-sound-on')
      .setScrollFactor(0)
      .setDepth(103);
    void muteBtn;

    this.timerBadge = this.add
      .rectangle(timerX, timerY, portrait ? 138 : m ? 204 : 196, portrait ? 78 : barH - 12, 0x1e1b4b, 0.96)
      .setStrokeStyle(4, 0xfacc15)
      .setScrollFactor(0)
      .setDepth(101);
    this.timerText = this.add
      .text(timerX, timerY, '20.0', {
        fontFamily: font,
        fontSize: m ? '43px' : '38px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#09050f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);

    this.pausedBanner = this.add
      .text(width / 2, portrait ? 850 : 520, '', {
        fontFamily: font,
        fontSize: m ? '32px' : '26px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#09050f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);

    if (!this.isBossRush && this.meta.loop === 1 && this.hero.canEnterVillage) {
      this.tracker = ['hunt', 'spend', 'boss'].map((step, index) => {
        const x = 22;
        const y = barH + 12 + index * 30;
        this.add.rectangle(x - 6, y, 270, 28, 0x13092b, 0.94).setOrigin(0, 0).setScrollFactor(0).setDepth(101);
        return this.add.text(x + 4, y + 14, this.kit.t(`tracker.${step}`), {
          fontFamily: font, fontSize: m ? '23px' : '18px', fontStyle: 'bold',
        }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);
      });
    }

    const stageHudLabel = this.isBossRush
      ? `${this.kit.t('bossRush.wave')} ${this.bossRushWave}  •  ${this.kit.t('bossRush.slainShort')} ${this.bossRushSlain}`
      : `${formatChapterTitle(this.kit.t(`chapter.${this.stage.chapter.id}`), this.stage.isTrueMode, this.kit.t('chapter.truePrefix'))} ${this.stage.roman}`;
    this.stageHudText = this.add
      .text(width - 24, portrait ? 108 : m ? 30 : 28, stageHudLabel, {
        fontFamily: font,
        fontSize: m ? '23px' : '18px',
        fontStyle: 'bold',
        color: this.isBossRush ? '#facc15' : '#c084fc',
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    this.bossArrowText = this.add
      .text(width - 24, portrait ? 146 : m ? 68 : 60, '', { fontFamily: font, fontSize: m ? '23px' : '18px', fontStyle: 'bold', color: '#fda4af' })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    // Sleek bottom-center Horizontal Realm Progress Bar (Oakvale -> Villages -> Demon Castle)
    const rw = 360;
    if (!this.isBossRush) {
      const rx = width / 2;
      const ry = portrait ? 302 : height - 28;
      const barItems: Phaser.GameObjects.GameObject[] = [
        this.add.rectangle(0, 0, rw + 28, 30, 0x0e081f, 0.88).setStrokeStyle(2, 0x475569),
        this.add.rectangle(0, 0, rw, 6, 0x334155),
      ];
      for (const v of this.stage.chapter.villages) {
        const vx = -rw / 2 + (v.x / CASTLE_POS.x) * rw;
        barItems.push(this.add.rectangle(vx, 0, 8, 12, 0xfacc15).setStrokeStyle(1, 0x09050f));
      }
      barItems.push(this.add.image(rw / 2 + 2, 0, 'px-icon-skull').setScale(0.95));
      this.realmHeroDot = this.add.circle(-rw / 2, 0, 7, 0x38bdf8).setStrokeStyle(2, 0xffffff);
      barItems.push(this.realmHeroDot);
      this.realmBarTrack = this.add.container(rx, ry, barItems).setScrollFactor(0).setDepth(102).setVisible(this.mode === 'overworld');
    }

    const dashW = m ? 188 : 152;
    const dashH = m ? 84 : 52;
    const dashBtn = m
      ? addButton(this, dashX, dashY, this.kit.t('dash'), {
          width: dashW,
          height: dashH,
          fill: 0x0284c7,
          fontSize: 28,
          onClick: () => {},
        })
      : addRpgButton(this, dashX, dashY, this.kit.t('dash'), {
          width: dashW,
          height: dashH,
          fill: 0x0284c7,
          border: 0x38bdf8,
          fontSize: 18,
          keycap: 'SPC',
          depth: 102,
          scrollFactor: 0,
          onClick: () => this.tryDash(),
        });
    dashBtn.setName('dash').setScrollFactor(0).setDepth(102);
    this.jumpButton = m ? addButton(this, jumpX, jumpY, this.kit.t('jump'), {
      width: dashW, height: dashH, fill: 0x513788, fontSize: 28, onClick: () => {},
    }).setName('jump').setScrollFactor(0).setDepth(102).setVisible(this.mode === 'boss') : undefined;
    this.jumpButton?.on('pointerdown', () => this.tryArenaJump());
    if (m) {
      dashBtn.on('pointerdown', () => this.tryDash());
    }
    this.add.rectangle(dashX, height - 24, dashW - 8, m ? 10 : 8, 0x1e1b4b).setName('dock').setScrollFactor(0).setDepth(101);
    this.dashBarFill = this.add
      .rectangle(dashX - (dashW - 8) / 2, height - 24, dashW - 8, m ? 8 : 6, 0x38bdf8).setName('dock')
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    const hintX = 24;
    const progressLeft = width / 2 - (rw + 28) / 2;
    this.controlsHintText = this.add
      .text(hintX, height - 12, this.controlsHint(), {
        fontFamily: font,
        fontSize: m ? '20px' : '16px',
        fontStyle: 'bold',
        color: '#cbd5e1',
        stroke: '#09050f',
        strokeThickness: 3,
        wordWrap: { width: progressLeft - hintX - 16 },
      })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(101)
      .setAlpha(0.9).setVisible(!m);
    if (m) {
      this.add.circle(107, height - 123, 74, 0x160d2e, 0.62).setStrokeStyle(3, 0xc4b5fd, 0.62).setScrollFactor(0).setDepth(101);
      this.add.text(107, height - 123, this.kit.t('guide.drag'), {
        fontFamily: font, fontSize: 24, color: '#fef9c3', align: 'center',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(102);
    }
  }

  private controlsHint(): string {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (this.mode === 'boss') return this.kit.t(touch ? 'touchBossControlsHint' : 'bossControls');
    return this.kit.t(touch ? 'touchControlsHint' : 'controlsHint');
  }

  private syncMusicIntensity(): void {
    const isBoss = this.mode === 'boss';
    const inVillage = this.activeVillage !== null;
    const chapterTheme = this.stage?.chapter.id ?? 'chrono-quest';
    const track = isBoss ? 1 : 0;
    const mode = isBoss ? 'overdrive' : inVillage ? 'chomp' : this.timeLeft <= 10 ? 'rush' : 'normal';
    const layers: 2 | 3 | 4 = isBoss || this.timeLeft <= 10 ? 4 : this.heroSprite && this.heroSprite.x >= 620 ? 3 : 2;
    // Dynamically accelerate the final 10-second Hurry-Up tempo (1.00x -> 1.12x) for unmistakable ticking-clock tension!
    const urgentRate = mode === 'rush' ? 1 + Math.min(1, Math.max(0, (10 - this.timeLeft) / 10)) * 0.12 : 1;
    const rateBucket = Math.round(urgentRate * 25) / 25;
    const sig = `${chapterTheme}:${track}:${mode}:${layers}:${rateBucket}`;
    if (sig === this.lastMusicState) return;
    this.lastMusicState = sig;
    this.kit.audio.music.setTheme(chapterTheme);
    this.kit.audio.music.setTrack(track);
    this.kit.audio.music.setMode(mode);
    this.kit.audio.music.setLayers(layers);
    this.kit.audio.music.setRate(rateBucket);
  }

  update(_time: number, delta: number): void {
    if (!this.ready || this.runEnded || this.pausedByUser) return;
    const dt = Math.min(delta, 50) / 1000;
    if (!this.awaitingFirstInput) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.endRun('timeUp');
        return;
      }
    }
    if (this.fx.frozen) {
      this.updateHud();
      return;
    }

    this.dashTimeLeft = Math.max(0, this.dashTimeLeft - dt);
    this.dashCooldownLeft = Math.max(0, this.dashCooldownLeft - dt * 1000);
    this.invulnLeft = Math.max(0, this.invulnLeft - dt);
    this.villageReentryCooldown = Math.max(0, this.villageReentryCooldown - dt);
    this.castleReentryCooldown = Math.max(0, this.castleReentryCooldown - dt);

    if (this.mode === 'boss') {
      this.updateBossArena(dt);
    } else {
      this.updateOverworld(dt);
    }

    if (this.realmBarTrack) this.realmBarTrack.setVisible(this.mode === 'overworld');
    if (this.realmHeroDot && this.heroSprite) {
      const pct = Phaser.Math.Clamp(this.heroSprite.x / CASTLE_POS.x, 0, 1);
      this.realmHeroDot.setX(-180 + pct * 360);
    }

    this.syncMusicIntensity();
    this.updateHud();
  }

  private updateOverworld(dt: number): void {
    const vec = this.inputCtrl.vector();
    let vx = vec.x;
    let vy = vec.y;
    if (Math.hypot(vx, vy) > 0.1) {
      this.awaitingFirstInput = false;
      this.dashDir = { x: vx, y: vy };
      this.dismissVisualControlsGuide();
    }
    if (this.dashTimeLeft > 0) {
      this.awaitingFirstInput = false;
      vx = this.dashDir.x;
      vy = this.dashDir.y;
    }

    const prevX = this.heroSprite.x;
    const prevY = this.heroSprite.y;
    this.heroPrevX = prevX;
    this.heroPrevY = prevY;
    const speed = this.hero.moveSpeed * (this.dashTimeLeft > 0 ? 2.15 : 1);
    const rawX = Phaser.Math.Clamp(prevX + vx * speed * dt, 36, WORLD_W - 36);
    const rawY = Phaser.Math.Clamp(prevY + vy * speed * dt, 148, WORLD_H - 48);
    const resolved = resolveObstacleCollision(rawX, rawY, 18, this.stage.chapter.obstacles, this.stage.chapter.barriers ?? []);
    const nx = Phaser.Math.Clamp(resolved.x, 36, WORLD_W - 36);
    const ny = Phaser.Math.Clamp(resolved.y, 148, WORLD_H - 48);
    this.heroSprite.setPosition(nx, ny);
    this.heroShadow.setPosition(nx, ny + 22);
    this.heroHpBg.setPosition(nx, ny - 36);
    this.heroHpFill.setPosition(nx - 24, ny - 36);
    this.heroReadyBang.setPosition(nx, ny - 60 + Math.sin(this.time.now * 0.012) * 5);

    if (Math.abs(vx) > 0.05) this.heroSprite.setFlipX(vx < 0);
    if (Math.hypot(vx, vy) > 0.1) {
      this.animClock += dt * (this.dashTimeLeft > 0 ? 18 : 11);
      this.heroSprite.setTexture(this.heroFrames[Math.floor(this.animClock) % 2]);
      if (this.dashTimeLeft > 0) {
        this.dashGhostTimer += dt;
        if (this.dashGhostTimer >= 0.035) {
          this.dashGhostTimer = 0;
          this.spawnDashAfterimage(this.heroSprite, false);
        }
      } else {
        this.dashGhostTimer = 0;
      }
    } else {
      this.heroSprite.setTexture(this.heroFrames[0]);
      this.dashGhostTimer = 0;
    }
    this.heroSprite.setAlpha(this.invulnLeft > 0 ? (Math.floor(this.time.now / 60) % 2 === 0 ? 0.5 : 1) : 1);

    this.updateEnemies(dt);
    if (this.runEnded) return;

    const distanceTo = (v: VillagePlacement): number =>
      Phaser.Math.Distance.Between(this.heroSprite.x, this.heroSprite.y, v.x, v.y);
    if (this.activeVillage && distanceTo(this.activeVillage) >= 104) this.closeVillage();
    if (!this.activeVillage && this.villageReentryCooldown <= 0) {
      const village = this.stage.chapter.villages.find((v) => distanceTo(v) < 84);
      if (village && this.hero.canEnterVillage) this.openVillage(village);
      else if (village) {
        this.villageReentryCooldown = 2.6;
        this.fx.popText(this.heroSprite.x, this.heroSprite.y - 46, this.kit.t('prince.villageBlocked'), {
          color: 0xf43f5e, size: 19,
        });
      }
    }

    // Interactive Map POIs check
    for (const poi of this.pois) {
      if (poi.used) continue;
      if (Phaser.Math.Distance.Between(this.heroSprite.x, this.heroSprite.y, poi.def.x, poi.def.y) < 46) {
        this.triggerPoi(poi);
        if (this.mode === 'boss') return;
      }
    }

    // Touch Demon Castle -> Enter Side-Scrolling Horizontal Boss Arena!
    if (
      this.castleReentryCooldown <= 0 &&
      Phaser.Math.Distance.Between(this.heroSprite.x, this.heroSprite.y, CASTLE_POS.x, CASTLE_POS.y) < 78
    ) {
      this.enterBossArena();
    }
  }

  private triggerPoi(poi: PoiEntity): void {
    poi.used = true;
    poi.ring.setVisible(false);
    poi.icon.destroy();
    poi.label.setVisible(false);

    if (poi.def.kind === 'timeCrystal') {
      this.timeLeft += 4.0;
      this.kit.audio.sfx('newBest');
      this.fx.flash(0x38bdf8, 160);
      this.fx.burst(poi.def.x, poi.def.y, { color: 0x38bdf8, count: 24, speed: 340, lifespanMs: 500 });
      this.fx.popText(poi.def.x, poi.def.y - 36, this.kit.t('poi.timeGot'), { color: 0x38bdf8, size: 28 });
    } else if (poi.def.kind === 'powerShrine') {
      this.hero.shrineBossBonus += 0.25;
      this.kit.audio.sfx('medal');
      this.fx.flash(0xfacc15, 160);
      this.fx.burst(poi.def.x, poi.def.y, { color: 0xfacc15, count: 24, speed: 340, lifespanMs: 500 });
      this.fx.popText(poi.def.x, poi.def.y - 36, this.kit.t('poi.shrineGot'), { color: 0xfacc15, size: 26 });
    } else if (poi.def.kind === 'shortcutPortal') {
      this.kit.audio.sfx('rush');
      this.fx.flash(0xc084fc, 220);
      this.heroSprite.setPosition(CASTLE_POS.x - 115, CASTLE_POS.y);
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 54, this.kit.t('poi.warped'), { color: 0xc084fc, size: 26 });
    }
    this.updateHud();
  }

  private enterBossArena(preserveCombo = false): void {
    this.closeVillage();
    if (this.runEnded || this.mode === 'boss' || this.timeLeft <= 0) return;
    this.mode = 'boss';
    this.episodeCard?.destroy();
    this.episodeCard = undefined;
    this.dashTimeLeft = 0;
    this.arenaHeroVx = 0;
    this.arenaHeroVy = 0;
    this.arenaJumpsUsed = 0;
    this.arenaTouchUpLatched = false;
    this.arenaKnockbackTimer = 0;
    this.arenaBossAttackTimer = this.isBossRush ? 1.15 : 1.5;
    this.arenaBossCharging = 0;
    this.arenaBossHitCooldown = 0;
    if (!preserveCombo) this.arenaCombo = 0;
    this.fireballs = [];

    this.fx.shake(0.22);
    this.kit.audio.sfx('rush');

    const width = 1280;
    const height = 720;
    const before = new Set(this.children.list);
    this.arenaBackdrop = this.add.rectangle(0, 0, this.scale.width, this.scale.height, this.stage.chapter.arenaFloor)
      .setOrigin(0).setScrollFactor(0).setDepth(39);
    before.add(this.arenaBackdrop);
    const font = this.kit.theme.font;
    const addA = <T extends Phaser.GameObjects.GameObject & { setScrollFactor?: (x: number) => T; setDepth?: (d: number) => T }>(
      o: T,
      depth: number,
    ): T => {
      if ('setScrollFactor' in o && typeof o.setScrollFactor === 'function') o.setScrollFactor(0);
      if ('setDepth' in o && typeof o.setDepth === 'function') o.setDepth(depth);
      return o;
    };

    // Chapter-Themed Boss Throne Room Background + Episode I..V Boss Evolution
    const ch = this.stage.chapter;
    this.arenaBossEvo = getBossEvo(this.stage.episodeIndex);
    this.arenaBossVolleyCount = 0;
    const bossName = this.currentBossDisplayName();
    const bg = addA(this.add.graphics(), 40);
    bg.fillStyle(0x09050f, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(ch.arenaWall, 1);
    bg.fillRect(0, ARENA_WALL_TOP, width, ARENA_GROUND_Y - ARENA_WALL_TOP);

    // 16-bit stone masonry brick pattern on throne room wall
    for (let row = 0; row * 36 + ARENA_WALL_TOP < ARENA_GROUND_Y; row++) {
      const y = ARENA_WALL_TOP + row * 36;
      const offset = (row % 2) * 36;
      bg.lineStyle(2, 0x09050f, 0.28);
      bg.lineBetween(0, y, width, y);
      for (let x = offset; x < width; x += 72) {
        bg.lineBetween(x, y, x, Math.min(y + 36, ARENA_GROUND_Y));
        if ((x + row * 17) % 144 === 0) {
          bg.fillStyle(0xffffff, 0.035);
          bg.fillRect(x + 3, y + 3, 66, 30);
        }
      }
    }

    // Gothic stained-glass window with volumetric light shaft
    bg.fillStyle(ch.arenaAccent, 0.09);
    bg.fillTriangle(ARENA_BOSS_X - 90, 175, ARENA_BOSS_X + 90, 175, ARENA_BOSS_X - 240, ARENA_GROUND_Y);
    bg.fillTriangle(ARENA_BOSS_X + 90, 175, ARENA_BOSS_X - 240, ARENA_GROUND_Y, ARENA_BOSS_X + 20, ARENA_GROUND_Y);
    bg.fillStyle(ch.arenaWindow, 0.65);
    bg.fillRoundedRect(ARENA_BOSS_X - 95, 160, 190, 320, { tl: 95, tr: 95, bl: 0, br: 0 });
    bg.lineStyle(4, 0x09050f, 0.45);
    bg.lineBetween(ARENA_BOSS_X, 162, ARENA_BOSS_X, 480);
    bg.lineBetween(ARENA_BOSS_X - 92, 310, ARENA_BOSS_X + 92, 310);
    bg.lineStyle(6, ch.arenaAccent, 0.9);
    bg.strokeRoundedRect(ARENA_BOSS_X - 95, 160, 190, 320, { tl: 95, tr: 95, bl: 0, br: 0 });

    // Carved stone pillars with base plinths and crown trim
    for (const px of [200, 480, 760, 1180]) {
      bg.fillStyle(0x09050f, 0.42);
      bg.fillRect(px - 26, ARENA_WALL_TOP, 52, ARENA_GROUND_Y - ARENA_WALL_TOP);
      bg.fillStyle(0xffffff, 0.07);
      bg.fillRect(px - 18, ARENA_WALL_TOP, 10, ARENA_GROUND_Y - ARENA_WALL_TOP);
      bg.fillStyle(ch.arenaAccent, 0.48);
      bg.fillRect(px - 30, ARENA_GROUND_Y - 24, 60, 24);
      bg.fillRect(px - 30, 84, 60, 16);
    }

    // Ornate checkered marble throne floor + glowing rune border
    bg.fillStyle(ch.arenaFloor, 1);
    bg.fillRect(0, ARENA_GROUND_Y, width, height - ARENA_GROUND_Y);
    bg.fillStyle(0x09050f, 0.6);
    bg.fillRect(0, ARENA_GROUND_Y - 3, width, 12);
    bg.fillStyle(ch.arenaAccent, 0.9);
    bg.fillRect(0, ARENA_GROUND_Y, width, 6);
    for (let x = 0; x < width; x += 64) {
      bg.fillStyle(0xffffff, 0.055);
      bg.fillRect(x, ARENA_GROUND_Y + 8, 32, 30);
      bg.fillRect(x + 32, ARENA_GROUND_Y + 38, 32, 30);
    }

    // Pixel-art wall torches with flickering warm halo
    for (const tx of [200, 480, 760]) {
      const halo = addA(this.add.circle(tx, 252, 46, ch.arenaAccent, 0.16), 41);
      addA(this.add.image(tx, 266, 'px-torch').setScale(1.15), 42);
      this.tweens.add({ targets: halo, scale: 1.24, alpha: 0.28, duration: 240, yoyo: true, repeat: -1 });
    }

    // Drifting throne-room embers
    for (let i = 0; i < 12; i++) {
      const ex = 120 + ((i * 97) % (width - 200));
      const ey = ARENA_GROUND_Y - 20 - ((i * 53) % 240);
      const ember = addA(this.add.circle(ex, ey, i % 2 === 0 ? 3 : 2, ch.arenaAccent, 0.65), 43);
      this.tweens.add({
        targets: ember,
        y: ey - 60,
        x: ex + (i % 2 === 0 ? 22 : -22),
        alpha: 0.08,
        duration: 1400 + (i % 4) * 320,
        delay: i * 110,
        repeat: -1,
      });
    }

    if (!this.isBossRush) {
      // Gothic Stone-Arch Retreat Portal (replaces plain black rectangle!)
      addA(this.add.image(44, ARENA_GROUND_Y - 52, 'px-retreat-portal').setScale(1.05), 43);
      addA(
        this.add
          .text(132, ARENA_GROUND_Y - 120, this.kit.t('retreat'), {
            fontFamily: font,
            fontSize: '38px',
            fontStyle: 'bold',
            color: '#38bdf8',
            stroke: '#09050f',
            strokeThickness: 4,
          })
          .setOrigin(0.5),
        44,
      );
    }

    const statusStart = new Set(this.children.list);
    const barW = 540;
    addA(drawRpgPanel(this, width / 2, 122, barW + 32, 42, { fill: 0x09050f, border: ch.arenaAccent, rivets: false, depth: 60, scrollFactor: 0 }), 60);
    this.arenaBossHpFill = addA(
      this.add.rectangle(width / 2 - barW / 2, 122, barW * (this.bossHp / this.bossMaxHp), 22, ch.arenaAccent).setOrigin(0, 0.5),
      61,
    );
    addA(this.add.image(width / 2 - barW / 2 - 4, 122, 'px-icon-skull').setScale(1.1), 62);
    this.arenaBossHpText = addA(
      this.add
        .text(width / 2, 122, `${bossName}  ${this.bossHp} / ${this.bossMaxHp}`, {
          fontFamily: font,
          fontSize: '23px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#09050f',
          strokeThickness: 4,
        })
        .setOrigin(0.5),
      62,
    );

    this.arenaComboText = addA(
      this.add
        .text(width / 2, 166, '', {
          fontFamily: font,
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#09050f',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      63,
    );

    // Clean pulsing ground telegraph lane (zero text colliding with the hero's face!)
    const status = this.children.list.filter((object) => !statusStart.has(object));
    this.arenaStatus = this.add.container(width / 2, 122, status).setScrollFactor(0).setDepth(61);
    status.forEach((object) => {
      const node = object as Phaser.GameObjects.Image;
      node.setPosition(node.x - width / 2, node.y - 122);
    });
    before.add(this.arenaStatus);
    this.arenaTelegraphLine = addA(
      this.add.rectangle(ARENA_BOSS_X / 2, ARENA_GROUND_Y - 26, ARENA_BOSS_X - 40, 18, ch.arenaAccent, 0.36).setVisible(false),
      51,
    );
    this.arenaTelegraphWarn = addA(
      this.add
        .text(ARENA_BOSS_X, ARENA_BOSS_Y - 122, '', {
          fontFamily: font,
          fontSize: 38,
          fontStyle: 'bold',
          color: '#fef08a',
          stroke: '#991b1b',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setVisible(false),
      64,
    );

    this.arenaHeroShadow = addA(this.add.ellipse(230, ARENA_GROUND_Y + 4, 76, 20, 0x000000, 0.48), 50);
    this.arenaHero = addA(this.add.image(230, ARENA_GROUND_Y - 40, this.heroFrames[0]).setScale(1.85), 55);

    addA(this.add.ellipse(ARENA_BOSS_X, ARENA_GROUND_Y + 6, 152, 30, 0x000000, 0.55), 50);
    this.arenaBoss = addA(this.add.image(ARENA_BOSS_X, ARENA_BOSS_Y - 10, `px-${ch.bossKind}-0`).setScale(2.05).setFlipX(true), 54);
    this.arenaBossEvoRig?.destroy();
    this.arenaBossEvoRig = createBossEvoRig(this, this.arenaBoss, this.arenaBossEvo, {
      baseScale: 2.05,
      screenSpace: true,
      depthBehind: 53,
      depthFront: 56,
    });
    this.arenaBossEvoRig.syncPosition(this.arenaBoss.x, this.arenaBoss.y);

    // Dramatic entrance banner (+ Finale tag on Episode V, or Wave Banner in Boss Rush!)
    const bannerLabel = this.isBossRush
      ? `${this.kit.t('bossRush.wave')} ${this.bossRushWave}  —  ${bossName}`
      : this.kit.t('bossEnter');
    const banner = addA(
      this.add
        .text(width / 2, height / 2 - 60, bannerLabel, {
          fontFamily: font,
          fontSize: this.isBossRush ? '36px' : '46px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#09050f',
          strokeThickness: 7,
        })
        .setOrigin(0.5),
      80,
    );
    this.tweens.add({ targets: banner, y: banner.y - 30, alpha: 0, duration: 950, ease: 'Cubic.easeOut', onComplete: () => banner.destroy() });
    if (this.stage.isFinale && !this.isBossRush) {
      const finBanner = addA(
        this.add
          .text(width / 2, height / 2 - 12, this.kit.t('finaleTag'), {
            fontFamily: font,
            fontSize: '26px',
            fontStyle: 'bold',
            color: '#fda4af',
            stroke: '#09050f',
            strokeThickness: 5,
          })
          .setOrigin(0.5),
        80,
      );
      this.tweens.add({ targets: finBanner, y: finBanner.y - 24, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => finBanner.destroy() });
    }
    if (preserveCombo && this.arenaCombo > 0) {
      const heroic = this.hero.weaponPassive === 'heroic';
      const nextMult = bossComboMultiplier(this.arenaCombo, heroic);
      this.arenaComboText.setText(`${this.arenaCombo} COMBO  •  NEXT ${nextMult.toFixed(1)}x DMG`);
    }

    const arena = this.children.list.filter((object) => !before.has(object));
    this.arenaLayer = this.add.container(0, 0, arena).setScrollFactor(0).setDepth(40);
    this.arenaLayer.sort('depth');
    this.reflowArena();
    this.jumpButton?.setVisible(true);
    this.controlsHintText.setText(this.controlsHint());
    this.syncMusicIntensity();
  }

  private currentBossDisplayName(): string {
    const base = this.kit.t(`boss.${this.stage.chapter.bossKind}`);
    const evo = this.arenaBossEvo ?? getBossEvo(this.stage.episodeIndex);
    const evoLabel = evo.titleKey ? this.kit.t(evo.titleKey) : '';
    return formatBossName(base, evo, evoLabel, this.stage.roman);
  }

  private exitBossArena(): void {
    this.arenaBossEvoRig?.destroy();
    this.arenaBossEvoRig = null;
    for (const fb of this.fireballs) {
      fb.obj.destroy();
      fb.glow.destroy();
    }
    this.fireballs = [];
    this.arenaLayer?.destroy();
    this.arenaBackdrop?.destroy();
    this.arenaStatus?.destroy();
    this.arenaLayer = undefined;
    this.arenaBackdrop = undefined;
    this.jumpButton?.setVisible(false);
    this.mode = 'overworld';
    this.castleReentryCooldown = 1.6;
    this.heroSprite.setPosition(CASTLE_POS.x - 120, CASTLE_POS.y);
    this.controlsHintText.setText(this.controlsHint());
    this.kit.audio.sfx('click');
    this.syncMusicIntensity();
  }

  private tryArenaJump(): void {
    if (this.pausedByUser || this.runEnded || this.mode !== 'boss' || !this.arenaHero || this.arenaKnockbackTimer > 0) return;
    const grounded = this.arenaHero.y >= ARENA_GROUND_Y - 36;
    if (grounded) this.arenaJumpsUsed = 0;
    if (this.arenaJumpsUsed >= this.hero.maxArenaJumps) return;

    const isMidairJump = this.arenaJumpsUsed > 0;
    this.arenaJumpsUsed += 1;
    this.arenaHeroVy = isMidairJump ? -540 : -570;
    this.kit.audio.sfx(isMidairJump ? 'rush' : 'click');

    if (isMidairJump) {
      // Gothic crimson-violet shadow ring for Demon Prince's double jump!
      const ring = this.add
        .ellipse(this.arenaHero.x, this.arenaHero.y + 24, 54, 16, 0xf43f5e, 0.45)
        .setStrokeStyle(2, 0xe2e8f0, 0.85)
        .setScrollFactor(0)
        .setDepth(54);
      this.addArenaEffect(ring);
      this.tweens.add({ targets: ring, scaleX: 1.5, scaleY: 1.4, alpha: 0, duration: 240, onComplete: () => ring.destroy() });
    }
  }

  private updateBossArena(dt: number): void {
    const vec = this.inputCtrl.vector();
    this.arenaKnockbackTimer = Math.max(0, this.arenaKnockbackTimer - dt);
    this.arenaBossHitCooldown = Math.max(0, this.arenaBossHitCooldown - dt);

    // Touch/joystick upward jump support (latched so holding Up doesn't burn double-jump immediately)
    if (vec.y < -0.65) {
      if (!this.arenaTouchUpLatched) {
        this.arenaTouchUpLatched = true;
        this.tryArenaJump();
      }
    } else if (vec.y > -0.35) {
      this.arenaTouchUpLatched = false;
    }

    // Horizontal movement or Dash-Slash!
    if (this.arenaKnockbackTimer > 0) {
      this.arenaHero.x += this.arenaHeroVx * dt;
      this.arenaHeroVx *= Math.pow(0.08, dt);
    } else if (this.dashTimeLeft > 0) {
      const dashSpeed = this.hero.moveSpeed * 2.65;
      this.arenaHero.x += dashSpeed * dt; // Horizontal dash-slash always drives aggressively right toward the Demon Lord!
      this.arenaHero.setFlipX(false);
      if (Math.random() < 0.75) this.spawnDashAfterimage(this.arenaHero, true);
    } else {
      const moveVx = vec.x * this.hero.moveSpeed * 1.15;
      this.arenaHero.x += moveVx * dt;
      if (Math.abs(vec.x) > 0.08) this.arenaHero.setFlipX(vec.x < 0);
    }

    // Gravity & Floor clamping
    this.arenaHeroVy += 1550 * dt;
    this.arenaHero.y += this.arenaHeroVy * dt;
    if (this.arenaHero.y >= ARENA_GROUND_Y - 34) {
      this.arenaHero.y = ARENA_GROUND_Y - 34;
      this.arenaHeroVy = 0;
      this.arenaJumpsUsed = 0;
    }

    this.arenaHero.x = Phaser.Math.Clamp(this.arenaHero.x, 42, ARENA_BOSS_X - 30);
    this.arenaHeroShadow.setPosition(this.arenaHero.x, ARENA_GROUND_Y + 4);

    // Hero animation
    if (this.dashTimeLeft > 0 || Math.abs(vec.x) > 0.1) {
      this.animClock += dt * (this.dashTimeLeft > 0 ? 20 : 12);
      this.arenaHero.setTexture(this.heroFrames[Math.floor(this.animClock) % 2]);
    } else {
      this.arenaHero.setTexture(this.heroFrames[0]);
    }
    this.arenaHero.setAlpha(this.invulnLeft > 0 ? (Math.floor(this.time.now / 60) % 2 === 0 ? 0.5 : 1) : 1);

    // Retreat check on far-left door (disabled in Boss Rush since there is no overworld)
    if (!this.isBossRush && this.arenaHero.x <= 56 && vec.x < -0.2) {
      this.exitBossArena();
      return;
    }

    if (this.bossRushTransitioning) return;

    // Boss hovering animation & fireball telegraph/launch
    const bKind = this.stage.chapter.bossKind;
    this.arenaBossAnimClock += dt * 3.2;
    this.arenaBoss.setTexture(`px-${bKind}-${Math.floor(this.arenaBossAnimClock) % 2}`);
    this.arenaBoss.y = ARENA_BOSS_Y + Math.sin(this.arenaBossAnimClock * 1.4) * 12;
    this.arenaBossEvoRig?.syncPosition(this.arenaBoss.x, this.arenaBoss.y);

    if (this.arenaBossCharging > 0) {
      this.arenaBossCharging -= dt;
      const blink = Math.floor(this.time.now / 65) % 2 === 0;
      this.arenaBoss.setTint(blink ? this.stage.chapter.arenaAccent : (this.arenaBossEvo?.tint ?? 0xffffff));
      const warnY = ARENA_GROUND_Y - 26 - this.arenaPendingOffsetY;
      this.arenaTelegraphLine?.setPosition(ARENA_BOSS_X / 2, warnY).setVisible(true).setAlpha(blink ? 0.45 : 0.16);
      this.arenaTelegraphWarn?.setPosition(ARENA_BOSS_X - 115, warnY - 34).setVisible(true).setAlpha(blink ? 1 : 0.55);
      if (this.arenaBossCharging <= 0) {
        if (this.arenaBossEvo?.tint != null) this.arenaBoss.setTint(this.arenaBossEvo.tint);
        else this.arenaBoss.clearTint();
        this.arenaTelegraphLine?.setVisible(false);
        this.arenaTelegraphWarn?.setVisible(false);
        this.spawnBossFireball();
      }
    } else {
      this.arenaBossAttackTimer -= dt;
      if (this.arenaBossAttackTimer <= 0) {
        const slowed = this.hero.weaponPassive === 'frostSlow';
        const evoTier = this.arenaBossEvo?.tier ?? 1;
        const tempoStep = this.isBossRush ? this.bossRushWave : this.meta.loop;
        const loopTempo = Math.min(0.65, Math.max(0, tempoStep - 1) * 0.015 + (evoTier >= 4 ? 0.08 : 0));
        const baseCharge = Math.max(0.45, 0.65 - loopTempo * 0.25);
        const baseAtkCd = Math.max(1.2, 2.05 - loopTempo);
        this.arenaBossCharging = slowed ? baseCharge * 1.3 : baseCharge;
        this.arenaBossAttackTimer = slowed ? baseAtkCd * 1.3 : baseAtkCd;
        if (
          this.stage.chapter.bossPattern === 'iceDual' ||
          this.stage.chapter.bossPattern === 'seraphBarrage' ||
          evoTier >= 3
        ) {
          this.bossPatternFlip = !this.bossPatternFlip;
          this.arenaPendingOffsetY = this.bossPatternFlip ? 0 : 88;
        } else {
          this.arenaPendingOffsetY = 0;
        }
        this.kit.audio.sfx('click');
      }
    }

    // Update Boss fireballs (animated 2-frame pixel fireballs!)
    const fbFrame = Math.floor(this.time.now / 90) % 2;
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.x += fb.vx * dt;
      fb.obj.setPosition(fb.x, fb.y);
      fb.obj.setTexture(fbFrame === 0 ? 'px-fireball-0' : 'px-fireball-1');
      fb.glow.setPosition(fb.x, fb.y);

      if (
        this.invulnLeft <= 0 &&
        Phaser.Math.Distance.Between(this.arenaHero.x, this.arenaHero.y, fb.x, fb.y) < 38
      ) {
        // Aegis King armor barrier: absorbs 1 fireball completely without breaking Combo!
        if (this.hero.bossBarrierHits > 0) {
          this.hero.bossBarrierHits -= 1;
          this.invulnLeft = 0.45;
          this.kit.audio.sfx('medal');
          this.popArenaText(this.arenaHero.x, this.arenaHero.y - 46, 'BARRIER!', '#facc15', 26);
          fb.obj.destroy();
          fb.glow.destroy();
          this.fireballs.splice(i, 1);
          continue;
        }
        // Evasion check: dodging a Boss fireball keeps Boss Combo alive!
        if (Math.random() < this.hero.evaChance) {
          this.invulnLeft = 0.35;
          this.kit.audio.sfx('nearMiss');
          this.popArenaText(this.arenaHero.x, this.arenaHero.y - 46, this.kit.t('missTag'), '#2dd4bf', 26);
          if (this.hero.armorPassive === 'phantom') {
            this.arenaCombo += 1;
            const heroic = this.hero.weaponPassive === 'heroic';
            const nextMult = bossComboMultiplier(this.arenaCombo, heroic);
            const maxCap = heroic ? 2.5 : 2.0;
            this.arenaComboText
              ?.setColor(nextMult >= maxCap ? '#f43f5e' : '#38bdf8')
              .setText(`${this.arenaCombo} COMBO  •  NEXT ${nextMult.toFixed(1)}x DMG${nextMult >= maxCap ? ' MAX!' : ''}`);
          }
          if (this.hero.shieldPassive === 'reflect' && this.bossHp > 0) {
            const refDmg = Math.min(this.bossHp, Math.max(5, Math.round(totalAtk(this.hero) * 0.8)));
            this.bossHp = Math.max(0, this.bossHp - refDmg);
            this.popArenaText(ARENA_BOSS_X - 24, ARENA_BOSS_Y - 56, `-${refDmg}`, '#c084fc', 26);
            this.arenaBossHpFill.width = Math.max(0, 540 * (this.bossHp / this.bossMaxHp));
            this.arenaBossHpText.setText(`${this.kit.t(`boss.${this.stage.chapter.bossKind}`)}  ${this.bossHp} / ${this.bossMaxHp}`);
            if (this.bossHp <= 0) {
              fb.obj.destroy();
              fb.glow.destroy();
              this.fireballs.splice(i, 1);
              this.kills += 1;
              if (this.isBossRush) {
                this.handleBossRushWaveClear();
              } else {
                this.playBossVictoryCelebration();
              }
              return;
            }
          }
          fb.obj.destroy();
          fb.glow.destroy();
          this.fireballs.splice(i, 1);
          continue;
        }
        const dmg = bossFireballDamage(this.hero, this.bossSpec);
        this.hero.hp = Math.max(0, this.hero.hp - dmg);
        const hadCombo = this.arenaCombo > 0;
        this.arenaCombo = 0;
        this.arenaComboText?.setText('');
        this.invulnLeft = 0.5;
        this.arenaHeroVx = -380;
        this.arenaHeroVy = -165;
        this.arenaKnockbackTimer = 0.24;
        this.fx.flash(0xf43f5e, 140);
        this.fx.shake(0.32);
        this.kit.audio.sfx('shieldBreak');
        this.popArenaText(this.arenaHero.x, this.arenaHero.y - 42, `-${dmg}`, '#f43f5e', 26);
        if (hadCombo) {
          this.popArenaText(this.arenaHero.x, this.arenaHero.y - 78, this.kit.t('comboBreak'), '#fda4af', 24);
        }
        fb.obj.destroy();
        fb.glow.destroy();
        this.fireballs.splice(i, 1);
        if (this.hero.hp <= 0) {
          this.kit.audio.sfx('death');
          this.endRun('defeated');
          return;
        }
        continue;
      }

      if (fb.x < -40) {
        fb.obj.destroy();
        fb.glow.destroy();
        this.fireballs.splice(i, 1);
      }
    }

    // Hero Horizontal Dash-Attack collision with Demon Lord!
    if (
      this.arenaBossHitCooldown <= 0 &&
      Math.abs(this.arenaHero.x - this.arenaBoss.x) < 92 &&
      Math.abs(this.arenaHero.y - this.arenaBoss.y) < 96
    ) {
      this.handleArenaBossCollision();
    }
  }

  private spawnBossFireball(): void {
    const pattern = this.stage.chapter.bossPattern;
    const evoTier = this.arenaBossEvo?.tier ?? 1;
    this.arenaBossVolleyCount += 1;
    const loopSpeedMult = 1 + Math.min(0.4, Math.max(0, this.meta.loop - 1) * 0.009) + (evoTier >= 4 ? 0.08 : 0);
    const frostMult = this.hero.weaponPassive === 'frostSlow' ? 0.7 : 1;
    const speedScale = loopSpeedMult * frostMult;
    const launchOrb = (offsetY: number, speed: number, coreColor: number, rimColor: number) => {
      const startX = ARENA_BOSS_X - 78;
      const startY = ARENA_GROUND_Y - 30 - offsetY;
      const glow = this.add.circle(startX, startY, 26, rimColor, 0.36).setScrollFactor(0).setDepth(52);
      const obj = this.add.image(startX, startY, 'px-fireball-0').setScale(1.15).setScrollFactor(0).setDepth(53);
      if (coreColor !== 0xfacc15 && coreColor !== 0xfef08a) obj.setTint(coreColor);
      this.addArenaEffect(obj, glow);
      this.fireballs.push({ obj, glow, x: startX, y: startY, vx: -Math.round(speed * speedScale) });
    };

    if (pattern === 'iceDual') {
      launchOrb(this.arenaPendingOffsetY, 500, 0xe0f2fe, 0x38bdf8);
      if (evoTier >= 2 && this.arenaBossVolleyCount % 2 === 0) {
        this.time.delayedCall(260, () => {
          if (this.mode === 'boss' && !this.runEnded) launchOrb(this.arenaPendingOffsetY, 520, 0xffffff, 0x38bdf8);
        });
      }
    } else if (pattern === 'magmaVolley') {
      launchOrb(this.arenaPendingOffsetY, 520, 0xfef08a, 0xf97316);
      this.time.delayedCall(260, () => {
        if (this.mode === 'boss' && !this.runEnded) launchOrb(this.arenaPendingOffsetY === 0 ? 20 : 88, 540, 0xfef08a, 0xdc2626);
      });
    } else if (pattern === 'cyberLaser') {
      // Chapter 4 Cyber Mech: ultra-fast cyan plasma pulse!
      launchOrb(this.arenaPendingOffsetY, 620, 0xffffff, 0x22d3ee);
      this.time.delayedCall(200, () => {
        if (this.mode === 'boss' && !this.runEnded) launchOrb(this.arenaPendingOffsetY, 640, 0xf0abfc, 0xa21caf);
      });
    } else if (pattern === 'seraphBarrage') {
      // Chapter 5 Void Seraph: high-low celestial light barrage!
      launchOrb(this.arenaPendingOffsetY, 560, 0xfef08a, 0xfacc15);
      this.time.delayedCall(280, () => {
        if (this.mode === 'boss' && !this.runEnded) launchOrb(this.arenaPendingOffsetY === 0 ? 88 : 0, 560, 0xe9d5ff, 0x7c3aed);
      });
    } else {
      // Chapter 1 Demon Lord: Episode II+ fires staggered double-shot on even volleys, Episode V fires finale combo!
      launchOrb(this.arenaPendingOffsetY, 470, 0xfacc15, 0xef4444);
      if (evoTier >= 2 && (evoTier >= 5 || this.arenaBossVolleyCount % 2 === 0)) {
        const secondOffset = evoTier >= 5 ? (this.arenaPendingOffsetY === 0 ? 88 : 0) : this.arenaPendingOffsetY;
        this.time.delayedCall(260, () => {
          if (this.mode === 'boss' && !this.runEnded) launchOrb(secondOffset, 500, 0xfef08a, 0xf97316);
        });
      }
    }
    this.kit.audio.sfx('rush');
  }

  private handleArenaBossCollision(): void {
    const isDashing = this.dashTimeLeft > 0;
    const heroic = this.hero.weaponPassive === 'heroic';
    const maxCap = heroic ? 2.5 : 2.0;
    const hitMult = bossComboMultiplier(this.arenaCombo, heroic);
    const res = resolveBossDashHit(this.hero, this.bossHp, this.bossSpec, isDashing, this.arenaCombo);
    this.bossHp = res.remainingBossHp;
    this.arenaCombo += 1;
    const nextMult = bossComboMultiplier(this.arenaCombo, heroic);
    if (this.arenaComboText) {
      const color = nextMult >= maxCap ? '#f43f5e' : nextMult >= 1.6 ? '#fb923c' : '#facc15';
      const maxTag = nextMult >= maxCap ? ' MAX!' : '';
      this.arenaComboText
        .setColor(color)
        .setText(`${this.arenaCombo} COMBO  •  NEXT ${nextMult.toFixed(1)}x DMG${maxTag}`)
        .setScale(1.32);
      this.tweens.add({ targets: this.arenaComboText, scale: 1, duration: 220, ease: 'Back.easeOut' });
    }
    if (this.invulnLeft <= 0) {
      this.hero.hp = Math.max(0, this.hero.hp - res.dmgToHero);
    }
    if (res.lifestealHealed > 0 && this.hero.hp > 0) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + res.lifestealHealed);
      this.popArenaText(this.arenaHero.x, this.arenaHero.y - 70, `+${res.lifestealHealed} HP`, '#34d399', 20);
    }
    if (res.evaded) {
      this.popArenaText(this.arenaHero.x, this.arenaHero.y - 46, this.kit.t('missTag'), '#2dd4bf', 24);
    }

    this.arenaBossHitCooldown = 0.32;
    this.dashTimeLeft = 0;

    // Dramatic knockback arc back to the left so player can dash right back in!
    this.arenaHeroVx = -540;
    this.arenaHeroVy = -260;
    this.arenaKnockbackTimer = 0.28;

    // Boss flash + recoil + sparks
    this.arenaBoss.setTintFill(0xffffff);
    this.time.delayedCall(90, () => {
      if (this.arenaBoss?.active) {
        if (this.arenaBossEvo?.tint != null) this.arenaBoss.setTint(this.arenaBossEvo.tint);
        else this.arenaBoss.clearTint();
      }
    });
    this.tweens.add({ targets: this.arenaBoss, x: ARENA_BOSS_X + 26, duration: 75, yoyo: true });

    this.fx.shake(isDashing ? 0.55 : 0.35);
    this.spawnSlashArc(ARENA_BOSS_X - 34, ARENA_BOSS_Y - 12, -0.15, isDashing ? 1.85 : 1.35, isDashing ? 0xfacc15 : 0x38bdf8, true);
    void this.fx.hitStop(isDashing ? 75 : 45);
    const multTag = hitMult > 1.01 ? ` (${hitMult.toFixed(1)}x!)` : '';
    this.popArenaText(
      ARENA_BOSS_X - 24,
      ARENA_BOSS_Y - 56,
      isDashing ? `${this.kit.t('critTag')} -${res.dmgToBoss}${multTag}` : `-${res.dmgToBoss}${multTag}`,
      isDashing ? '#facc15' : '#fef08a',
      isDashing ? 34 : 26,
    );
    if (!res.bossDefeated && needsSharpening(this.hero, this.bossSpec)) {
      this.showArmorHint();
    }
    if (res.lightningDmg > 0) {
      this.popArenaText(ARENA_BOSS_X + 18, ARENA_BOSS_Y - 92, `-${res.lightningDmg}`, '#38bdf8', 24);
    }
    if (res.dmgToHero > 0 && this.invulnLeft <= 0) {
      this.popArenaText(this.arenaHero.x, this.arenaHero.y - 46, `-${res.dmgToHero}`, '#f43f5e', 24);
    }

    // Update Boss HP bar immediately
    this.arenaBossHpFill.width = Math.max(0, 540 * (this.bossHp / this.bossMaxHp));
    this.arenaBossHpText.setText(`${this.currentBossDisplayName()}  ${this.bossHp} / ${this.bossMaxHp}`);

    if (res.bossDefeated) {
      this.kills += 1;
      if (this.isBossRush) {
        this.handleBossRushWaveClear();
      } else {
        this.playBossVictoryCelebration();
      }
      return;
    }

    if (!res.heroSurvived && this.invulnLeft <= 0) {
      this.kit.audio.sfx('death');
      this.endRun('defeated');
      return;
    }

    this.kit.audio.sfx(isDashing ? 'medal' : 'shieldBreak');
  }

  private handleBossRushWaveClear(): void {
    this.bossRushSlain += 1;
    this.bossRushTransitioning = true;
    this.arenaBossCharging = 0;
    this.arenaTelegraphLine?.setVisible(false);
    this.arenaTelegraphWarn?.setVisible(false);
    for (const fb of this.fireballs) {
      fb.obj.destroy();
      fb.glow.destroy();
    }
    this.fireballs = [];

    // Reward: +8s bonus time, +35% Max HP heal, refresh Aegis barrier!
    this.timeLeft += BALANCE.bossRushKillBonusSec;
    const healAmt = Math.round(this.hero.maxHp * BALANCE.bossRushKillHealRatio);
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healAmt);
    if (this.hero.armorPassive === 'barrier') this.hero.bossBarrierHits = 1;

    this.kit.audio.sfx('medal');
    this.fx.flash(0xfacc15, 220);
    this.fx.shake(0.5);
    if (this.arenaBoss?.active) {
      this.arenaBoss.setVisible(false);
      this.arenaBossEvoRig?.setVisible(false);
    }
    this.popArenaText(
      this.scale.width / 2,
      this.scale.height / 2 - 48,
      `#${this.bossRushSlain} ${this.kit.t('bossRush.waveClear')}  +${BALANCE.bossRushKillBonusSec}s  +${healAmt} HP`,
      '#facc15',
      30,
      true,
    );
    this.updateHud();

    this.time.delayedCall(720, () => {
      if (this.runEnded || !this.scene.isActive()) return;
      this.arenaBossEvoRig?.destroy();
      this.arenaBossEvoRig = null;
      this.bossRushWave += 1;
      this.stage = getBossRushStage(this.bossRushWave);
      this.bossSpec = makeBossRushEnemy(this.bossRushWave);
      this.bossHp = this.bossSpec.hp;
      this.bossMaxHp = this.bossSpec.hp;
      if (this.stageHudText?.active) {
        this.stageHudText.setText(
          `${this.kit.t('bossRush.wave')} ${this.bossRushWave}  •  ${this.kit.t('bossRush.slainShort')} ${this.bossRushSlain}`,
        );
      }
      this.mode = 'overworld';
      this.bossRushTransitioning = false;
      this.enterBossArena(true);
      this.updateHud();
    });
  }

  private addArenaEffect(...objects: Phaser.GameObjects.GameObject[]): void {
    this.arenaLayer?.add(objects).sort('depth');
  }

  private showArmorHint(): void {
    if (this.time.now < this.armorHintUntil) return;
    this.armorHintUntil = this.time.now + 1900;
    const { portrait } = this.layout;
    this.popArenaText(this.scale.width / 2, portrait ? 470 : 270, this.kit.t('armored'), '#7dd3fc', portrait ? 36 : 34, true, 1200);
  }

  private popArenaText(x: number, y: number, text: string, color: string, size: number, screenSpace = false, holdMs = 0): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: this.kit.theme.font,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        stroke: '#09050f',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(85);
    if (this.mode === 'boss' && !screenSpace) this.addArenaEffect(t);
    this.tweens.add({ targets: t, y: y - 55, alpha: 0, delay: holdMs, duration: 680, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  private tryDash(): void {
    if (this.pausedByUser || this.dashCooldownLeft > 0 || this.runEnded) return;
    this.dashTimeLeft = this.mode === 'boss' ? 0.26 : 0.22;
    this.dashCooldownLeft = this.hero.dashCooldownMs;
    this.dashHitEnemies.clear();
    this.kit.audio.sfx('rush');
    if (this.mode === 'overworld') {
      this.fx.burst(this.heroSprite.x, this.heroSprite.y, { color: 0x38bdf8, count: 10, speed: 220, lifespanMs: 260 });
    }
  }

  private spawnDashAfterimage(target: Phaser.GameObjects.Image, screenSpace: boolean): void {
    const ghost = this.add
      .image(target.x, target.y, target.texture.key)
      .setScale(target.scaleX, target.scaleY)
      .setFlipX(target.flipX)
      .setTint(0xfacc15)
      .setAlpha(0.55)
      .setDepth(screenSpace ? 54 : 11);
    if (screenSpace) this.addArenaEffect(ghost.setScrollFactor(0));
    this.tweens.add({ targets: ghost, alpha: 0, scaleX: target.scaleX * 0.9, duration: 200, onComplete: () => ghost.destroy() });
  }

  /** Shortest distance from point (px, py) to segment (ax, ay) -> (bx, by) to prevent high-speed tunneling. */
  private static distPointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
    const t = Phaser.Math.Clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  private updateEnemies(dt: number): void {
    const hitRadius = this.dashTimeLeft > 0 ? 54 : 48;
    const ax = this.heroPrevX || this.heroSprite.x;
    const ay = this.heroPrevY || this.heroSprite.y;
    const bx = this.heroSprite.x;
    const by = this.heroSprite.y;

    for (const e of this.enemies) {
      e.bumpCooldown = Math.max(0, e.bumpCooldown - dt);
      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.alive = true;
          e.hp = e.maxHp;
          e.sprite.setPosition(e.homeX, e.homeY).setVisible(true);
          e.hpBg.setVisible(true);
          e.hpFill.setVisible(true);
          e.label.setVisible(true);
          this.syncEnemyVisuals(e);
        }
        continue;
      }

      e.wanderPhase += dt * 3.2;
      const bobX = Math.sin(e.wanderPhase) * 24;
      const bobY = Math.cos(e.wanderPhase * 1.4) * 14;
      e.sprite.setPosition(e.homeX + bobX, e.homeY + bobY);

      const frame = Math.floor(e.wanderPhase * 1.5) % 2;
      e.sprite.setTexture(mobTextureKey(this.stage.chapter.id, e.spec.id as OverworldMobId, frame));
      this.syncEnemyVisuals(e);

      // Dash-Slash ALWAYS connects once per dash (even right after a normal bump!) so dashing never phases through a mob!
      const canDashBypass = this.dashTimeLeft > 0 && !this.dashHitEnemies.has(e);
      if ((e.bumpCooldown <= 0 || canDashBypass) && PlayScene.distPointToSegment(e.sprite.x, e.sprite.y, ax, ay, bx, by) < hitRadius) {
        if (this.dashTimeLeft > 0) this.dashHitEnemies.add(e);
        this.handleBump(e);
        if (this.runEnded) return;
      }
    }
  }

  private syncEnemyVisuals(e: EnemyEntity): void {
    const barW = this.isMobile ? 56 : 44;
    const barY = e.sprite.y - (this.isMobile ? 38 : 30);
    e.hpBg.setPosition(e.sprite.x, barY);
    e.hpFill.setPosition(e.sprite.x - barW / 2 + 1, barY);
    e.hpFill.width = Math.max(0, (barW - 2) * (e.hp / e.maxHp));
    e.label.setPosition(e.sprite.x, barY - (this.isMobile ? 15 : 11));
    e.label.setText(`HP ${e.hp}`);
    e.timeIcon.setPosition(e.label.x - e.label.width / 2 - 11, e.label.y).setVisible(!e.timeClaimed);
  }

  private handleBump(e: EnemyEntity): void {
    const isDashing = this.dashTimeLeft > 0;
    const res = resolveBumpClash(this.hero, e.hp, e.spec, Math.random, isDashing);
    e.hp = res.remainingEnemyHp;
    if (this.invulnLeft <= 0) {
      this.hero.hp = Math.max(0, this.hero.hp - res.heroDamageTaken);
    }
    if (res.lifestealHealed > 0 && this.hero.hp > 0) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + res.lifestealHealed);
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 48, `+${res.lifestealHealed}`, { color: 0x34d399, size: 18 });
    }
    if (res.evaded) {
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 36, this.kit.t('missTag'), { color: 0x2dd4bf, size: 20 });
    }

    const midX = (this.heroSprite.x + e.sprite.x) / 2;
    const midY = (this.heroSprite.y + e.sprite.y) / 2;
    const slashAngle = Phaser.Math.Angle.Between(this.heroSprite.x, this.heroSprite.y, e.sprite.x, e.sprite.y);
    this.spawnSlashArc(midX, midY, slashAngle, isDashing || res.critTriggered ? 1.35 : 1.05, res.critTriggered || isDashing ? 0xfacc15 : 0x38bdf8, false);

    this.fx.burst(midX, midY, { color: res.critTriggered || isDashing || res.oneShot ? 0xfacc15 : 0xf43f5e, count: isDashing ? 18 : 14, speed: 320, lifespanMs: 360 });
    const dmgLabel = res.critTriggered
      ? `${this.kit.t('critTag')} -${res.enemyDamageDealt}!`
      : isDashing
        ? `-${res.enemyDamageDealt}!`
        : `-${res.enemyDamageDealt}`;
    this.fx.popText(e.sprite.x, e.sprite.y - 24, dmgLabel, {
      color: res.critTriggered || isDashing ? 0xfacc15 : 0xfef08a,
      size: res.critTriggered || isDashing ? 28 : 24,
    });
    if (res.heroDamageTaken > 0 && this.invulnLeft <= 0) {
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 28, `-${res.heroDamageTaken}`, { color: 0xf43f5e, size: 22 });
    }

    // Thunder Axe passive: Chain Lightning zaps up to 2 nearby mobs!
    if (this.hero.weaponPassive === 'chainLightning') {
      const zapDmg = Math.max(4, Math.round(totalAtk(this.hero) * 0.5));
      let zapped = 0;
      for (const other of this.enemies) {
        if (other === e || !other.alive || zapped >= 2) continue;
        if (Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, other.sprite.x, other.sprite.y) <= 170) {
          zapped += 1;
          const bolt = this.add.graphics().setDepth(30);
          bolt.lineStyle(4, 0xfde047, 0.95);
          bolt.lineBetween(e.sprite.x, e.sprite.y, other.sprite.x, other.sprite.y);
          this.tweens.add({ targets: bolt, alpha: 0, duration: 180, onComplete: () => bolt.destroy() });
          other.hp = Math.max(0, other.hp - zapDmg);
          this.fx.popText(other.sprite.x, other.sprite.y - 24, `-${zapDmg}`, { color: 0xfde047, size: 20 });
          if (other.hp <= 0) {
            this.defeatMonster(other);
          } else {
            this.syncEnemyVisuals(other);
          }
        }
      }
    }

    if (!res.oneShot) {
      // Stop dash on surviving enemy so hero bounces off cleanly instead of phasing through
      this.dashTimeLeft = 0;
      const angle = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.heroSprite.x, this.heroSprite.y);
      // Mutual knockback: both Hero and surviving Monster recoil cleanly apart!
      this.heroSprite.setPosition(
        Phaser.Math.Clamp(this.heroSprite.x + Math.cos(angle) * 22, 36, WORLD_W - 36),
        Phaser.Math.Clamp(this.heroSprite.y + Math.sin(angle) * 22, 108, WORLD_H - 40),
      );
      e.homeX = Phaser.Math.Clamp(e.homeX - Math.cos(angle) * 24, 60, WORLD_W - 60);
      e.homeY = Phaser.Math.Clamp(e.homeY - Math.sin(angle) * 24, 120, WORLD_H - 60);
      e.sprite.setPosition(e.homeX, e.homeY);
      e.sprite.setTintFill(0xffffff);
      this.time.delayedCall(80, () => {
        if (!e.sprite.active) return;
        if (e.timeClaimed) e.sprite.setTint(0x9296a7);
        else e.sprite.clearTint();
      });
      this.syncEnemyVisuals(e);
      e.bumpCooldown = 0.22;
      this.fx.shake(0.22);
      void this.fx.hitStop(35);
    } else {
      this.fx.shake(0.12);
    }

    if (!res.heroSurvived && this.invulnLeft <= 0) {
      this.kit.audio.sfx('death');
      this.endRun('defeated');
      return;
    }

    if (res.enemyDefeated) {
      this.defeatMonster(e);
    } else {
      this.kit.audio.sfx('shieldBreak');
      this.syncEnemyVisuals(e);
    }
  }

  private defeatMonster(enemy: EnemyEntity): void {
    enemy.alive = false;
    enemy.respawnTimer = 5.5;
    enemy.sprite.setVisible(false).setTint(0x9296a7);
    enemy.hpBg.setVisible(false);
    enemy.hpFill.setVisible(false);
    enemy.label.setVisible(false);
    enemy.timeIcon.setVisible(false);
    this.kills++;
    const { levelsGained, xpGained } = grantXp(this.hero, enemy.spec.xp);
    const seconds = claimMonsterSeconds(enemy, enemy.spec.zone, this.hero.secondsMultiplier);
    this.timeLeft += seconds;
    if (seconds) {
      this.trackerStep |= 1;
      const camera = this.cameras.main;
      this.animateSeconds(`+${seconds.toFixed(1)}s`, enemy.sprite.x - camera.scrollX, enemy.sprite.y - camera.scrollY);
    }
    this.kit.audio.sfx(levelsGained ? 'medal' : 'pickup');
    this.fx.popText(enemy.sprite.x, enemy.sprite.y + 8, `+${xpGained} XP`, { color: 0x86efac, size: 18 });
    this.triggerPrinceKillGrowth();
    if (levelsGained) {
      this.spawnLevelUpPillar();
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 54, `${this.kit.t('levelUp')} LV ${this.hero.level}`, {
        color: 0xfacc15, size: 26,
      });
    }
  }

  private animateSeconds(label: string, x: number, y: number, spent = false): void {
    const text = this.add.text(x, y, label, {
      fontFamily: this.kit.theme.font, fontSize: '25px', fontStyle: 'bold',
      color: spent ? '#fda4af' : '#67e8f9', stroke: '#13092b', strokeThickness: 5,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(109);
    this.tweens.add({
      targets: text, x: this.timerText.x, y: spent ? this.timerText.y + 42 : this.timerText.y,
      alpha: 0.35, duration: 520, ease: 'Quad.easeInOut', onComplete: () => text.destroy(),
    });
  }

  private triggerPrinceKillGrowth(): void {
    const g = applyPrinceKillGrowth(this.hero, this.kills);
    if (g.polishedWeapon || g.polishedArmor) {
      this.kit.audio.sfx('medal');
      this.fx.popText(
        this.heroSprite.x,
        this.heroSprite.y - 68,
        `${this.kit.t('prince.killPolish')} LV ${this.hero.weaponPolishLv}`,
        { color: 0xf43f5e, size: 22 },
      );
      if (g.hitMaxWeapon) {
        const res = unlockWeaponSkin(this.meta, this.hero.weaponId);
        if (res.newlyUnlocked) {
          this.meta = res.meta;
          this.skinsUnlockedThisRun.push(this.kit.t(`weapon.${this.hero.weaponId}`));
          this.persistMeta();
        }
      }
      if (g.hitMaxArmor) {
        const res = unlockArmorSkin(this.meta, this.hero.armorId);
        if (res.newlyUnlocked) {
          this.meta = res.meta;
          this.skinsUnlockedThisRun.push(this.kit.t(`armor.${this.hero.armorId}`));
          this.persistMeta();
        }
      }
    }
    if (g.gainedBloodlust) {
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 94, this.kit.t('prince.bloodlust'), {
        color: 0xfacc15,
        size: 21,
      });
    }
  }

  private persistMeta(): void {
    const snapshot = this.meta;
    const write = () => this.kit.save.setJSON(META_SAVE_KEY, snapshot);
    this.pendingMetaWrite = this.pendingMetaWrite.then(write, write);
  }

  private openVillage(village: VillagePlacement): void {
    this.closeVillage();
    this.activeVillage = village;
    this.stall = createStall(this, this.kit.t(`village.${village.id}`), (item) => this.buyAtStall(item));
    this.kit.audio.sfx('click');
  }

  private buyAtStall(item: StallItem): void {
    if (!this.stall || this.pausedByUser || this.runEnded) return;
    const result = buyStallItem(this.hero, item, this.timeLeft);
    if (result.reason) {
      this.stallNotice = { message: this.kit.t(`stall.notice.${result.reason}`), until: this.time.now + 1200 };
      this.kit.audio.sfx('click');
    } else {
      this.stallNotice = undefined;
      this.timeLeft = result.timeLeft;
      this.trackerStep |= 2;
      this.animateSeconds(result.price ? `−${result.price}s` : this.kit.t('stall.free'), this.timerText.x, this.timerText.y, true);
      this.kit.audio.sfx(item === 'heal' ? 'shield' : 'medal');
      if (result.hitMax && (item === 'weapon' || item === 'armor')) {
        const unlock = item === 'weapon' ? unlockWeaponSkin(this.meta, this.hero.weaponId) : unlockArmorSkin(this.meta, this.hero.armorId);
        if (unlock.newlyUnlocked) {
          this.meta = unlock.meta;
          this.skinsUnlockedThisRun.push(this.kit.t(item === 'weapon' ? `weapon.${this.hero.weaponId}` : `armor.${this.hero.armorId}`));
          this.persistMeta();
        }
      }
    }
    this.updateHud();
  }

  private openPauseMenu(playSound = true): void {
    if (this.pausedByUser || this.runEnded) return;
    this.pausedByUser = true;
    this.time.paused = true;
    this.tweens.pauseAll();
    this.kit.session.pauseGameplay();
    if (playSound) this.kit.audio.sfx('click');

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    const touch = this.isMobile;
    const font = this.kit.theme.font;

    const addP = <T extends Phaser.GameObjects.GameObject & { setScrollFactor?: (x: number) => T; setDepth?: (d: number) => T }>(
      o: T,
      depth: number,
    ): T => {
      if ('setScrollFactor' in o && typeof o.setScrollFactor === 'function') o.setScrollFactor(0);
      if ('setDepth' in o && typeof o.setDepth === 'function') o.setDepth(depth);
      this.pauseOverlay.push(o);
      return o;
    };

    addP(this.add.rectangle(cx, cy, width, height, 0x09050f, 0.72), 220);
    addP(this.add.rectangle(cx, cy, 420, touch ? 534 : 410, 0x160d2e, 0.97).setStrokeStyle(4, 0xfacc15), 221);
    addP(
      this.add
        .text(cx, cy - (touch ? 200 : 154), this.kit.t('pausedTitle'), {
          fontFamily: font,
          fontSize: '38px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#09050f',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      222,
    );

    const label = (key: string) => this.isMobile ? this.kit.t(key).replace(/ ?\[.*?\]/, '') : this.kit.t(key);
    const buttons: Array<{ label: string; fill: number; fn: () => void }> = [
      { label: label('resumeBtn'), fill: 0x16a34a, fn: () => this.closePauseMenu() },
      { label: label('restartBtn'), fill: 0xd97706, fn: () => this.restartFromPause() },
      {
        label: this.kit.t('camp'),
        fill: 0x0284c7,
        fn: () => {
          this.clearPauseMenu();
          this.kit.audio.sfx('click');
          this.kit.goTo('Camp');
        },
      },
      {
        label: this.kit.t(this.kit.platform.features.externalLinks ? 'gk.lobby' : 'homeBtn'),
        fill: 0x475569,
        fn: () => {
          this.clearPauseMenu();
          this.kit.audio.sfx('click');
          if (this.kit.platform.features.externalLinks) this.kit.backToLobby();
          else this.kit.goTo('GKTitle');
        },
      },
    ];

    buttons.forEach((b, i) => {
      const btn = addButton(this, cx, cy - (touch ? 112 : 72) + i * (touch ? 99 : 74), b.label, {
        width: 320,
        height: touch ? 86 : 58,
        fill: b.fill,
        fontSize: 22,
        onClick: b.fn,
      });
      btn.setScrollFactor(0).setDepth(225);
      this.pauseOverlay.push(btn);
    });
  }

  private clearPauseMenu(): void {
    for (const o of this.pauseOverlay) o.destroy();
    this.pauseOverlay = [];
    this.pausedByUser = false;
    this.time.paused = false;
    this.tweens.resumeAll();
  }

  private closePauseMenu(): void {
    if (!this.pausedByUser) return;
    this.clearPauseMenu();
    this.kit.session.resumeGameplay();
    this.kit.audio.sfx('click');
  }

  private restartFromPause(): void {
    this.clearPauseMenu();
    this.kit.audio.sfx('medal');
    this.kit.start();
  }

  private closeVillage(): void {
    this.stall?.destroy();
    this.stall = undefined;
    this.stallNotice = undefined;
    this.activeVillage = null;
  }

  private spawnArenaBurst(x: number, y: number, colors: readonly number[], count: number, maxRadius: number, duration: number, screenSpace = false): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = maxRadius * (0.45 + Math.random() * 0.65);
      const color = colors[i % colors.length];
      const size = 6 + Math.random() * 7;
      const shape =
        i % 3 === 0
          ? this.add.star(x, y, 4, size * 0.45, size, color, 1)
          : this.add.rectangle(x, y, size, size, color, 1);
      shape.setScrollFactor(0).setDepth(92).setAngle(Math.random() * 360);
      if (!screenSpace && this.mode === 'boss') this.addArenaEffect(shape);
      this.tweens.add({
        targets: shape,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + 24,
        angle: shape.angle + (Math.random() > 0.5 ? 240 : -240),
        scale: 0.15,
        alpha: 0,
        duration: duration * (0.75 + Math.random() * 0.4),
        ease: 'Cubic.easeOut',
        onComplete: () => shape.destroy(),
      });
    }
  }

  private spawnArenaConfetti(): void {
    const { width, height } = this.scale;
    const palette = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x34d399, 0xc084fc, 0xfef08a];
    for (let i = 0; i < 38; i++) {
      const startX = 60 + Math.random() * (width - 120);
      const startY = 76 + Math.random() * 40;
      const color = palette[i % palette.length];
      const w = 7 + Math.random() * 6;
      const h = 11 + Math.random() * 7;
      const piece = this.add.rectangle(startX, startY, w, h, color, 0.95).setScrollFactor(0).setDepth(94);
      const driftX = (Math.random() - 0.5) * 180;
      const delay = Math.random() * 480;
      this.tweens.add({
        targets: piece,
        x: startX + driftX,
        y: height * (0.58 + Math.random() * 0.36),
        angle: (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 320),
        alpha: 0,
        delay,
        duration: 1350 + Math.random() * 450,
        ease: 'Sine.easeIn',
        onComplete: () => piece.destroy(),
      });
    }
  }

  private playBossVictoryCelebration(): void {
    if (this.isBossRush) {
      this.handleBossRushWaveClear();
      return;
    }
    if (this.runEnded) return;
    this.runEnded = true;
    this.dismissVisualControlsGuide();
    this.fx.clearPops();
    this.trackerStep |= 4;
    this.updateHud();

    // Stop battle BGM and immediately play the triumphant 8-bit victory fanfare!
    this.kit.audio.music.stop();
    this.kit.audio.sfx('newBest');
    playVictoryFanfare(this.kit.audio.muted);

    // Clear telegraph warnings & shatter remaining fireballs into golden sparks
    this.arenaTelegraphLine?.setVisible(false);
    this.arenaTelegraphWarn?.setVisible(false);
    for (const fb of this.fireballs) {
      this.spawnArenaBurst(fb.x, fb.y, [0xfacc15, 0xfef08a, 0x38bdf8], 8, 52, 360);
      fb.obj.destroy();
      fb.glow.destroy();
    }
    this.fireballs = [];

    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    const bossX = this.arenaBoss?.x ?? ARENA_BOSS_X;
    const bossY = this.arenaBoss?.y ?? ARENA_BOSS_Y;

    // 1. Impact flash + heavy shake + expanding golden shockwave from Boss
    this.fx.flash(0xfacc15, 320);
    this.fx.shake(0.85);

    const shockwave = this.add.circle(bossX, bossY, 26, 0xfacc15, 0).setStrokeStyle(8, 0xfef08a, 0.95).setScrollFactor(0).setDepth(90);
    this.arenaLayer?.add(shockwave).sort('depth');
    this.tweens.add({
      targets: shockwave,
      scale: 9.5,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => shockwave.destroy(),
    });

    // 2. Boss dramatic white-hot tremor & staggered firework bursts before vanishing
    if (this.arenaBoss?.active) {
      this.arenaBoss.setTintFill(0xffffff);
      this.tweens.add({
        targets: this.arenaBoss,
        x: bossX + 14,
        duration: 45,
        yoyo: true,
        repeat: 9,
      });
      this.tweens.add({
        targets: this.arenaBoss,
        scaleX: this.arenaBoss.scaleX * 1.35,
        scaleY: this.arenaBoss.scaleY * 1.35,
        alpha: 0,
        delay: 360,
        duration: 300,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (this.arenaBoss?.active) this.arenaBoss.setVisible(false);
          this.arenaBossEvoRig?.setVisible(false);
        },
      });
    }

    const burstPalette = [0xfacc15, 0xfef08a, 0x38bdf8, 0xf43f5e, 0xc084fc];
    this.spawnArenaBurst(bossX, bossY, burstPalette, 22, 165, 650);
    this.time.delayedCall(240, () => {
      if (!this.scene.isActive()) return;
      this.fx.shake(0.42);
      this.spawnArenaBurst(bossX - 42, bossY - 34, burstPalette, 18, 150, 620);
      this.spawnArenaBurst(bossX + 46, bossY + 18, burstPalette, 16, 140, 600);
    });
    this.time.delayedCall(520, () => {
      if (!this.scene.isActive()) return;
      this.fx.flash(0xffffff, 200);
      this.fx.shake(0.55);
      this.spawnArenaBurst(bossX, bossY - 12, [0xfacc15, 0xffffff, 0x38bdf8, 0x34d399], 30, 230, 780);
    });

    // 3. Hero lands cleanly, radiates golden aura, and does joyful victory hops!
    if (this.arenaHero?.active) {
      this.arenaHero.setAlpha(1).setFlipX(false).setTexture(this.heroFrames[0]);
      const heroLandX = Phaser.Math.Clamp(this.arenaHero.x, 180, width * 0.52);
      const heroGroundY = ARENA_GROUND_Y - 34;

      const aura = this.add.circle(heroLandX, heroGroundY + 16, 36, 0xfacc15, 0.25).setStrokeStyle(4, 0xfef08a, 0.9).setScrollFactor(0).setDepth(52);
      this.addArenaEffect(aura);
      this.tweens.add({
        targets: aura,
        scale: 1.55,
        alpha: 0.08,
        duration: 420,
        yoyo: true,
        repeat: 3,
      });

      this.tweens.add({
        targets: this.arenaHero,
        x: heroLandX,
        y: heroGroundY,
        duration: 240,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          if (this.arenaHeroShadow?.active) this.arenaHeroShadow.setPosition(this.arenaHero.x, ARENA_GROUND_Y + 4);
        },
        onComplete: () => {
          if (!this.arenaHero?.active) return;
          this.tweens.add({
            targets: this.arenaHero,
            y: heroGroundY - 56,
            duration: 210,
            ease: 'Sine.easeOut',
            yoyo: true,
            repeat: 8,
            onYoyo: () => {
              if (this.arenaHero?.active) this.arenaHero.setTexture(this.heroFrames[1]);
            },
            onRepeat: () => {
              if (this.arenaHero?.active) this.arenaHero.setTexture(this.heroFrames[0]);
            },
          });
        },
      });
    }

    // 4. Celebratory Banner + Speedrun Rank Pill + Confetti & Sky Fireworks!
    this.time.delayedCall(260, () => {
      if (!this.scene.isActive()) return;
      this.kit.audio.sfx('medal');
      this.spawnArenaConfetti();

      const ribbon = this.add
        .rectangle(width / 2, height * 0.34, width, 118, 0x0f0726, 0.82)
        .setStrokeStyle(4, 0xfacc15)
        .setScrollFactor(0)
        .setDepth(95)
        .setScale(1, 0.05);
      this.followFrame(ribbon, (w, h) => [w / 2, h * 0.34], true);
      this.tweens.add({ targets: ribbon, scaleY: 1, duration: 260, ease: 'Back.easeOut' });

      const title = this.add
        .text(width / 2, height * 0.32, `★ ${this.kit.t('victory')} ★`, {
          fontFamily: font,
          fontSize: '52px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#09050f',
          strokeThickness: 8,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(96)
        .setScale(0.25);
      this.followFrame(title, (w, h) => [w / 2, h * 0.32]);
      this.tweens.add({ targets: title, scale: 1, duration: 360, ease: 'Back.easeOut' });

      const medal = medalForTimeLeft(this.timeLeft);
      const medalColor = medal === 'S' ? '#facc15' : medal === 'A' ? '#38bdf8' : '#e2e8f0';
      const subText = this.add
        .text(width / 2, height * 0.371, `${medal} RANK  •  ${Math.max(0, this.timeLeft).toFixed(1)}s`, {
          fontFamily: font,
          fontSize: '24px',
          fontStyle: 'bold',
          color: medalColor,
          stroke: '#09050f',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(96)
        .setAlpha(0);
      this.followFrame(subText, (w, h) => [w / 2, h * 0.371]);
      this.tweens.add({ targets: subText, alpha: 1, delay: 160, duration: 260, ease: 'Cubic.easeOut' });
    });

    // Extra celebratory sky fireworks & second confetti wave across the throne room
    const fireworkSpots: Array<[number, number, number]> = [
      [680, width * 0.24, height * 0.22],
      [980, width * 0.76, height * 0.2],
      [1320, width * 0.5, height * 0.18],
      [1950, width * 0.3, height * 0.24],
      [2550, width * 0.72, height * 0.22],
      [3250, width * 0.48, height * 0.19],
    ];
    for (const [delay, fxX, fxY] of fireworkSpots) {
      this.time.delayedCall(delay, () => {
        if (!this.scene.isActive()) return;
        this.spawnArenaBurst(fxX, fxY, burstPalette, 20, 130, 680, true);
      });
    }
    if (this.meta.loop === HARD_MODE_LOOP - 1 || this.meta.loop === BOSS_RUSH_UNLOCK_LOOP - 1) {
      this.time.delayedCall(1900, () => this.playSpeedrunCreditsRoll());
    } else {
      this.scheduleCutsceneFinalize('victory', 1900);
    }
  }

  /**
   * Readable 8-bit JRPG Ending Credits Roll & Post-Credits Sequel Teaser:
   * - Comfortable reading speed (~9.5s roll + ~2.4s sequel teaser)
   * - Hold [SPACE] to 3.5x fast-forward
   * - Press [ESC] or click Skip button to jump straight to Results
   * - Generic credit lines (same on every platform)
   */
  private playSpeedrunCreditsRoll(): void {
    this.creditsActive = true;
    this.hideHud();
    this.arenaStatus?.setVisible(false);
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height * 0.61;
    const panelW = 680;
    const panelH = 320;
    const font = this.kit.theme.font;

    const curTitle = `${formatChapterTitle(this.kit.t(`chapter.${this.stage.chapter.id}`), this.stage.isTrueMode, this.kit.t('chapter.truePrefix'))} ${this.stage.roman}`;
    const isStage25Clear = this.meta.loop === HARD_MODE_LOOP - 1;
    const isStage50Clear = this.meta.loop === BOSS_RUSH_UNLOCK_LOOP - 1;

    const goddessCredit = this.kit.t('credits.goddessPortal');
    const creatorCredit = this.kit.t('credits.creatorPortal');

    // Retro dark cosmic credits box
    const panel = this.add
      .rectangle(cx, cy, panelW, panelH, 0x090517, 1)
      .setStrokeStyle(3, 0xfacc15)
      .setScrollFactor(0)
      .setDepth(115)
      .setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 0.94, duration: 280 });

    // Top "CHAPTER I — THE END" (or "TRUE ENDING" on Stage 50!) header
    const header = this.add
      .text(cx, cy - panelH / 2 + 28, `${curTitle}  —  ${this.kit.t(isStage50Clear ? 'credits.trueEnd' : 'credits.theEnd')}`, {
        fontFamily: font,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#09050f',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(117)
      .setAlpha(0);
    this.tweens.add({ targets: header, alpha: 1, duration: 280 });

    const divider = this.add
      .rectangle(cx, cy - panelH / 2 + 52, panelW - 48, 2, 0xfacc15, 0.45)
      .setScrollFactor(0)
      .setDepth(117);

    // Masked viewport for smooth upward staff roll
    const viewTop = cy - panelH / 2 + 60;
    const viewH = panelH - 122;
    const maskGfx = this.add.graphics().setScrollFactor(0).setVisible(false);
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(cx - panelW / 2 + 18, viewTop, panelW - 36, viewH);

    const startRollY = viewTop + viewH + 10;
    const roll = this.add.container(cx, startRollY).setScrollFactor(0).setDepth(116).setName('credits-roll');
    let creditsOffset = 0;
    const creditsReflow = () => {
      const x = this.scale.width / 2;
      const dy = this.scale.height * 0.61 - cy;
      panel.setPosition(x, cy + dy);
      header.setPosition(x, cy + dy - panelH / 2 + 28);
      divider.setPosition(x, cy + dy - panelH / 2 + 52);
      maskGfx.setPosition(x - cx, dy);
      roll.setX(x);
      roll.setY(roll.y + dy - creditsOffset);
      creditsOffset = dy;
    };
    this.scale.on('resize', creditsReflow);
    roll.setMask(maskGfx.createGeometryMask());

    const castHeroKey =
      this.hero.heroCharacter === 'prince'
        ? 'credits.hero.prince'
        : this.hero.heroCharacter === 'goddess'
          ? 'credits.hero.goddess'
          : 'credits.hero';
    const lines: Array<{ text: string; color: string; size: number; gap: number }> = isStage50Clear
      ? [
          { text: this.kit.t('credits.trueHeading'), color: '#facc15', size: 22, gap: 40 },
          { text: this.kit.t('credits.cast'), color: '#7dd3fc', size: 19, gap: 36 },
          {
            text: `${this.kit.t(castHeroKey)}  ·  LV ${this.hero.level}`,
            color: '#ffffff',
            size: 20,
            gap: 34,
          },
          { text: `${this.kit.t('credits.goddess')}  ·  ${goddessCredit}`, color: '#fef08a', size: 19, gap: 34 },
          { text: `${this.kit.t('credits.smith')}  ·  ${this.kit.t('credits.smithVal')}`, color: '#cbd5e1', size: 18, gap: 34 },
          { text: this.kit.t('credits.allBosses'), color: '#fda4af', size: 17, gap: 44 },
          { text: this.kit.t('credits.trueThanks'), color: '#7dd3fc', size: 19, gap: 36 },
          { text: `${this.kit.t('credits.creator')}  ·  ${creatorCredit}`, color: '#fef08a', size: 19, gap: 34 },
          { text: this.kit.t('credits.spacebar'), color: '#e2e8f0', size: 18, gap: 34 },
          { text: this.kit.t('credits.legendPlayer'), color: '#ffffff', size: 19, gap: 48 },
          { text: this.kit.t('credits.bossRushTitle'), color: '#fb923c', size: 22, gap: 36 },
          { text: this.kit.t('credits.bossRushLine1'), color: '#fef08a', size: 17, gap: 30 },
          { text: this.kit.t('credits.bossRushLine2'), color: '#7dd3fc', size: 17, gap: 48 },
          { text: this.kit.t('credits.trueThanksPlay'), color: '#facc15', size: 26, gap: 40 },
        ]
      : [
          { text: this.kit.t('credits.cast'), color: '#7dd3fc', size: 19, gap: 38 },
          { text: `${this.kit.t(castHeroKey)}  ·  LV ${this.hero.level}`, color: '#ffffff', size: 20, gap: 36 },
          ...(this.goddessRevivedThisRun
            ? [{ text: `${this.kit.t('credits.goddess')}  ·  ${goddessCredit}`, color: '#fef08a', size: 20, gap: 38 }]
            : []),
          { text: `${this.kit.t('credits.smith')}  ·  ${this.kit.t('credits.smithVal')}`, color: '#cbd5e1', size: 18, gap: 36 },
          { text: `${this.kit.t('credits.mobs')}  ·  ${this.kills}`, color: '#cbd5e1', size: 18, gap: 36 },
          { text: `${this.kit.t('credits.boss')}  ·  ${this.currentBossDisplayName()} ✓`, color: '#fda4af', size: 19, gap: 46 },
          { text: this.kit.t('credits.thanks'), color: '#7dd3fc', size: 19, gap: 36 },
          { text: this.kit.t('credits.spacebar'), color: '#e2e8f0', size: 19, gap: 52 },
          ...(isStage25Clear
            ? [
                { text: this.kit.t('credits.goddessEpilogueTitle'), color: '#facc15', size: 22, gap: 36 },
                { text: this.kit.t('credits.goddessEpilogueLine1'), color: '#fef08a', size: 17, gap: 30 },
                { text: this.kit.t('credits.goddessEpilogueLine2'), color: '#7dd3fc', size: 17, gap: 46 },
              ]
            : []),
          { text: this.kit.t('credits.thanksPlay'), color: '#facc15', size: 28, gap: 40 },
        ];

    let yCursor = 0;
    for (const ln of lines) {
      const t = this.add
        .text(0, yCursor, ln.text, {
          fontFamily: font,
          fontSize: `${this.isMobile ? Math.max(23, ln.size) : ln.size}px`,
          fontStyle: 'bold',
          color: ln.color,
          stroke: '#09050f',
          strokeThickness: 4,
          align: 'center',
          wordWrap: { width: panelW - 72 },
        })
        .setOrigin(0.5, 0);
      roll.add(t);
      yCursor += Math.max(ln.gap, t.height + 14);
    }

    // Target Y so "★ THANKS FOR PLAYING! ★" settles cleanly right in the center of the viewport
    const targetRollY = viewTop + viewH / 2 - (yCursor - 54);
    const totalScrollDist = Math.max(1, startRollY - targetRollY);
    const baseScrollPxPerSec = totalScrollDist / (isStage50Clear ? 15 : 13); // Comfortable readable roll!

    let done = false;
    let fastForward = false;
    let teaserShown = false;

    // Bottom-left fast-forward hint + bottom-right Skip / Continue button (never auto-jumps to Results!)
    const fastHint = this.add
      .text(28, height - 48, this.kit.t('holdFastCredits'), {
        fontFamily: font,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#cbd5e1',
        stroke: '#09050f',
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(130);

    let actionBtn = addButton(this, width - 138, height - 52, this.kit.t(this.isMobile ? 'skipTouch' : 'skipCredits'), {
      width: 224,
      height: this.isMobile ? 84 : 50,
      fill: 0x4f3b91,
      fontSize: this.isMobile ? 24 : 20,
      onClick: () => finishNow(true),
    });
    actionBtn.setScrollFactor(0).setDepth(130);
    this.followFrame(actionBtn, (w, h) => [w - 138, h - 52]);
    this.followFrame(fastHint, (_w, h) => [28, h - 48]);
    fastHint.setVisible(!this.isMobile);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (done) return;
      if (e.code === 'Escape' || e.key === 'Escape' || (teaserShown && (e.code === 'Enter' || e.key === 'Enter'))) {
        e.preventDefault();
        finishNow(true);
        return;
      }
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        fastForward = true;
        if (fastHint.active) fastHint.setColor('#facc15');
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.code === 'Space' || e.key === ' ') {
        fastForward = false;
        if (fastHint.active) fastHint.setColor('#cbd5e1');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    const tickEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (done || !this.scene.isActive() || !roll.active) return;
        const stepSec = 0.016 * (fastForward ? 3.5 : 1);
        if (roll.y > targetRollY + creditsOffset) {
          roll.y = Math.max(targetRollY + creditsOffset, roll.y - baseScrollPxPerSec * stepSec);
        } else if (!teaserShown) {
          teaserShown = true;
          this.kit.audio.sfx('rush');
          const teaserMsg = this.kit.t(isStage50Clear ? 'credits.stage50Teaser' : 'credits.stage25Teaser');
          const teaser = this.add
            .text(cx, cy + panelH / 2 - 28, teaserMsg, {
              fontFamily: font,
              fontSize: this.isMobile ? 23 : 18,
              fontStyle: 'bold',
              color: '#facc15',
              stroke: '#09050f',
              strokeThickness: 4,
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(118)
            .setScale(0.6)
            .setAlpha(0);
          this.followFrame(teaser, (w, h) => [w / 2, h * 0.61 + panelH / 2 - 28]);
          this.tweens.add({ targets: teaser, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });

          // Replace Skip button with a prominent golden "Proceed to Results" button (waits for user!)
          if (fastHint.active) fastHint.setVisible(false);
          if (actionBtn.active) actionBtn.destroy();
          actionBtn = addButton(this, width - 144, height - 52, this.kit.t(this.isMobile ? 'resultsTouch' : 'toResultsCredits'), {
            width: 236,
            height: this.isMobile ? 84 : 52,
            fill: 0xd97706,
            fontSize: this.isMobile ? 22 : 19,
            onClick: () => finishNow(true),
          });
          actionBtn.setScrollFactor(0).setDepth(130);
          this.followFrame(actionBtn, (w, h) => [w - 144, h - 52]);
        }
      },
    });

    const cleanupCredits = (): void => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      tickEvent.remove(false);
      this.scale.off('resize', creditsReflow);
      if (actionBtn.active) actionBtn.destroy();
      if (fastHint.active) fastHint.destroy();
      maskGfx.destroy();
      divider.destroy();
    };

    const finishNow = (byUser: boolean): void => {
      if (done) return;
      done = true;
      cleanupCredits();
      if (!this.scene.isActive()) return;
      if (byUser) this.kit.audio.sfx('click');
      this.finalizeRun('victory', true);
    };

    this.events.once('shutdown', cleanupCredits);
  }

  private scheduleCutsceneFinalize(reason: RunSummary['reason'], delayMs: number): void {
    let done = false;
    let skipBtn: Phaser.GameObjects.Container | null = null;
    let autoTimer: Phaser.Time.TimerEvent | null = null;
    let graceTimer: Phaser.Time.TimerEvent | null = null;

    const cleanupSkip = (): void => {
      window.removeEventListener('keydown', onSkipKey, true);
      if (autoTimer) {
        autoTimer.remove(false);
        autoTimer = null;
      }
      if (graceTimer) {
        graceTimer.remove(false);
        graceTimer = null;
      }
      if (skipBtn?.active) {
        skipBtn.destroy();
        skipBtn = null;
      }
    };

    const finishNow = (byUser: boolean): void => {
      if (done) return;
      done = true;
      cleanupSkip();
      if (!this.scene.isActive()) return;
      if (byUser) this.kit.audio.sfx('click');
      this.finalizeRun(reason, true);
    };

    const onSkipKey = (e: KeyboardEvent): void => {
      if (done) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape' || e.key === ' ') {
        e.preventDefault();
        finishNow(true);
      }
    };

    // Short 450ms grace period so holding Space during a Dash-Slash won't accidentally skip the cutscene
    graceTimer = this.time.delayedCall(450, () => {
      if (done || !this.scene.isActive()) return;
      const { width, height } = this.scale;
      skipBtn = addButton(this, width - 146, height - (height > width ? 124 : 64), this.kit.t(this.isMobile ? 'skipTouch' : 'skipCutscene'), {
        width: 244,
        height: this.isMobile ? 84 : 52,
        fill: 0x312e81,
        fontSize: this.isMobile ? 22 : 19,
        onClick: () => finishNow(true),
      });
      skipBtn.setScrollFactor(0).setDepth(130).setAlpha(0);
      this.followFrame(skipBtn, (w, h) => [w - 146, h - (h > w ? 124 : 64)]);
      this.tweens.add({ targets: skipBtn, alpha: 0.96, duration: 200 });
      window.addEventListener('keydown', onSkipKey, true);
    });

    autoTimer = this.time.delayedCall(delayMs, () => finishNow(false));
    this.events.once('shutdown', cleanupSkip);
  }

  private clearDefeatCutscene(): void {
    for (const o of this.defeatCutsceneObjects) {
      if (o.active) o.destroy();
    }
    this.defeatCutsceneObjects = [];
  }

  private playDefeatCutscene(reason: 'defeated' | 'timeUp'): void {
    this.fx.clearPops();
    this.clearDefeatCutscene();
    this.updateHud();

    // Stop battle BGM and play defeat jingle immediately during the animation
    this.kit.audio.music.stop();
    playDefeatJingle(this.kit.audio.muted);

    // Clear active boss fireballs/telegraphs so the defeat scene reads cleanly
    this.arenaTelegraphLine?.setVisible(false);
    this.arenaTelegraphWarn?.setVisible(false);
    for (const fb of this.fireballs) {
      fb.obj.destroy();
      fb.glow.destroy();
    }
    this.fireballs = [];

    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    const track = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
      this.defeatCutsceneObjects.push(obj);
      return obj;
    };

    const isBoss = this.mode === 'boss' && this.arenaHero?.active;
    const heroObj = isBoss ? this.arenaHero : this.heroSprite;
    const heroShadowObj = isBoss ? this.arenaHeroShadow : this.heroShadow;
    const heroScreenX = isBoss ? this.arenaHero.x : this.heroSprite.x - this.cameras.main.scrollX;
    const heroScreenY = isBoss ? this.arenaHero.y : this.heroSprite.y - this.cameras.main.scrollY;

    // Soft dramatic dim veil
    const veilColor = reason === 'defeated' ? 0x1a060e : 0x0b1024;
    const veil = track(this.add.rectangle(width / 2, height / 2, width, height, veilColor, 0).setScrollFactor(0).setDepth(90));
    this.tweens.add({ targets: veil, fillAlpha: 0.42, duration: 360, ease: 'Cubic.easeOut' });

    if (reason === 'defeated') {
      // 1A. DEFEATED: Dramatic knockback tumble + dizzy stars on the ground!
      this.fx.flash(0xf43f5e, 260);
      this.fx.shake(0.6);

      const knockDir = isBoss ? -1 : this.heroSprite.flipX ? 1 : -1;
      const startX = heroObj.x;
      const startY = heroObj.y;
      const landX = isBoss
        ? Phaser.Math.Clamp(startX + knockDir * 120, 72, ARENA_BOSS_X - 80)
        : Phaser.Math.Clamp(startX + knockDir * 84, 52, WORLD_W - 52);
      const landY = isBoss ? ARENA_GROUND_Y - 18 : startY + 14;

      heroObj.setAlpha(1).setTint(0xfda4af);
      this.spawnArenaBurst(heroScreenX, heroScreenY, [0xf43f5e, 0xfef08a, 0xffffff], 18, 125, 520);

      // Launch arc (x + angle tumble + pop up then drop flat)
      this.tweens.add({
        targets: heroObj,
        x: landX,
        angle: knockDir * 90,
        duration: 520,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          if (heroShadowObj?.active) heroShadowObj.setPosition(heroObj.x, isBoss ? ARENA_GROUND_Y + 4 : heroObj.y + 18);
          if (!isBoss) {
            this.heroHpBg.setPosition(heroObj.x, heroObj.y - 36);
            this.heroHpFill.setPosition(heroObj.x - 24, heroObj.y - 36);
          }
        },
      });
      this.tweens.add({
        targets: heroObj,
        y: startY - 68,
        duration: 210,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!heroObj.active) return;
          this.tweens.add({
            targets: heroObj,
            y: landY,
            duration: 310,
            ease: 'Bounce.easeOut',
            onComplete: () => {
              if (!this.scene.isActive()) return;
              // Dust puff & dizzy stars orbiting over fallen hero!
              const landScreenX = isBoss ? heroObj.x : heroObj.x - this.cameras.main.scrollX;
              const landScreenY = isBoss ? heroObj.y : heroObj.y - this.cameras.main.scrollY;
              this.spawnArenaBurst(landScreenX, landScreenY + 10, [0xcbd5e1, 0x94a3b8], 10, 56, 380);
              for (let i = 0; i < 3; i++) {
                const a0 = (Math.PI * 2 * i) / 3;
                const star = track(
                  this.add
                    .star(landScreenX, landScreenY - 30, 5, 3, 7, 0xfacc15, 0.95)
                    .setScrollFactor(0)
                    .setDepth(96),
                );
                this.tweens.addCounter({
                  from: 0,
                  to: Math.PI * 8,
                  duration: 3400,
                  onUpdate: (tw) => {
                    if (!star.active) return;
                    const a = a0 + (tw.getValue() ?? 0);
                    star.setPosition(landScreenX + Math.cos(a) * 26, landScreenY - 30 + Math.sin(a) * 9);
                  },
                });
              }
            },
          });
        },
      });
    } else {
      // 1B. TIME UP: Timer alarm shatter + hero slumps in exhaustion with gloom sigh!
      this.kit.audio.sfx('shieldBreak');
      this.fx.flash(0xf43f5e, 180);
      this.fx.shake(0.35);

      // Top-center Timer Badge alarm shake & shattering sand sparks
      const { timerX, timerY } = this.layout;
      this.tweens.add({
        targets: [this.timerBadge, this.timerText],
        x: timerX + 10,
        duration: 48,
        yoyo: true,
        repeat: 6,
        onComplete: () => {
          this.timerBadge.setX(timerX);
          this.timerText.setX(timerX);
        },
      });
      const alarmRing = track(
        this.add.circle(timerX, timerY, 34, 0xf43f5e, 0).setStrokeStyle(5, 0xf43f5e, 0.95).setScrollFactor(0).setDepth(105),
      );
      this.tweens.add({ targets: alarmRing, scale: 3.4, alpha: 0, duration: 560, ease: 'Cubic.easeOut' });
      this.spawnArenaBurst(timerX, timerY, [0xf43f5e, 0xfacc15, 0x94a3b8], 20, 120, 620, true);

      // Hero slumps down with a disappointed squish + floating gloom cloud & sweatdrop
      const baseScaleY = heroObj.scaleY;
      heroObj.setAlpha(1).setTint(0x94a3b8);
      this.tweens.add({
        targets: heroObj,
        scaleY: baseScaleY * 0.8,
        y: heroObj.y + 10,
        duration: 420,
        ease: 'Sine.easeOut',
      });

      const gloom = track(
        this.add
          .text(heroScreenX, heroScreenY - 52, '...', {
            fontFamily: font,
            fontSize: '26px',
            fontStyle: 'bold',
            color: '#93c5fd',
            stroke: '#09050f',
            strokeThickness: 5,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(96)
          .setAlpha(0),
      );
      this.tweens.add({ targets: gloom, alpha: 1, y: heroScreenY - 76, duration: 680, ease: 'Cubic.easeOut' });
    }

    // 2. Dramatic Banner (t = 220ms)
    this.time.delayedCall(220, () => {
      if (!this.scene.isActive()) return;
      const accent = reason === 'defeated' ? 0xf43f5e : 0xf59e0b;
      const ribbon = track(
        this.add
          .rectangle(width / 2, height * 0.36, width, 102, 0x13091f, 0.84)
          .setStrokeStyle(4, accent)
          .setScrollFactor(0)
          .setDepth(95)
          .setScale(1, 0.05),
      );
      this.followFrame(ribbon, (w, h) => [w / 2, h * 0.36], true);
      this.tweens.add({ targets: ribbon, scaleY: 1, duration: 240, ease: 'Back.easeOut' });

      const titleColor = reason === 'defeated' ? '#fda4af' : '#fcd34d';
      const defeatKey =
        reason === 'defeated'
          ? this.hero.heroCharacter === 'goddess'
            ? 'defeated.goddess'
            : this.hero.heroCharacter === 'prince'
              ? 'defeated.prince'
              : 'defeated'
          : reason;
      const bannerText = track(
        this.add
          .text(width / 2, height * 0.36, `${this.kit.t(defeatKey)}`, {
            fontFamily: font,
            fontSize: '48px',
            fontStyle: 'bold',
            color: titleColor,
            stroke: '#09050f',
            strokeThickness: 8,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(96)
          .setScale(0.3),
      );
      this.followFrame(bannerText, (w, h) => [w / 2, h * 0.36]);
      this.tweens.add({ targets: bannerText, scale: 1, duration: 320, ease: 'Back.easeOut' });
    });

    this.scheduleCutsceneFinalize(reason, 2000);
  }

  private endRun(reason: RunSummary['reason']): void {
    if (this.runEnded) return;
    this.runEnded = true;
    this.episodeCard?.destroy();
    this.episodeCard = undefined;
    this.closeVillage();
    this.dismissVisualControlsGuide();
    if (reason === 'defeated' || reason === 'timeUp') {
      this.playDefeatCutscene(reason);
      return;
    }
    this.finalizeRun(reason, false);
  }

  private finalizeRun(reason: RunSummary['reason'], fanfarePlayed: boolean): void {
    this.fx.clearPops();

    const bossSlain = reason === 'victory';
    this.kit.audio.music.stop();
    if (!bossSlain && !fanfarePlayed) {
      this.kit.audio.sfx('death');
    }
    const bossHpRatio = this.bossMaxHp > 0 ? this.bossHp / this.bossMaxHp : 1;
    const crystalsEarned = this.isBossRush
      ? 0
      : computeCrystalReward(
          { level: this.hero.level, kills: this.kills, bossHpRatio, bossSlain, loop: this.meta.loop, timeLeft: this.timeLeft },
        );
    const score = this.isBossRush
      ? this.bossRushSlain * 3500 + Math.round(Math.max(0, 1 - bossHpRatio) * 1500)
      : computeScore({
          level: this.hero.level,
          kills: this.kills,
          bossHpRatio,
          bossSlain,
          loop: this.meta.loop,
          timeLeft: this.timeLeft,
        });

    const defeatTip = this.isBossRush
      ? null
      : diagnoseDefeat({
          reason,
          bossHpRatio,
          weaponPolishLv: this.hero.weaponPolishLv,
          armorPolishLv: this.hero.armorPolishLv,
          ownedWeaponsCount: this.meta.ownedWeapons.length,
          ownedArmorsCount: this.meta.ownedArmors.length,
          unlockedSkinsCount: this.meta.unlockedWeaponSkins.length + this.meta.unlockedArmorSkins.length,
          atkRank: this.meta.ranks.atk,
          defRank: this.meta.ranks.def,
          spdRank: this.meta.ranks.spd,
          timeRank: this.meta.ranks.time,
        });

    const summary: RunSummary = {
      level: this.hero.level,
      kills: this.kills,
      bossHpRatio,
      bossSlain,
      loop: this.meta.loop,
      timeLeft: Math.max(0, this.timeLeft),
      medal: !this.isBossRush && bossSlain ? medalForTimeLeft(this.timeLeft) : null,
      crystalsEarned,
      timeCrystals: bossSlain && !this.isBossRush ? timeCrystalBonus(this.timeLeft) : 0,
      skinsUnlocked: [...this.skinsUnlockedThisRun],
      defeatTip,
      reason,
      fanfarePlayed,
      runMode: this.isBossRush ? 'bossRush' : 'normal',
      bossRushSlain: this.isBossRush ? this.bossRushSlain : undefined,
      bossRushBestSlain: this.isBossRush ? Math.max(this.meta.bossRushBestSlain, this.bossRushSlain) : undefined,
      bossRushNewBest: this.isBossRush ? this.bossRushSlain > this.meta.bossRushBestSlain : undefined,
      equippedWeapon: this.meta.equippedWeapon,
      equippedArmor: this.meta.equippedArmor,
      heroCharacter: this.hero.heroCharacter,
      heroTexture: this.heroFrames[0],
    };
    this.game.registry.set(LAST_RUN_KEY, summary);

    const reviveCb = bossSlain
      ? undefined
      : () => {
          this.playGoddessReviveCutscene();
        };

    const showResults = () => this.kit.gameOver(score, reviveCb ? { revive: reviveCb } : undefined);
    void this.pendingMetaWrite.then(showResults, showResults);
  }

  private playGoddessReviveCutscene(): void {
    // Keep runEnded = true during the cutscene so timer & enemies stay frozen while Goddess casts her spell
    this.goddessRevivedThisRun = true;
    this.runEnded = true;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.clearDefeatCutscene();

    // Clear any lingering boss fireballs/telegraphs so player resumes cleanly
    for (const fb of this.fireballs) {
      fb.obj.destroy();
      fb.glow.destroy();
    }
    this.fireballs = [];
    this.arenaBossCharging = 0;
    this.arenaBossAttackTimer = 1.8;
    this.arenaTelegraphLine?.setVisible(false);
    this.arenaTelegraphWarn?.setVisible(false);

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height * 0.44;
    const font = this.kit.theme.font;
    const cleanup: Phaser.GameObjects.GameObject[] = [];
    const track = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
      cleanup.push(obj);
      return obj;
    };

    const baseTime = Math.max(0, this.timeLeft);
    const targetTime = baseTime + REVIVE_BONUS_SEC;

    // Heavenly audio chime
    playGoddessReviveChime(this.kit.audio.muted);

    // 1. Soft twilight dim veil (depth 95 -> below HUD timer at 101 so timer +10s animation shines on top!)
    const veil = track(this.add.rectangle(cx, height / 2, width, height, 0x09051f, 0).setScrollFactor(0).setDepth(95));
    this.tweens.add({ targets: veil, fillAlpha: 0.56, duration: 360, ease: 'Cubic.easeOut' });

    // Vertical divine beam of light from the heavens
    const beamOuter = track(this.add.rectangle(cx, height / 2, 220, height, 0x38bdf8, 0).setScrollFactor(0).setDepth(110));
    const beamInner = track(this.add.rectangle(cx, height / 2, 110, height, 0xfef08a, 0).setScrollFactor(0).setDepth(111));
    this.tweens.add({ targets: beamOuter, fillAlpha: 0.16, duration: 420, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: beamInner, fillAlpha: 0.22, duration: 420, ease: 'Cubic.easeOut' });

    // 2. Layered glowing halos descending with the Vesper from top to screen center
    // Stage 26+ (Hard Mode): Goddess A has descended as a mortal Heroine, so Astral Goddess B takes over!
    const useAstralGoddess = this.meta.loop >= HARD_MODE_LOOP;
    const goddessKey0 = useAstralGoddess ? 'px-goddess-astral-0' : 'px-goddess-0';
    const goddessKey1 = useAstralGoddess ? 'px-goddess-astral-1' : 'px-goddess-1';
    const haloPrimary = useAstralGoddess ? 0xc084fc : 0xfacc15;
    const haloSecondary = useAstralGoddess ? 0x38bdf8 : 0x38bdf8;
    const starCrestColor = useAstralGoddess ? 0xe0e7ff : 0xfef08a;

    const startY = -90;
    const glowFar = track(this.add.circle(cx, startY, 132, haloSecondary, 0.22).setScrollFactor(0).setDepth(112));
    const glowMid = track(this.add.circle(cx, startY, 92, haloPrimary, 0.28).setScrollFactor(0).setDepth(113));
    const glowCore = track(this.add.circle(cx, startY, 56, 0xffffff, 0.36).setScrollFactor(0).setDepth(114));

    const haloOuter = track(
      this.add.circle(cx, startY, 108, haloSecondary, 0).setStrokeStyle(4, haloSecondary, 0.85).setScrollFactor(0).setDepth(115),
    );
    const haloGold = track(
      this.add.circle(cx, startY, 78, haloPrimary, 0).setStrokeStyle(4, starCrestColor, 0.95).setScrollFactor(0).setDepth(116),
    );

    // Rotating celestial star-crest behind Goddess
    const starCrest = track(this.add.star(cx, startY, 8, 46, 94, starCrestColor, 0.22).setScrollFactor(0).setDepth(115));
    this.tweens.add({ targets: starCrest, angle: 360, duration: 3600, repeat: -1 });

    // Pixel-art Vesper sprite with gentle wing-flap animation
    const goddess = track(this.add.image(cx, startY, goddessKey0).setScale(1.25).setScrollFactor(0).setDepth(118));
    const flapTimer = this.time.addEvent({
      delay: 220,
      loop: true,
      callback: () => {
        if (goddess.active) goddess.setTexture(goddess.texture.key === goddessKey0 ? goddessKey1 : goddessKey0);
      },
    });

    const goddessGroup = [glowFar, glowMid, glowCore, haloOuter, haloGold, starCrest, goddess];
    this.tweens.add({
      targets: goddessGroup,
      y: cy,
      duration: 680,
      ease: 'Cubic.easeOut',
    });

    // Pulsing halo glow once she arrives
    this.tweens.add({ targets: [glowFar, haloOuter], scale: 1.18, alpha: 0.65, delay: 450, duration: 520, yoyo: true, repeat: 2 });
    this.tweens.add({ targets: [glowMid, haloGold], scale: 1.12, delay: 450, duration: 420, yoyo: true, repeat: 3 });

    // Orbiting celestial light motes swirling around the Goddess
    for (let i = 0; i < 8; i++) {
      const a0 = (Math.PI * 2 * i) / 8;
      const mote = track(
        this.add
          .star(cx + Math.cos(a0) * 105, cy + Math.sin(a0) * 60, 4, 3, 8, i % 2 === 0 ? 0xfef08a : 0x7dd3fc, 0)
          .setScrollFactor(0)
          .setDepth(119),
      );
      this.tweens.add({ targets: mote, alpha: 0.95, delay: 420 + i * 35, duration: 220 });
      this.tweens.addCounter({
        from: 0,
        to: Math.PI * 2,
        duration: 1600,
        delay: 420,
        onUpdate: (tw) => {
          if (!mote.active) return;
          const a = a0 + (tw.getValue() ?? 0);
          mote.setPosition(cx + Math.cos(a) * 108, cy + Math.sin(a) * 52);
        },
      });
    }

    // 3. Spell Cast Incantation (t = 680ms)
    this.time.delayedCall(680, () => {
      if (!this.scene.isActive()) return;
      this.kit.audio.sfx('medal');

      // Expanding golden spell circle
      const spellRing = track(
        this.add.circle(cx, cy, 42, 0xfacc15, 0).setStrokeStyle(6, 0xfef08a, 0.95).setScrollFactor(0).setDepth(117),
      );
      this.tweens.add({ targets: spellRing, scale: 4.8, alpha: 0, duration: 640, ease: 'Cubic.easeOut' });
      this.spawnArenaBurst(cx, cy, [0xfacc15, 0x38bdf8, 0xffffff, 0x34d399], 22, 170, 650, true);

      // Goddess title & incantation banner
      const banner = track(
        this.add
          .rectangle(cx, cy + 128, 560, 86, 0x13092b, 0.9)
          .setStrokeStyle(3, 0xfacc15)
          .setScrollFactor(0)
          .setDepth(120)
          .setScale(0.2, 1),
      );
      this.tweens.add({ targets: banner, scaleX: 1, duration: 260, ease: 'Back.easeOut' });

      const titleTxt = track(
        this.add
          .text(cx, cy + 106, this.kit.t('goddessTitle'), {
            fontFamily: font,
            fontSize: this.isMobile ? 23 : 20,
            fontStyle: 'bold',
            color: '#7dd3fc',
            stroke: '#09050f',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(121)
          .setAlpha(0),
      );
      const spellKey =
        this.hero.heroCharacter === 'goddess'
          ? 'goddessSpell.goddess'
          : this.hero.heroCharacter === 'prince'
            ? 'goddessSpell.prince'
            : 'goddessSpell';
      const spellTxt = track(
        this.add
          .text(cx, cy + 140, this.kit.t(spellKey), {
            fontFamily: font,
            fontSize: '26px',
            fontStyle: 'bold',
            color: '#fef08a',
            stroke: '#09050f',
            strokeThickness: 6,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(121)
          .setScale(0.4),
      );
      this.tweens.add({ targets: titleTxt, alpha: 1, duration: 220 });
      this.tweens.add({ targets: spellTxt, scale: 1, duration: 300, ease: 'Back.easeOut' });
    });

    // 4. Dual Blessing Animation: Revive Hero HP + Fly Chrono Orbs into Timer (+10.0s!) (t = 1220ms)
    this.time.delayedCall(1220, () => {
      if (!this.scene.isActive()) return;
      this.fx.flash(0xfef08a, 240);
      this.kit.audio.sfx('newBest');

      // Locate Hero in screen coordinates (works for both Boss Arena & Overworld!)
      const heroScreenX =
        this.mode === 'boss' && this.arenaHero?.active
          ? this.arenaHero.x * this.layout.arenaScale
          : this.heroSprite.x - this.cameras.main.scrollX;
      const heroScreenY =
        this.mode === 'boss' && this.arenaHero?.active
          ? this.arenaHero.y * this.layout.arenaScale + this.layout.arenaY
          : this.heroSprite.y - this.cameras.main.scrollY;

      // (A) Revival Blessing Orbs streaming to Hero
      for (let i = 0; i < 6; i++) {
        const orb = this.add.circle(cx, cy, 9, i % 2 === 0 ? 0x34d399 : 0xfef08a, 0.95).setScrollFactor(0).setDepth(125);
        this.tweens.add({
          targets: orb,
          x: heroScreenX + (Math.random() - 0.5) * 20,
          y: heroScreenY + (Math.random() - 0.5) * 20,
          scale: 0.4,
          delay: i * 45,
          duration: 300,
          ease: 'Cubic.easeIn',
          onComplete: () => orb.destroy(),
        });
      }

      // Hero resurrection ring + full HP refill + stand back up cleanly on orb impact!
      this.time.delayedCall(260, () => {
        if (!this.scene.isActive()) return;
        this.hero.hp = this.hero.maxHp;
        this.updateHud();

        // Restore fallen/slumped Hero back to full upright fighting stance with a little spring hop
        if (this.mode === 'boss' && this.arenaHero?.active) {
          this.arenaHero.clearTint().setAlpha(1);
          this.tweens.add({
            targets: this.arenaHero,
            angle: 0,
            scaleX: 1.65,
            scaleY: 1.65,
            y: ARENA_GROUND_Y - 34,
            duration: 240,
            ease: 'Back.easeOut',
          });
        } else if (this.heroSprite?.active) {
          this.heroSprite.clearTint().setAlpha(1);
          const s = this.isMobile ? 1.3 : 1;
          this.tweens.add({
            targets: this.heroSprite,
            angle: 0,
            scaleX: s,
            scaleY: s,
            duration: 240,
            ease: 'Back.easeOut',
          });
        }
        const revRing = this.add
          .circle(heroScreenX, heroScreenY, 18, 0x34d399, 0)
          .setStrokeStyle(6, 0x34d399, 0.95)
          .setScrollFactor(0)
          .setDepth(124);
        this.tweens.add({
          targets: revRing,
          scale: 4.5,
          alpha: 0,
          duration: 500,
          ease: 'Cubic.easeOut',
          onComplete: () => revRing.destroy(),
        });
        this.spawnArenaBurst(heroScreenX, heroScreenY, [0x34d399, 0xfacc15, 0xffffff], 20, 120, 560, true);
        this.popArenaText(heroScreenX, heroScreenY - 58, this.kit.t('healed'), '#34d399', 28, true);
      });

      // (B) Chrono Blessing Orbs arcing up into the Top-Center Timer Badge (width / 2, 42)
      const { timerX, timerY } = this.layout;
      for (let i = 0; i < 6; i++) {
        const tOrb = this.add
          .star(cx + (i - 2.5) * 18, cy - 20, 4, 4, 10, i % 2 === 0 ? 0x38bdf8 : 0xfacc15, 1)
          .setScrollFactor(0)
          .setDepth(125);
        this.tweens.add({
          targets: tOrb,
          x: timerX,
          y: timerY,
          angle: 270,
          scale: 0.5,
          delay: i * 55,
          duration: 340,
          ease: 'Cubic.easeIn',
          onComplete: () => tOrb.destroy(),
        });
      }

      // Timer badge pulse + smooth +10.0s count-up roll!
      this.time.delayedCall(280, () => {
        if (!this.scene.isActive()) return;
        this.kit.audio.sfx('medal');
        const timerRing = this.add
          .circle(timerX, timerY, 34, 0x38bdf8, 0)
          .setStrokeStyle(5, 0x38bdf8, 0.95)
          .setScrollFactor(0)
          .setDepth(124);
        this.tweens.add({
          targets: timerRing,
          scale: 3.6,
          alpha: 0,
          duration: 520,
          ease: 'Cubic.easeOut',
          onComplete: () => timerRing.destroy(),
        });
        this.spawnArenaBurst(timerX, timerY, [0x38bdf8, 0xfacc15, 0xffffff], 18, 110, 520);
        this.tweens.add({ targets: [this.timerBadge, this.timerText], scale: 1.24, duration: 180, yoyo: true, ease: 'Back.easeOut' });
        this.popArenaText(timerX, timerY + 64, `+${REVIVE_BONUS_SEC.toFixed(1)}s`, '#38bdf8', 32, true);

        this.tweens.addCounter({
          from: baseTime,
          to: targetTime,
          duration: 420,
          ease: 'Cubic.easeOut',
          onUpdate: (tw) => {
            if (!this.scene.isActive()) return;
            this.timeLeft = tw.getValue() ?? targetTime;
            this.updateHud();
          },
          onComplete: () => {
            if (!this.scene.isActive()) return;
            this.timeLeft = targetTime;
            this.updateHud();
          },
        });
      });
    });

    // 5. Goddess ascends in light & gameplay smoothly resumes (t = 1980ms -> 2350ms)
    this.time.delayedCall(1980, () => {
      if (!this.scene.isActive()) return;
      this.tweens.add({
        targets: goddessGroup,
        y: cy - 110,
        alpha: 0,
        duration: 360,
        ease: 'Cubic.easeIn',
      });
      this.tweens.add({
        targets: [veil, beamOuter, beamInner],
        fillAlpha: 0,
        duration: 360,
        ease: 'Cubic.easeOut',
      });
      for (const obj of cleanup) {
        if (!goddessGroup.includes(obj as never) && obj !== veil && obj !== beamOuter && obj !== beamInner && 'alpha' in obj) {
          this.tweens.add({ targets: obj, alpha: 0, duration: 280 });
        }
      }
    });

    this.time.delayedCall(2360, () => {
      flapTimer.remove(false);
      for (const obj of cleanup) {
        if (obj.active) obj.destroy();
      }
      if (!this.scene.isActive()) return;
      this.timeLeft = targetTime;
      this.hero.hp = this.hero.maxHp;
      this.invulnLeft = 2.0;
      this.runEnded = false;
      this.lastMusicState = '';
      this.kit.audio.music.start();
      this.syncMusicIntensity();
      this.updateHud();
    });
  }

  private updateHud(): void {
    const h = this.hero;
    this.lvText.setText(`${this.kit.t('levelShort')} ${h.level}`);
    this.statText.setText(`ATK ${totalAtk(h)}  DEF ${totalDef(h)}`);

    const hpPct = Math.max(0, Math.min(1, h.hp / h.maxHp));
    this.hpBarFill.width = 216 * hpPct;
    this.hpBarFill.fillColor = hpPct > 0.45 ? 0x22c55e : hpPct > 0.2 ? 0xfacc15 : 0xef4444;
    this.hpBarText.setText(`HP ${h.hp} / ${h.maxHp}`);
    this.heroHpFill.width = 48 * hpPct;
    this.heroHpFill.fillColor = this.hpBarFill.fillColor;

    const xpPct = Math.max(0, Math.min(1, h.xp / h.xpToNext));
    this.xpBarFill.width = (this.isMobile && !this.layout.portrait ? 96 : 130) * xpPct;

    const urgent = this.timeLeft <= 8;
    this.timerText.setText(`${this.timeLeft.toFixed(1)}s`);
    this.timerText.setColor(urgent ? '#f43f5e' : '#facc15');
    this.timerBadge.setStrokeStyle(4, urgent ? 0xf43f5e : 0xfacc15);
    this.pausedBanner.setText(this.awaitingFirstInput && !this.runEnded ? this.kit.t('moveToStart') : '');
    for (const object of this.hudObjects) {
      if (object.name === 'dash' || object.name === 'dock') {
        (object as Phaser.GameObjects.Image).setVisible(!this.runEnded);
      }
    }
    this.jumpButton?.setVisible(this.mode === 'boss' && !this.runEnded);
    this.stall?.update(h, this.timeLeft, this.stallNotice && this.time.now < this.stallNotice.until ? this.stallNotice.message : undefined);
    this.tracker?.forEach((line, index) => {
      const complete = Boolean(this.trackerStep & (1 << index));
      const step = ['hunt', 'spend', 'boss'][index];
      line.setText(`${complete ? '✓' : index + 1}  ${this.kit.t(`tracker.${step}`)}`);
      line.setColor(complete ? '#86efac' : '#fef9c3');
    });

    const readyForBoss = canEasilyBeatBoss(this.hero, this.bossHp, this.bossSpec);
    if (readyForBoss && !this.bossReadyAlerted && this.mode === 'overworld') {
      this.bossReadyAlerted = true;
      this.kit.audio.sfx('medal');
      this.fx.popText(this.heroSprite.x, this.heroSprite.y - 72, this.kit.t('bossReady'), { color: 0xfacc15, size: 24 });
    }
    this.heroReadyBang.setVisible(readyForBoss && this.mode === 'overworld');

    if (this.mode === 'boss') {
      this.bossArrowText.setColor('#fda4af');
      this.bossArrowText.setText('');
    } else {
      const dist = Math.max(0, Math.round((CASTLE_POS.x - this.heroSprite.x) / 4));
      this.bossArrowText.setColor(readyForBoss ? '#facc15' : '#fda4af');
      this.bossArrowText.setText(readyForBoss ? `${this.kit.t('bossReady')} (${dist}m)` : `${this.kit.t('bossDir')} ▶ ${dist}m`);
    }

    const dashReady = Math.max(0, Math.min(1, 1 - this.dashCooldownLeft / h.dashCooldownMs));
    this.dashBarFill.width = (this.isMobile ? 180 : 136) * dashReady;
    this.dashBarFill.fillColor = dashReady >= 1 ? 0x38bdf8 : 0x64748b;
  }
}
