import Phaser from 'phaser';
import { addTrauma, decayTrauma, getKit, markButtonTap, shakeOffset, TapTracker, type Kit } from '@gf/game-kit';
import { artScale, enemyKey, ensureArt, puffoKey, type Mood } from '../art/textures.ts';
import { launchCalloutY } from '../art/launch-callout.ts';
import { resultsPlacement } from '../art/results-layout.ts';
import { clearHudPosition, podLabelPosition, type Bounds } from '../art/pod-labels.ts';
import { css, lerpColor, PAL, skyAt } from '../art/palette.ts';
import { getSynth, type Synth } from '../audio/synth.ts';
import { Bot, BOTS } from '../sim/bots.ts';
import { DAILY_FEATHERS, Progression, runFeathers, SKINS } from '../progression.ts';
import { ParticleBudget } from '../sim/budget.ts';
import { tierOf } from '../sim/gems.ts';
import { pickOrientation, type Orientation } from '../sim/view.ts';
import { World, type Ent, type SimEvent, type SimInput } from '../sim/world.ts';
import {
  BEETLE_FUSE, BLOOM_THRESHOLDS, BOMB_RADIUS, CHARGER_WIND, ENEMY, HEARTS, LEAN_MAX_DEG, LOB_FLIGHT, MAX_PARTICLES, POD_LIFE,
  PUFF_VISUAL_SCALE, PUFF_WINDOW, RESULTS_AT, RETRY_ARMED_AT, SIM_DT, DEATH_HITSTOP_MS, DEATH_SLOWMO_MS, type EnemyKind,
  BOSS_KILL_SLOWMO_MS, PUFF_POSE_S,
} from '../tuning.ts';

type Mode = 'attract' | 'play' | 'dead';

interface BallView {
  core: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  chunks: Phaser.GameObjects.Image[];
}

interface PodView {
  bubble: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  settled: boolean;
}

/** URL flags for tests and the perf probe (?stress=1, ?seed=N, ?god=1, ?autopilot=1, ?layout=). */
function flags(): URLSearchParams {
  return new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
}

const MAX_SHAKE_PX = 18;
/** The LAUNCH hint (pointing finger at the button) shows for the first N Wreckers of a session. */
const HINT_SHOWS = 2;
/** LAUNCH button radius (logical px): 128 px across, above the 88 px touch-target floor (G1.5). */
const LAUNCH_R = 64;
const CHEV_BUCKETS = 24;
const CHEV_RANGE = 1150;
const DAILY_LAUNCH_GOAL = 3;
const formatTime = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const WALKERS = new Set<EnemyKind>(['mite', 'crab', 'beetle', 'brute', 'splitter', 'charger', 'lobber']);
const ENEMY_TINT: Record<EnemyKind, number> = {
  mite: PAL.danger, crab: PAL.danger, buzzer: PAL.danger, lobber: PAL.danger, beetle: PAL.iron, charger: PAL.danger,
  brute: PAL.iron, brick: 0xe8355c, spiker: PAL.dangerDark, splitter: PAL.danger, shell: 0xe8475f, weight: PAL.iron,
  crate: 0xe8475f, junk: 0xa9add0, bulk: PAL.danger,
};

let reduceMotion = false;
try {
  reduceMotion = typeof localStorage !== 'undefined' && localStorage.getItem('pb.reduceMotion') === '1';
} catch {
  reduceMotion = false;
}

export interface PbHook {
  readonly state: Record<string, unknown>;
  /** Test-only: forms an orbiting Wrecker next to Puffo (the LAUNCH button appears). */
  wrecker(): void;
  /** Test-only: earns enough XP for the next upgrade offer. */
  earnPod(): void;
  ladderCallout(n: number): void;
  readonly events: Array<{ type: string; t: number }>;
  readonly hud: Record<string, unknown>;
  kill(): void;
  autopilot(on: boolean): void;
  perf(): Record<string, number>;
  bloom(level: number): void;
  swarm(): void;
  pause(on: boolean): void;
  perfReset(): void;
  /** G2: Bulk enters now; set its HP fraction; open its lid. */
  boss(): void;
  bossHp(frac: number): void;
  bossLid(): void;
}

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private synth!: Synth;
  private world!: World;
  private mode: Mode = 'attract';
  private orientation: Orientation = 'portrait';
  private bot: Bot | undefined;
  private autopilot = false;
  private stress = false;
  private live = false;
  private acc = 0;
  private freezeMs = 0;
  private slowMs = 0;
  private trauma = 0;
  private paused = false;
  private deadAtMs = 0;
  private finishedSeconds?: number;
  private armed = false;
  private lastKillSfx = 0;
  private lastGemSfx = 0;
  private lastPodLandSfx = 0;
  private lastBossHitSfx = 0;
  private lastImpactSfx = -Infinity;
  private lastWhoosh = 0;
  private firstManualRun = true;
  private lesson = false;
  private lessonTarget?: Ent;
  private courseHint!: Phaser.GameObjects.Text;
  private launchCallout!: Phaser.GameObjects.Text;
  private progression!: Progression;
  private dailyPayout?: Promise<number>;
  private runPayout?: Promise<number>;
  private runId = '';
  private stagedFeathers = 0;
  private leaving = false;
  private runDay = 0;

  // input
  private tracker = new TapTracker();
  private primaryTouch = -1;
  private lastTouch = new Map<number, { x: number; y: number }>();
  private drag = { x: 0, y: 0 };
  private mouse: { x: number; y: number } | null = null;
  private keys = new Set<string>();
  private launchQueued = false;

  // views
  private pool: Phaser.GameObjects.Image[] = [];
  private views = new Map<number, Phaser.GameObjects.Image>();
  private balls = new Map<number, BallView>();
  private pods = new Map<number, PodView>();
  private ticks: Phaser.GameObjects.Image[] = [];
  private chevs: Phaser.GameObjects.Image[] = [];
  private sky!: Phaser.GameObjects.Graphics;
  private skyKey = -1;
  private layers: Phaser.GameObjects.TileSprite[] = [];
  private tele!: Phaser.GameObjects.Graphics;
  private puffo!: Phaser.GameObjects.Image;
  private aura!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Image;
  private hintsLeft = HINT_SHOWS;
  private hintWrecker = -1;
  private launchBtn!: Phaser.GameObjects.Container;
  private launchRing!: Phaser.GameObjects.Graphics;
  private launchShown = false;
  private squash = 0;
  private burstFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private shardFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trailFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private budget = new ParticleBudget();
  private pops: Phaser.GameObjects.Text[] = [];
  private popIdx = 0;
  private ladderText!: Phaser.GameObjects.Text;
  private calloutText!: Phaser.GameObjects.Text;
  private flashRect!: Phaser.GameObjects.Rectangle;
  private bolts: Array<{ x1: number; y1: number; x2: number; y2: number; until: number }> = [];
  private rings: Array<{ x: number; y: number; r: number; color: number; born: number; life: number }> = [];

  // HUD
  private hearts: Phaser.GameObjects.Image[] = [];
  private timer!: Phaser.GameObjects.Text;
  private xpBar!: Phaser.GameObjects.Graphics;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private bossBarShown = false;
  private pauseBtn!: Phaser.GameObjects.Image;
  private logo!: Phaser.GameObjects.Text;
  private ghost!: Phaser.GameObjects.Image;
  private panel: Phaser.GameObjects.Container | undefined;
  private card: Phaser.GameObjects.Container | undefined;
  private strip = 96;

  // perf probe + hook
  private frameStart = 0;
  private work: number[] = [];
  private gaps: number[] = [];
  private lastFrameAt = 0;
  private eventLog: Array<{ type: string; t: number }> = [];

  constructor() {
    super('Play');
  }

  init(data?: { live?: boolean }): void {
    this.live = !!data?.live;
  }

  create(): void {
    this.kit = getKit(this);
    this.synth = getSynth();
    ensureArt(this);
    const { width, height } = this.scale;
    this.orientation = width > height ? 'landscape' : 'portrait';
    this.kit.setFrame({ mode: this.orientation });
    void this.kit.save.getNumber('reduceMotion', Number(reduceMotion)).then((saved) => { reduceMotion = saved === 1; });
    const f = flags();
    this.stress = f.get('stress') === '1';
    this.autopilot = f.get('autopilot') === '1';
    this.progression ??= new Progression(this.kit.save);
    this.resetState();

    this.buildBackdrop();
    this.buildPlayer();
    this.buildFx();
    this.buildHud();
    this.layoutHud();
    this.bindInput();
    this.bindPerf();

    const playing = this.kit.session.state === 'playing';
    if (this.stress) this.startRun(true);
    else if (this.live || playing) this.startRun(false);
    else this.startAttract();
    if (__GK_TEST_HOOKS__) this.installHook();
  }

  private resetState(): void {
    this.acc = 0;
    this.freezeMs = 0;
    this.slowMs = 0;
    this.trauma = 0;
    this.paused = false;
    this.armed = false;
    this.tracker = new TapTracker();
    this.primaryTouch = -1;
    this.lastTouch.clear();
    this.drag = { x: 0, y: 0 };
    this.mouse = null;
    this.keys.clear();
    this.launchQueued = false;
    this.pool = [];
    this.views.clear();
    this.balls.clear();
    this.pods.clear();
    this.ticks = [];
    this.chevs = [];
    this.layers = [];
    this.pops = [];
    this.hearts = [];
    this.bolts = [];
    this.rings = [];
    this.card = undefined;
    this.panel = undefined;
    this.skyKey = -1;
    this.budget = new ParticleBudget();
    this.hintWrecker = -1;
    this.launchShown = false;
  }

  private seed(): number {
    const s = Number(flags().get('seed'));
    return Number.isFinite(s) && s > 0 ? s : (Date.now() % 1_000_000) + 1;
  }

  // ---------------------------------------------------------------- run flow

  private newWorld(opts: { god?: boolean; stress?: boolean; lesson?: boolean }): void {
    this.clearViews();
    this.world = new World({ seed: this.seed(), mode: this.orientation, god: opts.god || flags().get('god') === '1', stress: opts.stress, lesson: opts.lesson });
    if (opts.stress) for (const k of Object.keys(this.world.levels) as Array<keyof World['levels']>) this.world.levels[k] = 4;
    this.acc = 0;
    this.renderSky();
  }

  private startAttract(): void {
    this.mode = 'attract';
    this.newWorld({ god: true });
    this.bot = new Bot(BOTS.good, 3);
    this.logo.setVisible(true);
    this.ghost.setVisible(true);
    this.setHudVisible(false);
  }

  private startRun(stress: boolean): void {
    this.mode = 'play';
    this.finishedSeconds = undefined;
    this.dailyPayout = undefined;
    this.runPayout = undefined;
    this.runId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    this.stagedFeathers = 0;
    this.launchCallout.setVisible(false);
    this.tweens.killTweensOf(this.launchCallout);
    this.leaving = false;
    this.card?.destroy();
    this.card = undefined;
    this.armed = false;
    this.bot = stress || this.autopilot ? new Bot(BOTS.good, 7) : undefined;
    this.lesson = !this.bot && this.firstManualRun;
    if (this.lesson) this.firstManualRun = false;
    this.newWorld({ stress, lesson: this.lesson });
    this.stageFeathers();
    this.lessonTarget = this.lesson ? this.world.ents[0] : undefined;
    this.runDay = Math.floor(Date.now() / 86_400_000);
    if (this.kit.session.state !== 'playing') this.kit.session.start();
    this.synth.unlock();
    this.synth.reset(0);
    this.setHudVisible(true);
    this.ghost.setVisible(false);
    this.renderCourseHint();
    if (this.logo.visible) {
      this.tweens.add({ targets: this.logo, y: -80, alpha: 0, duration: 380, ease: 'Back.easeIn', onComplete: () => this.logo.setVisible(false) });
    }
    this.log('start');
  }

  private earnedFeathers(): number {
    const { dead, deathT, t, stats } = this.world;
    return runFeathers(dead ? deathT : t, stats.bossKills, stats.gemValue);
  }

  private stageFeathers(): void {
    const earned = this.earnedFeathers();
    if (earned <= this.stagedFeathers) return;
    this.progression.stageRun(this.runId, earned);
    this.stagedFeathers = earned;
  }

  private finishRun(): Promise<number> {
    return this.runPayout ??= this.progression.settleRun(this.runId, this.earnedFeathers(), true);
  }

  private async leaveForLobby(): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    // Not final: the browser's Back button can restore this page with the run still alive.
    if (this.mode === 'play') await this.progression.settleRun(this.runId, this.earnedFeathers());
    await this.progression.settled;
    this.kit.backToLobby();
  }

  private onDeath(): void {
    void this.finishRun();
    this.mode = 'dead';
    this.courseHint.setVisible(false);
    this.launchCallout.setVisible(false);
    this.deadAtMs = this.time.now;
    this.freezeMs = DEATH_HITSTOP_MS;
    this.slowMs = DEATH_SLOWMO_MS;
    this.synth.play('death');
    this.synth.stopMusic();
    const secs = Math.floor(this.world.deathT);
    this.finishedSeconds = secs;
    const best = this.kit.session.best;
    void this.kit.session.gameOver(secs);
    this.time.delayedCall(RESULTS_AT * 1000, () => this.showCard(secs, best));
    this.time.delayedCall(RETRY_ARMED_AT * 1000, () => {
      this.armed = true;
    });
  }

  private retry(): void {
    if (this.mode !== 'dead' || !this.armed || this.leaving) return;
    const before = `${this.scale.width}x${this.scale.height}`;
    this.kit.applyPendingFrame();
    if (`${this.scale.width}x${this.scale.height}` !== before) {
      this.kit.session.start();
      this.scene.restart({ live: true });
      return;
    }
    this.startRun(false);
  }

  private restartRun(): void {
    if (this.leaving) return;
    this.setPaused(false);
    if (this.mode === 'play') {
      void this.finishRun();
      void this.kit.session.gameOver(Math.floor(this.world.t));
    }
    this.mode = 'dead';
    this.armed = true;
    this.retry();
  }

  // ---------------------------------------------------------------- building

  private buildBackdrop(): void {
    const { width: w, height: h } = this.scale;
    this.sky = this.add.graphics().setDepth(0).setScrollFactor(0);
    const defs: Array<[string, number, number, number]> = [
      ['pb-far', 0.2, 1, 0.38],
      ['pb-isles', 0.5, 2, 0.48],
      ['pb-near', 0.8, 3, 0.28],
    ];
    for (const [tex, , depth, alpha] of defs) {
      const t = this.add.tileSprite(0, 0, w, h, tex).setOrigin(0, 0).setDepth(depth).setScrollFactor(0).setAlpha(alpha);
      t.setTileScale(artScale(1), artScale(1));
      this.layers.push(t);
    }
    this.tele = this.add.graphics().setDepth(8);
  }

  private buildPlayer(): void {
    this.aura = this.add.image(0, 0, 'pb-disc').setDepth(18).setTint(PAL.feather).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.puffo = this.add.image(0, 0, puffoKey(this.progression.state.equipped)).setDepth(20).setScale(artScale());
    this.ring = this.add.graphics().setDepth(21);
  }

  private buildFx(): void {
    const cfg = (speed: [number, number], life: [number, number], scale: number): Phaser.Types.GameObjects.Particles.ParticleEmitterConfig => ({
      emitting: false,
      speed: { min: speed[0], max: speed[1] },
      angle: { min: 0, max: 360 },
      lifespan: { min: life[0], max: life[1] },
      scale: { start: scale, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      maxAliveParticles: MAX_PARTICLES,
    });
    this.burstFx = this.add.particles(0, 0, 'pb-spark', cfg([90, 460], [240, 560], 1.1)).setDepth(30);
    this.shardFx = this.add.particles(0, 0, 'pb-shard', {
      ...cfg([140, 420], [300, 560], 1.2), blendMode: 'NORMAL', rotate: { min: 0, max: 360 }, gravityY: 500, alpha: { start: 1, end: 0.2 },
    }).setDepth(29);
    this.trailFx = this.add.particles(0, 0, 'pb-spark', { ...cfg([0, 30], [160, 280], 0.9), alpha: { start: 0.6, end: 0 } }).setDepth(13);
    for (let i = 0; i < 14; i++) {
      const t = this.add
        .text(0, 0, '', { fontFamily: this.kit.theme.font, fontSize: '32px', fontStyle: 'bold', color: '#ffffff', stroke: '#24305E', strokeThickness: 7 })
        .setOrigin(0.5)
        .setDepth(40)
        .setVisible(false);
      this.pops.push(t);
    }
    this.ladderText = this.add
      .text(0, 0, '', { fontFamily: this.kit.theme.font, fontSize: '34px', fontStyle: 'bold', color: '#FFD23F', stroke: '#24305E', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(41)
      .setVisible(false);
    this.calloutText = this.add
      .text(0, 0, '', { fontFamily: this.kit.theme.font, fontSize: '54px', fontStyle: 'bold', color: '#FFD23F', stroke: '#24305E', strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(42)
      .setVisible(false);
    const { width: w, height: h } = this.scale;
    this.flashRect = this.add.rectangle(0, 0, w, h, 0xffffff, 1).setOrigin(0).setDepth(90).setScrollFactor(0).setAlpha(0);
  }

  private buildHud(): void {
    const font = this.kit.theme.font;
    for (let i = 0; i < HEARTS + 2; i++) {
      this.hearts.push(this.add.image(0, 0, 'pb-heart').setDepth(100).setScrollFactor(0).setScale(artScale(1.05)));
    }
    this.timer = this.add
      .text(0, 0, '0:00', { fontFamily: font, fontSize: '38px', fontStyle: 'bold', color: '#ffffff', stroke: '#24305E', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0);
    this.xpBar = this.add.graphics().setDepth(101).setScrollFactor(0);
    // G2: the boss HP bar replaces the timer while a boss is on (spec §3.9, §6.1 HUD = 4 elements).
    this.bossBar = this.add.graphics().setDepth(100).setScrollFactor(0).setVisible(false);
    this.bossName = this.add
      .text(0, 0, this.kit.t('pb.boss.bulk'), { fontFamily: font, fontSize: '28px', fontStyle: 'bold', color: '#FFFFFF', stroke: '#24305E', strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0)
      .setVisible(false);
    this.pauseBtn = this.add.image(0, 0, 'pb-pause').setDepth(102).setScrollFactor(0).setScale(artScale(1));
    this.pauseBtn.setInteractive({ hitArea: new Phaser.Geom.Circle(64, 64, 64), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
    this.pauseBtn.on('pointerdown', () => {
      markButtonTap(this);
      if (this.mode === 'play') this.setPaused(!this.paused);
    });
    this.logo = this.add
      .text(0, 0, 'PUFFBACK', { fontFamily: font, fontSize: this.orientation === 'portrait' ? '60px' : '54px', fontStyle: 'bold', color: '#FFD23F', stroke: '#24305E', strokeThickness: 11 })
      .setDepth(100)
      .setScrollFactor(0)
      .setShadow(0, 5, '#24305E', 0, true, true);
    this.ghost = this.add.image(0, 0, 'pb-finger').setDepth(23).setAlpha(0.55).setScale(artScale(1.1));
    // Optional LAUNCH (G1.5): a big thumb button while a Wrecker orbits; never required (orbit end auto-throws).
    const g = this.add.graphics();
    g.fillStyle(0x24305e, 0.55);
    g.fillCircle(0, 6, LAUNCH_R);
    g.fillStyle(PAL.accent, 1);
    g.fillCircle(0, 0, LAUNCH_R);
    g.lineStyle(6, 0xffffff, 0.95);
    g.strokeCircle(0, 0, LAUNCH_R - 3);
    g.fillStyle(0xffffff, 0.35);
    g.fillEllipse(-14, -26, LAUNCH_R * 0.9, LAUNCH_R * 0.42);
    // Icon: a cyan Wrecker flying up-right with speed streaks (drawn, so it reads at 0.5x scale).
    const ball = this.add.graphics();
    ball.lineStyle(5, 0x24305e, 0.9);
    ball.lineBetween(-30, -2, -12, -14);
    ball.lineBetween(-30, -16, -16, -24);
    ball.fillStyle(PAL.friendly, 1);
    ball.fillCircle(8, -18, 19);
    ball.lineStyle(4, 0x24305e, 1);
    ball.strokeCircle(8, -18, 19);
    ball.fillStyle(PAL.danger, 1);
    ball.fillCircle(1, -23, 6);
    ball.fillCircle(15, -13, 5);
    ball.fillCircle(13, -27, 4);
    const label = this.add
      .text(0, 28, this.kit.t('pb.launchBtn'), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#24305E' })
      .setOrigin(0.5);
    this.launchRing = this.add.graphics();
    this.launchBtn = this.add.container(0, 0, [g, this.launchRing, ball, label]).setDepth(103).setScrollFactor(0, 0, true).setVisible(false);
    this.launchBtn.setSize(LAUNCH_R * 2, LAUNCH_R * 2);
    this.launchBtn.setInteractive({ hitArea: new Phaser.Geom.Circle(LAUNCH_R, LAUNCH_R, LAUNCH_R + 10), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
    this.launchBtn.on('pointerdown', () => {
      markButtonTap(this);
      if (this.mode === 'play' && !this.paused) this.launchQueued = true;
    });
    this.hint = this.add.image(0, 0, 'pb-finger').setDepth(104).setScrollFactor(0).setVisible(false).setScale(artScale(0.9));
    this.courseHint = this.add.text(0, 0, '', {
      fontFamily: font, fontSize: '30px', fontStyle: 'bold', align: 'center',
      color: '#ffffff', backgroundColor: '#1a1033', padding: { x: 18, y: 10 },
    }).setName('gk:first-run-controls').setOrigin(0.5).setScrollFactor(0).setDepth(120);
    this.launchCallout = this.add.text(0, 0, this.kit.t('pb.launch'), {
      fontFamily: font, fontSize: '44px', fontStyle: 'bold', color: '#FFD23F', stroke: '#171332', strokeThickness: 10,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(119).setVisible(false);
  }

  /** Positions every screen-space element for the current view size (also after a mid-run rotation). */
  private layoutHud(): void {
    const { width: w, height: h } = this.scale;
    const portrait = h > w;
    this.strip = portrait ? 96 : 72;
    const y = this.strip / 2 + 6;
    this.hearts.forEach((hrt, i) => hrt.setPosition(44 + i * 50, y));
    this.timer.setPosition(w / 2, y);
    this.pauseBtn.setPosition(w - 50, y);
    // Thumb zone: bottom-right in portrait, right edge (lower half) in landscape; outside the central 60 % (R25).
    if (portrait) this.launchBtn.setPosition(w - LAUNCH_R - 36, h - LAUNCH_R - 64);
    else this.launchBtn.setPosition(w - LAUNCH_R - 40, h * 0.64);
    this.logo.setPosition(28, portrait ? 24 : 16);
    this.courseHint.setPosition(w / 2, h * (portrait ? 0.24 : 0.91)).setWordWrapWidth(w * 0.78);
    this.layoutLaunchCallout();
    this.flashRect.setSize(w, h);
    this.skyKey = -1;
    for (const l of this.layers) l.setSize(w, h);
  }

  private setHudVisible(on: boolean): void {
    for (const hrt of this.hearts) hrt.setVisible(on);
    this.timer.setVisible(on);
    if (!on) {
      this.bossBar.setVisible(false);
      this.bossName.setVisible(false);
    }
    this.xpBar.setVisible(on);
    this.pauseBtn.setVisible(on);
    if (!on) {
      this.launchBtn.setVisible(false);
      this.hint.setVisible(false);
    }
  }

  // ---------------------------------------------------------------- pause panel

  private setPaused(on: boolean): void {
    if (on === this.paused) return;
    this.paused = on;
    if (on) {
      this.kit.session.pauseGameplay();
      this.openPanel();
    } else {
      this.kit.session.resumeGameplay();
      this.closePanel();
    }
    this.synth.pause(on);
    this.log(on ? 'pause' : 'resume');
  }

  private button(x: number, y: number, bw: number, bh: number, label: string, primary: boolean, onTap: () => void): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(primary ? PAL.accent : 0x3a4a86, 1);
    g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 22);
    g.lineStyle(4, 0xffffff, primary ? 0.9 : 0.35);
    g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 22);
    const t = this.add
      .text(0, 0, label, { fontFamily: this.kit.theme.font, fontSize: primary ? '42px' : '30px', fontStyle: 'bold', color: primary ? '#24305E' : '#FFFFFF' })
      .setOrigin(0.5);
    const c = this.add.container(x, y, [g, t]).setSize(bw, bh);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      markButtonTap(this);
      onTap();
    });
    return c;
  }

  private openPanel(): void {
    this.closePanel();
    const { width: w, height: h } = this.scale;
    const font = this.kit.theme.font;
    const pw = Math.min(520, w - 64);
    const hasLobby = this.kit.platform.features.externalLinks;
    const ph = hasLobby ? 680 : 600;
    const dim = this.add.rectangle(0, 0, w, h, 0x101633, 0.6).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    box.fillStyle(PAL.panel, 0.97);
    box.fillRoundedRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph, 30);
    box.lineStyle(4, 0xffffff, 0.25);
    box.strokeRoundedRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph, 30);
    const title = this.add.text(w / 2, h / 2 - ph / 2 + 56, this.kit.t('pb.paused'), { fontFamily: font, fontSize: '48px', fontStyle: 'bold', color: '#FFFFFF' }).setOrigin(0.5);
    const onOff = (v: boolean): string => this.kit.t(v ? 'pb.on' : 'pb.off');
    const bw = pw - 80;
    const resume = this.button(w / 2, h / 2 - 90, bw, 110, this.kit.t('pb.resume'), true, () => this.setPaused(false));
    const restart = this.button(w / 2, h / 2 + 22, bw, 78, this.kit.t('pb.restart'), false, () => this.restartRun());
    const mute = this.button(w / 2, h / 2 + 112, bw, 70, `${this.kit.t('pb.sound')}: ${onOff(!this.kit.audio.muted)}`, false, () => {
      void this.kit.audio.toggleMute().then(() => {
        if (this.paused && this.sys.isActive()) this.openPanel();
      });
    });
    const motion = this.button(w / 2, h / 2 + 196, bw, 70, `${this.kit.t('pb.motion')}: ${onOff(reduceMotion)}`, false, () => {
      reduceMotion = !reduceMotion;
      void this.kit.save.setNumber('reduceMotion', Number(reduceMotion));
      this.openPanel();
    });
    const buttons = [resume, restart, mute, motion];
    if (hasLobby) buttons.push(this.button(w / 2, h / 2 + 280, bw, 70, this.kit.t('gk.lobby'), false, () => void this.leaveForLobby()));
    this.panel = this.add.container(0, 0, [dim, box, title, ...buttons]).setDepth(300).setScrollFactor(0, 0, true);
    // Hit tests use each object's own scroll factor: the nested buttons must be screen-locked too.
    for (const b of buttons) b.setScrollFactor(0, 0, true);
  }

  private closePanel(): void {
    this.panel?.destroy();
    this.panel = undefined;
  }

  // ---------------------------------------------------------------- input

  private bindInput(): void {
    // Two touch pointers: one thumb drags, the other may press LAUNCH.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(1);
    const kb = this.input.keyboard;
    kb?.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.mode === 'play') this.setPaused(!this.paused);
        return;
      }
      if (e.code === 'KeyM') {
        void this.kit.audio.toggleMute().then(() => {
          if (this.panel) this.openPanel();
        });
        return;
      }
      if (this.paused) return;
      this.synth.unlock();
      if (this.mode === 'attract') {
        this.keys.add(e.code);
        this.startRun(false);
        return;
      }
      if (this.mode === 'dead') {
        if (e.code === 'Space' || e.code === 'Enter') this.retry();
        return;
      }
      // Puffo puffs by itself (G1.5); Space / J is the optional LAUNCH.
      if (!e.repeat && (e.code === 'Space' || e.code === 'KeyJ')) this.launchQueued = true;
      this.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };
    const onBlur = (): void => {
      this.keys.clear();
      this.tracker.reset();
      this.primaryTouch = -1;
      if (this.mode === 'play' && !this.bot) this.setPaused(true);
    };
    const checkpoint = (): void => {
      if (this.mode === 'play' && !this.runPayout) void this.progression.settleRun(this.runId, this.earnedFeathers());
    };
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') checkpoint();
    };
    const onPageShow = (e: PageTransitionEvent): void => {
      if (e.persisted) this.leaving = false;
    };
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', checkpoint);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = (): void => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.onViewport(), 220);
    };
    window.addEventListener('resize', onResize);

    const onDown = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void => {
      if (over && over.length > 0) return;
      this.synth.unlock();
      if (this.paused) return;
      if (p.wasTouch) {
        this.lastTouch.set(p.id, { x: p.x, y: p.y });
        if (this.primaryTouch === -1) this.primaryTouch = p.id;
        this.tracker.down(p.id, p.x, p.y, p.downTime || this.time.now);
      } else {
        this.mouse = { x: p.x, y: p.y };
      }
      if (this.mode === 'attract') {
        this.startRun(false);
        return;
      }
      if (this.mode === 'dead') {
        this.retry();
        return;
      }
      // Mouse: a click is the optional LAUNCH (it never steers; the pointer is the joystick).
      if (!p.wasTouch && p.button === 0) this.launchQueued = true;
    };
    const onMove = (p: Phaser.Input.Pointer): void => {
      if (p.wasTouch) {
        this.tracker.move(p.id, p.x, p.y);
        const last = this.lastTouch.get(p.id);
        if (last && p.id === this.primaryTouch && p.isDown) {
          this.drag.x += p.x - last.x;
          this.drag.y += p.y - last.y;
        }
        if (p.isDown) this.lastTouch.set(p.id, { x: p.x, y: p.y });
        if (this.primaryTouch === -1 && p.isDown) this.primaryTouch = p.id;
      } else {
        this.mouse = { x: p.x, y: p.y };
      }
    };
    const onUp = (p: Phaser.Input.Pointer): void => {
      if (!p.wasTouch) return;
      const tap = this.tracker.up(p.id, p.x, p.y, p.upTime || this.time.now);
      this.lastTouch.delete(p.id);
      if (p.id === this.primaryTouch) this.primaryTouch = -1;
      // A quick tap (never a drag or re-grip: kit tap classifier) also LAUNCHes while a Wrecker orbits.
      if (tap && this.mode === 'play' && !this.paused) this.launchQueued = true;
    };
    this.input.on('pointerdown', onDown);
    this.input.on('pointermove', onMove);
    this.input.on('pointerup', onUp);
    this.input.on('pointerupoutside', onUp);
    this.input.on('gameout', () => {
      this.mouse = null;
    });
    this.events.once('shutdown', () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', checkpoint);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      clearTimeout(resizeTimer);
    });
  }

  /** Rotation / resize mid-run: the world is orientation-free, so the camera re-fits at once (spec §7 H). */
  private onViewport(): void {
    const ov = flags().get('layout');
    const mode: Orientation = ov === 'portrait' || ov === 'landscape' ? ov : pickOrientation(window.innerWidth, window.innerHeight);
    if (mode === this.orientation) return;
    this.orientation = mode;
    const size = mode === 'landscape' ? { width: 1280, height: 720 } : { width: 720, height: 1280 };
    this.scale.setGameSize(size.width, size.height);
    this.kit.setFrame({ mode });
    this.world.setView(mode);
    for (const layer of this.layers) layer.setSize(size.width, size.height);
    this.skyKey = -1;
    this.renderSky();
    this.layoutHud();
    if (this.panel) this.openPanel();
    if (this.card) {
      this.tweens.killTweensOf(this.card);
      const { y, scale } = resultsPlacement(size.height, this.strip, this.card.height);
      this.card.setPosition(size.width / 2, y).setScale(scale);
    }
    this.log('rotate');
  }

  private buildInput(): SimInput {
    if (this.bot) return this.bot.input(this.world);
    const k = this.keys;
    const kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    const inp: SimInput = { launch: this.launchQueued };
    this.launchQueued = false;
    if (kx !== 0 || ky !== 0) {
      inp.kx = kx;
      inp.ky = ky;
    } else if (this.primaryTouch !== -1 || this.drag.x !== 0 || this.drag.y !== 0) {
      inp.dx = this.drag.x;
      inp.dy = this.drag.y;
      this.drag.x = 0;
      this.drag.y = 0;
    } else if (this.mouse) {
      const cam = this.cameras.main;
      const p = this.world.player;
      inp.mx = this.mouse.x - (p.x - cam.scrollX);
      inp.my = this.mouse.y - (p.y - cam.scrollY);
    }
    return inp;
  }

  // ---------------------------------------------------------------- loop

  update(_time: number, deltaMs: number): void {
    this.synth.setMuted(this.kit.audio.muted);
    if (this.paused) return;
    const real = Math.min(deltaMs, 100) / 1000;
    if (this.freezeMs > 0) {
      // Hit-stop: the sim holds, real time is banked and caught up right after (keeps the beat grid on time).
      this.freezeMs -= deltaMs;
      this.acc += real;
    } else {
      let scale = 1;
      if (this.slowMs > 0) {
        this.slowMs -= deltaMs;
        scale = 0.3;
      }
      this.acc += real * scale;
      let steps = 0;
      while (this.acc >= SIM_DT && steps < 8 && this.freezeMs <= 0) {
        if (this.mode !== 'dead') {
          this.world.step(this.buildInput());
          this.handle(this.world.drainEvents());
        } else {
          this.world.step({});
          this.world.drainEvents();
        }
        this.acc -= SIM_DT;
        steps++;
      }
      if (this.acc > SIM_DT * 8) this.acc = SIM_DT * 8;
    }
    // move-whoosh: a fast drag (only a touch drag outruns the 560 px/s keys/mouse).
    if (this.mode === 'play' && Math.hypot(this.world.player.vx, this.world.player.vy) > 700 && this.time.now - this.lastWhoosh > 450) {
      this.lastWhoosh = this.time.now;
      this.synth.play('move-whoosh');
    }
    if (this.mode === 'play') {
      this.stageFeathers();
      const b = this.world.boss;
      this.synth.pump(this.world, { bloom: this.world.bloom, boss: !!b && !b.done, hearts: this.world.player.hearts, playing: true });
    }
    this.render(real);
  }

  // ---------------------------------------------------------------- events -> juice

  private log(type: string): void {
    this.eventLog.push({ type, t: this.world ? this.world.t : 0 });
    if (this.eventLog.length > 600) this.eventLog.splice(0, this.eventLog.length - 600);
  }

  private hitstop(ms: number): void {
    this.freezeMs = Math.max(this.freezeMs, ms);
    this.log('fx:hitstop');
  }

  private handle(events: SimEvent[]): void {
    const attract = this.mode === 'attract';
    const sfx = !attract;
    for (const e of events) {
      if (e.type !== 'beat' && e.type !== 'damage') this.log(e.type);
      switch (e.type) {
        case 'puff':
          this.squash = 1;
          if (sfx) this.synth.play('puff');
          this.ringFlash(e.r ?? 86);
          if (e.kind === 'front') this.burst(e.x, e.y, PAL.feather, 5);
          break;
        case 'whiff':
          if (sfx) this.synth.play('puff-whiff');
          break;
        case 'heal':
          this.pop(this.world.player.x, this.world.player.y - 120, this.kit.t('pb.heal'), 0x7dff9a, 40);
          this.burst(e.x, e.y, 0x7dff9a, 14);
          this.flash(0x7dff9a, 0.12);
          if (sfx) this.synth.play('heal', this.world.t);
          break;
        case 'windup':
          // Clearer Charger telegraph (G1.5): a "!" over it as the 0.9 s dash line appears.
          this.pop(e.x, e.y - 70, '!', PAL.danger, 64);
          break;
        case 'bat': {
          const heavy = (e.mass ?? 1) >= 3;
          this.hitstop(e.hitstopMs ?? 50);
          this.shake(e.shake ?? 0.25);
          this.burst(e.x, e.y, PAL.friendly, 12);
          this.burst(e.x, e.y, 0xffffff, 6);
          if (sfx) {
            if (e.kind === 'weight') this.synth.play('backfire');
            else if (heavy) this.synth.play('bat-heavy');
            else this.synth.play('bat-light');
          }
          break;
        }
        case 'knock':
          this.burst(e.x, e.y, 0xffffff, 5);
          break;
        case 'stick':
          this.burst(e.x, e.y, PAL.friendly, 8);
          if (sfx) this.synth.play('stick', this.world.t, Math.min(9, (e.mass ?? 1) + 2));
          break;
        case 'kill': {
          const kind = (e.kind ?? 'mite') as EnemyKind;
          this.shards(e.x, e.y, ENEMY_TINT[kind] ?? PAL.danger, 6 + Math.min(4, ENEMY[kind]?.mass ?? 1));
          this.burst(e.x, e.y, 0xffffff, 3);
          const n = e.n ?? 1;
          if (sfx && this.time.now - this.lastKillSfx > 35) {
            this.lastKillSfx = this.time.now;
            this.synth.play('kill-pop', this.world.t, Math.min(14, n));
          }
          if (n >= 3) this.ladder(n);
          break;
        }
        case 'smash':
          this.hitstop(e.hitstopMs ?? 60);
          this.shake(e.shake ?? 0.35);
          this.flash(PAL.feather, 0.12);
          break;
        case 'bounce':
          this.burst(e.x, e.y, 0xffffff, 6);
          this.shake(0.12);
          if (sfx && this.time.now - this.lastImpactSfx >= 75) {
            this.lastImpactSfx = this.time.now;
            this.synth.play('impact');
          }
          break;
        case 'shatter':
          this.shards(e.x, e.y, e.kind === 'brick' ? 0xe8355c : PAL.danger, 6);
          break;
        case 'wrecker':
          this.pop(e.x, e.y - 50, this.kit.t('pb.wrecker'), PAL.friendly, 40);
          this.ringFx(e.x, e.y, 52, PAL.friendly, 320);
          if (sfx) this.synth.play('wrecker-form');
          break;
        case 'launch':
          if (e.kind === 'auto') {
            // Orbit end: the Wrecker is thrown by itself (nothing wasted), a softer beat than the super.
            this.shake(e.shake ?? 0.2);
            this.burst(e.x, e.y, PAL.friendly, 10);
            if (sfx) this.synth.play('throw');
            break;
          }
          this.hitstop(e.hitstopMs ?? 40);
          this.shake(e.shake ?? 0.35);
          this.burst(e.x, e.y, PAL.friendly, 18);
          this.flash(PAL.accent, 0.1);
          this.showLaunchCallout();
          if (sfx) this.synth.play('launch');
          if (this.mode === 'play' && !this.bot && !this.dailyPayout && this.world.stats.launches >= DAILY_LAUNCH_GOAL) {
            this.dailyPayout = this.progression.daily(this.runDay);
            const world = this.world;
            void this.dailyPayout.then((earned) => {
              if (earned && this.world === world && this.mode === 'play') {
                this.callout(this.kit.t('pb.dailyFeathers').replace('{n}', String(DAILY_FEATHERS)));
              }
            });
          }
          break;
        case 'boomerang':
          this.burst(e.x, e.y, PAL.friendly, 8);
          break;
        case 'burst':
          this.burst(e.x, e.y, PAL.friendly, 12);
          this.burst(e.x, e.y, PAL.feather, 6);
          break;
        case 'topple':
          this.hitstop(e.hitstopMs ?? 60);
          this.shake(e.shake ?? 0.35);
          this.pop(e.x, e.y - 40, `${this.kit.t('pb.topple')} x${e.n ?? 1}`, PAL.accent, 44);
          if (sfx) this.synth.play('topple');
          break;
        case 'backfire':
          this.hitstop(e.hitstopMs ?? 90);
          this.shake(e.shake ?? 0.5);
          this.pop(e.x, e.y - 50, this.kit.t('pb.backfire'), PAL.accent, 46);
          if (sfx) this.synth.play('backfire');
          break;
        case 'explode':
          if (sfx) this.synth.play('bomb-boom');
          this.shake(e.shake ?? 0.4);
          this.burst(e.x, e.y, 0xffa040, 22);
          this.burst(e.x, e.y, 0xffffff, 10);
          this.ringFx(e.x, e.y, e.r ?? BOMB_RADIUS, 0xffa040, 320);
          break;
        case 'mine':
          this.burst(e.x, e.y, 0x9ee7ff, 14);
          this.ringFx(e.x, e.y, e.r ?? 100, 0x9ee7ff, 260);
          break;
        case 'thunder':
          this.bolts.push({ x1: e.x, y1: e.y, x2: e.x2 ?? e.x, y2: e.y2 ?? e.y, until: this.time.now + 140 });
          break;
        case 'gem':
          if (sfx && this.time.now - this.lastGemSfx > 45) {
            this.lastGemSfx = this.time.now;
            this.synth.play('gem', this.world.t, 5 + ((e.n ?? 0) % 8));
          }
          this.burst(e.x, e.y, (e.mass ?? 1) >= 20 ? PAL.accent : PAL.friendly, 3);
          break;
        case 'graze':
          this.pop(e.x, e.y - 60, this.kit.t('pb.close'), 0xffffff, 30);
          if (sfx) this.synth.play('graze', this.world.t, 3 + (Math.floor(this.world.combo) % 10));
          break;
        case 'fuse':
          if (sfx) this.synth.play('bomb-tick');
          break;
        case 'podLand':
          if (sfx && this.time.now - this.lastPodLandSfx > 80) {
            this.lastPodLandSfx = this.time.now;
            this.synth.play('pod-land');
          }
          this.ringFx(e.x, e.y, e.r ?? 200, 0xffffff, 380);
          this.shake(0.15);
          break;
        case 'podTake': {
          const id = e.kind ?? 'bigpuff';
          const lv = e.level ?? 0;
          this.pop(this.world.player.x, this.world.player.y + 140, `${this.kit.t(`pb.u.${id}`)}${lv > 0 ? ` ${lv}` : ''}`, PAL.feather, 38);
          this.burst(e.x, e.y, PAL.feather, 16);
          this.flash(0xffffff, 0.15);
          if (sfx) this.synth.play('pod-take', this.world.t, 7);
          break;
        }
        case 'podBurst':
          this.burst(e.x, e.y, 0xffffff, 6);
          break;
        case 'hit':
          this.hitstop(e.hitstopMs ?? 70);
          this.shake(e.shake ?? 0.5);
          this.burst(e.x, e.y, PAL.danger, 16);
          this.flash(PAL.danger, 0.3);
          this.synth.hitTaken();
          this.synth.play('heart-lost');
          break;
        case 'death':
          this.burst(e.x, e.y, PAL.danger, 26);
          this.burst(e.x, e.y, PAL.puffoBody, 20);
          this.shake(0.7);
          this.onDeath();
          break;
        case 'bloomDown':
          if (sfx) this.synth.play('bloom-down');
          break;
        case 'bloomUp':
          if (sfx) this.synth.play('bloom-up', this.world.t, 0);
          this.flash(0xffffff, 0.14);
          if ((e.level ?? 0) >= 4) this.pop(this.world.player.x, this.world.player.y + 215, 'OVERPUFF!', PAL.feather, 40);
          break;
        case 'land':
          this.ringFx(e.x, e.y, 46, e.kind === 'shell' ? PAL.danger : 0xffffff, 260);
          break;
        case 'bossEnter':
          if (sfx) this.synth.play('boss-intro');
          this.shake(0.3);
          break;
        case 'bossPhase':
          this.shake(e.shake ?? 0.4);
          this.flash(PAL.danger, 0.16);
          this.pop(e.x, e.y - 130, this.kit.t(e.n === 3 ? 'pb.bossRage' : 'pb.bossAngry'), PAL.danger, 44);
          break;
        case 'bossWind':
          if (sfx) this.synth.play('boss-wind');
          break;
        case 'bossSlam':
          if (sfx) this.synth.play('boss-slam');
          this.hitstop(e.hitstopMs ?? 70);
          this.shake(e.shake ?? 0.6);
          this.ringFx(e.x, e.y, e.r ?? 120, PAL.danger, 420);
          this.burst(e.x, e.y, 0xffffff, 14);
          this.pop(e.x, e.y - 175, this.kit.t('pb.lidOpen'), PAL.accent, 42);
          break;
        case 'bossHit': {
          const lid = e.kind === 'lid';
          if (sfx && this.time.now - this.lastBossHitSfx > 60) {
            this.lastBossHitSfx = this.time.now;
            this.synth.play('boss-hit');
          }
          this.burst(e.x, e.y, lid ? PAL.accent : 0xffffff, lid ? 12 : 7);
          this.shake(lid ? 0.3 : 0.15);
          this.pop(e.x + (Math.random() - 0.5) * 60, e.y - 70, `${Math.round(e.n ?? 0)}`, lid ? PAL.accent : 0xffffff, lid ? 40 : 32);
          break;
        }
        case 'bossFlee':
          this.pop(e.x, e.y - 120, this.kit.t('pb.bossFled'), 0xffffff, 40);
          break;
        case 'bossKill':
          if (sfx) this.synth.play('boss-kill', this.world.t, 0);
          this.hitstop(e.hitstopMs ?? 100);
          this.slowMs = BOSS_KILL_SLOWMO_MS;
          this.shake(e.shake ?? 0.9);
          this.flash(0xffffff, 0.5);
          this.burst(e.x, e.y, PAL.accent, 30);
          this.burst(e.x, e.y, PAL.danger, 20);
          this.shards(e.x, e.y, 0xe8475f, 16);
          this.chestFx(e.x, e.y);
          this.callout(this.kit.t('pb.bossDown'));
          break;
        default:
          break;
      }
    }
  }

  /** A held diegetic callout over Puffo (the boss kill): pops in, holds ~1.4 s, fades (readable through the slow-mo). */
  private callout(text: string): void {
    const t = this.calloutText;
    this.tweens.killTweensOf(t);
    t.setText(text).setAlpha(1).setScale(0.3).setVisible(true);
    this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1400, duration: 400, onComplete: () => t.setVisible(false) });
  }

  /** The boss chest pops out where Bulk fell and bursts open into gold (spec §3.9 kill). */
  private chestFx(x: number, y: number): void {
    const c = this.add.image(x, y, 'pb-chest').setDepth(35).setScale(artScale(0.4));
    this.tweens.add({
      targets: c, scale: artScale(1.5), y: y - 60, duration: 420, ease: 'Back.easeOut',
      onComplete: () => {
        this.burst(c.x, c.y, PAL.accent, 26);
        this.burst(c.x, c.y, PAL.friendly, 16);
        this.tweens.add({ targets: c, alpha: 0, scale: artScale(1.9), duration: 380, onComplete: () => c.destroy() });
      },
    });
  }

  private burst(x: number, y: number, color: number, want: number): void {
    const n = this.budget.request(reduceMotion ? Math.ceil(want / 2) : want, 560, this.time.now);
    if (n <= 0) return;
    this.burstFx.setParticleTint(color);
    this.burstFx.explode(n, x, y);
  }

  /** Death pops: chunk shards in the enemy's colour (spec §3.12.1). */
  private shards(x: number, y: number, color: number, want: number): void {
    const n = this.budget.request(want, 560, this.time.now);
    if (n <= 0) return;
    this.shardFx.setParticleTint(color);
    this.shardFx.explode(n, x, y);
  }

  private shake(amount: number): void {
    if (reduceMotion) return;
    this.trauma = addTrauma(this.trauma, amount);
    this.log('fx:shake');
  }

  private flash(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color, 1).setAlpha(reduceMotion ? alpha * 0.4 : alpha);
    this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 220 });
  }

  private ringFlash(radius: number): void {
    const p = this.world.player;
    const r = this.add.image(p.x, p.y, 'pb-ring').setDepth(21).setTint(0xffffff).setAlpha(0.95);
    r.setScale(artScale(0.6));
    this.tweens.add({
      targets: r, scale: artScale(((radius * 2) / 128) * 1.05), alpha: 0, duration: PUFF_WINDOW * 1000, ease: 'Cubic.easeOut',
      onUpdate: () => r.setPosition(this.world.player.x, this.world.player.y),
      onComplete: () => r.destroy(),
    });
  }

  private ringFx(x: number, y: number, r: number, color: number, lifeMs: number): void {
    this.rings.push({ x, y, r, color, born: this.time.now, life: lifeMs });
  }

  private pop(x: number, y: number, text: string, color: number, size: number): void {
    const t = this.pops[this.popIdx++ % this.pops.length]!;
    this.tweens.killTweensOf(t);
    t.setText(text).setPosition(x, y).setColor(css(color)).setFontSize(size).setAlpha(1).setScale(1.35).setVisible(true);
    this.tweens.add({ targets: t, y: y - 60, scale: 1, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.setVisible(false) });
    this.log(`fx:pop`);
  }

  private showLaunchCallout(): void {
    const text = this.launchCallout;
    this.tweens.killTweensOf(text);
    text.setAlpha(1).setScale(reduceMotion ? 1 : 1.35).setVisible(true);
    this.layoutLaunchCallout();
    if (!reduceMotion) this.tweens.add({ targets: text, scale: 1, duration: 200, ease: 'Cubic.easeOut' });
    this.tweens.add({
      targets: text, alpha: 0, delay: 500, duration: 300, ease: 'Cubic.easeIn',
      onComplete: () => text.setVisible(false),
    });
    this.log('fx:pop');
  }

  private layoutLaunchCallout(reserved?: readonly Bounds[]): void {
    const text = this.launchCallout;
    if (!text.visible) return;
    const travel = reduceMotion ? 0 : 60 * (1 - text.alpha);
    const prompt = this.courseHint.getBounds();
    const portrait = this.orientation === 'portrait';
    const preferred = { x: this.scale.width / 2, y: launchCalloutY(prompt, text.displayHeight, portrait, travel) };
    const size = { width: text.displayWidth, height: text.displayHeight };
    const frame = this.playfieldBounds();
    const lane = portrait ? { ...frame, top: Math.max(frame.top, prompt.bottom + 18) }
      : { ...frame, bottom: Math.min(frame.bottom, prompt.top - 18) };
    const obstacles = reserved ?? [this.screenBounds(this.puffo, 8)];
    const position = clearHudPosition(preferred, size, lane, obstacles)
      ?? clearHudPosition(preferred, size, frame, [...obstacles, prompt]);
    if (position) text.setPosition(position.x, position.y);
  }

  /** Kill ladder over Puffo: "x7", and at 10+ "SMASH x12" (diegetic, not HUD). */
  private ladder(n: number): void {
    const t = this.ladderText;
    const big = n >= 10;
    this.tweens.killTweensOf(t);
    t.setText(big ? `${this.kit.t('pb.smash')} x${n}` : `x${n}`).setFontSize(big ? 46 : 34).setColor(big ? '#FFD23F' : '#FFFFFF');
    t.setAlpha(1).setScale(big ? 1.5 : 1.3).setVisible(true);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 300, onComplete: () => t.setVisible(false) });
  }

  // ---------------------------------------------------------------- render

  private clearViews(): void {
    for (const img of this.views.values()) this.release(img);
    this.views.clear();
    for (const b of this.balls.values()) this.releaseBall(b);
    this.balls.clear();
    for (const p of this.pods.values()) {
      this.release(p.bubble);
      this.release(p.icon);
      p.label.destroy();
    }
    this.pods.clear();
  }

  private take(tex: string): Phaser.GameObjects.Image {
    const img = this.pool.pop() ?? this.add.image(0, 0, tex);
    img.setTexture(tex).setVisible(true).setAlpha(1).clearTint().setRotation(0).setFlipX(false).setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(0.5);
    return img;
  }

  private release(img: Phaser.GameObjects.Image): void {
    img.setVisible(false);
    this.pool.push(img);
  }

  private releaseBall(b: BallView): void {
    this.release(b.core);
    this.release(b.glow);
    for (const c of b.chunks) this.release(c);
  }

  private render(real: number): void {
    const w = this.world;
    const { width, height } = this.scale;
    const cam = this.cameras.main;
    let sx = w.camera.x - width / 2;
    let sy = w.camera.y - height / 2;
    if (this.trauma > 0) {
      const o = shakeOffset(this.trauma, MAX_SHAKE_PX, Math.random);
      sx += o.x;
      sy += o.y;
      this.trauma = decayTrauma(this.trauma, real);
    }
    cam.setScroll(sx, sy);

    this.renderSky();
    const bk = w.bloomVis / 4;
    const tints = [lerpColor(0xe3edff, 0xffffff, bk), lerpColor(0x9fd4c3, PAL.hillA, bk), lerpColor(0xecf1ff, 0xffffff, bk)];
    const factors = [0.2, 0.5, 0.8];
    this.layers.forEach((l, i) => {
      l.tilePositionX = w.camera.x * factors[i]! * 2;
      l.tilePositionY = w.camera.y * factors[i]! * 2;
      l.setTint(tints[i]!);
    });

    this.tele.clear();
    this.renderEnts();
    this.renderTelegraphs();
    this.renderPuffo(real);
    this.renderCourseHint();
    this.layoutPlayCallouts();
    this.renderChevrons();
    this.renderHud();
  }

  private renderSky(): void {
    const { top, bottom } = skyAt(this.world.bloomVis, this.world.t);
    const key = top * 0x1000000 + bottom;
    if (key === this.skyKey) return;
    this.skyKey = key;
    this.sky.clear();
    this.sky.fillGradientStyle(top, top, bottom, bottom, 1);
    this.sky.fillRect(0, 0, this.scale.width, this.scale.height);
  }

  private moodOf(e: Ent): Mood {
    const spec = ENEMY[e.kind];
    if (spec.harmless) return 'dazed';
    if (e.kind === 'charger' && e.state === 'dizzy') return 'dizzy';
    return 'angry';
  }

  private renderEnts(): void {
    const w = this.world;
    const p = w.player;
    const seen = new Set<number>();
    const phase = 1 - w.pulse;
    const lift = Math.sin(Math.min(1, phase * 2.4) * Math.PI);
    const R = w.puffRadius;
    let ticksUsed = 0;
    for (const e of w.ents) {
      seen.add(e.id);
      if (e.type === 'ball') {
        this.renderBall(e);
        continue;
      }
      if (e.type === 'pod') {
        this.renderPod(e);
        continue;
      }
      let img = this.views.get(e.id);
      if (!img) {
        const tex =
          e.type === 'enemy' ? enemyKey(e.kind, this.moodOf(e))
          : e.type === 'gem' ? `pb-gem-${tierOf(e.value)}`
          : e.type === 'mine' ? 'pb-mine'
          : e.type === 'spike' ? 'pb-spike'
          : e.type === 'pea' ? 'pb-pea'
          : enemyKey(e.kind, 'angry');
        img = this.take(tex);
        img.setDepth(e.type === 'gem' ? 9 : e.type === 'enemy' ? 12 : e.type === 'lob' ? 16 : 14).setScale(artScale());
        this.views.set(e.id, img);
      }
      if (e.type === 'enemy' && e.kind === 'bulk') {
        this.renderBoss(e, img);
        continue;
      }
      if (e.type === 'enemy') {
        const spec = ENEMY[e.kind];
        const tex = enemyKey(e.kind, this.moodOf(e));
        if (img.texture.key !== tex) img.setTexture(tex);
        const sinceHit = w.t - e.hitAt;
        const hitK = Math.max(0, 1 - sinceHit / 0.15);
        const walker = WALKERS.has(e.kind) && e.stun <= 0 && !spec.harmless && e.state === 'walk';
        // Beat hop (spec §3.12.1): walkers lift on the beat and squash as they land.
        const hy = walker && !reduceMotion ? -lift * (5 + spec.size * 0.05) : 0;
        const bobX = 1 + (walker ? (1 - lift) * 0.06 : Math.sin(w.t * 6 + e.id) * 0.03);
        const bobY = 1 - (walker ? (1 - lift) * 0.08 : Math.sin(w.t * 6 + e.id) * 0.03);
        const sq = 1 + hitK * 0.3;
        img.setPosition(e.x, e.y + hy);
        img.setScale(artScale(bobX * sq), artScale(bobY / (1 + hitK * 0.15)));
        let rot = 0;
        if (e.kind === 'spiker') rot = w.t * 2 + e.id;
        else if (e.stun > 0) rot = Math.sin(w.t * 30 + e.id) * 0.18;
        else if (e.kind === 'brick') rot = 0;
        else rot = Math.max(-0.2, Math.min(0.2, e.vx / 600));
        img.setRotation(rot);
        if (e.kind === 'charger') img.setFlipX((e.state === 'wind' || e.state === 'dash' ? e.tx - e.ox : p.x - e.x) < 0);
        else if (e.kind !== 'brick' && e.kind !== 'spiker') img.setFlipX(e.vx < -5);
        // Hit flash 60 ms (white), Charger wind-up glow, Beetle fuse flashing faster as it burns.
        if (sinceHit < 0.06 && !reduceMotion) img.setTintFill(0xffffff);
        else if (e.kind === 'charger' && e.state === 'wind') img.setTint(Math.floor(w.t * 14) % 2 ? 0xffffff : 0xffb0c0);
        else if (e.kind === 'beetle' && e.fuse >= 0) img.setTint(Math.floor(w.t * (4 + (BEETLE_FUSE - e.fuse) * 8)) % 2 ? 0xffffff : 0xff7a3d);
        else img.clearTint();
        // Batable glint inside puff range (spec §6.1): a thin cyan tick, never on Spikers/Lobbers/Brutes.
        const batable = spec.bat === 'yes' || (spec.bat === 'dizzy' && e.state === 'dizzy');
        if (batable && this.mode === 'play' && Math.hypot(e.x - p.x, e.y - p.y) - e.r < R + 20) {
          let tk = this.ticks[ticksUsed];
          if (!tk) {
            tk = this.add.image(0, 0, 'pb-tick').setDepth(13).setScale(artScale());
            this.ticks.push(tk);
          }
          ticksUsed++;
          tk.setVisible(true).setPosition(e.x + e.r * 0.6, e.y - e.r * 0.9 + hy);
        }
      } else if (e.type === 'gem') {
        const tex = `pb-gem-${tierOf(e.value)}`;
        if (img.texture.key !== tex) img.setTexture(tex);
        const pop = Math.min(1, e.age / 0.15);
        img.setPosition(e.x, e.y).setScale(artScale((0.4 + 0.6 * pop) * (1 + Math.sin(w.t * 9 + e.id) * 0.08)));
      } else if (e.type === 'lob') {
        // Airborne crate shell on an arc toward its landing ring.
        const k = 1 - Math.max(0, e.burstAt - w.t) / (e.range || LOB_FLIGHT);
        img.setPosition(e.x, e.y - Math.sin(k * Math.PI) * 160).setRotation(k * 6).setScale(artScale(0.8 + Math.sin(k * Math.PI) * 0.3));
      } else if (e.type === 'mine') {
        img.setPosition(e.x, e.y).setScale(artScale(1 + Math.sin(w.t * 20) * 0.08));
      } else if (e.type === 'spike' || e.type === 'pea') {
        img.setPosition(e.x, e.y).setRotation(Math.atan2(e.vy, e.vx));
      }
    }
    for (let i = ticksUsed; i < this.ticks.length; i++) this.ticks[i]!.setVisible(false);
    for (const [id, img] of this.views) {
      if (!seen.has(id)) {
        this.release(img);
        this.views.delete(id);
      }
    }
    for (const [id, b] of this.balls) {
      if (!seen.has(id)) {
        this.releaseBall(b);
        this.balls.delete(id);
      }
    }
    for (const [id, pv] of this.pods) {
      if (!seen.has(id)) {
        this.release(pv.bubble);
        this.release(pv.icon);
        pv.label.destroy();
        this.pods.delete(id);
      }
    }
  }

  /** Bulk: hops onto the slam spot (airborne: bigger, shadow below), sits with its belly lid open, flashes when hit. */
  private renderBoss(e: Ent, img: Phaser.GameObjects.Image): void {
    const w = this.world;
    const b = w.boss;
    if (!b || b.ent !== e) return;
    const g = this.tele;
    img.setDepth(19);
    const tex = b.lidOpen ? 'pb-bulk-lid' : enemyKey('bulk', 'angry');
    if (img.texture.key !== tex) img.setTexture(tex);
    let lift = 0;
    let sc = 1;
    if (b.state === 'hop') {
      const k = 1 - Math.max(0, b.stateT) / b.spec.slamWind;
      lift = Math.sin(k * Math.PI) * 170;
      sc = 1 + Math.sin(k * Math.PI) * 0.18;
      // the slam circle: fills as it comes down, a white rim in the last 0.25 s
      const late = b.stateT < 0.25;
      g.fillStyle(PAL.danger, 0.15 + k * 0.3);
      g.fillCircle(b.slamX, b.slamY, b.spec.slamR * Math.max(0.15, k));
      g.lineStyle(late ? 8 : 5, late && Math.floor(w.t * 16) % 2 === 0 ? 0xffffff : PAL.danger, 0.9);
      g.strokeCircle(b.slamX, b.slamY, b.spec.slamR);
    }
    // ground shadow
    g.fillStyle(0x101633, b.state === 'hop' ? 0.18 : 0.25);
    g.fillEllipse(e.x, e.y + e.r * 0.95, e.r * 2.1 * (1 - lift / 600), e.r * 0.55);
    if (b.lidOpen) {
      // the weak point glows: a pulsing gold ring + "x2"
      const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 70);
      g.lineStyle(6, PAL.accent, 0.5 + pulse * 0.4);
      g.strokeCircle(e.x, e.y, e.r * (1.05 + pulse * 0.06));
    }
    const wob = b.state === 'circle' ? Math.sin(w.t * 9) * 0.03 : 0;
    const hitK = Math.max(0, 1 - (w.t - e.hitAt) / 0.15);
    img.setPosition(e.x, e.y - lift).setRotation(wob + (b.state === 'flee' ? Math.sin(w.t * 20) * 0.1 : 0));
    img.setScale(artScale(sc * (1 + hitK * 0.06)), artScale(sc * (1 - hitK * 0.05)));
    img.setFlipX(w.player.x < e.x);
    if (w.t - e.hitAt < 0.06 && !reduceMotion) img.setTintFill(0xffffff);
    else if (b.state === 'enter') img.setTint(Math.floor(this.time.now / 120) % 2 ? 0xffffff : 0xffc0cc);
    else img.clearTint();
    img.setAlpha(b.state === 'flee' ? 0.85 : 1);
  }

  private renderBall(e: Ent): void {
    let v = this.balls.get(e.id);
    if (!v) {
      const old = this.views.get(e.id);
      if (old) {
        this.release(old);
        this.views.delete(e.id);
      }
      v = {
        glow: this.take('pb-disc').setDepth(13).setTint(PAL.friendly).setBlendMode(Phaser.BlendModes.ADD),
        core: this.take('pb-core').setDepth(14),
        chunks: [],
      };
      this.balls.set(e.id, v);
    }
    while (v.chunks.length < e.chunks.length) {
      const c = e.chunks[v.chunks.length]!;
      v.chunks.push(this.take(enemyKey(c.kind, 'panic')).setDepth(15));
    }
    const single = e.chunks.length === 1;
    const big = e.ballState !== 'fly';
    v.glow.setPosition(e.x, e.y).setScale(artScale(((e.r * 2.6) / 64) * (big ? 1.2 : 0.9))).setAlpha(big ? 0.55 : 0.35);
    v.core.setPosition(e.x, e.y).setScale(artScale((e.r * 1.6) / 64)).setVisible(!single).setRotation(e.spin * 0.5);
    e.chunks.forEach((c, i) => {
      const img = v!.chunks[i]!;
      const dist = single || i === 0 ? 0 : e.r * 0.62;
      const a = c.ang + e.spin * 0.5;
      img.setPosition(e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist);
      // The batted enemy spins at 12 rad/s with a panicked face; stuck chunks ride the ball.
      img.setRotation(single ? e.spin : a + i);
      img.setScale(artScale(single ? (e.fragment ? 0.6 : 1) : i === 0 ? 0.8 : 0.62));
    });
    if (!reduceMotion) {
      const n = this.budget.request(e.ballState === 'orbit' ? (this.time.now % 3 < 1 ? 1 : 0) : 1, 280, this.time.now);
      if (n > 0) {
        this.trailFx.setParticleTint(PAL.friendly);
        this.trailFx.explode(n, e.x + (Math.random() - 0.5) * e.r, e.y + (Math.random() - 0.5) * e.r);
      }
    }
  }

  private renderPod(e: Ent): void {
    let v = this.pods.get(e.id);
    if (!v) {
      const label = this.add.text(0, 0, `${this.kit.t(`pb.u.${e.upgrade}`)}
${this.kit.t(`pb.effect.${e.upgrade}`)}`, {
        fontFamily: this.kit.theme.font, fontSize: '30px', fontStyle: 'bold', align: 'center',
        color: '#FFFFFF', backgroundColor: '#24305E', padding: { x: 10, y: 6 },
        wordWrap: { width: 296, useAdvancedWrap: true },
      }).setOrigin(0.5).setDepth(38).setScrollFactor(0).setVisible(false);
      v = { bubble: this.take('pb-pod').setDepth(17), icon: this.take(`pb-icon-${e.upgrade}`).setDepth(18), label, settled: false };
      this.pods.set(e.id, v);
    }
    const w = this.world;
    const falling = e.state === 'fall';
    const k = falling ? Math.min(1, e.age / 0.5) : 1;
    const drop = falling ? (1 - k) * -220 : 0;
    const bob = Math.sin(w.t * 5 + e.id) * 4;
    const bursting = e.burstAt > 0;
    v.settled = !falling && !bursting && !e.dead;
    const s = bursting ? Math.max(0.3, (e.burstAt - w.t) / 1.0) : 0.6 + 0.4 * k;
    const blink = !bursting && e.age > POD_LIFE - 0.5 && Math.floor(w.t * 10) % 2 === 0 ? 0.5 : 1;
    v.bubble.setPosition(e.x, e.y + drop + bob).setScale(artScale(s * (1 + Math.sin(w.t * 8 + e.id) * 0.04))).setAlpha(blink);
    v.icon.setPosition(e.x, e.y + drop + bob).setScale(artScale(s)).setAlpha(blink);
    // Level pips (the next level filled gold).
    if (!falling && !bursting && e.upgrade !== 'heart') {
      const lv = w.levels[e.upgrade];
      for (let i = 0; i < 4; i++) {
        const px = e.x - 27 + i * 18;
        const py = e.y + 50 + bob;
        this.tele.fillStyle(i < lv ? 0xffffff : i === lv ? PAL.accent : 0x24305e, i <= lv ? 1 : 0.6);
        this.tele.fillCircle(px, py, 6);
      }
    }
  }

  private playfieldBounds(): Bounds {
    return { left: 12, top: this.strip, right: this.scale.width - 12, bottom: this.scale.height - 12 };
  }

  private screenBounds(object: Phaser.GameObjects.Image | Phaser.GameObjects.Text, padding = 0): Bounds {
    const { scrollX, scrollY } = this.cameras.main;
    const { left, right, top, bottom } = object.getBounds();
    return { left: left - scrollX - padding, right: right - scrollX + padding, top: top - scrollY - padding, bottom: bottom - scrollY + padding };
  }

  private layoutPlayCallouts(): void {
    if (!this.courseHint.visible && !this.launchCallout.visible && this.pods.size === 0) return;
    for (const { label } of this.pods.values()) label.setVisible(false);
    if (this.mode !== 'play') {
      this.layoutLaunchCallout();
      return;
    }
    const { width, height } = this.scale;
    const frame = this.playfieldBounds();
    const reserved = [this.screenBounds(this.puffo, 8)];
    if (this.ladderText.visible) reserved.push(this.screenBounds(this.ladderText, 6));
    if (this.launchBtn.visible) {
      const { x, y } = this.launchBtn;
      reserved.push({ left: x - LAUNCH_R, right: x + LAUNCH_R, top: y - LAUNCH_R, bottom: y + LAUNCH_R });
    }
    const choices: Array<{ view: PodView; bounds: Bounds }> = [];
    for (const view of this.pods.values()) {
      const bubble = this.screenBounds(view.bubble, 4);
      if (bubble.right < 0 || bubble.left > width || bubble.bottom < 0 || bubble.top > height) continue;
      const bounds = view.settled ? { ...bubble, bottom: Math.max(bubble.bottom, (bubble.top + bubble.bottom) / 2 + 57) } : bubble;
      reserved.push(bounds);
      if (view.settled) choices.push({ view, bounds });
    }
    if (this.courseHint.visible) {
      const preferred = { x: width / 2, y: height * (this.orientation === 'portrait' ? 0.24 : 0.91) };
      const position = clearHudPosition(preferred, this.courseHint, frame, reserved);
      if (position) this.courseHint.setPosition(position.x, position.y);
      else this.courseHint.setVisible(false);
      if (this.courseHint.visible) reserved.push(this.courseHint.getBounds());
    }
    this.layoutLaunchCallout(reserved);
    if (this.launchCallout.visible) reserved.push(this.launchCallout.getBounds());
    for (const { view, bounds } of choices) {
      const position = podLabelPosition(bounds, view.label, frame, reserved);
      if (!position) continue;
      view.label.setPosition(position.x, position.y).setVisible(true);
      reserved.push(view.label.getBounds());
    }
  }

  private renderTelegraphs(): void {
    const w = this.world;
    const g = this.tele;
    const now = this.time.now;
    for (const e of w.ents) {
      if (e.dead) continue;
      if (e.type === 'enemy' && e.kind === 'charger' && e.state === 'wind') {
        // Dash line 0.7 s (spec §3.11), brightening as it fires.
        // G1.5: a wide lane (the Charger's body width) from the first frame, brightening and blinking as it fires.
        const k = 1 - e.aiT / CHARGER_WIND;
        const a = Math.atan2(e.ty - e.oy, e.tx - e.ox);
        const len = 560 * 0.6 + 60;
        const ex = e.x + Math.cos(a) * len;
        const ey = e.y + Math.sin(a) * len;
        const blink = k > 0.6 && Math.floor(w.t * 16) % 2 === 0 ? 0.25 : 0;
        g.lineStyle(e.r * 2, PAL.danger, 0.22 + k * 0.3 + blink);
        g.lineBetween(e.x, e.y, ex, ey);
        g.lineStyle(4, 0xffffff, 0.45 + k * 0.5);
        g.lineBetween(e.x, e.y, ex, ey);
        // Arrow head at the far end.
        const hx = Math.cos(a);
        const hy = Math.sin(a);
        g.fillStyle(PAL.danger, 0.5 + k * 0.4);
        g.fillTriangle(ex + hx * 34, ey + hy * 34, ex - hy * 30, ey + hx * 30, ex + hy * 30, ey - hx * 30);
      } else if (e.type === 'lob') {
        // G2 landing telegraph: a ground ring at the exact danger size that fills as the throw comes down, with a
        // white rim pulsing in the last 0.25 s (G1.5 concern 1: shells were the top damage source).
        const flight = e.range || LOB_FLIGHT;
        const k = Math.max(0, Math.min(1, 1 - (e.burstAt - w.t) / flight));
        const R = e.r + 32;
        g.fillStyle(0x24305e, 0.22);
        g.fillEllipse(e.tx, e.ty + 6, R * 2.1, R * 1.3);
        g.fillStyle(PAL.danger, 0.18 + k * 0.32);
        g.fillCircle(e.tx, e.ty, R * k);
        const late = e.burstAt - w.t < 0.25;
        g.lineStyle(late ? 6 : 4, late && Math.floor(w.t * 16) % 2 === 0 ? 0xffffff : PAL.danger, 0.85);
        g.strokeCircle(e.tx, e.ty, R);
        // the shadow of the falling object shrinks onto the spot
        g.fillStyle(0x101633, 0.25 + k * 0.2);
        g.fillCircle(e.tx, e.ty, 10 + k * 14);
      } else if (e.type === 'enemy' && e.kind === 'beetle' && e.fuse >= 0 && e.fuse < 1.2) {
        g.lineStyle(4, 0xff7a3d, 0.25 + (1.2 - e.fuse) * 0.5);
        g.strokeCircle(e.x, e.y, BOMB_RADIUS);
      }
    }
    // Thunder bolts and fx rings.
    this.bolts = this.bolts.filter((b) => b.until > now);
    for (const b of this.bolts) {
      g.lineStyle(4, PAL.feather, 0.95);
      g.beginPath();
      g.moveTo(b.x1, b.y1);
      for (let i = 1; i < 6; i++) {
        const k = i / 6;
        g.lineTo(b.x1 + (b.x2 - b.x1) * k + (Math.random() - 0.5) * 24, b.y1 + (b.y2 - b.y1) * k + (Math.random() - 0.5) * 24);
      }
      g.lineTo(b.x2, b.y2);
      g.strokePath();
    }
    this.rings = this.rings.filter((r) => now - r.born < r.life);
    for (const r of this.rings) {
      const k = (now - r.born) / r.life;
      g.lineStyle(8 * (1 - k) + 2, r.color, 0.8 * (1 - k));
      g.strokeCircle(r.x, r.y, r.r * (0.4 + 0.6 * k));
    }
  }

  /** Edge chevrons for off-screen heavies, Chargers and swarm arcs (spec §3.11): one per direction bucket. */
  private renderChevrons(): void {
    const w = this.world;
    const { width: W, height: H } = this.scale;
    const cam = this.cameras.main;
    const cx = cam.scrollX + W / 2;
    const cy = cam.scrollY + H / 2;
    const buckets = new Map<number, { a: number; heavy: number; young: boolean; n: number }>();
    if (this.mode !== 'attract') {
      for (const e of w.ents) {
        if (e.type !== 'enemy' || e.dead) continue;
        const spec = ENEMY[e.kind];
        if (!spec.tele && !e.swarm) continue;
        if (Math.abs(e.x - cx) < W / 2 && Math.abs(e.y - cy) < H / 2) continue;
        if (Math.hypot(e.x - w.player.x, e.y - w.player.y) > CHEV_RANGE) continue;
        const a = Math.atan2(e.y - cy, e.x - cx);
        const b = Math.round(((a + Math.PI) / (Math.PI * 2)) * CHEV_BUCKETS) % CHEV_BUCKETS;
        const cur = buckets.get(b) ?? { a, heavy: 0, young: false, n: 0 };
        cur.heavy = Math.max(cur.heavy, e.swarm ? 1 : spec.mass);
        cur.young = cur.young || e.age < 0.35;
        cur.n++;
        buckets.set(b, cur);
      }
    }
    let used = 0;
    const top = this.strip + 26;
    const inset = 28;
    for (const c of buckets.values()) {
      let ch = this.chevs[used];
      if (!ch) {
        ch = this.add.image(0, 0, 'pb-chev').setDepth(95).setScrollFactor(0);
        this.chevs.push(ch);
      }
      used++;
      const dx = Math.cos(c.a);
      const dy = Math.sin(c.a);
      const hw = W / 2 - inset;
      const hhTop = H / 2 - top;
      const hhBot = H / 2 - inset;
      const tx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
      const ty = dy < 0 ? hhTop / -dy : dy > 0 ? hhBot / dy : Infinity;
      const t = Math.min(tx, ty);
      const s = (0.8 + Math.min(0.6, c.heavy * 0.08) + Math.min(0.4, c.n * 0.03)) * (c.young ? 1.35 : 1);
      const pulse = 0.75 + 0.25 * Math.sin(this.time.now / 90);
      ch.setVisible(true).setPosition(W / 2 + dx * t, H / 2 + dy * t).setRotation(c.a).setScale(artScale(s)).setAlpha(pulse);
    }
    for (let i = used; i < this.chevs.length; i++) this.chevs[i]!.setVisible(false);
  }

  private renderPuffo(real: number): void {
    const w = this.world;
    const p = w.player;
    // G2: the spiky puffed pose shows only PUFF_POSE_S; the face then eases back while the ring still flashes, so the
    // cute face reads most of the time (G1.5 concern 2).
    const sincePuff = w.t - p.lastPuff;
    const puffing = p.puffT > 0 && sincePuff < PUFF_POSE_S;
    const easing = p.puffT > 0 && !puffing ? Math.max(0, 1 - (sincePuff - PUFF_POSE_S) / 0.14) : 0;
    const hurt = p.iframes > 0.75;
    const mood = puffing ? 'puffed' : hurt ? 'hurt' : p.hearts === 1 && this.mode === 'play' ? 'nervous' : w.combo >= 20 ? 'smug' : 'happy';
    this.puffo.setTexture(puffoKey(this.progression.state.equipped, mood));
    this.squash = Math.max(0, this.squash - real * 5);
    const bob = this.mode === 'attract' ? Math.sin(this.time.now / 260) * 4 : 0;
    const speed = Math.hypot(p.vx, p.vy);
    const lean = Math.max(-1, Math.min(1, p.vx / 560)) * LEAN_MAX_DEG;
    const stretch = Math.min(0.12, speed / 5000);
    const base = puffing ? PUFF_VISUAL_SCALE * (96 / 120) * (w.puffRadius / 86) ** 0.35 : 1 + easing * 0.22;
    const pop = this.squash * 0.25;
    this.puffo
      .setPosition(p.x, p.y + bob)
      .setRotation((lean * Math.PI) / 180)
      .setScale(artScale(base * (1 + stretch * 0.5 + pop)), artScale(base * (1 - stretch * 0.3 + pop * 0.6)));
    this.puffo.setAlpha(p.iframes > 0 && Math.floor(p.iframes * 12) % 2 === 0 && this.mode !== 'dead' ? 0.35 : 1);
    this.puffo.setVisible(this.mode !== 'dead' || this.time.now - this.deadAtMs < 300);
    // Overpuff (B4) aura.
    this.aura.setVisible(w.overpuff && this.mode === 'play').setPosition(p.x, p.y).setScale(artScale(4.2 + Math.sin(this.time.now / 120) * 0.3)).setAlpha(0.35);

    // Cooldown ring on the body.
    this.ring.clear();
    if (p.cooldown > 0 && this.mode === 'play' && p.puffT <= 0) {
      const total = p.cooldown > w.puffCooldown + 0.01 ? 1.5 : w.puffCooldown;
      const k = Math.max(0, 1 - p.cooldown / total);
      this.ring.lineStyle(6, 0xffffff, 0.75);
      this.ring.beginPath();
      this.ring.arc(p.x, p.y, 60, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      this.ring.strokePath();
    }
    this.ladderText.setPosition(p.x, p.y - 96);
    this.calloutText.setPosition(p.x, p.y - 160);

    this.renderLaunch();
    if (this.ghost.visible) this.ghost.setPosition(p.x + 10, p.y + 110 + Math.sin(this.time.now / 300) * 10);
  }

  /** The optional LAUNCH button: shown while a Wrecker orbits, with its remaining orbit time as a ring (G1.5). */
  private renderLaunch(): void {
    const w = this.world;
    const wr = w.wrecker;
    const on = this.mode === 'play' && !!wr && (wr.ballState === 'orbit' || wr.ballState === 'return');
    if (on && !this.launchShown) {
      this.launchBtn.setScale(0.4);
      this.tweens.add({ targets: this.launchBtn, scale: 1, duration: 260, ease: 'Back.easeOut' });
      if (this.hintsLeft > 0 && !this.bot && wr && wr.id !== this.hintWrecker) {
        this.hintsLeft--;
        this.hintWrecker = wr.id;
      }
    }
    this.launchShown = on;
    this.launchBtn.setVisible(on);
    this.launchRing.clear();
    if (on && wr) {
      const k = Math.max(0, Math.min(1, wr.orbitLeft / 10));
      const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 110);
      this.launchRing.lineStyle(9, 0xffffff, 0.9);
      this.launchRing.beginPath();
      this.launchRing.arc(0, 0, LAUNCH_R + 12, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      this.launchRing.strokePath();
      this.launchRing.lineStyle(4, PAL.friendly, 0.35 + pulse * 0.4);
      this.launchRing.strokeCircle(0, 0, LAUNCH_R + 22 + pulse * 4);
    }
    // First Wreckers of a session: a finger points at the button (no words).
    const hint = on && wr !== undefined && wr.id === this.hintWrecker;
    const bob = Math.sin(this.time.now / 140) * 10;
    this.hint.setVisible(hint).setPosition(this.launchBtn.x - LAUNCH_R - 40 + bob, this.launchBtn.y - LAUNCH_R * 0.6 + bob * 0.5).setRotation(-0.5);
  }

  private renderHud(): void {
    const w = this.world;
    if (this.mode === 'attract') return;
    const max = w.player.maxHearts;
    this.hearts.forEach((h, i) => h.setVisible(i < max).setTexture(i < w.player.hearts ? 'pb-heart' : 'pb-heart-empty'));
    this.timer.setText(formatTime(this.finishedSeconds ?? Math.floor(w.t)));
    this.renderBossBar();
    // XP bar: a thin rim along the top edge.
    const { width } = this.scale;
    const span = w.nextPodXp - (w.nextPodXp - w.podStep);
    const k = Math.max(0, Math.min(1, 1 - (w.nextPodXp - w.xp) / Math.max(1, span)));
    this.xpBar.clear();
    this.xpBar.fillStyle(0x24305e, 0.55);
    this.xpBar.fillRect(0, 0, width, 9);
    this.xpBar.fillStyle(PAL.friendly, 1);
    this.xpBar.fillRect(0, 0, width * k, 9);
    this.xpBar.fillStyle(0xffffff, 0.6);
    this.xpBar.fillRect(0, 0, width * k, 3);
  }

  private renderCourseHint(): void {
    const w = this.world;
    let key: string | undefined;
    const touch = this.sys.game.device.input.touch && window.matchMedia('(pointer: coarse)').matches;
    if (this.mode === 'attract') key = touch ? 'pb.startTouch' : 'pb.startKeys';
    else if (this.mode === 'play' && this.lesson && w.t < 30) {
      const wr = w.wrecker;
      if (!w.stats.launches && wr && (wr.ballState === 'return' || wr.ballState === 'orbit')) {
        key = touch ? 'pb.lessonLaunchTouch' : 'pb.lessonLaunchKeys';
      } else if (w.stats.pods === 0 && w.ents.some((e) => e.type === 'pod' && !e.dead && e.burstAt === 0)) {
        key = 'pb.lessonPod';
      } else if (w.stats.launches || w.stats.autoThrows) {
        if (w.stats.pods === 0) key = 'pb.lessonGems';
      } else if (w.stats.bats > 0 && w.t < 4) key = 'pb.lessonStick';
      else if (this.lessonTarget?.type === 'enemy' && !this.lessonTarget.dead && w.t < 4) {
        key = touch ? 'pb.lessonUpTouch' : 'pb.lessonUpKeys';
        const { x, y } = this.lessonTarget;
        this.tele.lineStyle(5, PAL.accent, 0.95);
        this.tele.lineBetween(x - 13, y - 58, x, y - 45);
        this.tele.lineBetween(x + 13, y - 58, x, y - 45);
      } else key = 'pb.lessonAim';
    }
    this.courseHint.setVisible(key !== undefined);
    if (key) this.courseHint.setText(this.kit.t(key));
  }

  /** Boss HP bar in the timer's place: fills during the intro, phase ticks at 66/33 %, gold while the lid is open. */
  private renderBossBar(): void {
    const w = this.world;
    const b = w.boss;
    const on = this.mode === 'play' && !!b && (!b.done || w.t - (b.t0 + (w.stats.bossTTK > 0 ? w.stats.bossTTK : b.fightT + 1.4)) < 1.2);
    this.bossBarShown = on;
    this.timer.setVisible(!on && this.mode !== 'attract');
    this.bossBar.setVisible(on);
    this.bossName.setVisible(on);
    if (!on || !b) return;
    const { width: W, height: H } = this.scale;
    const portrait = H > W;
    const bw = portrait ? 340 : 520;
    const bh = portrait ? 24 : 22;
    const cx = W / 2;
    const y = portrait ? 34 : 24;
    const intro = Math.min(1, (w.t - b.t0) / 1.4);
    const frac = b.done ? (b.result === 'killed' ? 0 : b.hpFrac) : Math.min(intro, b.hpFrac);
    const g = this.bossBar;
    g.clear();
    g.fillStyle(0x101633, 0.85);
    g.fillRoundedRect(cx - bw / 2 - 4, y - bh / 2 - 4, bw + 8, bh + 8, 12);
    // gold (pulsing brightness) while the belly lid is open: the x2 window
    const col = b.lidOpen ? lerpColor(PAL.accent, 0xfff3b0, 0.5 + 0.5 * Math.sin(this.time.now / 60)) : PAL.danger;
    if (frac > 0.002) {
      g.fillStyle(col, 1);
      g.fillRoundedRect(cx - bw / 2, y - bh / 2, Math.max(bh, bw * frac), bh, 9);
      g.fillStyle(0xffffff, 0.3);
      g.fillRect(cx - bw / 2 + 6, y - bh / 2 + 3, Math.max(0, bw * frac - 12), 4);
    }
    g.fillStyle(0xffffff, 0.85);
    for (const k of b.spec.phases) g.fillRect(cx - bw / 2 + bw * k - 2, y - bh / 2 - 2, 4, bh + 4);
    const status = b.done || b.state === 'enter' ? '' : this.kit.t(
      b.lidOpen ? 'pb.bossOpen' : b.phase === 3 ? 'pb.bossRageHud' : 'pb.bossClosed',
    );
    const label = this.kit.t('pb.boss.bulk');
    this.bossName.setPosition(cx, y + bh / 2 + (status ? 43 : 24))
      .setColor(b.lidOpen ? '#FFD23F' : '#FFFFFF')
      .setText(status ? `${label}\n${status}` : label);
  }

  private showCard(secs: number, bestBefore: number): void {
    if (this.mode !== 'dead') return;
    const { width: w, height: h } = this.scale;
    const font = this.kit.theme.font;
    const cw = Math.min(580, w - 64);
    const hasLobby = this.kit.platform.features.externalLinks;
    const ch = hasLobby ? 652 : 580;
    const placement = resultsPlacement(h, this.strip, ch);
    const c = this.add.container(w / 2, h + ch).setSize(cw, ch).setScale(placement.scale).setDepth(200).setScrollFactor(0, 0, true);
    const g = this.add.graphics();
    g.fillStyle(PAL.panel, 0.97);
    g.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
    g.lineStyle(4, 0xffffff, 0.25);
    g.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
    const best = Math.max(bestBefore, secs);
    const isNew = secs > bestBefore && secs > 0;
    const stats = this.world.stats;
    const txt = (y: number, str: string, size: number, color = '#ffffff'): Phaser.GameObjects.Text =>
      this.add.text(0, y, str, { fontFamily: font, fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5);
    const shift = hasLobby ? 0 : 30;
    const retry = this.button(0, 204 + shift, 370, 80, this.kit.t('pb.retry'), true, () => this.retry()).setScrollFactor(0, 0, true);
    const daily = txt(-109 + shift, '', 26, '#C9D3F5');
    c.add([
      g,
      txt(-256 + shift, formatTime(secs), 76).setName('pb:result-time'),
      txt(-194 + shift, isNew ? this.kit.t('pb.newBest') : `${this.kit.t('pb.best')} ${formatTime(best)}`, 32, '#FFD23F').setName('pb:result-best'),
      txt(-152 + shift, `${this.kit.t('pb.kills')} ${stats.kills}   ${this.kit.t('pb.wreckers')} ${stats.wreckers}`, 30),
      daily,
      retry,
    ]);
    if (hasLobby) c.add(this.button(0, 278, 370, 62, this.kit.t('gk.lobby'), false, () => void this.leaveForLobby()).setScrollFactor(0, 0, true));
    this.card = c;
    this.tweens.add({ targets: c, y: placement.y, duration: 260, ease: 'Cubic.easeOut' });
    void Promise.all([this.runPayout, this.dailyPayout]).then(([run, bonus]) => {
      if (this.card !== c) return;
      daily.setText(bonus ? this.kit.t('pb.dailyFeathers').replace('{n}', String(bonus))
        : this.progression.state.dailyDay >= this.runDay ? this.kit.t('pb.dailyDone')
        : this.kit.t('pb.dailyGoal').replace('{progress}', `${Math.min(stats.launches, DAILY_LAUNCH_GOAL)}/${DAILY_LAUNCH_GOAL}`));
      this.buildSkinPicker(c, cw, shift, (run ?? 0) + (bonus ?? 0));
    });
    this.log('card');
  }

  private buildSkinPicker(card: Phaser.GameObjects.Container, width: number, shift: number, earned: number): void {
    const text = (x: number, y: number, size: number): Phaser.GameObjects.Text => this.add.text(x, y + shift, '', {
      fontFamily: this.kit.theme.font, fontSize: `${size}px`, fontStyle: 'bold', color: '#FFFFFF',
    }).setOrigin(0.5);
    const earnings = text(0, -63, 34).setColor('#FFD23F').setName('pb:result-earnings');
    const progressLabel = text(0, -21, 28).setName('pb:result-progress');
    const bar = this.add.graphics();
    const preview = this.add.image(-104, 59 + shift, puffoKey('sunny')).setDisplaySize(64, 64);
    const name = text(35, 59, 32);
    const firstLocked = () => SKINS.find((skin) => !this.progression.state.owned.includes(skin.id));
    let index = SKINS.indexOf(firstLocked() ?? SKINS.find((skin) => skin.id === this.progression.state.equipped)!);
    let busy = false;
    let canEquip = false;
    const browse = (step: number): void => {
      if (busy) return;
      index = (index + step + SKINS.length) % SKINS.length;
      refresh();
    };
    const prev = this.button(-width / 2 + 72, 59 + shift, 82, 70, '‹', false, () => browse(-1));
    const next = this.button(width / 2 - 72, 59 + shift, 82, 70, '›', false, () => browse(1));
    const equip = this.button(0, 131 + shift, 350, 64, '', false, () => {
      if (!canEquip) return;
      busy = true;
      refresh();
      void this.progression.equip(SKINS[index]!.id).then(() => {
        if (this.card !== card) return;
        busy = false;
        refresh();
      });
    });
    const refresh = (): void => {
      const { feathers, owned, equipped } = this.progression.state;
      const skin = SKINS[index]!;
      const locked = firstLocked();
      earnings.setText(this.kit.t(earned === 1 ? 'pb.featherEarned' : 'pb.feathersEarned').replace('{earned}', String(earned)).replace('{balance}', String(feathers)));
      const progressKey = !locked ? 'pb.allSkins' : feathers >= locked.price ? 'pb.skinReady' : 'pb.nextSkin';
      progressLabel.setText(this.kit.t(progressKey).replace('{balance}', String(feathers)).replace('{price}', String(locked?.price ?? 0)));
      const barW = width - 96;
      const fillW = barW * (locked ? Math.min(1, feathers / locked.price) : 1);
      bar.clear();
      bar.fillStyle(0x101633).fillRoundedRect(-barW / 2, shift + 3, barW, 14, 7);
      if (fillW > 0) bar.fillStyle(PAL.friendly).fillRoundedRect(-barW / 2, shift + 3, fillW, 14, Math.min(fillW / 2, 7));
      preview.setTexture(puffoKey(skin.id));
      name.setText(this.kit.t(`pb.skin.${skin.id}`));
      const unlocked = owned.includes(skin.id);
      equip.getAt<Phaser.GameObjects.Text>(1).setText(this.kit.t(skin.id === equipped ? 'pb.equippedSkin' : unlocked ? 'pb.equipSkin' : 'pb.unlockSkin').replace('{price}', String(skin.price)));
      canEquip = !busy && skin.id !== equipped && (unlocked || feathers >= skin.price);
      // Stays interactive when dimmed: a non-interactive button lets the tap fall through to retry().
      equip.setAlpha(canEquip ? 1 : 0.55);
    };
    equip.setName('pb:result-equip');
    card.add([earnings, progressLabel, bar, prev, next, preview, name, equip]);
    for (const button of [prev, next, equip]) button.setScrollFactor(0, 0, true);
    refresh();
  }

  // ---------------------------------------------------------------- perf + hook

  private bindPerf(): void {
    const onPre = (): void => {
      this.frameStart = performance.now();
      if (this.lastFrameAt > 0) this.gaps.push(this.frameStart - this.lastFrameAt);
      this.lastFrameAt = this.frameStart;
    };
    const onPost = (): void => {
      this.work.push(performance.now() - this.frameStart);
      if (this.work.length > 4000) this.work.splice(0, 2000);
      if (this.gaps.length > 4000) this.gaps.splice(0, 2000);
    };
    this.game.events.on('prestep', onPre);
    this.game.events.on('postrender', onPost);
    this.events.once('shutdown', () => {
      this.game.events.off('prestep', onPre);
      this.game.events.off('postrender', onPost);
    });
  }

  private installHook(): void {
    const scene = this;
    const pct = (xs: number[], q: number): number => {
      if (xs.length === 0) return 0;
      const s = xs.slice().sort((a, b) => a - b);
      return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
    };
    const hook: PbHook = {
      get state() {
        const w = scene.world;
        return {
          mode: scene.mode, t: w.t, hearts: w.player.hearts, combo: w.combo, bloom: w.bloom, bloomVis: w.bloomVis,
          entities: w.ents.length, enemies: w.enemyCount, onScreen: w.onScreen(),
          particlesAlive: scene.burstFx.getAliveParticleCount() + scene.trailFx.getAliveParticleCount() + scene.shardFx.getAliveParticleCount(),
          particlesPeak: scene.budget.peak, stats: { ...w.stats, chain10: w.stats.chain10.length }, player: { x: w.player.x, y: w.player.y },
          armed: scene.armed, orientation: scene.orientation, audio: scene.synth.running, notes: scene.synth.notes, paused: scene.paused,
          levels: { ...w.levels }, xp: w.xp, ladder: w.ladder, sfx: Object.fromEntries(scene.synth.played), reduceMotion,
          wrecker: w.wrecker ? w.wrecker.ballState : null,
          boss: w.boss ? { state: w.boss.state, hp: w.boss.ent.hp, hpMax: w.boss.hpMax, phase: w.boss.phase, lid: w.boss.lidOpen, done: w.boss.done, result: w.boss.result ?? null, x: w.boss.ent.x, y: w.boss.ent.y } : null,
          stems: scene.synth.stemsLoaded, layers: scene.synth.layers, layerLog: scene.synth.layerLog.slice(-40),
        };
      },
      get events() {
        return scene.eventLog.slice();
      },
      get hud() {
        const controls = scene.courseHint.visible ? scene.courseHint : null;
        const bounds = controls?.getBounds();
        const callout = scene.launchCallout.visible ? scene.launchCallout.getBounds() : null;
        const card = scene.card;
        const resultBest = card?.getByName<Phaser.GameObjects.Text>('pb:result-best');
        const resultTime = card?.getByName<Phaser.GameObjects.Text>('pb:result-time');
        const boundsOf = ({ left, right, top, bottom }: Bounds): Bounds => ({ left, right, top, bottom });
        return {
          hearts: scene.hearts.filter((h) => h.visible).length, timer: scene.timer.text, pauseVisible: scene.pauseBtn.visible,
          pauseXY: { x: scene.pauseBtn.x, y: scene.pauseBtn.y }, strip: scene.strip, panel: !!scene.panel, card: !!scene.card,
          launchVisible: scene.launchBtn.visible, launchXY: { x: scene.launchBtn.x, y: scene.launchBtn.y }, launchR: LAUNCH_R,
          hint: scene.hint.visible, bossBar: scene.bossBarShown, timerVisible: scene.timer.visible,
          backdrop: scene.layers.map(({ width, height }) => ({ width, height })),
          bestText: resultBest?.text ?? null,
          resultTime: resultTime?.text ?? null,
          cardTop: card ? card.y - card.height * card.scaleY / 2 : null,
          timerBottom: scene.timer.getBounds().bottom,
          feathers: scene.progression.state.feathers,
          equipXY: (() => {
            const m = card?.getByName<Phaser.GameObjects.Container>('pb:result-equip')?.getWorldTransformMatrix();
            return m ? { x: m.tx, y: m.ty } : null;
          })(),
          puffoBounds: scene.screenBounds(scene.puffo),
          ladderBounds: scene.ladderText.visible ? scene.screenBounds(scene.ladderText) : null,
          upgradeBubbleBounds: [...scene.pods.values()].filter(({ settled }) => settled).map(({ bubble }) => scene.screenBounds(bubble)),
          resultEarnings: card?.getByName<Phaser.GameObjects.Text>('pb:result-earnings')?.text ?? null,
          resultProgress: card?.getByName<Phaser.GameObjects.Text>('pb:result-progress')?.text ?? null,
          podLabels: [...scene.pods.values()].filter(({ label }) => label.visible).map(({ label }) => ({
            text: label.text,
            fontSize: parseInt(String(label.style.fontSize), 10),
            bounds: boundsOf(label.getBounds()),
          })),
          controls: controls && bounds ? {
            x: controls.x, y: controls.y, left: bounds.left, right: bounds.right,
            top: bounds.top, bottom: bounds.bottom, text: controls.text,
          } : null,
          launchCallout: callout ? boundsOf(callout) : null,
        };
      },
      wrecker() {
        const w = scene.world;
        if (scene.mode !== 'play' || w.wrecker) return;
        const b = w.spawnEnemy('crab', w.player.x, w.player.y - 60);
        if (!b) return;
        b.mass = 8;
        w.makeBall(b, 0, -1200);
      },
      ladderCallout(n: number) {
        scene.ladder(n);
      },
      earnPod() {
        const w = scene.world;
        if (scene.mode === 'play') w.xp = Math.max(w.xp, w.nextPodXp);
      },
      kill() {
        const w = scene.world;
        if (scene.mode !== 'play') return;
        w.player.hearts = 1;
        w.player.iframes = 0;
        w.god = false;
        w.hurt();
      },
      autopilot(on: boolean) {
        scene.autopilot = on;
        scene.bot = on && scene.mode === 'play' ? new Bot(BOTS.good, 7) : scene.stress ? scene.bot : undefined;
      },
      perf() {
        return {
          frames: scene.work.length,
          workP50: pct(scene.work, 0.5), workP95: pct(scene.work, 0.95), workP99: pct(scene.work, 0.99),
          gapP50: pct(scene.gaps, 0.5), gapP95: pct(scene.gaps, 0.95),
          over25: scene.gaps.filter((g) => g > 25).length / Math.max(1, scene.gaps.length),
          entities: scene.world.ents.length, enemies: scene.world.enemyCount,
        };
      },
      bloom(level: number) {
        const w = scene.world;
        w.combo = BLOOM_THRESHOLDS[Math.max(0, Math.min(4, level))]!;
        w.comboIdle = -30;
        w.bloom = level;
        w.bloomVis = level;
      },
      swarm() {
        const w = scene.world;
        (w.director as unknown as { nextSwarm: number }).nextSwarm = 0;
      },
      pause(on: boolean) {
        if (scene.mode === 'play') scene.setPaused(on);
      },
      boss() {
        if (scene.mode === 'play') scene.world.summonBoss();
      },
      bossHp(frac: number) {
        const b = scene.world.boss;
        if (b && !b.done) b.ent.hp = Math.max(0.5, b.hpMax * frac);
      },
      bossLid() {
        scene.world.boss?.forceLid();
      },
      perfReset() {
        scene.work = [];
        scene.gaps = [];
        scene.lastFrameAt = 0;
      },
    };
    (window as unknown as { __pb: PbHook }).__pb = hook;
  }
}
