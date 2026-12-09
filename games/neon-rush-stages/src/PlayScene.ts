import Phaser from 'phaser';
import { addBackground, addButton, cssColor, ensureTextures, fitScale, getKit, markButtonTap, type Fx, type GameInput, type Kit, type MusicMode, TRACKS } from '@gf/game-kit';
import { CHOMP_EXIT_INVULN, emptyBoosts, sanitizeBoosts } from './boosts.ts';
import { addParallax, type Parallax } from './backdrop.ts';
import { artImage, artScale, styleArt, usedArtKeys } from './art.ts';
import { musicRate } from './musicTempo.ts';
import { countdownAt, WARN_LEAD } from './countdown.ts';
import { horizontalGap, isNearMiss } from './combo.ts';
import { addGraze, GRAZE_FULL } from './graze.ts';
import { emptyStats, isFlawless, liveProgress, newlyCompleted, sanitizeMissions, type MissionId, type MissionState, type RunStats } from './missions.ts';
import { rushStartAt, sanitizeAssist, DEFAULT_ASSIST } from './progression.ts';
import { buildRunConfig, GRACE_SECONDS, MAGNET_SPEED, type RunConfig } from './runSetup.ts';
import { emptyWorkshop, magnetPulls, sanitizeWorkshop, shieldAfterPickup, shieldCapacity } from './workshop.ts';
import { OVERDRIVE_T, overdrive } from './difficulty.ts';
import { EDGE_W, MAX_STREAKS, streakAlpha, streakLen, streakSpawnRate, streakSpeed, streakTint, streakWidth, streakX, vignetteAlpha } from './speedFx.ts';
import { SKINS, type Skin } from './economy.ts';
import { formatTime } from './format.ts';
import { progressScore } from './stageProgress.ts';
import { bossAid, sanitizeStageSave } from './stageSave.ts';
import { STAGES, stageByNumber, type StageDef } from './stages.ts';
import { BLOCK_ORANGE, BLOCK_PAD, BLOCK_PINK, blockTexture, boostIconKey, edibleBlockTexture, ensurePlayTextures, warnTexture, WARN_H } from './playArt.ts';
import { mulberry32 } from './rng.ts';
import { RUN_STATE_KEY, type RunState } from './runState.ts';
import { skinTextureKey } from './skinArt.ts';
import { playDeath, playNearMiss, startSkinTrail, type SkinTrail } from './skinFxRender.ts';
import { dragToDx, PLAYER_Y, STRIP_BOTTOM, STRIP_TOP } from './layout.ts';
import { FIELD_H, FIELD_W, type Frame } from './frame.ts';
import { bannerAt, CLEAR_BANNER_SECONDS, musicModeFor } from './stageBanners.ts';
import { BASE_SPEED, MOVE_NAME_KEYS, speedFactor, stageSpeed } from './moves.ts';
import { buildStagePlan, clockAt, PlanCursor, stagePhaseAt, type PlannedMove, type StagePlan } from './stagePlan.ts';
import { goalLabel, hpSegments, hudState, lootText } from './stageHud.ts';
import { addSupport, bombFires, noSupports, slowStep, type Supports } from './supports.ts';
import { COUNTER_CHOMP_DAMAGE, counterChompWindow } from './counterChomp.ts';
import { BossFight, dueClears } from './bossHp.ts';
import { PICKUP_SPEED, type CollectItem, type CollectKind } from './collect.ts';
import { BLOCK_DEPTH, bossRestY, pipsRect } from './bossLayout.ts';
import { BOSS_LOOKS, BossLurk, BossView, prefersReducedMotion, THROW_LEAD } from './bossArt.ts';
import { nextCue, type CueOut } from './bossThrow.ts';
import { getFrame } from './frameAccess.ts';
import { fieldFont, hudAnchors, MIN_PANEL_FONT, MISSION_PANEL_FONT, GOAL_PANEL_FONT, type HudAnchors } from './hudLayout.ts';
import { missionPanelText } from './missionLabel.ts';
import { controlKind, onTutorialInput, onTutorialShown, sanitizeOnboarding, shouldShowTutorial, tutorialEnded, type ControlKind, type LastInput, type Onboarding } from './onboarding.ts';
import { createTutorialView, type TutorialView } from './tutorialView.ts';
import { tiltToVelocity } from './tilt.ts';
import { TiltReader } from './tiltSensor.ts';
import { nextToastSlot, rushBannerUntil } from './toastSlot.ts';
import { blockHeight, PLAYER_HITBOX_W, SPAWN_Y } from './waves.ts';

const W = 720;
const H = 1280;
/** Big centre banners (tier start, RUSH, OVERDRIVE) share one slot, below the medal (170) and mission (250) toasts; chomp sits under it. */
const BANNER_Y = 380;

const CHOMP_BANNER_Y = 520;
const PLAYER_HALF = 28;
const KEY_ACCEL = 5000;
const KEY_DECEL = 7000;
const KEY_MAX = 640;
const TELEGRAPH = 0.4;
/** No aimed blocks during the first seconds of a run (the player is still getting their bearings). */
const CAMP_WARMUP = 2;
const BLOCK_POOL = 48;
const CHEV_POOL = 48;
const PICKUP_POOL = 16;
const PICKUP_TEXTURE = { star: 'dd-star', shield: 'dd-shield', bomb: 'dd-bomb', slow: 'dd-slow' } as const;
const DOT_COUNT = 26;
const INVULN_REVIVE = 2;
const HINT_SECONDS = 4;
const INVULN_SHIELD = 0.5;
const PRISM_STEPS = 72;
const BOSS_HP_COLOR = 0xff5a7a;

interface Pending {
  at: number;
  x: number;
  w: number;
  h: number;
  speedMul: number;
  rush: boolean;
  /** Move index, or -1 for a collect-phase trap. */
  move: number;
  chev: Chev | null;
}
interface Chev {
  img: Phaser.GameObjects.Image;
  active: boolean;
  age: number;
}
interface Block {
  img: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  speedMul: number;
  rush: boolean;
  checked: boolean;
  /** Fall speed (px/s): constant for the block's life. */
  speed: number;
  move: number;
}
interface Pickup {
  img: Phaser.GameObjects.Image;
  active: boolean;
  kind: CollectKind;
  y: number;
  x: number;
}

function layersFor(t: number): 1 | 2 | 3 | 4 {
  if (t >= 60) return 4;
  if (t >= 30) return 3;
  if (t >= 10) return 2;
  return 1;
}

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private fx!: Fx;
  private gin!: GameInput;
  private rng: () => number = Math.random;
  private runId = 0;
  private ready = false;
  private dead = false;
  /** Pause menu open: the run loop, tweens and timers are frozen. */
  private paused = false;
  private pauseObjs: Phaser.GameObjects.GameObject[] = [];
  private pauseBtn: Phaser.GameObjects.Container | null = null;

  private t = 0;
  private stars = 0;
  /** Graze gauge: near misses toward the next shield (0..cfg.grazeNeed; full = waiting for a free shield slot). */
  private graze = 0;
  /** Length of the current Chomp, for the draining gauge. */
  private chompTotal = 0;
  private lastRate = 1;
  private stage: StageDef = STAGES[0]!;
  private won = false;
  private bossSeen = false;
  private boss: BossView | null = null;
  private bossY = 0;
  /** Top of the goal text block (the portrait HUD moves it below the boss, which fills the top strip). */
  private goalY = 0;
  private lurk: BossLurk | null = null;
  private readonly cueOut: CueOut = { at: 0, x: 0 };

  private skin: Skin = SKINS[0]!;
  private player!: Phaser.GameObjects.Image;
  private trail: SkinTrail | null = null;
  private ring!: Phaser.GameObjects.Image;
  private chompRing!: Phaser.GameObjects.Image;
  /** Exhaust flame under the plane; grows with the fall speed (rushes, Overdrive). */
  private flame!: Phaser.GameObjects.Image;
  private chompBanner!: Phaser.GameObjects.Text;
  private shieldHudIcons: Phaser.GameObjects.Image[] = [];
  private vel = 0;
  private tiltN = 0;
  private invuln = 0;
  private shieldHits = 0;
  private chompArmed = false;
  private chompTimer = 0;
  private chompBannerUntil = 0;
  private ghostMode: 'none' | 'blue' | 'white' = 'none';
  private prism: number[] = [];

  private blocks: Block[] = [];
  private chevs: Chev[] = [];
  private pending: Pending[] = [];
  private pickups: Pickup[] = [];
  private plan!: StagePlan;
  private cursor!: PlanCursor;
  private fight = new BossFight(1);
  /** Difficulty clock for speed-related cosmetics (flame, streaks, music): `clockAt(plan, t)`. */
  private clock = 0;
  /** Fall speed of pickups (px/s), fixed for the run. */
  private pickupSpeed = 0;
  private cfg: RunConfig = buildRunConfig({ workshop: emptyWorkshop(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: () => 0.5 });
  private runStartT = 0;
  private stats: RunStats = emptyStats();
  private missionState: MissionState = { active: [], stars: 0, rank: 1, completedCount: 0 };
  private toasted = new Set<MissionId>();
  private tilt = new TiltReader();
  private tiltNeutral: number | null = null;
  private useTilt = false;
  private toastFreeAt = 0;
  private lastNearPopT = -1;
  private toastCheck = 0;
  private graceBanner!: Phaser.GameObjects.Text;
  private stageBannerText!: Phaser.GameObjects.Text;

  private rushIdx = 0;
  private rushWarned = false;
  private rushGo = false;
  private rushDigit: number | null = null;
  private odDigit: number | null = null;
  private lastLayers = 0;
  private lastMode: MusicMode = 'normal';

  private grid!: Phaser.GameObjects.Graphics;
  private gridPhase = 0;
  private parallax: Parallax | null = null;
  /** Loaded ring art is larger than the procedural ring; this keeps the on-screen footprint. */
  private ringArtScale = 1;
  private dots: Phaser.GameObjects.Image[] = [];
  private dotSpeed: number[] = [];

  private frame!: Frame;
  private anchors!: HudAnchors;
  /** Second camera for the side panels (landscape only). */
  private uiCam: Phaser.Cameras.Scene2D.Camera | null = null;
  private buildingHud = false;
  private missionsText: Phaser.GameObjects.Text | null = null;
  private lastMissionsShown = '';
  private gaugeLabel: Phaser.GameObjects.Text | null = null;
  private gaugeBar!: Phaser.GameObjects.Graphics;
  private goalText!: Phaser.GameObjects.Text;
  private goalBar!: Phaser.GameObjects.Graphics;
  private lastGoalKey = '';
  private items: CollectItem[] = [];
  private slowActive = -1;
  private rate = 1;
  private counterUsed = false;
  private counterMove = -1;
  private bombed = new Set<number>();
  private supports: Supports = noSupports();
  private lootLabel!: Phaser.GameObjects.Text;
  private lastLoot = '';
  private timerText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private hintDone = false;
  private onboarding: Onboarding = { shown: 0, completed: false };
  private tutorialOn = false;
  private tutorialKind: ControlKind = 'keys';
  private tutorialStartT = 0;
  private tutorialView: TutorialView | null = null;
  private lastInput: LastInput = null;
  private toastObjs = new Set<Phaser.GameObjects.Container>();
  private rushBanner!: Phaser.GameObjects.Text;
  private lastSecShown = -1;
  private lastGaugeKey = '';
  private rushBannerUntil = 0;
  private odBanner!: Phaser.GameObjects.Text;
  private odShown = false;
  private streaks: { img: Phaser.GameObjects.Image; active: boolean; speed: number }[] = [];
  private streakAcc = 0;
  private streakN = 0;
  private vignettes: Phaser.GameObjects.Image[] = [];

  private get shieldHeld(): boolean {
    return this.shieldHits > 0;
  }

  constructor() {
    super('Play');
  }

  create(): void {
    this.kit = getKit(this);
    this.fx = this.kit.fx(this);
    this.gin = this.kit.input(this, { joystick: false });
    const { theme } = this.kit;
    this.setupCameras();
    ensureTextures(this, theme);
    ensurePlayTextures(this);
    // The kit backdrop texture is canvas-sized (1440x810 in landscape); stretch it over the 720x1280 logic field
    // the zoomed field camera shows, or everything below logic y 810 is bare. Portrait: canvas == field, no-op.
    addBackground(this).setDisplaySize(FIELD_W, FIELD_H);

    this.runId++;
    this.ready = false;
    this.dead = false;
    this.paused = false;
    this.pauseObjs = [];
    this.pauseBtn = null;
    this.rng = mulberry32(Date.now() >>> 0);
    this.t = 0;
    this.stars = 0;
    this.graze = 0;
    this.chompTotal = 0;
    this.won = false;
    this.bossSeen = false;
    this.boss = null;
    this.lurk = null;
    this.stage = STAGES[0]!;
    this.plan = buildStagePlan(STAGES[0]!, mulberry32(1));
    this.cursor = new PlanCursor(this.plan);
    this.fight = new BossFight(STAGES[0]!.moves.length);
    this.clock = 0;
    this.pickupSpeed = 0;
    this.items = [];
    this.supports = noSupports();
    this.lastLoot = '';
    this.slowActive = -1;
    this.rate = 1;
    this.counterUsed = false;
    this.counterMove = -1;
    this.bombed = new Set<number>();
    this.lastGoalKey = '';
    this.vel = 0;
    this.tiltN = 0;
    this.invuln = 0;
    this.shieldHits = 0;
    this.chompArmed = false;
    this.chompTimer = 0;
    this.chompBannerUntil = 0;
    this.ghostMode = 'none';
    this.pending = [];
    this.cfg = buildRunConfig({ workshop: emptyWorkshop(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: this.rng });
    this.runStartT = 0;
    this.stats = emptyStats();
    this.toasted = new Set();
    this.tilt.stop();
    this.useTilt = false;
    this.tiltNeutral = null;
    this.events.once('shutdown', () => this.tilt.stop());
    this.tutorialOn = false;
    this.tutorialView = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.lastInput = p.wasTouch ? 'touch' : 'mouse'; });
    this.input.keyboard?.on('keydown', () => { this.lastInput = 'key'; });
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-P', () => this.togglePause());
    // Leaving the tab / app mid-run opens the pause menu, so coming back never drops the player into live blocks.
    const autoPause = (): void => this.openPause();
    this.game.events.on(Phaser.Core.Events.BLUR, autoPause);
    this.game.events.on(Phaser.Core.Events.HIDDEN, autoPause);
    this.events.once('shutdown', () => {
      this.game.events.off(Phaser.Core.Events.BLUR, autoPause);
      this.game.events.off(Phaser.Core.Events.HIDDEN, autoPause);
    });
    this.toastFreeAt = 0;
    this.lastNearPopT = -1;
    this.fx?.clearPops();
    this.toastCheck = 0;
    this.rushIdx = 0;
    this.rushWarned = false;
    this.rushGo = false;
    this.rushDigit = null;
    this.odDigit = null;
    this.lastLayers = 0;
    this.lastMode = 'normal';
    this.rushBannerUntil = 0;
    this.odShown = false;
    this.streakAcc = 0;
    this.lastSecShown = -1;
    this.lastGaugeKey = '';
    this.trail = null;

    if (__GK_TEST_HOOKS__) {
      const w = window as unknown as { __dd?: { god: boolean } };
      const god = w.__dd?.god ?? false;
      w.__dd = {
        god,
        stats: () => ({
          t: this.t,
          graze: this.graze,
          chomping: this.chompTimer > 0,
          nearMisses: this.stats.nearMisses,
          dead: this.dead,
          stars: this.stars,
          shieldHeld: this.shieldHeld,
          clock: this.clock,
          stage: this.stage.n,
          phase: stagePhaseAt(this.plan, this.t).kind,
          moveIndex: ((): number => { const p = stagePhaseAt(this.plan, this.t); return p.kind === 'move' ? p.index : -1; })(),
          blocks: this.blocks.filter((b) => b.active).length,
          pending: this.pending.length,
          hp: this.fight.hp,
          hpMax: this.fight.max,
          movesSurvived: this.fight.survived,
          won: this.won,
          bossReached: this.stats.bossReached,
          shieldHits: this.shieldHits,
          rate: this.rate,
          counterChomps: this.stats.counterChomps,
          slowActive: this.slowActive,
          collectStars: this.stats.collectStars,
          supports: { ...this.supports },
          pickups: this.pickups.filter((q) => q.active).length,
          assisted: this.cfg.assisted,
          layers: this.layerCount(),
          streaks: this.streaks.filter((s) => s.active).length,
          paused: this.paused,
        }),
        /** Test hook: canvas position of the pause button, or null before the run is ready. */
        pauseButton: () => (this.pauseBtn ? { x: this.pauseBtn.x, y: this.pauseBtn.y } : null),
        /** Test hook: canvas positions of the pause menu buttons while it is open. */
        pauseMenu: () => (this.paused ? this.pauseMenuReport() : null),
        warp: (seconds: number) => { this.t += seconds; },
        /** Test hook: die now (same path as a fatal hit). */
        kill: () => { if (!this.dead) { this.dead = true; void this.die(); } },
        /** Test hook: one near miss beside the player (charges the graze gauge). */
        nearMiss: () => this.onNearMiss({ x: this.player.x + 60 } as Block),
        /** Test hook: adds one held shield (capped like a pickup). */
        giveShield: () => this.addShield(),
        /** Test hook: spawns a pickup at the top of the screen at column x. */
        spawnPickup: (kind: CollectKind, x: number) => this.spawnPickup(kind, x),
        /** Test hook: hold a support. */
        giveSupport: (k: 'bomb' | 'slow') => { this.supports = addSupport(this.supports, k); },
        /** Test hook: a block of move `move` (-1 = collect trap) falls on column x now. */
        dropBlock: (x: number, move: number) => { this.pending.push({ at: this.t, x, w: 120, h: 40, speedMul: speedFactor(this.stage.collectClock), move, rush: false, chev: null }); },
        bossHp: () => this.boss?.hpShown() ?? { hp: -1, max: 0 },
        depths: () => ({ block: this.blocks[0]?.img.depth ?? -1, boss: this.boss?.depth ?? -1 }),
        /** Test hook: the live loot line text. */
        lootLine: () => this.lootLabel.text,
        /** Test hook: HUD text objects with effective canvas position and font size. */
        hud: () => this.hudReport(),
        /** Test hook: current goal bar label and progress. */
        stageBar: () => ({ text: this.goalText.text, ...hudState(this.plan, this.fight, this.t) }),
        /** Test hook: the run's timeline (times in stage seconds). */
        plan: () => ({
          collectEnd: this.plan.collectEnd,
          end: this.plan.end,
          collect: {
            stars: this.plan.collect.items.filter((i) => i.kind === 'star').length,
            shields: this.plan.collect.items.filter((i) => i.kind === 'shield').length,
            supports: this.plan.collect.items.filter((i) => i.kind === 'bomb' || i.kind === 'slow').length,
            traps: this.plan.collect.traps.length,
          },
          moves: this.plan.moves.map((m) => ({ pattern: m.def.pattern, clock: m.def.clock, bannerAt: m.bannerAt, throwAt: m.throwAt, firstArrival: m.firstArrival, clearAt: m.clearAt })),
        }),
        /** Test hook: px/s of every active block. */
        blockSpeeds: () => this.blocks.filter((b) => b.active).map((b) => b.speed),
        /** Test hook: every registered texture key. */
        textures: () => Object.keys(this.textures.list),
        /** Test hook: art keys actually drawn by this scene. */
        art: () => usedArtKeys(this),
        /** Test hook: boss throw state (screenshots). */
        throwInfo: () => ({ trail: this.boss?.trailActive() ?? false, boss: this.boss !== null, lurk: this.lurk !== null }),
        /** Test hook: first-run tutorial state. */
        tutorial: () => ({ visible: this.tutorialOn, kind: this.tutorialKind }),
      } as { god: boolean };
    }

    this.buildBackdrop();
    this.buildPools();
    this.buildHud();
    this.buildSpeedFx();

    const id = this.runId;
    const save = this.kit.save;
    void Promise.all([
      save.getJSON<string>('skin', 'cyan'),
      save.getJSON<unknown>('workshop', {}),
      save.getJSON<unknown>('assist', {}),
      save.getJSON<unknown>('stages', null),
      save.getJSON<unknown>('missions', null),
      save.getJSON<unknown>('control', 'drag'),
      save.getJSON<unknown>('boosts', null),
      save.getJSON<unknown>('onboarding', null),
    ]).then(([sid, rawWs, rawAssist, rawStages, rawMissions, rawControl, rawBoosts, rawOnboarding]) => {
      if (id !== this.runId || !this.sys.isActive()) return;
      if (rawControl === 'tilt') {
        this.useTilt = true;
        this.tilt.start();
      }
      this.skin = SKINS.find((s) => s.id === sid) ?? SKINS[0]!;
      const stageSave = sanitizeStageSave(rawStages);
      this.stage = stageByNumber(stageSave.selected);
      const ws = sanitizeWorkshop(rawWs);
      const boosts = sanitizeBoosts(rawBoosts, shieldCapacity(ws.shieldStack));
      if (boosts.shields > 0 || boosts.shrink || boosts.chomp) {
        void save.setJSON('boosts', emptyBoosts());
      }
      const cfg = buildRunConfig({ workshop: ws, assist: sanitizeAssist(rawAssist), stage: this.stage, rng: this.rng, boosts, bossAid: bossAid(stageSave, this.stage.n) });
      this.cfg = cfg;
      this.missionState = sanitizeMissions(rawMissions, this.rng);
      // Persist the drawn missions so results (and later runs) see exactly what in-run toasts referred to.
      if (rawMissions === null || JSON.stringify(rawMissions) !== JSON.stringify(this.missionState)) {
        void save.setJSON('missions', this.missionState);
      }
      this.plan = buildStagePlan(this.stage, this.rng, { speedMul: cfg.speedMul, intervalMul: cfg.intervalMul, luck: cfg.luckLevel, shieldDrops: cfg.shieldDrops });
      this.cursor = new PlanCursor(this.plan);
      this.fight = new BossFight(this.stage.moves.length);
      this.pickupSpeed = stageSpeed(this.stage.collectClock) * PICKUP_SPEED;
      this.t = 0;
      this.runStartT = 0;
      this.clock = clockAt(this.plan, 0);
      this.shieldHits = cfg.startShieldHits;
      this.chompArmed = cfg.chompArmed;
      this.bossY = bossRestY(BOSS_LOOKS[this.stage.boss.id]);
      this.boss = new BossView(this, BOSS_LOOKS[this.stage.boss.id], W / 2, this.bossY);
      this.boss.setPuffBurst((x, y) => this.fx.burst(x, y, { color: 0xffffff, count: 6, speed: 220, lifespanMs: 300 }));
      this.lurk = null;
      this.placeGoalBlock();
      this.graceBanner.setText(this.kit.t('stageBanner').replace('{n}', String(this.stage.n)) + '\n' + this.kit.t('stage.' + this.stage.n + '.name'));
      this.buildPlayer();
      this.syncShieldHud();
      this.onboarding = sanitizeOnboarding(rawOnboarding);
      if (shouldShowTutorial(this.onboarding)) {
        this.onboarding = onTutorialShown(this.onboarding); // count the show now so a reload mid-run still counts
        void save.setJSON('onboarding', this.onboarding);
        this.startTutorial();
      }
      this.ready = true;
      // Random track per run: any track on the first run, never the same one twice in a row after that.
      if (this.runId > 1) this.kit.audio.music.randomTrack();
      else this.kit.audio.music.setTrack(Math.floor(Math.random() * TRACKS.length));
      this.kit.audio.music.start();
      this.setLayers(true);
    });
  }

  // ---------------------------------------------------------------- build

  private buildBackdrop(): void {
    this.grid = this.add.graphics().setDepth(-90);
    this.parallax = addParallax(this, W, H);
    if (this.parallax) this.grid.setAlpha(0.35);
    this.gridPhase = 0;
    this.dots = [];
    this.dotSpeed = [];
    for (let i = 0; i < DOT_COUNT; i++) {
      const d = this.add
        .image(this.rng() * W, this.rng() * H, 'gk-dot')
        .setDepth(-80)
        .setAlpha(0.12 + this.rng() * 0.25)
        .setScale(0.6 + this.rng() * 1.2);
      this.dots.push(d);
      this.dotSpeed.push(8 + this.rng() * 30);
    }
  }

  private buildPools(): void {
    this.blocks = [];
    for (let i = 0; i < BLOCK_POOL; i++) this.blocks.push(this.makeBlock());
    this.chevs = [];
    for (let i = 0; i < CHEV_POOL; i++) {
      this.chevs.push({ img: this.add.image(0, 0, warnTexture(this, 16)).setVisible(false).setDepth(4), active: false, age: 0 });
    }
    this.pickups = [];
    for (let i = 0; i < PICKUP_POOL; i++) {
      this.pickups.push({ img: this.add.image(0, 0, 'dd-star').setVisible(false).setDepth(6), active: false, kind: 'star', y: 0, x: 0 });
    }
  }

  private makeBlock(): Block {
    const { key } = blockTexture(this, 80, 40, false);
    return { img: this.add.image(0, 0, key).setVisible(false).setDepth(BLOCK_DEPTH), active: false, x: 0, y: 0, w: 0, h: 0, speedMul: 1, rush: false, checked: false, speed: 0, move: -1 };
  }

  private buildPlayer(): void {
    const key = skinTextureKey(this, this.skin);
    this.player = this.add.image(W / 2, PLAYER_Y, key).setDepth(10);
    this.flame = this.add.image(W / 2, PLAYER_Y + 20, 'dd-flame').setOrigin(0.5, 0).setDepth(9);
    this.ring = styleArt(this, this.add.image(W / 2, PLAYER_Y, 'dd-ring'), 'dd-ring').setDepth(11).setVisible(false);
    this.ringArtScale = artScale(this, 'dd-ring');
    this.chompRing = this.add.image(W / 2, PLAYER_Y, 'dd-chomp-ring').setDepth(11).setVisible(false);
    if (this.skin.color === 'cycle') {
      this.prism = [];
      for (let i = 0; i < PRISM_STEPS; i++) {
        const c = Phaser.Display.Color.HSVToRGB(i / PRISM_STEPS, 0.65, 1) as Phaser.Types.Display.ColorObject;
        this.prism.push(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      }
    }
    this.startTrail();
  }

  private skinColor(): number {
    if (this.skin.color !== 'cycle') return this.skin.color;
    return this.prism.length > 0 ? this.prism[Math.floor(this.t * 20) % PRISM_STEPS]! : 0xffffff;
  }

  private startTrail(): void {
    this.trail = startSkinTrail(this, this.player, this.skin);
  }

  /** Landscape: zoomed field camera in the centre plus a UI camera over the whole canvas for the side panels. */
  private setupCameras(): void {
    this.frame = getFrame(this);
    this.anchors = hudAnchors(this.frame);
    this.uiCam = null;
    this.buildingHud = false;
    if (this.frame.mode !== 'landscape') return;
    const f = this.frame;
    const cam = this.cameras.main;
    cam.setViewport(f.fieldX, 0, f.dispW, f.dispH);
    cam.setZoom(f.zoom);
    cam.centerOn(W / 2, H / 2);
    const ui = this.cameras.add(0, 0, f.width, f.height);
    this.uiCam = ui;
    // Field objects are drawn by the main camera only; objects built while buildingHud is set only by the UI camera.
    const route = (o: Phaser.GameObjects.GameObject): void => {
      if (this.buildingHud) cam.ignore(o);
      else ui.ignore(o);
    };
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, route);
    this.events.once('shutdown', () => this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, route));
  }

  /** One text style helper: panel text is clamped up in landscape, in-field text via fieldFont. */
  private textStyleFor(kind: 'panel' | 'field', size: number, color: number): Phaser.Types.GameObjects.Text.TextStyle {
    const landscape = this.frame.mode === 'landscape';
    const px = kind === 'panel' ? (landscape ? Math.max(size, MIN_PANEL_FONT) : size) : fieldFont(this.frame, size);
    return this.textStyle(px, color);
  }

  private hudReport(): { name: string; x: number; y: number; fontPx: number; inField: boolean }[] {
    const f = this.frame;
    const out: { name: string; x: number; y: number; fontPx: number; inField: boolean }[] = [];
    const add = (name: string, t: Phaser.GameObjects.Text | null, inField: boolean): void => {
      if (!t || !t.visible || t.alpha === 0) return;
      const size = parseFloat(String(t.style.fontSize));
      out.push({
        name,
        x: inField ? f.fieldX + t.x * f.zoom : t.x,
        y: inField ? f.fieldY + t.y * f.zoom : t.y,
        fontPx: inField ? size * f.zoom : size,
        inField,
      });
    };
    add('gauge', this.gaugeLabel, false);
    add('timer', this.timerText, false);
    add('missions', this.missionsText, false);
    add('goal', this.goalText, false);
    add('hint', this.hint, true);
    add('tutorial', this.tutorialOn ? this.hint : null, true);
    add('rush', this.rushBanner, true);
    add('overdrive', this.odBanner, true);
    add('grace', this.graceBanner, true);
    add('stage', this.stageBannerText, true);
    add('chomp', this.chompBanner, true);
    return out;
  }

  private textStyle(size: number, color: number): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: this.kit.theme.font,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color: cssColor(color),
      stroke: '#1a1033',
      strokeThickness: 6,
    };
  }

  /** Faint thumb strip below the player: track line plus "<- drag ->" chevrons. Dragging works anywhere. */
  private buildStrip(): void {
    const g = this.add.graphics().setDepth(2);
    const mid = (STRIP_TOP + STRIP_BOTTOM) / 2;
    g.fillStyle(0xffffff, 0.04);
    g.fillRect(0, STRIP_TOP, W, STRIP_BOTTOM - STRIP_TOP);
    g.lineStyle(2, 0x9ee9ff, 0.18);
    g.lineBetween(0, STRIP_TOP, W, STRIP_TOP);
    g.lineStyle(4, 0x9ee9ff, 0.22);
    g.lineBetween(120, mid, W - 120, mid);
    g.fillStyle(0x9ee9ff, 0.28);
    g.fillTriangle(70, mid, 106, mid - 22, 106, mid + 22);
    g.fillTriangle(W - 70, mid, W - 106, mid - 22, W - 106, mid + 22);
    g.fillCircle(W / 2, mid, 14);
  }

  /** Runs fn with new objects routed to the UI camera (landscape side panels). */
  private inPanel<T>(fn: () => T): T {
    this.buildingHud = true;
    try {
      return fn();
    } finally {
      this.buildingHud = false;
    }
  }

  private buildPanels(): void {
    const f = this.frame;
    const g = this.add.graphics().setDepth(-100);
    const rightX = f.fieldX + f.dispW;
    if (this.textures.exists('dd-panel-art')) {
      const k = (f.height / 900) * 0.95;
      this.add.image(f.fieldX / 2, f.height / 2, 'dd-panel-art').setDepth(-99).setAlpha(0.2).setScale(k);
      this.add.image(rightX + (f.width - rightX) / 2, f.height / 2, 'dd-panel-art').setDepth(-99).setAlpha(0.2).setScale(k).setFlipX(true);
    }
    for (const [x0, w] of [[0, f.fieldX], [rightX, f.width - rightX]] as const) {
      g.fillGradientStyle(0x1a1033, 0x1a1033, 0x0b0720, 0x0b0720, 1);
      g.fillRect(x0, 0, w, f.height);
    }
    g.lineStyle(2, 0x9ee9ff, 0.25);
    g.lineBetween(f.fieldX, 0, f.fieldX, f.height);
    g.lineBetween(rightX, 0, rightX, f.height);
  }

  private buildHud(): void {
    const { theme } = this.kit;
    const a = this.anchors;
    const landscape = this.frame.mode === 'landscape';
    this.buildStrip();
    if (landscape) this.inPanel(() => this.buildPanels());
    const panelHud = (): void => {
      // The run clock is the headline result (medals, best time).
      this.timerText = this.add.text(a.timer.x, a.timer.y, '0:00', { ...this.textStyleFor('panel', 60, theme.text), strokeThickness: 7 }).setOrigin(a.timer.originX ?? 0, 0).setDepth(100);
      // Graze gauge (8 near misses = 1 shield): landscape a text label over the bar, portrait a small shield icon.
      // While the bought Chomp runs the same bar drains with its time.
      this.gaugeLabel = landscape
        ? this.add.text(a.gauge.x, a.gauge.y, this.kit.t('grazeGauge'), this.textStyle(GOAL_PANEL_FONT, 0x3ff0ff)).setDepth(100)
        : null;
      if (!landscape) artImage(this, a.gauge.x + 12, a.gauge.y + 8, boostIconKey('shield')).setDisplaySize(26, 26).setDepth(100);
      this.gaugeBar = this.add.graphics().setDepth(100);
      const goalStyle = landscape ? this.textStyle(GOAL_PANEL_FONT, theme.text) : this.textStyleFor('panel', 26, theme.text);
      this.goalText = this.add.text(a.goal.x, a.goal.y, '', goalStyle).setOrigin(a.goal.originX ?? 0, 0).setDepth(100).setVisible(false);
      this.goalBar = this.add.graphics().setDepth(100);
      this.lootLabel = this.add
        .text(a.goal.x, a.goal.y + (landscape ? 84 : 58), '', landscape ? this.textStyle(GOAL_PANEL_FONT, 0xffe14d) : this.textStyleFor('panel', 22, 0xffe14d))
        .setOrigin(a.goal.originX ?? 0, 0)
        .setDepth(100);
      // Shield icon row (up to 7 icons, growing rightward).
      this.shieldHudIcons = [];
      for (let i = 0; i < 7; i++) {
        this.shieldHudIcons.push(
          artImage(this, a.shields.x + i * 30, a.shields.y, 'dd-shield').setDisplaySize(28, 28).setDepth(100).setVisible(false),
        );
      }
      // Icon row (right to left): mute, fullscreen (when available), pause.
      const icons = this.kit.fullscreenAvailable ? 2 : 1;
      this.kit.addMuteButton(this, a.mute.x, a.mute.y).setDepth(100);
      this.kit.addFullscreenButton(this, a.mute.x - 76, a.mute.y)?.setDepth(100);
      this.pauseBtn = this.addPauseButton(a.mute.x - 76 * icons, a.mute.y).setDepth(100);
      if (landscape) {
        this.missionsText = this.add
          .text(a.missions.x, a.missions.y, '', { ...this.textStyle(MISSION_PANEL_FONT, theme.muted), lineSpacing: 4 })
          .setDepth(100);
      }
    };
    if (landscape) this.inPanel(panelHud);
    else panelHud();
    this.hint = this.add
      .text(W / 2, 800, this.kit.t('dragHint'), this.textStyleFor('field', 36, theme.muted))
      .setOrigin(0.5)
      .setDepth(100);
    this.hintDone = false;
    this.toastObjs = new Set();
    this.rushBanner = this.add
      .text(W / 2, BANNER_Y, this.kit.t('rush'), { ...this.textStyleFor('field', 110, 0xffa14d), strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);
    this.odBanner = this.add
      .text(W / 2, BANNER_Y, this.kit.t('overdrive'), { ...this.textStyleFor('field', 96, 0xffa14d), strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);
    this.graceBanner = this.add
      .text(W / 2, BANNER_Y, '', { ...this.textStyleFor('field', 84, theme.accent), strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);
    this.stageBannerText = this.add
      .text(W / 2, BANNER_Y, '', { ...this.textStyleFor('field', 84, theme.accent), strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);
    this.chompBanner = this.add
      .text(W / 2, CHOMP_BANNER_Y, this.kit.t('chompBanner'), { ...this.textStyleFor('field', 82, 0x3ff0ff), strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(100)
      .setVisible(false);
  }

  // ---------------------------------------------------------------- loop

  update(_time: number, deltaMs: number): void {
    const raw = Math.min(deltaMs, 50) / 1000;
    const dt = raw * this.time.timeScale;
    const drag = dragToDx(this.gin.dragDx(), this.frame.zoom);
    if (this.fx.frozen || !this.ready || this.paused) return;
    this.updateHint(drag);
    this.updateTutorial(drag);

    this.updateBackdrop(dt);
    this.updateSpeedFx(dt);
    if (!this.dead) {
      const slow = slowStep(this.supports.slow, this.slowActive, this.plan.moves, this.t);
      if (slow.rate < this.rate) {
        this.fx.popText(W / 2, 560, this.kit.t('support.slow'), { color: 0x3ff0ff, size: fieldFont(this.frame, 64) });
        this.kit.audio.sfx('click');
      }
      this.supports = { ...this.supports, slow: slow.held };
      this.slowActive = slow.active;
      this.rate = slow.rate;
      this.t += dt * this.rate;
      this.clock = clockAt(this.plan, this.t);
      this.movePlayer(dt, drag);
      this.schedule();
      this.setLayers(false);
      if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
      if (this.chompTimer > 0) {
        this.chompTimer = Math.max(0, this.chompTimer - dt);
        if (this.chompTimer === 0) {
          this.player.setTexture(skinTextureKey(this, this.skin));
          this.invuln = Math.max(this.invuln, CHOMP_EXIT_INVULN);
        }
        this.syncGhostBlocks();
      }
      this.chompBanner.setVisible(this.t < this.chompBannerUntil);
      this.stats.seconds = Math.floor(this.t - this.runStartT);
      this.checkMissions(dt);
      this.updateStage();
      const sb = bannerAt(this.plan, this.t);
      const text = this.won ? this.kit.t('stageClear') : !sb || sb.kind === 'stage' ? '' : sb.kind === 'boss'
        ? this.kit.t('bossBanner').replace('{boss}', this.kit.t('boss.' + this.stage.boss.id))
        : this.kit.t(MOVE_NAME_KEYS[sb.pattern]);
      this.stageBannerText.setVisible(text !== '' && !this.paused);
      if (text) { this.setBannerText(this.stageBannerText, text); this.pulseBanner(this.stageBannerText); }
    }
    this.graceBanner.setVisible(this.graceBannerVisible() && !this.dead);
    this.updateChevrons(dt);
    this.updateBlocks(dt * this.rate);
    if (this.boss) {
      const cue = !this.dead && !this.won && nextCue(this.pending, this.t, THROW_LEAD, this.cueOut);
      this.boss.setCue(cue, this.cueOut.at, this.cueOut.x);
      this.boss.update(dt * this.rate, this.player.x, this.t);
      this.boss.setHp(this.fight.hp, this.fight.max);
    }
    this.updatePickups(dt * this.rate);
    if (!this.dead) this.updatePlayerVisual(dt);
    else this.flame.setVisible(false);
    this.updateHud(dt);
  }

  /** First-run visual control tutorial: drawn over the thumb strip, the hint text becomes its caption. */
  private startTutorial(): void {
    const touch = this.sys.game.device.input.touch && !this.sys.game.device.os.desktop;
    this.tutorialKind = controlKind(this.lastInput, touch);
    this.tutorialOn = true;
    this.tutorialStartT = this.t;
    this.hint.setText(this.kit.t(`tutorial.${this.tutorialKind}`)).setY(1085).setColor(cssColor(this.kit.theme.text));
    this.tutorialView = createTutorialView(this, this.tutorialKind, W, this.kit.theme.font);
  }

  private updateTutorial(drag: number): void {
    if (!this.tutorialOn || this.dead) return;
    const got = drag !== 0 || this.gin.vector().x !== 0;
    const elapsed = this.t - this.tutorialStartT;
    if (!tutorialEnded(elapsed, got)) {
      this.tutorialView?.update(elapsed);
      return;
    }
    this.tutorialOn = false;
    this.hintDone = true;
    this.tutorialView?.dismiss();
    this.tutorialView = null;
    this.tweens.add({ targets: this.hint, alpha: 0, duration: 300 });
    if (got) {
      this.onboarding = onTutorialInput(this.onboarding);
      void this.kit.save.setJSON('onboarding', this.onboarding);
    }
  }

  /** Fade the drag hint after the first input or 4 s of run time, whichever comes first. */
  private updateHint(drag: number): void {
    if (this.hintDone || this.dead || this.tutorialOn) return;
    if (drag !== 0 || this.gin.vector().x !== 0 || this.t - this.runStartT >= HINT_SECONDS) {
      this.hintDone = true;
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 300 });
    }
  }

  private updateBackdrop(dt: number): void {
    const od = overdrive(this.clock);
    const speed = stageSpeed(this.clock) * (1 + od);
    this.gridPhase = (this.gridPhase + (dt * speed * 0.3) / 160) % 1;
    this.parallax?.update(dt, speed);
    const g = this.grid;
    g.clear();
    const vpX = W / 2;
    const rows = 14;
    for (let i = 0; i < rows; i++) {
      const d = (i + this.gridPhase) / rows;
      const y = d * d * H;
      g.lineStyle(2, 0x9ee9ff, 0.05 + 0.12 * d);
      g.lineBetween(0, y, W, y);
    }
    g.lineStyle(2, 0x9ee9ff, 0.1);
    for (let i = -6; i <= 6; i++) {
      g.lineBetween(vpX + i * 8, 0, vpX + i * 160, H);
    }
    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i]!;
      d.y += this.dotSpeed[i]! * (1 + 4 * od) * dt;
      if (d.y > H + 10) {
        d.y = -10;
        d.x = this.rng() * W;
      }
    }
  }

  private movePlayer(dt: number, drag: number): void {
    const before = this.player.x;
    let x = before + drag;
    const dir = this.gin.vector().x;
    if (dir !== 0) {
      if (Math.sign(dir) !== Math.sign(this.vel) && this.vel !== 0) this.vel += Math.sign(dir) * KEY_DECEL * dt;
      this.vel = Phaser.Math.Clamp(this.vel + Math.sign(dir) * KEY_ACCEL * dt, -KEY_MAX, KEY_MAX);
    } else if (this.vel !== 0) {
      const dv = KEY_DECEL * dt;
      this.vel = Math.abs(this.vel) <= dv ? 0 : this.vel - Math.sign(this.vel) * dv;
    }
    x += this.vel * dt;
    if (this.useTilt && this.tilt.latest !== null) {
      // Neutral = how the phone is held when the run starts (re-captured after a revive).
      this.tiltNeutral ??= this.tilt.latest;
      x += tiltToVelocity(this.tilt.latest, this.tiltNeutral) * dt;
    }
    x = Phaser.Math.Clamp(x, PLAYER_HALF, W - PLAYER_HALF);
    if (x === PLAYER_HALF || x === W - PLAYER_HALF) this.vel = 0;
    this.player.x = x;
    const eff = dt > 0 ? (x - before) / dt : 0;
    this.tiltN += (Phaser.Math.Clamp(eff / KEY_MAX, -1, 1) - this.tiltN) * Math.min(1, dt * 14);
  }

  private updatePlayerVisual(dt: number): void {
    const n = Math.abs(this.tiltN);
    const chomping = this.chompTimer > 0;
    const baseScale = chomping ? 1.15 : this.cfg.playerScale;
    this.player.setAngle(this.tiltN * 12);
    // Plane banks into the turn: the wings foreshorten a little (no squash: it is a plane, not a cube).
    this.player.setScale(chomping ? baseScale * (1 + 0.25 * n) : baseScale * (1 - 0.18 * n), chomping ? baseScale * (1 - 0.15 * n) : baseScale);
    this.updateFlame(baseScale, chomping);
    if (chomping) {
      const open = Math.floor(this.t * 12) % 2 === 0;
      const want = open ? 'dd-chomp-open' : 'dd-chomp-closed';
      if (this.player.texture.key !== want) this.player.setTexture(want);
      this.player.clearTint();
    } else if (this.skin.color === 'cycle') {
      this.player.setTint(this.skinColor());
    }
    this.trail?.update(this.t * 1000, n);
    const blink = !chomping && this.invuln > 0 && Math.floor(this.invuln * 12) % 2 === 0;
    this.player.setAlpha(blink ? 0.35 : 1);
    this.ring.setVisible(this.shieldHeld);
    this.chompRing.setVisible(this.chompArmed && !chomping);
    if (this.shieldHeld) {
      this.ring.setPosition(this.player.x, this.player.y);
      this.ring.setScale(baseScale * this.ringArtScale * (1 + Math.sin(this.t * 8) * 0.04));
      this.ring.rotation += dt * 1.5;
    }
    if (this.chompArmed && !chomping) {
      this.chompRing.setPosition(this.player.x, this.player.y);
      this.chompRing.setScale(baseScale * (1.08 + Math.sin(this.t * 6) * 0.05));
      this.chompRing.rotation -= dt * 1.2;
    }
  }

  private updateFlame(scale: number, chomping: boolean): void {
    const f = this.flame;
    f.setVisible(!chomping && !this.dead);
    if (!f.visible) return;
    const od = overdrive(this.clock);
    const boost = Math.min(1.8, (stageSpeed(this.clock) * (1 + od)) / BASE_SPEED);
    const flicker = 0.85 + 0.3 * Math.abs(Math.sin(this.t * 37)) * (0.6 + 0.4 * Math.sin(this.t * 11));
    const a = this.player.rotation;
    // Hang under the tail, following the bank angle.
    const d = 19 * scale;
    f.setPosition(this.player.x - Math.sin(a) * d, this.player.y + Math.cos(a) * d).setRotation(a);
    f.setScale(scale * (0.8 + 0.15 * boost), scale * flicker * (0.55 + 0.45 * boost)).setAlpha(this.player.alpha);
  }

  // ------------------------------------------------------------ scheduler

  private schedule(): void {
    const t = this.t;
    const due = this.cursor.drain(t + 2.5);
    for (const it of due.items) this.items.push(it);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      if (t < it.at) continue;
      if (t - it.at > 1 || this.spawnPickup(it.kind, it.x)) this.items.splice(i, 1);
    }
    for (const sp of due.spawns) {
      if (sp.move >= 0 && this.bombed.has(sp.move)) continue;
      this.pending.push({ at: sp.at, x: sp.x, w: sp.w, h: sp.h, speedMul: sp.speedMul, move: sp.move, rush: false, chev: null });
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      if (p.chev === null && t >= p.at - TELEGRAPH) this.acquireChev(p);
      if (t >= p.at) {
        this.spawnBlock(p, t - p.at);
        this.boss?.release(p.at, p.x);
        if (p.chev) p.chev.active = false;
        if (p.chev) p.chev.img.setVisible(false);
        this.pending[i] = this.pending[this.pending.length - 1]!;
        this.pending.pop();
      }
    }
  }

  private acquireChev(p: Pending): void {
    const c = this.chevs.find((q) => !q.active);
    if (!c) return;
    c.active = true;
    c.age = 0;
    const key = warnTexture(this, p.w);
    c.img.setTexture(key).setPosition(p.x, WARN_H / 2 + 4).setVisible(true).setAlpha(1);
    c.img.setDisplaySize(p.w, WARN_H);
    c.img.setTint(p.rush ? BLOCK_ORANGE : 0xffffff);
    p.chev = c;
  }

  private spawnBlock(p: Pending, late: number): void {
    let b = this.blocks.find((q) => !q.active);
    if (!b) {
      b = this.makeBlock();
      this.blocks.push(b);
    }
    const tex =
      this.ghostMode === 'none'
        ? blockTexture(this, p.w, p.h, p.rush)
        : edibleBlockTexture(this, p.w, p.h, this.ghostMode === 'white');
    b.active = true;
    b.checked = false;
    b.x = p.x;
    b.w = p.w;
    b.h = p.h;
    b.speedMul = p.speedMul;
    b.rush = p.rush;
    b.speed = BASE_SPEED * p.speedMul * this.cfg.speedMul;
    b.move = p.move;
    b.y = SPAWN_Y + late * b.speed;
    b.img.setTexture(tex.key).setVisible(true);
    b.img.setScale(p.w / tex.bodyW, 1);
    b.img.setPosition(b.x, b.y);
  }

  private syncShieldHud(): void {
    for (let i = 0; i < this.shieldHudIcons.length; i++) {
      this.shieldHudIcons[i]!.setVisible(!this.dead && i < this.shieldHits);
    }
  }

  private syncGhostBlocks(): void {
    const want: 'none' | 'blue' | 'white' =
      this.chompTimer <= 0
        ? 'none'
        : this.chompTimer < 1.5 && Math.floor(this.t * 10) % 2 === 0
          ? 'white'
          : 'blue';
    if (want === this.ghostMode) return;
    this.ghostMode = want;
    for (const b of this.blocks) {
      if (!b.active) continue;
      const tex =
        want === 'none'
          ? blockTexture(this, b.w, b.h, b.rush)
          : edibleBlockTexture(this, b.w, b.h, want === 'white');
      b.img.setTexture(tex.key);
      b.img.setScale(b.w / tex.bodyW, 1);
    }
  }

  private spawnStar(): boolean {
    for (let tries = 0; tries < 8; tries++) {
      const x = 60 + this.rng() * (W - 120);
      if (this.starLaneFree(x)) return this.spawnPickup('star', x);
    }
    return false;
  }

  /** True if no wall/block is about to occupy this x at the top of the screen. */
  private starLaneFree(x: number): boolean {
    for (const b of this.blocks) {
      if (b.active && b.y < 420 && Math.abs(b.x - x) < b.w / 2 + 50) return false;
    }
    for (const p of this.pending) {
      if (p.at < this.t + 1.2 && Math.abs(p.x - x) < p.w / 2 + 50) return false;
    }
    return true;
  }

  private spawnPickup(kind: CollectKind, x: number): boolean {
    const p = this.pickups.find((q) => !q.active);
    if (!p) return false;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = -30;
    const key = PICKUP_TEXTURE[kind];
    styleArt(this, p.img.setTexture(key), key).setVisible(true).setPosition(x, p.y).setAlpha(1).setScale(artScale(this, key));
    return true;
  }

  // ------------------------------------------------------------- rush/music

  private updateRush(): void {
    const next = rushStartAt(this.rushIdx);
    if (!this.rushWarned && this.t >= next - WARN_LEAD) {
      this.rushWarned = true;
      this.rushGo = false;
      this.rushDigit = null;
      // A rush that starts inside the tier-start banner's window shows its banner right after it (never on top of it).
      const graceEnd = this.cfg.grace;
      this.rushBannerUntil = rushBannerUntil(next, graceEnd);
    }
    if (this.rushWarned && this.t >= next + 4) {
      this.rushIdx++;
      this.rushWarned = false;
    }
    const digit = this.rushWarned ? countdownAt(this.t, next) : null;
    const quiet = this.graceBannerVisible();
    if (digit !== null && digit !== this.rushDigit) {
      this.rushDigit = digit;
      if (!quiet) this.kit.audio.sfx('click', { step: WARN_LEAD - digit });
    }
    if (this.rushWarned && !this.rushGo && this.t >= next) {
      this.rushGo = true;
      this.kit.audio.sfx('rush');
    }
    const show = this.rushWarned && this.t < this.rushBannerUntil && !quiet;
    this.rushBanner.setVisible(show);
    if (show) {
      this.setBannerText(this.rushBanner, digit === null ? this.kit.t('rush') : this.kit.t('rushIn').replace('{n}', String(digit)));
      this.pulseBanner(this.rushBanner);
    }
  }

  /** Sets a banner's text and shrinks it to fit the field width (countdown labels are longer than "RUSH!"). */
  private setBannerText(b: Phaser.GameObjects.Text, text: string): void {
    if (b.text !== text) b.setText(text);
    b.setData('fit', Math.min(1, (W - 40) / Math.max(1, b.width)));
  }

  private pulseBanner(b: Phaser.GameObjects.Text): void {
    const fit = (b.getData('fit') as number | undefined) ?? 1;
    b.setScale(fit * (1 + 0.08 * Math.sin(this.t * 24)));
    b.setAlpha(Math.floor(this.t * 10) % 2 === 0 ? 1 : 0.6);
  }

  private graceBannerVisible(): boolean {
    return this.cfg.grace > 0 && this.t < this.cfg.grace;
  }

  private layerCount(): 1 | 2 | 3 | 4 {
    return this.chompTimer > 0 || this.clock >= OVERDRIVE_T ? 4 : layersFor(this.clock);
  }

  private musicMode(): MusicMode {
    const inBoss = stagePhaseAt(this.plan, this.t).kind !== 'collect';
    return musicModeFor({ chomping: this.chompTimer > 0, clock: this.clock, inBoss });
  }

  private updateOverdriveBanner(): void {
    const digit = countdownAt(this.t, OVERDRIVE_T);
    const quiet = this.graceBannerVisible();
    if (digit !== null && digit !== this.odDigit) {
      this.odDigit = digit;
      if (!quiet) this.kit.audio.sfx('click', { step: WARN_LEAD - digit });
    }
    if (!this.odShown && this.t >= OVERDRIVE_T && this.t < OVERDRIVE_T + 1.5) {
      this.odShown = true;
      this.kit.audio.sfx('rush');
    }
    const going = this.odShown && this.t >= OVERDRIVE_T && this.t < OVERDRIVE_T + 1.2;
    const show = (digit !== null || going) && !quiet;
    this.odBanner.setVisible(show);
    if (show) {
      this.setBannerText(this.odBanner, digit === null ? this.kit.t('overdrive') : this.kit.t('overdriveIn').replace('{n}', String(digit)));
      this.pulseBanner(this.odBanner);
    }
  }

  // ------------------------------------------------------------ speed fx

  private buildSpeedFx(): void {
    if (!this.textures.exists('dd-streak')) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 4, 4);
      g.generateTexture('dd-streak', 4, 4);
      g.destroy();
    }
    if (!this.textures.exists('dd-vignette')) {
      const tex = this.textures.createCanvas('dd-vignette', EDGE_W + 20, 4);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createLinearGradient(0, 0, EDGE_W + 20, 0);
        grad.addColorStop(0, 'rgba(26,16,51,1)');
        grad.addColorStop(1, 'rgba(26,16,51,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, EDGE_W + 20, 4);
        tex.refresh();
      }
    }
    this.streaks = [];
    this.streakAcc = 0;
    for (let i = 0; i < MAX_STREAKS; i++) {
      this.streaks.push({ img: this.add.image(0, 0, 'dd-streak').setVisible(false).setDepth(48), active: false, speed: 0 });
    }
    const left = this.add.image(0, 0, 'dd-vignette').setOrigin(0, 0).setDisplaySize(EDGE_W + 20, H).setDepth(50).setAlpha(0);
    const right = this.add.image(W, 0, 'dd-vignette').setOrigin(1, 0).setFlipX(true).setDisplaySize(EDGE_W + 20, H).setDepth(50).setAlpha(0);
    this.vignettes = [left, right];
  }

  private clearStreaks(): void {
    for (const s of this.streaks) {
      s.active = false;
      s.img.setVisible(false);
    }
    this.streakAcc = 0;
  }

  private updateSpeedFx(dt: number): void {
    const od = overdrive(this.clock);
    for (const v of this.vignettes) v.setAlpha(vignetteAlpha(od));
    const blockSpeed = stageSpeed(this.clock);
    for (const s of this.streaks) {
      if (!s.active) continue;
      s.img.y += streakSpeed(blockSpeed) * dt;
      if (s.img.y - s.img.displayHeight / 2 > H) {
        s.active = false;
        s.img.setVisible(false);
      }
    }
    if (od <= 0 || this.dead) return;
    this.streakAcc += streakSpawnRate(od) * dt;
    while (this.streakAcc >= 1) {
      this.streakAcc -= 1;
      const s = this.streaks.find((q) => !q.active);
      if (!s) break;
      const sizeR = this.rng();
      const len = streakLen(sizeR);
      s.active = true;
      s.img.setVisible(true)
        .setPosition(streakX(this.rng() < 0.5 ? 0 : 1, this.rng(), W), -len / 2 - this.rng() * 200)
        .setDisplaySize(streakWidth(this.rng()), len)
        .setAlpha(streakAlpha(od, this.rng()))
        .setTint(streakTint(this.streakN++));
    }
  }

  private setLayers(force: boolean): void {
    const n = this.layerCount();
    const mode = this.musicMode();
    if (n !== this.lastLayers || force) {
      this.lastLayers = n;
      this.kit.audio.music.setLayers(n);
    }
    if (mode !== this.lastMode || force) {
      this.lastMode = mode;
      this.kit.audio.music.setMode(mode);
    }
    // Only the run loop speeds up with the clock; the rush / Overdrive and Chomp loops play at their own tempo.
    const rate = mode === 'normal' ? musicRate(this.clock) : 1;
    if (rate !== this.lastRate || force) {
      this.lastRate = rate;
      this.kit.audio.music.setRate(rate);
    }
  }

  // ------------------------------------------------------------ simulation

  private updateChevrons(dt: number): void {
    for (const c of this.chevs) {
      if (!c.active) continue;
      c.age += dt;
      c.img.setAlpha(Math.floor(c.age * 20) % 2 === 0 ? 1 : 0.3);
    }
  }

  private updateBlocks(dt: number): void {
    const px = this.dead ? 0 : this.player.x;
    for (const b of this.blocks) {
      if (!b.active) continue;
      b.y += b.speed * dt;
      b.img.y = b.y;
      if (!this.dead) {
        const hitW = PLAYER_HITBOX_W * (this.chompTimer > 0 ? 1.15 : this.cfg.playerScale);
        const dy = Math.abs(b.y - PLAYER_Y);
        const reachY = (hitW + b.h * 0.9) / 2;
        const gap = horizontalGap({ x: px, w: hitW }, { x: b.x, w: b.w * 0.9 });
        if (dy < reachY && gap <= 0) {
          if (this.chompTimer > 0) {
            this.eatBlock(b);
            continue;
          }
          if (this.invuln <= 0) {
            this.onHit(b);
            continue;
          }
        }
        if (!b.checked && b.y >= PLAYER_Y) {
          b.checked = true;
          if (isNearMiss(gap)) this.onNearMiss(b);
        }
      }
      if (b.y - b.h / 2 > H + BLOCK_PAD) {
        b.active = false;
        b.img.setVisible(false);
      }
    }
  }

  private updatePickups(dt: number): void {
    const speed = this.pickupSpeed;
    for (const p of this.pickups) {
      if (!p.active) continue;
      const radius = this.cfg.magnetRadius;
      const mdx = this.dead ? 0 : this.player.x - p.x;
      const mdy = this.dead ? 0 : PLAYER_Y - p.y;
      const md = Math.hypot(mdx, mdy);
      const pulled = !this.dead && md > 0 && magnetPulls(p.kind === 'shield' ? 'shield' : 'star', md, radius, this.shieldHits, this.cfg.shieldCapacity);
      if (pulled) {
        const step = Math.min(md, MAGNET_SPEED * dt);
        p.x += (mdx / md) * step;
        p.y += (mdy / md) * step;
      } else {
        p.y += speed * dt;
      }
      p.img.x = p.x;
      p.img.y = p.y;
      p.img.rotation += (p.kind === 'star' ? 3 : 1.2) * dt;
      // A pickup the magnet is pulling is never culled (full-screen pull can start far above the player).
      if (!pulled && p.y > H + 40) {
        p.active = false;
        p.img.setVisible(false);
        continue;
      }
      if (this.dead) continue;
      const half = (p.kind === 'star' ? 36 : 40) * 1.4 * 0.5;
      if (Math.abs(p.y - PLAYER_Y) < half + PLAYER_HITBOX_W / 2 && Math.abs(p.x - this.player.x) < half + PLAYER_HITBOX_W / 2) {
        p.active = false;
        p.img.setVisible(false);
        this.collect(p);
      }
    }
  }

  private collect(p: Pickup): void {
    if (this.dead) return;
    if (p.kind === 'star') {
      this.stars++;
      this.stats.stars++;
      this.stats.collectStars++;
      this.kit.audio.sfx('pickup');
      this.fx.burst(p.x, p.y, { color: 0xffe14d, count: 16, speed: 300, lifespanMs: 450 });
      this.fx.popText(p.x, p.y - 20, '+1★', { color: 0xffe14d, size: fieldFont(this.frame, 30) });
    } else if (p.kind === 'shield') {
      this.addShield();
      this.kit.audio.sfx('shield');
      this.fx.burst(p.x, p.y, { color: 0x58ff9a, count: 18, speed: 320, lifespanMs: 500 });
    } else {
      this.supports = addSupport(this.supports, p.kind);
      this.kit.audio.sfx('pickup');
      this.fx.burst(p.x, p.y, { color: p.kind === 'bomb' ? 0xff7a4d : 0x3ff0ff, count: 18, speed: 320, lifespanMs: 500 });
      this.fx.popText(p.x, p.y - 20, this.kit.t(p.kind === 'bomb' ? 'support.bomb' : 'support.slow'), { color: 0xffe14d, size: fieldFont(this.frame, 32) });
    }
  }

  /** +1 held shield up to the Shield Stack capacity; keeps the top HUD shield icons in sync. */
  private addShield(): void {
    this.shieldHits = shieldAfterPickup(this.shieldHits, this.cfg.shieldCapacity);
    this.syncShieldHud();
  }

  /** A block passed close by: charges the graze gauge; a full gauge is one more shield (no Chomp). */
  private onNearMiss(b: Block): void {
    this.stats.nearMisses++;
    if (this.chompTimer > 0) return;
    const g = addGraze(this.graze, this.shieldHits < this.cfg.shieldCapacity, this.cfg.grazeNeed);
    this.graze = g.gauge;
    const side = Math.sign(b.x - this.player.x) || 1;
    if (g.shield) {
      this.addShield();
      this.kit.audio.sfx('shield');
      this.fx.burst(this.player.x, PLAYER_Y, { color: 0x58ff9a, count: 22, speed: 340, lifespanMs: 520 });
      this.fx.popText(this.player.x, PLAYER_Y - 70, this.kit.t('grazeShield'), { color: 0x58ff9a, size: fieldFont(this.frame, 34) });
      this.lastNearPopT = this.t;
    } else if (this.t - this.lastNearPopT >= 0.2) {
      // Two blocks passing on both sides in the same row must not stack two pops on top of each other.
      this.lastNearPopT = this.t;
      this.fx.popText(this.player.x, PLAYER_Y - 70, this.kit.t('graze'), { color: 0x3ff0ff, size: fieldFont(this.frame, 34) });
    }
    // Pitch climbs with the gauge so the player hears it filling.
    this.kit.audio.sfx('nearMiss', { step: g.shield ? GRAZE_FULL : this.graze + GRAZE_FULL - this.cfg.grazeNeed });
    playNearMiss(this, this.fx, this.skin, this.player.x, PLAYER_Y, side, this.skinColor());
  }

  /** Enter Chomp mode (the bought Chomp boost on a fatal hit): blocks turn edible. */
  private startChomp(seconds: number): void {
    this.chompTimer = Math.max(this.chompTimer, seconds);
    this.chompTotal = this.chompTimer;
    this.chompBannerUntil = this.t + 1.5;
    this.kit.audio.sfx('rush');
    this.setLayers(false);
    this.syncGhostBlocks();
  }

  /** Bomb: every block of the move bursts, the move counts as survived, no shield is spent. */
  private fireBomb(move: number): void {
    this.supports = { ...this.supports, bomb: false };
    this.bombed.add(move);
    for (const q of this.blocks) {
      if (!q.active || q.move !== move) continue;
      this.fx.burst(q.x, q.y, { color: 0xff7a4d, count: 16, speed: 420, lifespanMs: 450 });
      q.active = false;
      q.img.setVisible(false);
    }
    for (const p of this.pending) {
      if (p.move !== move) continue;
      if (p.chev) { p.chev.active = false; p.chev.img.setVisible(false); }
    }
    this.pending = this.pending.filter((p) => p.move !== move);
    this.invuln = INVULN_SHIELD;
    this.kit.audio.sfx('shieldBreak');
    this.fx.burst(this.player.x, PLAYER_Y, { color: 0xff7a4d, count: 28, speed: 480, lifespanMs: 500 });
    void this.fx.hitStop(60);
    if (this.fight.clear(move, this.damageFor(move))) this.onMoveSurvived(move);
  }

  private eatBlock(b: Block): void {
    b.active = false;
    b.img.setVisible(false);
    this.stars++; // owner: eating should pay now that there is no score
    this.fx.popText(b.x, b.y - 20, '+1★', { color: 0xffe14d, size: fieldFont(this.frame, 30) });
    this.kit.audio.sfx('pickup');
    this.fx.burst(b.x, b.y, { color: 0x3b7bff, count: 18, speed: 420, lifespanMs: 420 });
    this.fx.burst(b.x, b.y, { color: 0xffe14d, count: 12, speed: 360, lifespanMs: 380 });
    this.fx.shake(0.2);
  }

  private onHit(b: Block): void {
    if (bombFires(this.supports.bomb, b.move)) {
      this.fireBomb(b.move);
      return;
    }
    if (this.shieldHits > 0) {
      this.shieldHits -= 1;
      this.stats.shieldBlocks++;
      this.ring.setVisible(this.shieldHits > 0);
      this.syncShieldHud();
      this.invuln = INVULN_SHIELD;
      b.active = false;
      b.img.setVisible(false);
      this.kit.audio.sfx('shieldBreak');
      this.fx.burst(b.x, b.y, { color: BLOCK_PINK, count: 28, speed: 480, lifespanMs: 500 });
      this.fx.burst(this.player.x, PLAYER_Y, { color: 0x58ff9a, count: 20, speed: 380, lifespanMs: 500 });
      void this.fx.hitStop(60);
      return;
    }
    if (__GK_TEST_HOOKS__ && (window as unknown as { __dd?: { god: boolean } }).__dd?.god) {
      b.active = false;
      b.img.setVisible(false);
      return;
    }
    if (this.won) { b.active = false; b.img.setVisible(false); return; } // the stage is won: nothing can hurt the plane
    if (this.dead) return;
    this.dead = true;
    void this.die();
  }

  // ------------------------------------------------------------------ stage

  /** Boss entry from the timeline. The win is decided by boss HP (Task A15); for now the end of the timeline wins. */
  private updateStage(): void {
    if (this.won) return;
    const p = stagePhaseAt(this.plan, this.t);
    if (p.kind !== 'collect' && !this.bossSeen) {
      this.bossSeen = true;
      this.stats.bossReached = 1;
      this.lurk?.destroy();
      this.lurk = null;
      this.boss?.flash();
      this.kit.audio.sfx('rush');
    }
    if (this.chompArmed && !this.counterUsed && this.chompTimer <= 0) {
      const m: PlannedMove | undefined = this.plan.moves[0];
      if (m && this.t >= counterChompWindow(m).from) this.startCounterChomp(m);
    }
    for (const i of dueClears(this.plan, this.t)) {
      if (this.fight.clear(i, this.damageFor(i))) this.onMoveSurvived(i);
    }
    if (this.fight.won) this.winStage();
  }

  /** HP the move takes off the boss: the Counter Chomp move deals 2. */
  private damageFor(move: number): number {
    return move === this.counterMove ? COUNTER_CHOMP_DAMAGE : 1;
  }

  /** Counter Chomp: from just before the first move's blocks arrive the plane is Chomp; that move deals 2 HP. */
  private startCounterChomp(m: PlannedMove): void {
    this.counterUsed = true;
    this.counterMove = m.index;
    this.chompArmed = false;
    this.chompRing.setVisible(false);
    this.stats.counterChomps = 1;
    this.startChomp(counterChompWindow(m, this.rate).seconds);
  }

  /** The move's last block has passed the plane: the boss flinches and one HP segment breaks. */
  private onMoveSurvived(_move: number): void {
    this.stats.movesSurvived = this.fight.survived;
    this.boss?.flash();
    this.kit.audio.sfx('medal');
    this.fx.popText(W / 2, this.bossY + 90, '-1', { color: 0xff5a7a, size: fieldFont(this.frame, 64) });
    this.fx.burst(W / 2, this.bossY, { color: 0xff5a7a, count: 14, speed: 320, lifespanMs: 420 });
  }

  /** The boss script ran to its end while alive: blocks dissolve, plane is safe, results open after 2 s. */
  private winStage(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.rate = 1;
    this.stats.bossCleared = 1;
    this.stats.flawless = isFlawless(true, this.stats.shieldBlocks);
    this.items = [];
    this.invuln = 99;
    this.pending = [];
    this.kit.audio.sfx('medal');
    this.boss?.defeat((x, y) => {
      this.fx.burst(x, y, { color: 0xffe14d, count: 40, speed: 520, lifespanMs: 700 });
      this.fx.burst(x, y, { color: 0x3ff0ff, count: 24, speed: 380, lifespanMs: 600 });
    });
    this.boss = null;
    for (const b of this.blocks) {
      if (!b.active) continue;
      b.active = false;
      b.img.setVisible(false);
      this.fx.burst(b.x, b.y, { color: BLOCK_PINK, count: 10, speed: 300, lifespanMs: 400 });
    }
    this.time.delayedCall(CLEAR_BANNER_SECONDS * 1000, () => {
      if (!this.sys.isActive() || this.dead) return;
      this.dead = true; // freezes the clock and the scheduler like a death does
      void this.die(false, 'clear');
    });
  }

  private trackToast(c: Phaser.GameObjects.Container): void {
    this.toastObjs.add(c);
  }

  private dropToast(c: Phaser.GameObjects.Container): void {
    this.toastObjs.delete(c);
    c.destroy();
  }

  private checkMissions(dt: number): void {
    this.toastCheck += dt;
    if (this.toastCheck < 0.25) return;
    this.toastCheck = 0;
    for (const m of newlyCompleted(this.missionState, this.stats, this.toasted)) {
      this.toasted.add(m.id);
      const slot = nextToastSlot(this.time.now, this.toastFreeAt, 1600);
      this.toastFreeAt = slot.freeAt;
      this.time.delayedCall(slot.showAt - this.time.now, () => {
        if (this.sys.isActive() && !this.dead) this.showMissionToast();
      });
    }
  }

  private showMissionToast(): void {
    const { accent } = this.kit.theme;
    const c = this.add.container(W / 2, -60).setDepth(110);
    const g = this.add.graphics();
    g.fillStyle(0x1a1033, 0.85);
    g.fillRoundedRect(-200, -38, 400, 76, 38);
    g.lineStyle(4, accent, 1);
    g.strokeRoundedRect(-200, -38, 400, 76, 38);
    const label = this.add.text(0, 0, this.kit.t('missionComplete'), this.textStyleFor('field', 34, accent)).setOrigin(0.5);
    this.trackToast(c);
    c.add([g, label]);
    this.kit.audio.sfx('medal');
    this.tweens.add({ targets: c, y: 250, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: -80, delay: 1250, duration: 250, onComplete: () => this.dropToast(c) });
  }

  // ----------------------------------------------------------------- death

  /** Ends the run. `quit`: chosen from the pause menu, so no death effects and no revive offer. */
  private async die(quit = false, outcome: 'clear' | 'fail' = 'fail'): Promise<void> {
    this.rate = 1;
    // The goal text block sits under the boss now; the results overlay has its own lines there.
    this.goalText.setVisible(false);
    this.goalBar.clear();
    this.lootLabel.setVisible(false);
    const id = this.runId;
    const col = this.skinColor();
    const effects = !quit && outcome === 'fail'; // a clear has no death effects and keeps the plane on screen
    if (effects) {
      await this.fx.hitStop(80);
      if (id !== this.runId) return;
      this.fx.shake(0.8);
      // Landscape: built for the UI camera, which spans the whole canvas (side panels included), not just the field.
      this.inPanel(() => this.fx.flash(this.kit.theme.danger, 120));
      playDeath(this, this.fx, this.skin, this.player.x, PLAYER_Y, col);
    }
    this.hintDone = true;
    this.tutorialOn = false;
    this.tutorialView?.dismiss();
    this.tutorialView = null;
    this.tweens.killTweensOf(this.hint);
    this.hint.setVisible(false);
    this.fx.clearPops();
    for (const c of [...this.toastObjs]) {
      this.tweens.killTweensOf(c);
      this.dropToast(c);
    }
    this.player.setVisible(outcome === 'clear');
    this.ring.setVisible(false);
    this.chompRing.setVisible(false);
    this.chompBanner.setVisible(false);
    this.stageBannerText.setVisible(false);
    this.syncShieldHud();
    this.trail?.stop();
    this.trail = null;
    this.kit.audio.music.stop();
    this.kit.audio.music.setRate(1); // title and results music plays at its own tempo
    if (effects) {
      this.kit.audio.sfx('death');
      await this.fx.timeScale(0.3, 500);
      if (id !== this.runId) return;
    }
    this.fx.clearPops();
    const clock = Math.floor(this.t);
    const state: RunState = {
      stage: this.stage.n, outcome, clock,
      seconds: Math.floor(this.t - this.runStartT),
      stars: this.stars,
      movesSurvived: this.fight.survived, movesTotal: this.fight.max, hpLeft: this.fight.hp, hpMax: this.fight.max,
      stats: { ...this.stats, runs: 1 },
    };
    this.registry.set(RUN_STATE_KEY, state);
    void this.kit.gameOver(progressScore(this.stage, outcome, this.fight.survived), quit || outcome === 'clear' ? undefined : { revive: () => this.revive() });
  }

  // ----------------------------------------------------------------- pause

  private addPauseButton(x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0x1a1033, 0.5);
    g.fillCircle(0, 0, 28);
    g.fillStyle(this.kit.theme.text, 1);
    g.fillRoundedRect(-11, -13, 8, 26, 2);
    g.fillRoundedRect(3, -13, 8, 26, 2);
    const c = this.add.container(x, y, [g]);
    // Same 76 px hit area as the kit's mute / fullscreen icons.
    c.setSize(76, 76);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      markButtonTap(this);
      this.openPause();
    });
    return c;
  }

  private togglePause(): void {
    if (this.paused) this.resumeRun();
    else this.openPause();
  }

  private canPause(): boolean {
    return this.ready && !this.dead && !this.paused && this.sys.isActive() && this.kit.session.state === 'playing';
  }

  private openPause(): void {
    if (!this.canPause()) return;
    this.paused = true;
    this.tweens.pauseAll();
    this.time.paused = true;
    this.kit.audio.music.stop();
    this.kit.session.pauseGameplay();
    const build = (): void => {
      const { theme } = this.kit;
      const f = this.frame;
      const cx = f.width / 2;
      const cy = f.height / 2;
      const land = f.mode === 'landscape';
      const dim = this.add.rectangle(0, 0, f.width, f.height, 0x0b0720, 0.72).setOrigin(0).setDepth(2000).setInteractive();
      // Swallow taps on the backdrop so they never reach the field (drag) underneath.
      dim.on('pointerdown', () => markButtonTap(this));
      const title = this.add.text(cx, cy - (land ? 190 : 230), this.kit.t('paused'), { ...this.textStyle(land ? 84 : 96, theme.text), strokeThickness: 10 }).setOrigin(0.5).setDepth(2001);
      const resume = addButton(this, cx, cy - (land ? 40 : 50), this.kit.t('resume'), {
        width: 360, height: land ? 100 : 110, fontSize: 44, fill: theme.primary, textColor: 0xffffff,
        onClick: () => this.resumeRun(),
      }).setDepth(2001);
      const end = addButton(this, cx, cy + (land ? 100 : 120), this.kit.t('endRun'), {
        width: 360, height: land ? 90 : 96, fontSize: 38, fill: theme.muted, textColor: 0xffffff,
        onClick: () => this.endRunFromPause(),
      }).setDepth(2001);
      const note = this.add.text(cx, cy + (land ? 172 : 200), this.kit.t('endRunNote'), this.textStyle(land ? MIN_PANEL_FONT - 8 : 26, theme.muted)).setOrigin(0.5).setDepth(2001);
      this.pauseObjs = [dim, title, resume, end, note];
    };
    if (this.frame.mode === 'landscape') this.inPanel(build);
    else build();
  }

  private closePauseMenu(): void {
    for (const o of this.pauseObjs) o.destroy();
    this.pauseObjs = [];
    this.paused = false;
    this.tweens.resumeAll();
    this.time.paused = false;
    // Held keys / drag motion from before the pause must not carry the player on resume.
    this.vel = 0;
  }

  private resumeRun(): void {
    if (!this.paused) return;
    this.closePauseMenu();
    this.kit.session.resumeGameplay();
    this.kit.audio.music.start();
  }

  private endRunFromPause(): void {
    if (!this.paused || this.dead) return;
    this.closePauseMenu();
    this.dead = true;
    void this.die(true);
  }

  private pauseMenuReport(): { resume: { x: number; y: number }; end: { x: number; y: number } } {
    const [, , resume, end] = this.pauseObjs as Phaser.GameObjects.Container[];
    return { resume: { x: resume!.x, y: resume!.y }, end: { x: end!.x, y: end!.y } };
  }

  private revive(): void {
    for (const b of this.blocks) {
      if (b.active && b.y > PLAYER_Y - 400 - b.h / 2) {
        b.active = false;
        b.img.setVisible(false);
      }
    }
    this.dead = false;
    this.tiltNeutral = null;
    this.clearStreaks();
    this.invuln = INVULN_REVIVE;
    this.vel = 0;
    this.player.setVisible(true);
    this.startTrail();
    this.kit.audio.music.start();
    this.setLayers(true);
  }

  // -------------------------------------------------------------------- hud

  /** Collect: "Boss in N s" with a filling bar; boss: name and HP with one segment per HP. */
  private updateGoal(): void {
    const h = hudState(this.plan, this.fight, this.t);
    const label = goalLabel((k) => this.kit.t(k), h, this.kit.t('boss.' + this.stage.boss.id));
    const key = `${label}|${h.mode === 'collect' ? Math.round(h.frac * 100) : h.hp}`;
    if (key === this.lastGoalKey) return;
    this.lastGoalKey = key;
    this.goalText.setText(label).setVisible(true);
    const landscape = this.frame.mode === 'landscape';
    const inBoss = h.mode === 'boss';
    const bw = inBoss ? (landscape ? 440 : 300) : landscape ? 380 : 220;
    const bh = inBoss ? (landscape ? 18 : 12) : landscape ? 14 : 6;
    const by = this.goalY + (landscape ? 52 : 38);
    const x0 = this.anchors.goal.x;
    this.goalBar.clear();
    // Portrait: the boss pips under the boss already show the HP, so only the text is kept.
    if (!landscape && inBoss) return;
    if (h.mode === 'collect') {
      this.goalBar.fillStyle(0x3a2f66, 0.85).fillRoundedRect(x0, by, bw, bh, bh / 2);
      if (h.frac > 0) this.goalBar.fillStyle(this.kit.theme.accent, 1).fillRoundedRect(x0, by, Math.max(bh, bw * h.frac), bh, bh / 2);
      return;
    }
    for (const sg of hpSegments(h.max, h.hp, bw, 4)) {
      this.goalBar.fillStyle(sg.filled ? BOSS_HP_COLOR : 0x3a2f66, sg.filled ? 1 : 0.85).fillRoundedRect(x0 + sg.x, by, sg.w, bh, Math.min(4, bh / 2));
    }
  }

  private updateHud(dt: number): void {
    const sec = Math.floor(this.t);
    if (sec !== this.lastSecShown) {
      this.lastSecShown = sec;
      this.timerText.setText(formatTime(sec));
    }
    if (this.missionsText) {
      // Landscape panel: label line + progress line per mission, one blank line between missions.
      const lines = this.missionState.active.map((m) => missionPanelText(this.kit.t(`mission.${m.id}`), m, liveProgress(m, this.stats)));
      const txt = lines.join('\n\n');
      if (txt !== this.lastMissionsShown) {
        this.lastMissionsShown = txt;
        this.missionsText.setText(txt).setScale(fitScale(this.missionsText.width, this.frame.width - this.anchors.missions.x - 24));
      }
    }
    this.updateGoal();
    this.updateLoot();
    this.updateGauge();
  }

  /** Portrait: the boss body fills the top strip, so the goal text and loot line sit just under its HP pips. */
  private placeGoalBlock(): void {
    const a = this.anchors.goal;
    const landscape = this.frame.mode === 'landscape';
    const look = BOSS_LOOKS[this.stage.boss.id];
    this.goalY = landscape ? a.y : Math.max(a.y, pipsRect(W / 2, this.bossY, look).y + 24);
    this.goalText?.setY(this.goalY);
    this.lootLabel?.setY(this.goalY + (landscape ? 84 : 58));
    this.lastGoalKey = '';
  }

  private updateLoot(): void {
    const text = lootText((k) => this.kit.t(k), { stars: this.stars, shields: this.shieldHits, shieldMax: this.cfg.shieldCapacity, bomb: this.supports.bomb, slow: this.supports.slow });
    if (text === this.lastLoot) return;
    this.lastLoot = text;
    const landscape = this.frame.mode === 'landscape';
    const maxW = landscape ? this.frame.fieldX - 48 : W - this.anchors.goal.x - 24;
    this.lootLabel.setText(text).setScale(fitScale(this.lootLabel.width, maxW));
  }

  /** Graze gauge: cfg.grazeNeed segments filling with near misses; while Chomp runs, one bar draining with its time. */
  private updateGauge(): void {
    const chomping = this.chompTimer > 0 && this.chompTotal > 0;
    const drain = chomping ? Math.round((this.chompTimer / this.chompTotal) * 100) : -1;
    const key = `${this.graze}|${drain}`;
    if (key === this.lastGaugeKey) return;
    this.lastGaugeKey = key;
    const landscape = this.frame.mode === 'landscape';
    const x = this.anchors.gauge.x + (landscape ? 0 : 32);
    const y = this.anchors.gauge.y + (landscape ? 50 : 0);
    const w = landscape ? 380 : 136;
    const h = landscape ? 20 : 16;
    const g = this.gaugeBar;
    g.clear();
    if (chomping) {
      g.fillStyle(0x3a2f66, 0.85).fillRoundedRect(x, y, w, h, h / 2);
      g.fillStyle(0x3b7bff, 1).fillRoundedRect(x, y, Math.max(h, (w * drain) / 100), h, h / 2);
      return;
    }
    const gap = 4;
    const n = this.cfg.grazeNeed;
    const seg = (w - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle(i < this.graze ? 0x58ff9a : 0x3a2f66, i < this.graze ? 1 : 0.85);
      g.fillRoundedRect(x + i * (seg + gap), y, seg, h, Math.min(4, h / 2));
    }
  }
}
