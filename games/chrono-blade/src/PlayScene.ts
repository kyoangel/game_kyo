import Phaser from 'phaser';
import { ensureTextures, getKit, type Fx, type GameInput, type Kit } from '@gf/game-kit';
import { ensureChronoBladeArt } from './art.ts';
import {
  ddaMultipliers, FAN_CHARGE_TIME, fanChargeIsDue, leapFitsBeforeFan, GUARD_MOVE_MULT,
  minionAttackMultiplier, PARRY_FOCUS_MS, PARRY_LATE_MS, PARRY_PUNISH_MULT, PARRY_STUN_SECONDS,
  stepFanTimer, TIERS,
} from './difficulty.ts';
import {
  BOSS_CLOCK_MAX,
  BOSS_PREP_SHIELD_RECHARGE,
  BOSS_PREP_SPEED_BONUS,
  CRYSTAL_TIME_BONUS,
  CONTACT_IFRAME_MS,
  CONTACT_RADIUS,
  CONTACT_STRIKE_GRACE_MS,
  ENEMY_MOVE_SPEED,
  HERO_LEVEL_SPEED_CAP,
  HERO_LEVEL_SPEED,
  MINI_BOSSES,
  MINI_BOSS_TIME_BONUS,
  SKILL_EFFECTS,
  DASH_SECONDS,
  DASH_SLASH_RADIUS,
  FULL_CIRCLE_RADIANS,
  GOBLIN_THROW,
  GUARD_HOLD_MS,
  IAI_INVULNERABILITY_MS,
  IAI_WINDOW_MS,
  MINION_ATTACKS,
  MINION_STRIKE_RADIUS,
  PARRY_TIME_BONUS,
  TAP_COOLDOWN_SECONDS,
  PEAK_BONUS_GOLD_MULT,
  PEAK_BONUS_SECONDS,
  PEAK_ELITE_HP_MULT,
  PEAK_ENCIRCLE_RADIUS,
  WAVE_CYCLE_SECONDS,
  WAVE_BUILD_SECONDS,
  WAVE_WARNING_TIME,
  addFever,
  addRunTime,
  applyBossDamage,
  applyPadUpgrade,
  blockEarlyByMs,
  bossStunAltitude,
  chronoBreakActive,
  chronoBreakChainTarget,
  chronoBreakEnd,
  classifyIncomingHit,
  addBossParryStun,
  counterWindowUntil,
  counterWindowActive,
  stepBossParryStun,
  reflectedFireballDamage,
  shockwaveAffects,
  shockwaveDamage,
  TUNING,
  bossClockOnEntry,
  bossDifficulty,
  combatStatsForLoop,
  computeCleaveDamage,
  computeHeroStats,
  createBossState,
  createRunState,
  dashSlashHits,
  defaultMeta,
  fountainRecovery,
  gateQuotaForLoop,
  grantXpAndGold,
  grantSkill,
  guardDamage,
  guardHoldActive,
  enemyTimeScale,
  initialGuard,
  knightTelegraphSeconds,
  liveParryChain,
  minionStrikeConnects,
  minionContactDamage,
  nextMiniBoss,
  parryWindowMs,
  peakPack,
  pressGuard,
  padUpgradeCost,
  recordBossHit,
  recordEnemyDefeat,
  recordHeroDamage,
  releaseGuard,
  releaseTechnique,
  sanitizeMeta,
  shouldShowForgeHint,
  stepBossAiTimer,
  stepFever,
  summarizeRun,
  strikeTimingMs,
  waveEnemyKinds,
  waveBuildSpacing,
  wavePhaseAt,
  waveSpawnCount,
  type BossHitSource,
  type BossPrep,
  type BossState,
  type DashTechnique,
  type EnemyKind,
  type MetaSave,
  type MiniBossSpec,
  type SkillId,
  type RunState,
} from './sim.ts';
import { isPortraitTouch, PORTRAIT_EVENT } from './rotate.ts';
import { addFantasyButton, drawFantasyPanel } from './ui.ts';

export const META_KEY = 'chronoBlade:meta';
export const LAST_RUN_KEY = 'chronoBlade:lastRun';

const WORLD_W = 2000;
const WORLD_H = 1400;
const PLAZA_POS = { x: 1000, y: 1120 };
const GATE_POS = { x: 1000, y: 210 };
const GATE_RADIUS = 72;
const OVERWORLD_HERO_BOUNDS = { left: 70, right: WORLD_W - 70, top: 130, bottom: WORLD_H - 70 };
const GATE_NOTICE_HOLD_MS = 1000;
const FLOAT_TEXT_FADE_MS = 540;
const ENEMY_BOUNDS = { left: 80, right: WORLD_W - 80, top: 140, bottom: WORLD_H - 80 };
const WAVE_MARGIN = 60;
const WAVE_MARKER_INSET = 42;
const WAVE_MARKER_TOP = 145;
const HERO_FIREBALL_CONTACT = 30;
const BOSS_SLAM_RADIUS = 110;
const BOSS_TARGET_RADIUS = 68;
const THUNDER_IAI_RANGE = { overworld: 95, boss: 120 } as const;
const DASH_SPEED = 690;
const RELIC_PICKUP_RADIUS = 46;
const RELIC_GATE_CLEARANCE = GATE_RADIUS + 50;
const RELIC_PUSH_RADIUS = 160;
const RELIC_CARD_MS = 2000;
const RELIC_CARD_HEIGHT = 100;
const RELIC_CARD_Y_RATIO = 0.22;
const RELIC_CARD_MIN_TOP = 108;
const RELIC_HIT_STOP = 0.1;
const RELIC_PUSH_SPEED = 460;
const RELIC_PUSH_STUN = 0.3;
const IAI_EARLY_HINT_MS = 450;
const IAI_CRITICAL_FX = { color: 0xffd95a, flashMs: 190, flashAlpha: 0.22, particles: 24, speed: 300, lifespanMs: 440 } as const;
const GUARD_HINT_RUNS_KEY = 'gk:cb:relicHintRuns';
const COUNTER_HINT_RUNS_KEY = 'gk:cb:counterHintRuns';
const INITIAL_BOSS_DDA_DEBUG = { hpRatio: 1, sinceReflect: 0 };
const BOSS_PREP_OPTIONS = [
  { id: 'parryFocus', icon: 'parry-mastery', values: { ms: PARRY_FOCUS_MS } },
  { id: 'swiftStep', icon: 'thunder-iai', values: { speed: BOSS_PREP_SPEED_BONUS } },
  { id: 'timeShield', icon: 'time-shield', values: { seconds: BOSS_PREP_SHIELD_RECHARGE } },
] as const;

interface BossPrepCard {
  icon: string;
  name: string;
  description: string;
  pick: () => void;
}

function waveLineClears(
  primary: number, lane: number, halfSpan: number, horizontal: boolean,
  point: { x: number; y: number }, clearance: number,
): boolean {
  const along = primary - (horizontal ? point.y : point.x);
  const across = Math.max(0, Math.abs(lane - (horizontal ? point.x : point.y)) - halfSpan);
  return along * along + across * across >= clearance * clearance;
}

interface EnemyObj {
  kind: EnemyKind;
  ranged: boolean;
  throwPassedHero?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  xp: number;
  gold: number;
  alive: boolean;
  pursues: boolean;
  miniBoss?: MiniBossSpec;
  strikeGraceUntilMs: number;
  hpBarWidth: number;
  stunTimer: number;
  punishReady: boolean;
  lungeTimer: number;
  aiTimer: number;
  telegraphTimer: number;
  lungeDirX: number;
  lungeDirY: number;
  strikeSpent: boolean;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  hpFill: Phaser.GameObjects.Rectangle;
  telegraphLine: Phaser.GameObjects.Graphics;
}

interface PropObj {
  kind: 'crate' | 'crystal';
  x: number;
  y: number;
  hp: number;
  alive: boolean;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
}

interface Relic {
  spec: MiniBossSpec;
  x: number;
  y: number;
  art: Phaser.GameObjects.Container;
  marker: Phaser.GameObjects.Graphics;
}

interface OrbObj {
  kind: 'gold' | 'xp';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  sprite: Phaser.GameObjects.Image;
}

interface PadObj {
  kind: 'forge' | 'anvil' | 'fountain';
  x: number;
  y: number;
  charge: number;
  cooldown: number;
  color: number;
  ring: Phaser.GameObjects.Graphics;
  costText: Phaser.GameObjects.Text;
}

interface CombatProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  parried: boolean;
  passedHero?: boolean;
  dmg: number;
  sprite: Phaser.GameObjects.Image;
}

interface MinionProjectile extends CombatProjectile {
  thrower: EnemyObj;
  lifetime: number;
}

interface ImpactForecast {
  leadMs: number;
  passProjectile?: () => void;
}

type IncomingSource =
  | { kind: 'fireball'; projectile: CombatProjectile }
  | { kind: 'thrown'; projectile: MinionProjectile }
  | { kind: 'slam' }
  | { kind: 'minion'; enemy: EnemyObj };

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private fx!: Fx;
  private inputCtrl!: GameInput;
  private meta: MetaSave = defaultMeta();
  private run!: RunState;
  private ready = false;
  private awaitingFirstInput = true;
  private pausedByUser = false;
  private runEnded = false;

  // Articulated Hero Rig
  private heroX = PLAZA_POS.x;
  private heroY = PLAZA_POS.y - 110;
  counterWindowUntil = -Infinity;
  private counterComboUntil = -Infinity;
  private lastPadPurchaseAt = -Infinity;
  private firstParryHintShown = false;
  private firstPerfectHintShown = false;
  private counterHintAllowed = true;
  private heroAimAngle = -Math.PI / 2;
  private heroContainer!: Phaser.GameObjects.Container;
  private heroShadow!: Phaser.GameObjects.Ellipse;
  private heroCape!: Phaser.GameObjects.Image;
  private heroBody!: Phaser.GameObjects.Image;
  private weaponPivot!: Phaser.GameObjects.Container;
  private weaponSprite!: Phaser.GameObjects.Image;

  // Combat & Dash state (100% dt-clamped, 144Hz-safe)
  private swingCooldown = 0;
  private swingCount = 0;
  private swingSide = 1;
  private dashTimer = 0;
  private dashTechnique: DashTechnique = 'dash';
  private dashReadyAtMs = 0;
  private dashRechargeMs = 1;
  private cooldownType: 'tap' | 'hold' = 'hold';
  private iaiProtectedUntilMs = 0;
  private dashDir = { x: 0, y: -1 };
  private dashGhostAcc = 0;
  private invulnTimer = 0;
  private idleSinceKill = 0;
  private walkClock = 0;
  private hitStopTimer = 0;
  private guard = initialGuard();
  private perfectGuardThisHold = false;
  private guardPointerId: number | null = null;
  private lastHitMs = -Infinity;
  private tooLateCount = 0;
  private defenseLabel?: Phaser.GameObjects.Text;
  private chain = 0;
  private lastParryMs = -Infinity;
  private breakExpiresMs = -Infinity;
  private guardRing!: Phaser.GameObjects.Arc;
  private breakOverlay!: Phaser.GameObjects.Rectangle;
  private dangerVignette!: Phaser.GameObjects.Graphics;
  private chainPips!: Phaser.GameObjects.Text;

  // World entities
  private overworldLayer!: Phaser.GameObjects.Container;
  private enemies: EnemyObj[] = [];
  private props: PropObj[] = [];
  private orbs: OrbObj[] = [];
  private pads: PadObj[] = [];
  private gateLabel!: Phaser.GameObjects.Text;
  private gateQuota = 0;
  private knightCarry = 0;
  private forgeHintShown = false;

  get tierDebug() {
    if (!this.run) return undefined;
    const { tier, step } = this.run;
    const spec = TIERS[tier];
    const dda = ddaMultipliers(step);
    return {
      tier, step, quota: this.gateQuota,
      minionAtkMult: spec.minionAtkMult * dda.atk, minionHpMult: spec.minionHpMult,
      effectiveMinionAtkMult: minionAttackMultiplier(tier, this.activeSeconds) * dda.atk,
      bossAtkMult: spec.bossAtkMult * dda.atk, bossHpMult: spec.bossHpMult,
      waveSizeMult: spec.waveSizeMult * dda.wave, knightShareMult: spec.knightShareMult,
      bossCooldownMult: dda.cooldown, armorMult: spec.armorMult, killBonus: spec.killBonus,
    };
  }
  private nextGateNoticeAt = 0;
  private waveIndex = 0;
  private waveElapsed = 0;
  private waveDueAt = 0;
  private wavePhase: ReturnType<typeof wavePhaseAt> = 'build';
  private peakMarkers: Phaser.GameObjects.Graphics[] = [];
  private peakMarkerTargets: { x: number; y: number }[] = [];
  private waveMarker!: Phaser.GameObjects.Graphics;
  private miniBoss?: EnemyObj;
  private miniBossMarker?: Phaser.GameObjects.Graphics;
  private miniBossesSpawned = 0;
  private relics: Relic[] = [];
  private skillSlots: Phaser.GameObjects.Image[] = [];
  private relicCard?: Phaser.GameObjects.Container;
  private contactProtectedUntilMs = 0;
  private worldTime = 0;
  private activeSeconds = 0;

  // Boss Arena entities (Unified Top-Down Controls!)
  private bossLayer?: Phaser.GameObjects.Container;
  private bossState?: BossState;
  private lastReflectAt = 0;
  ddaDebug = { ...bossDifficulty({ ...INITIAL_BOSS_DDA_DEBUG, timeLeft: 0 }), ...INITIAL_BOSS_DDA_DEBUG };
  private bossX = 640;
  private bossY = 230;
  private bossContainer?: Phaser.GameObjects.Container;
  private bossSprite?: Phaser.GameObjects.Image;
  private bossArmorRing?: Phaser.GameObjects.Graphics;
  private bossShadow?: Phaser.GameObjects.Ellipse;
  private bossStaggerStars: Phaser.GameObjects.Image[] = [];
  private bossAiState: 'stalk' | 'chargeFan' | 'leapUp' | 'staggered' | 'parryStunned' = 'stalk';
  private bossAiTimer = 1.2;
  private fanElapsed = 0;
  private armorHintAt = -Infinity;
  private bossSlamTarget = { x: 640, y: 420 };
  private bossTelegraphGfx?: Phaser.GameObjects.Graphics;
  private bossProjectiles: CombatProjectile[] = [];
  private fanCenterPassedHero = false;
  private minionProjectiles: MinionProjectile[] = [];
  private goblinsSpawned = 0;
  private bossHpBarGroup?: Phaser.GameObjects.Container;
  private bossHpFill?: Phaser.GameObjects.Rectangle;
  private bossStaggerFill?: Phaser.GameObjects.Rectangle;
  private bossHpLabel?: Phaser.GameObjects.Text;
  private timeShieldReady?: Phaser.GameObjects.Rectangle;
  private timeShieldCooldown = 0;

  // HUD & Overlays
  private timerText!: Phaser.GameObjects.Text;
  private timerSubText!: Phaser.GameObjects.Text;
  private lvText!: Phaser.GameObjects.Text;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private xpFill!: Phaser.GameObjects.Rectangle;
  private feverFill!: Phaser.GameObjects.Rectangle;
  private feverLabel!: Phaser.GameObjects.Text;
  private goldText!: Phaser.GameObjects.Text;
  private dashBarFill!: Phaser.GameObjects.Rectangle;
  private dashStatusText!: Phaser.GameObjects.Text;
  private muteIcon!: Phaser.GameObjects.Image;
  private guideBox?: Phaser.GameObjects.Container;
  private bossPrepOverlay: Phaser.GameObjects.GameObject[] = [];
  private pauseOverlay: Phaser.GameObjects.GameObject[] = [];
  private isMobile = false;
  private lastMusicSig = '';

  constructor() {
    super('Play');
  }

  create(): void {
    this.kit = getKit(this);
    this.isMobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(3 - this.input.manager.pointersTotal);
    ensureTextures(this, this.kit.theme);
    ensureChronoBladeArt(this);
    this.fx = this.kit.fx(this);
    this.inputCtrl = this.kit.input(this, { joystick: true, joystickRadius: 68 });

    // Phaser reuses this scene instance. Drop references to objects destroyed on shutdown.
    this.ready = false;
    this.miniBoss = undefined;
    this.miniBossMarker = undefined;
    this.miniBossesSpawned = 0;
    this.relics = [];
    this.skillSlots = [];
    this.relicCard = undefined;
    this.contactProtectedUntilMs = 0;
    this.awaitingFirstInput = true;
    this.pausedByUser = false;
    this.runEnded = false;

    this.heroAimAngle = -Math.PI / 2;
    this.swingCooldown = 0;
    this.swingCount = 0;
    this.swingSide = 1;
    this.dashTimer = 0;
    this.dashTechnique = 'dash';
    this.dashReadyAtMs = 0;
    this.dashRechargeMs = 1;
    this.cooldownType = 'hold';
    this.iaiProtectedUntilMs = 0;
    this.dashDir = { x: 0, y: -1 };
    this.dashGhostAcc = 0;
    this.invulnTimer = 0;
    this.idleSinceKill = 0;
    this.walkClock = 0;
    this.hitStopTimer = 0;
    this.guard = initialGuard();
    this.perfectGuardThisHold = false;
    this.guardPointerId = null;
    this.lastHitMs = -Infinity;
    this.tooLateCount = 0;
    this.defenseLabel = undefined;
    this.chain = 0;
    this.lastParryMs = -Infinity;
    this.breakExpiresMs = -Infinity;

    this.enemies = [];
    this.nextGateNoticeAt = 0;
    this.waveIndex = 0;
    this.knightCarry = 0;
    this.forgeHintShown = false;
    this.waveElapsed = 0;
    this.waveDueAt = 0;
    this.wavePhase = 'build';
    this.waveMarker = this.createWaveMarker(0xffd95a);
    this.peakMarkers = [this.createWaveMarker(0xff6b81), this.createWaveMarker(0xff6b81)];
    this.peakMarkerTargets = [];
    this.props = [];
    this.orbs = [];
    this.pads = [];
    this.worldTime = 0;
    this.activeSeconds = 0;
    this.counterWindowUntil = -Infinity;
    this.counterComboUntil = -Infinity;
    this.firstParryHintShown = false;
    this.firstPerfectHintShown = false;

    this.bossLayer = undefined;
    this.bossState = undefined;
    this.lastReflectAt = 0;
    this.ddaDebug = { ...bossDifficulty({ ...INITIAL_BOSS_DDA_DEBUG, timeLeft: 0 }), ...INITIAL_BOSS_DDA_DEBUG };
    this.bossX = 640;
    this.bossY = 230;
    this.bossContainer = undefined;
    this.bossSprite = undefined;
    this.bossArmorRing = undefined;
    this.bossShadow = undefined;
    this.bossStaggerStars = [];
    this.bossAiState = 'stalk';
    this.bossAiTimer = 1.2;
    this.fanElapsed = 0;
    this.armorHintAt = -Infinity;
    this.bossSlamTarget = { x: 640, y: 420 };
    this.bossTelegraphGfx = undefined;
    this.bossProjectiles = [];
    this.fanCenterPassedHero = false;
    this.minionProjectiles = [];
    this.goblinsSpawned = 0;
    this.bossHpBarGroup = undefined;
    this.bossHpFill = undefined;
    this.bossStaggerFill = undefined;
    this.bossHpLabel = undefined;
    this.timeShieldReady = undefined;
    this.timeShieldCooldown = 0;

    this.guideBox = undefined;
    this.bossPrepOverlay = [];
    this.pauseOverlay = [];
    this.lastMusicSig = '';

    let alive = true;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!alive || !this.ready || this.runEnded) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.repeat) return;
        if (this.choosingBossPrep) return;
        if (this.pausedByUser) this.closePause();
        else this.openPause();
        return;
      }
      if (this.pausedByUser && e.code === 'KeyR' && !e.repeat) this.kit.start();
      if (this.pausedByUser) return;
      if (e.code === 'Space' && !e.repeat && this.guardPointerId === null) this.guardDown();
      if (this.choosingBossPrep) {
        if (e.repeat) return;
        if (e.code === 'Digit1') this.pickBossPrepIndex(0);
        else if (e.code === 'Digit2') this.pickBossPrepIndex(1);
        else if (e.code === 'Digit3') this.pickBossPrepIndex(2);
        return;
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && this.guardPointerId === null) this.guardUp();
    };
    const onBlur = (): void => this.cancelGuard();
    const onVisibility = (): void => { if (document.hidden) this.cancelGuard(); };
    const onPointerUp = (p: Phaser.Input.Pointer): void => {
      if (p.id !== this.guardPointerId) return;
      if (p.wasCanceled) {
        this.cancelGuard();
        return;
      }
      this.guardPointerId = null;
      this.guardUp();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    this.input.on('pointerup', onPointerUp);
    this.input.on('pointerupoutside', onPointerUp);

    const onPortrait = (): void => {
      if (alive) this.pauseForRotate();
    };
    this.game.events.on(PORTRAIT_EVENT, onPortrait);

    this.events.once('shutdown', () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      this.input.off('pointerup', onPointerUp);
      this.input.off('pointerupoutside', onPointerUp);
      this.game.events.off(PORTRAIT_EVENT, onPortrait);
      this.kit.audio.music.stop();
    });

    void this.kit.save
      .getJSON<unknown>(META_KEY, null)
      .then((raw) => {
        if (!alive) return;
        this.meta = sanitizeMeta(raw ?? defaultMeta());
        this.run = createRunState(this.meta);
        this.buildOverworld();
        this.buildHeroRig();
        this.buildHud();
        this.showDiegeticStartGuide();
        this.showGuardHint();
        this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
        this.cameras.main.startFollow(this.heroContainer, true, 0.14, 0.14);
        this.ready = true;
        this.kit.audio.music.start();
        this.syncMusic();
        this.updateHud();
        if (isPortraitTouch()) this.pauseForRotate();
      })
      .catch(() => {
        if (!alive) return;
        this.meta = defaultMeta();
        this.run = createRunState(this.meta);
        this.buildOverworld();
        this.buildHeroRig();
        this.buildHud();
        this.ready = true;
      });
  }

  private buildOverworld(): void {
    this.overworldLayer = this.add.container(0, 0).setDepth(0);

    // Seamless 512x512 painterly biome ground (zero grid lines!)
    const ground = this.add.tileSprite(0, 0, WORLD_W, WORLD_H, `cb-ground-${this.run.biome}`).setOrigin(0, 0);
    this.overworldLayer.add(ground);

    // Cobblestone road from Village Sanctuary -> North Demon Gate
    const roadG = this.add.graphics();
    const drawCobblePath = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      roadG.lineStyle(w + 10, 0x18102b, 0.42);
      roadG.lineBetween(x1, y1, x2, y2);
      roadG.lineStyle(w, 0x7b8399, 0.92);
      roadG.lineBetween(x1, y1, x2, y2);
      roadG.lineStyle(w - 16, 0x9ea6b8, 0.85);
      roadG.lineBetween(x1, y1, x2, y2);
    };
    drawCobblePath(PLAZA_POS.x, PLAZA_POS.y, GATE_POS.x, GATE_POS.y + 40, 84);

    // Open stone plaza; the surrounding road and pads define the space without a boundary.
    roadG.fillStyle(0x2b2442, 0.35);
    roadG.fillEllipse(PLAZA_POS.x, PLAZA_POS.y, 410, 250);
    this.overworldLayer.add(roadG);

    // 3 Walk-On Village Glow-Pads (Zero modal interruption!)
    const padDefs: Array<{ kind: 'forge' | 'anvil' | 'fountain'; dx: number; dy: number; tex: string; col: number; label: string }> = [
      { kind: 'forge', dx: -130, dy: 28, tex: 'cb-pad-forge', col: 0xff8a2b, label: this.kit.t('padForge') },
      { kind: 'anvil', dx: 0, dy: 64, tex: 'cb-pad-anvil', col: 0x38a3ff, label: this.kit.t('padAnvil') },
      { kind: 'fountain', dx: 130, dy: 28, tex: 'cb-pad-fountain', col: 0x2ee88a, label: this.kit.t('padFountain') },
    ];
    for (const d of padDefs) {
      const px = PLAZA_POS.x + d.dx;
      const py = PLAZA_POS.y + d.dy;
      const img = this.add.image(px, py, d.tex).setScale(0.5);
      const ring = this.add.graphics();
      const titleTxt = this.add
        .text(px, py - 52, d.label, {
          fontFamily: this.kit.theme.font,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#fff6cf',
          stroke: '#18102b',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      const costText = this.add
        .text(px, py + 48, '', {
          fontFamily: this.kit.theme.font,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#ffd95a',
          stroke: '#18102b',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      this.overworldLayer.add([img, ring, titleTxt, costText]);
      this.pads.push({ kind: d.kind, x: px, y: py, charge: 0, cooldown: 0, color: d.col, ring, costText });
    }
    this.refreshPadLabels();

    // Northern Demon Gate Portal
    const gateImg = this.add.image(GATE_POS.x, GATE_POS.y, 'cb-gate').setScale(0.62);
    this.tweens.add({ targets: gateImg, scale: 0.66, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.gateLabel = this.add
      .text(GATE_POS.x, GATE_POS.y - 68, '', {
        fontFamily: this.kit.theme.font,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ff6b81',
        stroke: '#18102b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.overworldLayer.add([gateImg, this.gateLabel]);

    // Framing perimeter & scenic foliage trees
    const treeTex = `cb-tree-${this.run.biome}`;
    const treeCoords: Array<[number, number]> = [
      [180, 220], [420, 180], [660, 220], [1340, 220], [1580, 180], [1820, 240],
      [160, 560], [260, 920], [1820, 560], [1760, 960], [520, 1180], [1480, 1180],
      [620, 520], [1380, 520], [720, 820], [1280, 820],
    ];
    for (const [tx, ty] of treeCoords) {
      this.overworldLayer.add(this.add.image(tx, ty, treeTex).setScale(0.54));
    }

    // Spawn Destructible Loot Crates & Time Crystals (+3s!)
    const crateCoords: Array<[number, number]> = [
      [820, 910], [1180, 910], [760, 680], [1240, 680], [640, 420], [1360, 420],
    ];
    for (const [cx, cy] of crateCoords) this.spawnProp('crate', cx, cy);

    const crystalCoords: Array<[number, number]> = [
      [500, 740], [1460, 460], [880, 380],
    ];
    for (const [cx, cy] of crystalCoords) this.spawnProp('crystal', cx, cy);

    // Spawn Reactive Monster Packs (Slimes right outside Village for instant 5-second dopamine hit!)
    const slimeSpawns: Array<[number, number]> = [
      [920, 840], [1000, 810], [1080, 840],
      [740, 940], [680, 880], [1260, 940], [1320, 880],
    ];
    for (const [x, y] of slimeSpawns) this.spawnEnemy('slime', x, y);

    const goblinSpawns: Array<[number, number]> = [
      [860, 620], [980, 590], [1120, 620], [1340, 690], [1420, 750], [600, 640],
    ];
    for (const [x, y] of goblinSpawns) this.spawnEnemy('goblin', x, y);

    const knightSpawns: Array<[number, number]> = [
      [860, 360], [1000, 340], [1140, 360], [1280, 420],
    ];
    for (const [x, y] of knightSpawns) this.spawnEnemy('knight', x, y);
    this.waveDueAt = waveBuildSpacing(this.run.tier);
    this.gateQuota = gateQuotaForLoop(this.run.loop, this.run.tier);
  }

  private spawnProp(kind: 'crate' | 'crystal', x: number, y: number): void {
    const shadow = this.add.ellipse(x, y + 18, 38, 12, 0x18102b, 0.35);
    const sprite = this.add.image(x, y, kind === 'crate' ? 'cb-crate' : 'cb-time-crystal').setScale(0.54);
    if (kind === 'crystal') {
      this.tweens.add({ targets: sprite, y: y - 7, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.overworldLayer.add([shadow, sprite]);
    this.props.push({ kind, x, y, hp: kind === 'crate' ? 1 : 2, alive: true, sprite, shadow });
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, pursues = false, elite = false, miniBoss?: MiniBossSpec): EnemyObj {
    const table = {
      slime: { xp: 10, gold: 8, scale: 0.52 },
      goblin: { xp: 16, gold: 13, scale: 0.54 },
      knight: { xp: 26, gold: 22, scale: 0.58 },
    }[kind];

    const baseHp = combatStatsForLoop(kind, this.run.loop, this.run.tier, this.run.step).maxHp;
    const maxHp = Math.round(baseHp * (miniBoss?.hpMult ?? (elite ? PEAK_ELITE_HP_MULT : 1)));
    const hpBarWidth = miniBoss ? 106 : 42;
    const hpY = miniBoss ? -56 : -34;
    const shadow = this.add.ellipse(0, 22, 42, 14, 0x18102b, 0.35);
    const sprite = this.add.image(0, 0, `cb-enemy-${kind}`).setScale(table.scale * (miniBoss ? 1.65 : 1));
    const hpBg = this.add.rectangle(0, hpY, hpBarWidth + 2, 9, 0x18102b);
    const hpFill = this.add.rectangle(-hpBarWidth / 2, hpY, hpBarWidth, 6, miniBoss?.color ?? 0xff2e4c).setOrigin(0, 0.5);
    const container = this.add.container(x, y, [shadow, sprite, hpBg, hpFill]).setDepth(15);
    if (miniBoss) {
      container.addAt(this.add.ellipse(0, -1, 92, 96).setStrokeStyle(4, miniBoss.color), 1);
      const name = this.add.text(0, -73, this.kit.t(`miniBoss.${miniBoss.kind}`), {
        fontFamily: this.kit.theme.font, fontSize: '17px', fontStyle: 'bold', color: '#fff3be', stroke: '#18102b', strokeThickness: 4,
      }).setOrigin(0.5);
      const crown = this.add.polygon(0, -43, [-13, 7, -16, -8, -6, -2, 0, -13, 6, -2, 16, -8, 13, 7], 0xffd95a)
        .setStrokeStyle(2, 0x18102b);
      container.add([name, crown]);
    } else if (elite) {
      const outline = this.add.ellipse(0, -1, 60, 66).setStrokeStyle(3, 0xff385c);
      container.addAt(outline, 1);
    }
    const telegraphLine = this.add.graphics().setDepth(12);

    const enemy: EnemyObj = {
      kind,
      miniBoss,
      ranged: kind === 'goblin' && (miniBoss !== undefined || ++this.goblinsSpawned % GOBLIN_THROW.every === 0),
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      xp: table.xp,
      gold: table.gold,
      alive: true,
      pursues,
      strikeGraceUntilMs: 0,
      hpBarWidth,
      stunTimer: 0,
      punishReady: false,
      lungeTimer: 0,
      aiTimer: 0.4 + Math.random() * 0.8,
      telegraphTimer: 0,
      lungeDirX: 0,
      lungeDirY: 1,
      strikeSpent: false,
      container,
      sprite,
      shadow,
      hpFill,
      telegraphLine,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private buildHeroRig(): void {
    this.heroX = PLAZA_POS.x;
    this.heroY = PLAZA_POS.y - 115;

    this.heroShadow = this.add.ellipse(0, 24, 46, 16, 0x18102b, 0.36);
    this.heroCape = this.add.image(0, 6, 'cb-hero-cape').setScale(0.55).setOrigin(0.5, 0.15);
    this.heroBody = this.add.image(0, 0, 'cb-hero-body').setScale(0.56);

    const weaponKey = `cb-weapon-${this.meta.equippedWeapon}`;
    this.weaponSprite = this.add.image(0, -24, weaponKey).setScale(0.54).setOrigin(0.5, 0.85);
    this.weaponPivot = this.add.container(12, 4, [this.weaponSprite]);

    this.guardRing = this.add.circle(0, 0, 38).setStrokeStyle(2, 0x92a9c5).setVisible(false);
    this.heroContainer = this.add
      .container(this.heroX, this.heroY, [this.heroShadow, this.heroCape, this.heroBody, this.weaponPivot, this.guardRing])
      .setDepth(25);
  }

  private buildHud(): void {
    const { width, height } = this.scale;
    const font = this.kit.theme.font;

    // Top-left Hero HP + XP + Level Cluster
    drawFantasyPanel(this, 198, 44, 368, 70, { depth: 100, scrollFactor: 0, border: 0xffd95a });
    this.lvText = this.add
      .text(28, 28, this.fmt('hudLevel', { n: 1 }), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#ffd95a', stroke: '#18102b', strokeThickness: 4 })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    this.add.rectangle(108, 28, 250, 20, 0x120a24).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.hpFill = this.add.rectangle(110, 28, 246, 16, 0xff3b5c).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);
    this.hpText = this.add
      .text(233, 28, '100 / 100', { fontFamily: font, fontSize: '15px', fontStyle: 'bold', color: '#ffffff', stroke: '#18102b', strokeThickness: 3 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // XP bar & Fever Gauge side by side
    this.add.rectangle(28, 56, 150, 12, 0x120a24).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.xpFill = this.add.rectangle(30, 56, 0, 8, 0xc084fc).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);

    this.add.rectangle(192, 56, 166, 12, 0x120a24).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.feverFill = this.add.rectangle(194, 56, 0, 8, 0xffd95a).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);
    this.feverLabel = this.add
      .text(275, 56, this.kit.t('feverLabel'), { fontFamily: font, fontSize: '12px', fontStyle: 'bold', color: '#fff6cf', stroke: '#18102b', strokeThickness: 3 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Top-center Countdown Clock Plaque
    drawFantasyPanel(this, width / 2, 42, 210, 68, { depth: 100, scrollFactor: 0, border: 0x42f5ff });
    this.timerText = this.add
      .text(width / 2, 39, '30.0', { fontFamily: font, fontSize: '40px', fontStyle: 'bold', color: '#fff6cf', stroke: '#18102b', strokeThickness: 6 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);
    this.timerSubText = this.add
      .text(width / 2, 92, '', { fontFamily: font, fontSize: '17px', fontStyle: 'bold', color: '#ffd95a', stroke: '#18102b', strokeThickness: 4 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(102);

    drawFantasyPanel(this, width / 2 - 185, 42, 142, 38, { depth: 100, scrollFactor: 0, border: 0xffd95a });
    this.add.text(width / 2 - 185, 42, this.kit.t(`tier.${this.run.tier}`), {
      fontFamily: font, fontSize: '18px', fontStyle: 'bold', color: '#fff6cf',
    }).setName('cb-hud-tier').setOrigin(0.5).setScrollFactor(0).setDepth(102);

    const muteX = width - (this.isMobile ? 142 : 122);
    const controlW = this.isMobile ? 76 : 52;
    const controlH = this.isMobile ? 72 : 50;
    const goldWidth = 166;
    const goldX = this.isMobile ? muteX - controlW / 2 - 14 - goldWidth / 2 : width - 256;
    drawFantasyPanel(this, goldX, 42, goldWidth, 54, { depth: 100, scrollFactor: 0, border: 0xffd95a });
    this.add.image(goldX - 58, 42, 'cb-coin').setScale(0.6).setScrollFactor(0).setDepth(102);
    this.goldText = this.add
      .text(goldX - 38, 42, this.fmt('hudGold', { n: 0 }), { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: '#ffd95a', stroke: '#18102b', strokeThickness: 4 })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    addFantasyButton(this, muteX, 42, '', {
      width: controlW,
      height: controlH,
      fill: 0x2b1e4a,
      shade: 0x1a1130,
      border: 0x42f5ff,
      depth: 101,
      scrollFactor: 0,
      onClick: () => {
        void this.kit.audio.toggleMute().then(() => {
          this.muteIcon.setTexture(this.kit.audio.muted ? 'cb-icon-sound-off' : 'cb-icon-sound-on');
        });
      },
    });
    this.muteIcon = this.add
      .image(muteX, 42, this.kit.audio.muted ? 'cb-icon-sound-off' : 'cb-icon-sound-on')
      .setScale(0.55)
      .setScrollFactor(0)
      .setDepth(102);

    addFantasyButton(this, width - 58, 42, '', {
      width: controlW,
      height: controlH,
      fill: 0x312e81,
      shade: 0x1e1b4b,
      border: 0xffd95a,
      iconKey: 'cb-icon-pause',
      iconScale: 0.52,
      depth: 101,
      scrollFactor: 0,
      onClick: () => {
        if (this.choosingBossPrep) return;
        if (this.pausedByUser) this.closePause();
        else this.openPause();
      },
    });

    this.breakOverlay = this.add.rectangle(0, 0, width, height, 0x277de8, 0.12)
      .setOrigin(0).setScrollFactor(0).setDepth(90).setVisible(false);
    this.dangerVignette = this.add.graphics().setScrollFactor(0).setDepth(91).setVisible(false);
    for (let i = 0; i < 10; i++) {
      const inset = i * 7;
      this.dangerVignette.lineStyle(7, 0xff1749, 1 - i / 10)
        .strokeRect(inset, inset, width - 2 * inset, height - 2 * inset);
    }
    this.chainPips = this.add.text(width / 2 + 155, 42, '', {
      fontFamily: font, fontSize: '21px', color: '#42f5ff', stroke: '#18102b', strokeThickness: 4,
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);

    const dashW = this.isMobile ? 168 : 148;
    if (this.isMobile) {
      addFantasyButton(this, width - 100, height - 68, '', {
        width: 168, height: 84, fill: 0x315479, shade: 0x1c304c, border: 0x92a9c5,
        fontSize: 24, depth: 102, scrollFactor: 0,
        onClick: (pointer) => {
          if (this.guardPointerId !== null || this.guard.guardHeld) return;
          this.guardDown();
          if (this.guard.guardHeld) this.guardPointerId = pointer.id;
        },
      }).setName('cb-guard-button');
    }
    this.dashStatusText = this.add.text(width - 100, height - (this.isMobile ? 68 : 39),
      this.kit.t(this.isMobile ? 'guard' : 'dashReadyHint'), {
        fontFamily: font, fontSize: this.isMobile ? '18px' : '16px', fontStyle: 'bold',
        color: '#bdefff', stroke: '#18102b', strokeThickness: 4,
      }).setName('cb-dash-status').setOrigin(0.5).setScrollFactor(0).setDepth(103);
    this.add.rectangle(width - 100, height - 20, dashW - 12, 8, 0x120a24).setScrollFactor(0).setDepth(101);
    this.dashBarFill = this.add
      .rectangle(width - 100 - (dashW - 12) / 2, height - 20, dashW - 12, 6, 0x42f5ff)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(102);

    this.skillSlots = MINI_BOSSES.map(({ skill }, i) => {
      const x = width - 220 + i * 45;
      const y = 105;
      this.add.rectangle(x, y, 39, 39, 0x16102c, 0.88).setStrokeStyle(1, 0x67578c)
        .setScrollFactor(0).setDepth(101);
      return this.add.image(x, y, `cb-skill-${skill}`).setDisplaySize(35, 35).setAlpha(0.22)
        .setName(`cb-skill-slot-${skill}`).setScrollFactor(0).setDepth(102);
    });
  }

  private showGuardHint(): void {
    try {
      const seen = Number(window.localStorage.getItem(GUARD_HINT_RUNS_KEY)) || 0;
      if (seen >= 3) return;
      window.localStorage.setItem(GUARD_HINT_RUNS_KEY, String(seen + 1));
    } catch {
      // The hint remains available when local storage is disabled.
    }
    try {
      const seen = Number(window.localStorage.getItem(COUNTER_HINT_RUNS_KEY)) || 0;
      this.counterHintAllowed = seen < 3;
      if (this.counterHintAllowed) window.localStorage.setItem(COUNTER_HINT_RUNS_KEY, String(seen + 1));
    } catch {
      this.counterHintAllowed = true;
    }
    const { width, height } = this.scale;
    const hint = this.add.text(width / 2, height - 96,
      this.kit.t(this.isMobile ? 'touchHint' : 'moveHint') + '\n' +
      this.kit.t(this.isMobile ? 'guardHintTouch' : 'guardHint') + '\n' +
      this.kit.t('contactHint') + '\n' + this.kit.t('relicHint'), {
        fontFamily: this.kit.theme.font, fontSize: '18px', align: 'center',
        color: '#fff6cf', backgroundColor: '#1a1033', padding: { x: 14, y: 10 },
        wordWrap: { width: width * 0.65 },
      }).setName('cb-guard-hint').setOrigin(0.5).setScrollFactor(0).setDepth(108);
    this.time.delayedCall(6500, () => hint.destroy());
  }

  private showDiegeticStartGuide(): void {
    const { width } = this.scale;
    const txt = this.add
      .text(0, 0, this.kit.t(this.isMobile ? 'startPromptTouch' : 'startPrompt'), {
        fontFamily: this.kit.theme.font,
        fontSize: '19px',
        fontStyle: 'bold',
        align: 'center',
        color: '#fff6cf',
        stroke: '#18102b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    const panelWidth = Math.max(440, txt.width + 36);
    const panelHeight = Math.max(62, txt.height + 16);
    const bg = drawFantasyPanel(this, 0, 0, panelWidth, panelHeight, { border: 0x42f5ff, alpha: 0.9 });
    this.guideBox = this.add.container(width / 2, 146, [bg, txt]).setScrollFactor(0).setDepth(108);
    this.tweens.add({ targets: this.guideBox, y: 152, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private dismissStartGuide(): void {
    if (!this.guideBox) return;
    const b = this.guideBox;
    this.guideBox = undefined;
    this.tweens.add({ targets: b, alpha: 0, duration: 220, onComplete: () => b.destroy() });
  }

  private get choosingBossPrep(): boolean {
    return this.run.phase === 'bossPrep';
  }

  update(_time: number, delta: number): void {
    if (!this.ready || this.runEnded || this.pausedByUser || this.choosingBossPrep) return;
    // Strict 60Hz/144Hz delta clamping (never exceeds 50ms)
    const dt = Math.min(delta / 1000, 0.05);
    if (dt <= 0) return;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }
    this.worldTime += dt;

    const vec = this.inputCtrl.vector();
    const moving = Math.hypot(vec.x, vec.y) > 0.1;
    if (moving || this.dashTimer > 0) {
      this.awaitingFirstInput = false;
      this.dismissStartGuide();
    }

    if (this.awaitingFirstInput) {
      // Until the player acts, only the idle pose and HUD run: no clock, enemies, auto attack or rewards.
      this.updateHeroMovement(dt, vec);
      this.updateGuardVisuals();
      this.syncMusic();
      this.updateHud();
      return;
    }

    this.activeSeconds += Math.min(dt, this.run.timeLeft);
    this.run.timeLeft = Math.max(0, this.run.timeLeft - dt);
    if (this.run.timeLeft <= 0) {
      this.finishRun('timeUp');
      return;
    }

    this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.idleSinceKill += dt;
    stepFever(this.run, dt, this.idleSinceKill);

    this.updateHeroMovement(dt, vec);
    this.tryAutoCleave();
    if (this.runEnded) return;

    if (this.run.phase === 'overworld') {
      this.updateOverworld(dt);
    } else if (this.run.phase === 'boss') {
      this.refreshBossDifficulty();
      this.timeShieldCooldown = Math.max(0, this.timeShieldCooldown - dt);
      this.timeShieldReady?.setVisible(this.timeShieldCooldown === 0);
      this.updateBossArena(dt * enemyTimeScale(this.breakExpiresMs, this.guardClockMs));
    }

    if (this.runEnded || this.choosingBossPrep) return;
    this.updateGuardVisuals();
    this.updateOrbs(dt);
    this.syncMusic();
    this.updateHud();
  }

  private updateHeroMovement(dt: number, vec: { x: number; y: number }): void {
    const stats = computeHeroStats(this.run, this.meta);
    let vx = vec.x;
    let vy = vec.y;
    if (this.dashTimer <= 0 && Math.hypot(vx, vy) > 0.1) {
      const len = Math.hypot(vx, vy);
      this.dashDir = { x: vx / len, y: vy / len };
      this.heroAimAngle = Math.atan2(vy, vx);
    }

    let speed = stats.moveSpeed;
    if (this.dashTimer > 0) {
      const dashStep = Math.min(dt, this.dashTimer);
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      vx = this.dashDir.x;
      vy = this.dashDir.y;
      speed = DASH_SPEED * dashStep / dt;
      this.dashGhostAcc += dt;
      if (this.dashGhostAcc >= 0.035) {
        this.dashGhostAcc = 0;
        const g = this.add.image(this.heroX, this.heroY, 'cb-hero-body').setScale(0.56)
          .setTint(this.dashTechnique === 'iai' ? 0xffd95a : 0x42f5ff).setAlpha(0.55).setDepth(23);
        if (this.run.phase === 'boss') g.setScrollFactor(0);
        this.tweens.add({ targets: g, alpha: 0, scale: 0.42, duration: 180, onComplete: () => g.destroy() });
      }
    } else {
      this.dashGhostAcc = 0;
      if (this.isGuarding && guardHoldActive(this.guard, this.guardClockMs)) speed *= GUARD_MOVE_MULT;
    }

    if (this.run.phase === 'boss') {
      this.heroX = Phaser.Math.Clamp(this.heroX + vx * speed * dt, 92, this.scale.width - 92);
      this.heroY = Phaser.Math.Clamp(this.heroY + vy * speed * dt, 182, this.scale.height - 76);
    } else {
      this.heroX = Phaser.Math.Clamp(this.heroX + vx * speed * dt, OVERWORLD_HERO_BOUNDS.left, OVERWORLD_HERO_BOUNDS.right);
      this.heroY = Phaser.Math.Clamp(this.heroY + vy * speed * dt, OVERWORLD_HERO_BOUNDS.top, OVERWORLD_HERO_BOUNDS.bottom);
    }

    this.heroContainer.setPosition(this.heroX, this.heroY);
    if (Math.abs(vx) > 0.05) this.heroBody.setFlipX(vx < 0);

    // Squash-and-stretch bouncy chibi walk & flowing cape sway!
    if (Math.hypot(vx, vy) > 0.1) {
      this.walkClock += dt * (this.run.feverTimer > 0 ? 18 : 13);
      const bob = Math.abs(Math.sin(this.walkClock));
      this.heroBody.setY(-bob * 5);
      this.heroBody.setScale(0.56 * (1 - bob * 0.06), 0.56 * (1 + bob * 0.07));
      this.heroCape.setRotation(Math.sin(this.walkClock * 1.2) * 0.16 - vx * 0.18);
    } else {
      this.heroBody.setY(Math.sin(this.worldTime * 4) * 1.5);
      this.heroBody.setScale(0.56, 0.56);
      this.heroCape.setRotation(Math.sin(this.worldTime * 3.5) * 0.06);
    }

    if (this.run.feverTimer > 0) this.heroBody.setTint(0xffdc9e);
    else this.heroBody.clearTint();
    this.heroBody.setAlpha(this.invulnTimer > 0 ? (Math.floor(this.worldTime * 22) % 2 === 0 ? 0.45 : 1) : 1);
  }

  private triggerDashCleave(technique: DashTechnique, early: boolean, passProjectile?: () => void): void {
    if (this.dashTimer > 0 || this.dashCooldownMs > 0 || this.isGuarding) return;
    if (early) this.showDefenseLabel('iaiTooEarly', '#ffab45', 22, 64);
    const isIai = technique === 'iai';
    const stats = computeHeroStats(this.run, this.meta);
    this.startButtonCooldown('hold', stats.dashCooldown);
    this.awaitingFirstInput = false;
    this.dismissStartGuide();
    const vec = this.inputCtrl.vector();
    const length = Math.hypot(vec.x, vec.y);
    if (length > 0.1) {
      this.dashDir = { x: vec.x / length, y: vec.y / length };
      this.heroAimAngle = Math.atan2(vec.y, vec.x);
    }
    this.dashTimer = DASH_SECONDS;
    this.dashTechnique = technique;
    this.kit.audio.sfx('rush');
    if (isIai) {
      passProjectile?.();
      this.iaiProtectedUntilMs = this.guardClockMs + IAI_INVULNERABILITY_MS;
      this.run.stats.iais++;
      this.showDefenseLabel('iaiLabel', '#ffd95a', 34, 60);
      const { color, flashMs, flashAlpha, particles, speed, lifespanMs } = IAI_CRITICAL_FX;
      this.subtleFlash(color, flashMs, flashAlpha);
      this.fx.burst(this.heroX, this.heroY, { color, count: particles, speed, lifespanMs });
      if (this.run.phase === 'boss') {
        this.lastReflectAt = this.activeSeconds;
        this.damageBoss(0, 'parried-strike', false);
        this.stunBossFromParry(false);
      }
    }
    const direction = this.heroAimAngle;
    const phase = this.run.phase;
    this.executeCleave(direction, true, false, isIai);
    if (this.run.skills.includes('thunder-iai')) {
      const { bolts, attackMultiplier } = SKILL_EFFECTS['thunder-iai'];
      const strikeDamage = Math.round(stats.atk * attackMultiplier);
      const origin = { x: this.heroX, y: this.heroY };
      const dashDir = { ...this.dashDir };
      for (let i = 1; i <= bolts; i++) {
        const distance = DASH_SPEED * DASH_SECONDS * i / bolts;
        this.time.delayedCall(i * 55, () => {
          if (this.runEnded || this.pausedByUser || this.run.phase !== phase || this.isGuarding) return;
          const minX = phase === 'boss' ? 92 : 70;
          const maxX = phase === 'boss' ? this.scale.width - 92 : WORLD_W - 70;
          const minY = phase === 'boss' ? 182 : 130;
          const maxY = phase === 'boss' ? this.scale.height - 76 : WORLD_H - 70;
          this.strikeLightning(
            Phaser.Math.Clamp(origin.x + dashDir.x * distance, minX, maxX),
            Phaser.Math.Clamp(origin.y + dashDir.y * distance, minY, maxY),
            strikeDamage,
          );
        });
      }
    }
  }

  private tryAutoCleave(): void {
    if (this.isGuarding || this.swingCooldown > 0 || this.dashTimer > 0) return;
    const stats = computeHeroStats(this.run, this.meta);
    const detectR = stats.cleaveRange * 1.18;
    const counter = counterWindowActive(this.counterWindowUntil, this.guardClockMs);
    let bestAngle: number | null = null;
    let bestDist = detectR;

    if (this.run.phase === 'overworld') {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Phaser.Math.Distance.Between(this.heroX, this.heroY, e.x, e.y);
        if (d < bestDist) {
          bestDist = d;
          bestAngle = Phaser.Math.Angle.Between(this.heroX, this.heroY, e.x, e.y);
        }
      }
      if (bestAngle === null) {
        for (const p of this.props) {
          if (!p.alive) continue;
          const d = Phaser.Math.Distance.Between(this.heroX, this.heroY, p.x, p.y);
          if (d < bestDist) {
            bestDist = d;
            bestAngle = Phaser.Math.Angle.Between(this.heroX, this.heroY, p.x, p.y);
          }
        }
      }
    } else if (this.run.phase === 'boss') {
      if (bestAngle === null && this.bossState && this.bossState.hp > 0 && this.bossAiState !== 'leapUp') {
        const d = Phaser.Math.Distance.Between(this.heroX, this.heroY, this.bossX, this.bossY);
        if (d <= this.swingRange(stats.cleaveRange, counter) + BOSS_TARGET_RADIUS) {
          bestAngle = Phaser.Math.Angle.Between(this.heroX, this.heroY, this.bossX, this.bossY);
        }
      }
    }

    if (bestAngle !== null) {
      this.swingCooldown = stats.swingInterval;
      if (counter) {
        this.counterWindowUntil = -Infinity;
        this.run.stats.counterConsumed++;
        this.counterComboUntil = this.guardClockMs + 450;
        this.executeCleave(bestAngle, false, true);
        for (let i = 1; i < 3; i++) this.time.delayedCall(i * 225, () => {
          if (!this.runEnded && !this.pausedByUser && !this.choosingBossPrep && !this.isGuarding
            && this.guardClockMs <= this.counterComboUntil) this.executeCleave(bestAngle!, false, true);
        });
      } else this.executeCleave(bestAngle, false);
    }
  }

  private get nextSwingWhirlwind(): boolean {
    return this.run.skills.includes('whirlwind') && (this.swingCount + 1) % 2 === 0;
  }

  private swingRange(base: number, counterSlash: boolean): number {
    const counterMult = counterSlash ? 1.25 : 1;
    const skillMult = this.nextSwingWhirlwind ? 1 + SKILL_EFFECTS.whirlwind.rangeBonus / 100 : 1;
    return base * counterMult * skillMult;
  }

  private executeCleave(aimAngle: number, isDash: boolean, counterSlash = false, isIai = false): void {
    if (this.isGuarding) return;
    const stats = computeHeroStats(this.run, this.meta);
    const isWhirlwind = this.nextSwingWhirlwind;
    const range = this.swingRange(isDash ? DASH_SLASH_RADIUS : stats.cleaveRange, counterSlash);
    this.swingCount += 1;
    const arcRad = isDash || isWhirlwind || counterSlash ? FULL_CIRCLE_RADIANS : Phaser.Math.DegToRad(stats.cleaveArcDeg);
    this.swingSide *= -1;
    const sweep = this.swingSide * (isDash ? Math.PI : Math.PI * 0.48);
    const startRot = aimAngle - sweep + Math.PI / 2;
    const endRot = aimAngle + sweep + Math.PI / 2;
    this.weaponPivot.setRotation(startRot);
    this.tweens.add({ targets: this.weaponPivot, rotation: endRot, duration: 115, ease: 'Cubic.easeOut' });
    this.drawSlashTrail(this.heroX, this.heroY, aimAngle, range, arcRad, isDash || isWhirlwind || counterSlash, isDash);

    const inArc = (tx: number, ty: number, pad: number, dashTargetRadius = 0): boolean => {
      if (isDash) return dashSlashHits(tx - this.heroX, ty - this.heroY, range, dashTargetRadius);
      const dist = Phaser.Math.Distance.Between(this.heroX, this.heroY, tx, ty);
      if (dist > range + pad) return false;
      if (arcRad >= Math.PI * 1.9) return true;
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(this.heroX, this.heroY, tx, ty) - aimAngle));
      return diff <= arcRad / 2 + 0.2;
    };

    const feverOn = this.run.feverTimer > 0;
    const isCrit = isDash || Math.random() < 0.16;
    const cleaveMult = (chronoBreakActive(this.breakExpiresMs, this.guardClockMs) ? 2 : 1) * (counterSlash ? 2.2 : 1);

    if (this.run.phase === 'overworld') {
      let hitAny = false;
      for (const e of this.enemies) {
        if (!e.alive || !inArc(e.x, e.y, 26)) continue;
        hitAny = true;
        const dmg = this.consumePunish(e, Math.max(1, Math.round(computeCleaveDamage(stats, { isDash, isIai, isCrit, feverActive: feverOn }) * cleaveMult)));
        e.hp -= dmg;

        // Knockback & white hit flash
        const ang = Phaser.Math.Angle.Between(this.heroX, this.heroY, e.x, e.y);
        if (!e.miniBoss && e.lungeTimer === 0 && e.telegraphTimer === 0) {
          e.vx = Math.cos(ang) * 210 * stats.weapon.knockbackMult;
          e.vy = Math.sin(ang) * 210 * stats.weapon.knockbackMult;
        }
        e.sprite.setTintFill(0xffffff);
        this.time.delayedCall(75, () => {
          if (e.sprite.active) e.sprite.clearTint();
        });
        this.popFloatingText(e.x, e.y - 36, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffd95a' : '#ffffff', isCrit ? 24 : 20, false);

        if (e.hp <= 0) {
          this.killEnemy(e, isDash);
        } else {
          this.updateEnemyHealth(e);
        }
      }

      for (const p of this.props) {
        if (!p.alive || !inArc(p.x, p.y, 24)) continue;
        hitAny = true;
        p.hp -= 1;
        p.sprite.setTintFill(0xffffff);
        this.time.delayedCall(65, () => {
          if (p.sprite.active) p.sprite.clearTint();
        });
        if (p.hp <= 0) this.breakProp(p);
      }

      if (hitAny) {
        this.kit.audio.sfx(isDash ? 'shieldBreak' : 'click');
        this.hitStopTimer = isCrit ? 0.038 : 0.024;
        this.fx.shake(isDash ? 0.2 : 0.1);
      }
    } else if (this.run.phase === 'boss' && this.bossState && this.bossState.hp > 0) {
      if ((isIai || this.bossAiState !== 'leapUp') && inArc(this.bossX, this.bossY, BOSS_TARGET_RADIUS, BOSS_TARGET_RADIUS)) {
        const staggered = this.bossState.staggerTimer > 0;
        const dmg = Math.max(
          1,
          Math.round(computeCleaveDamage(stats, { isDash, isIai, isCrit, feverActive: feverOn }) * cleaveMult),
        );
        this.damageBoss(dmg, isDash ? 'dash' : 'cleave', isCrit || staggered);
      }
    }
    if (counterSlash) {
      this.popFloatingText(this.scale.width / 2, 212, this.kit.t('counterLabel'), '#ffd95a', 32, true, 320);
      this.subtleFlash(0xffd95a, 120, 0.12);
      this.kit.audio.sfx('shieldBreak');
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.06);
    }
  }

  private drawSlashTrail(x: number, y: number, aimAngle: number, radius: number, arcRad: number, heavy: boolean, isDash: boolean): void {
    const g = this.add.graphics().setDepth(24);
    if (this.run.phase === 'boss') g.setScrollFactor(0);
    const start = aimAngle - arcRad / 2;
    const end = aimAngle + arcRad / 2;
    const outerCol = heavy || this.run.feverTimer > 0 ? 0xffd95a : 0x42f5ff;
    if (isDash) {
      g.fillStyle(outerCol, 0.16);
      g.fillCircle(x, y, radius);
    }

    g.lineStyle(heavy ? 22 : 15, outerCol, 0.42);
    g.beginPath();
    g.arc(x, y, radius * 0.86, start, end);
    g.strokePath();

    g.lineStyle(heavy ? 10 : 7, 0xffffff, 0.92);
    g.beginPath();
    g.arc(x, y, radius * 0.92, start + 0.08, end - 0.08);
    g.strokePath();

    this.tweens.add({ targets: g, alpha: 0, duration: 155, onComplete: () => g.destroy() });
  }

  private strikeLightning(x: number, y: number, dmg: number): void {
    const g = this.add.graphics().setDepth(35);
    const range = this.run.phase === 'boss' ? THUNDER_IAI_RANGE.boss : THUNDER_IAI_RANGE.overworld;
    if (this.run.phase === 'boss') g.setScrollFactor(0);
    g.lineStyle(6, 0x42f5ff, 0.95);
    g.lineBetween(x + 12, y - 160, x - 10, y - 80);
    g.lineBetween(x - 10, y - 80, x + 6, y);
    g.fillStyle(0xffd95a, 0.35);
    g.fillCircle(x, y, range);
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });

    if (this.run.phase === 'overworld') {
      for (const e of this.enemies) {
        if (!e.alive || !dashSlashHits(e.x - x, e.y - y, range)) continue;
        e.hp -= dmg;
        this.popFloatingText(e.x, e.y - 34, `${dmg}`, '#42f5ff', 20, false);
        if (e.hp <= 0) this.killEnemy(e, true);
        else this.updateEnemyHealth(e);
      }
    } else if (this.run.phase === 'boss' && this.bossState && this.bossAiState !== 'leapUp') {
      if (dashSlashHits(this.bossX - x, this.bossY - y, range, BOSS_TARGET_RADIUS)) {
        this.damageBoss(dmg, 'lightning', true);
      }
    }
  }

  private killEnemy(e: EnemyObj, isDash: boolean): void {
    if (!e.alive) return;
    e.alive = false;
    e.container.destroy();
    e.telegraphLine.destroy();
    recordEnemyDefeat(this.run);
    if (e.miniBoss) {
      addRunTime(this.run, MINI_BOSS_TIME_BONUS);
      this.dropRelic(e.miniBoss, e.x, e.y);
    }
    const seconds = TIERS[this.run.tier].killBonus + (e.miniBoss ? MINI_BOSS_TIME_BONUS : 0);
    this.popFloatingText(e.x, e.y - 64, this.fmt('timeGain', { n: seconds }), '#42f5ff', 26, false);
    this.idleSinceKill = 0;

    const stats = computeHeroStats(this.run, this.meta);
    if (addFever(this.run, isDash ? 18 : 12, stats.weapon)) {
      this.kit.audio.sfx('newBest');
      this.subtleFlash(0xffd95a, 180, 0.14);
      this.popFloatingText(this.heroX, this.heroY - 62, this.kit.t('feverActive'), '#ffd95a', 28, false);
    }

    // Burst cel-shaded sparks + magnetic Gold & XP orbs!
    this.fx.burst(e.x, e.y, { color: 0xffd95a, count: 10, speed: 240, lifespanMs: 320 });
    this.spawnOrb('gold', e.x, e.y, e.gold * (chronoBreakActive(this.breakExpiresMs, this.guardClockMs) ? 2 : 1));
    this.spawnOrb('xp', e.x, e.y, e.xp);
  }

  private updateEnemyHealth(enemy: EnemyObj): void {
    enemy.hpFill.width = Math.max(0, enemy.hpBarWidth * enemy.hp / enemy.maxHp);
  }

  private breakProp(p: PropObj): void {
    p.alive = false;
    p.sprite.setVisible(false);
    p.shadow.setVisible(false);
    this.kit.audio.sfx('pickup');
    this.fx.burst(p.x, p.y, { color: p.kind === 'crystal' ? 0x42f5ff : 0xffd95a, count: 14, speed: 260, lifespanMs: 360 });
    if (p.kind === 'crystal') {
      addRunTime(this.run, CRYSTAL_TIME_BONUS);
      this.popFloatingText(p.x, p.y - 26, this.fmt('timeGain', { n: CRYSTAL_TIME_BONUS }), '#42f5ff', 26, false);
    } else {
      this.spawnOrb('gold', p.x - 10, p.y, chronoBreakActive(this.breakExpiresMs, this.guardClockMs) ? 20 : 10);
      this.spawnOrb('gold', p.x + 10, p.y, 10);
      this.spawnOrb('xp', p.x, p.y - 8, 12);
    }
  }

  private spawnOrb(kind: 'gold' | 'xp', x: number, y: number, value: number): void {
    const ang = Math.random() * Math.PI * 2;
    const spd = 90 + Math.random() * 80;
    const sprite = this.add
      .image(x, y, kind === 'gold' ? 'cb-coin' : 'cb-xp-orb')
      .setScale(0.55)
      .setDepth(18);
    if (this.run.phase === 'boss') sprite.setScrollFactor(0);
    this.orbs.push({ kind, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, value, age: 0, sprite });
  }

  private updateOrbs(dt: number): void {
    const magnetR = this.run.feverTimer > 0 ? 240 : 145;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]!;
      o.age += dt;
      const dist = Phaser.Math.Distance.Between(o.x, o.y, this.heroX, this.heroY);
      const harvestMagnet = this.run.phase === 'overworld' && this.wavePhase === 'harvest'
        && this.cameras.main.worldView.contains(o.x, o.y);
      if (harvestMagnet || (o.age > 0.16 && dist < magnetR)) {
        const ang = Phaser.Math.Angle.Between(o.x, o.y, this.heroX, this.heroY);
        const pull = 480 + Math.max(0, magnetR - dist) * 2.2;
        o.vx = Math.cos(ang) * pull;
        o.vy = Math.sin(ang) * pull;
      } else {
        o.vx *= Math.pow(0.08, dt);
        o.vy *= Math.pow(0.08, dt);
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.sprite.setPosition(o.x, o.y);

      if (dist < 28) {
        o.sprite.destroy();
        this.orbs.splice(i, 1);
        this.kit.audio.sfx('pickup');
        if (o.kind === 'gold') {
          grantXpAndGold(this.run, this.meta, 0, o.value);
          this.refreshGoldAffordability();
        } else {
          const res = grantXpAndGold(this.run, this.meta, o.value, 0);
          if (res.levelsGained > 0) {
            this.kit.audio.sfx('medal');
            this.subtleFlash(0xffd95a, 150, 0.14);
            this.popFloatingText(
              this.heroX,
              this.heroY - 56,
              this.fmt('levelUp', { n: this.run.level }),
              '#ffd95a',
              28,
              this.run.phase === 'boss',
            );
            if (this.run.level - res.levelsGained <= HERO_LEVEL_SPEED_CAP / HERO_LEVEL_SPEED) {
              this.popFloatingText(this.scale.width / 2, 220, this.kit.t('speedUp'), '#42f5ff', 22, true);
            }
          }
        }
      }
    }
  }

  private createWaveMarker(color: number): Phaser.GameObjects.Graphics {
    const marker = this.add.graphics().setScrollFactor(0).setDepth(121).setVisible(false);
    marker.fillStyle(0x18102b, 0.92).fillCircle(0, 0, 27);
    marker.fillStyle(color, 1).fillTriangle(0, -23, -19, 17, 19, 17);
    return marker;
  }

  private updateWaves(dt: number): void {
    if (this.awaitingFirstInput) return;
    this.waveElapsed += dt;
    const phase = wavePhaseAt(this.waveElapsed);
    const cycleElapsed = this.waveElapsed % WAVE_CYCLE_SECONDS;
    if (phase !== this.wavePhase) {
      this.wavePhase = phase;
      this.waveMarker.setVisible(false);
      if (phase === 'peak') this.spawnPeakPack();
      if (phase === 'harvest') {
        this.peakMarkers.forEach((marker) => marker.setVisible(false));
        if (this.run.stats.kills >= this.gateQuota) {
          const gold = Math.round(this.run.gold * PEAK_BONUS_GOLD_MULT);
          this.run.gold += gold;
          addRunTime(this.run, PEAK_BONUS_SECONDS);
          this.refreshGoldAffordability();
          this.popFloatingText(this.scale.width / 2, 168, this.fmt('peakReward', { gold, seconds: PEAK_BONUS_SECONDS }),
            '#ffd95a', 22, true, 550);
        }
      }
      if (phase === 'build') this.waveDueAt = this.waveElapsed - cycleElapsed + waveBuildSpacing(this.run.tier);
    }
    if (phase === 'peak') {
      const markerTime = 1 - (cycleElapsed - WAVE_BUILD_SECONDS);
      this.peakMarkers.forEach((marker, i) => {
        const target = this.peakMarkerTargets[i];
        if (markerTime > 0 && target) this.showWaveMarker(target.x, target.y, markerTime, marker);
        else marker.setVisible(false);
      });
    }
    if (phase !== 'build') return;
    const untilWave = this.waveDueAt - this.waveElapsed;
    const buildEnd = this.waveElapsed - cycleElapsed + WAVE_BUILD_SECONDS;
    if (untilWave > WAVE_WARNING_TIME || this.waveDueAt >= buildEnd) return;

    const edge = this.waveIndex % 4; // North, east, south, west.
    const horizontal = edge === 0 || edge === 2;
    const view = this.cameras.main.worldView;
    // At a world boundary, the playable edge takes precedence over the offscreen margin.
    const primary = horizontal
      ? Phaser.Math.Clamp(edge === 0 ? view.top - WAVE_MARGIN : view.bottom + WAVE_MARGIN, ENEMY_BOUNDS.top, ENEMY_BOUNDS.bottom)
      : Phaser.Math.Clamp(edge === 1 ? view.right + WAVE_MARGIN : view.left - WAVE_MARGIN, ENEMY_BOUNDS.left, ENEMY_BOUNDS.right);
    const normalEnemies = this.enemies.length - Number(this.miniBoss?.alive === true);
    const baseCount = waveSpawnCount(this.waveIndex, normalEnemies, this.run.tier, this.run.step);
    const plazaDist = Phaser.Math.Distance.Between(this.heroX, this.heroY, PLAZA_POS.x, PLAZA_POS.y);
    const count = plazaDist <= TUNING.plazaSpawnRadius ? Math.ceil(baseCount * TUNING.plazaSpawnDensity) : baseCount;
    const gaps = Math.max(0, count - 1);
    const spacing = Math.min(60, 500 / Math.max(1, gaps));
    const halfSpan = gaps * spacing / 2;
    const lane = this.findWaveLane(primary, horizontal ? view.centerX : view.centerY, halfSpan, horizontal);
    if (untilWave > 0) {
      if (lane === undefined || count === 0) this.waveMarker.setVisible(false);
      else this.showWaveMarker(horizontal ? lane : primary, horizontal ? primary : lane, untilWave);
      return;
    }

    this.waveMarker.setVisible(false);
    if (lane !== undefined && count > 0) {
      const wave = waveEnemyKinds(this.waveIndex, count, this.run.tier, this.knightCarry);
      this.knightCarry = wave.knightCarry;
      wave.kinds.forEach((kind, i) => {
        const across = lane - halfSpan + i * spacing;
        this.spawnEnemy(kind, horizontal ? across : primary, horizontal ? primary : across, true);
      });
    }
    this.waveIndex += 1;
    this.waveDueAt += waveBuildSpacing(this.run.tier);
  }

  private spawnPeakPack(): void {
    const { slimes, elite } = peakPack(this.run.tier);
    const peakPoint = (dx: number, dy: number) => ({
      x: Phaser.Math.Clamp(this.heroX + dx, ENEMY_BOUNDS.left, ENEMY_BOUNDS.right),
      y: Phaser.Math.Clamp(this.heroY + dy, ENEMY_BOUNDS.top, ENEMY_BOUNDS.bottom),
    });
    for (let i = 0; i < slimes; i++) {
      const angle = (2 * Math.PI * i) / slimes;
      const point = peakPoint(Math.cos(angle) * PEAK_ENCIRCLE_RADIUS, Math.sin(angle) * PEAK_ENCIRCLE_RADIUS);
      this.spawnEnemy('slime', point.x, point.y, true);
    }
    this.peakMarkerTargets = [-1, 1].map((side) => {
      const target = peakPoint(side * 200, -215);
      this.spawnEnemy('knight', target.x, target.y, true, elite && side === 1);
      return target;
    });
    this.popFloatingText(this.scale.width / 2, 176, this.kit.t('wavePeak'), '#ff6b81', 35, true, 650);
  }

  private findWaveLane(primary: number, preferred: number, halfSpan: number, horizontal: boolean): number | undefined {
    const min = (horizontal ? ENEMY_BOUNDS.left : ENEMY_BOUNDS.top) + halfSpan;
    const max = (horizontal ? ENEMY_BOUNDS.right : ENEMY_BOUNDS.bottom) - halfSpan;
    const center = Phaser.Math.Clamp(preferred, min, max);
    // Shift the whole formation along the chosen edge when the village or gate blocks it.
    for (let offset = 0; offset <= max - min + WAVE_MARGIN; offset += WAVE_MARGIN) {
      for (let direction = offset === 0 ? 1 : -1; direction <= 1; direction += 2) {
        const lane = Phaser.Math.Clamp(center + direction * offset, min, max);
        if (waveLineClears(primary, lane, halfSpan, horizontal, GATE_POS, GATE_RADIUS + 80)) return lane;
      }
    }
    return undefined;
  }

  private showWaveMarker(spawnX: number, spawnY: number, untilWave: number, marker = this.waveMarker): void {
    const { width, height } = this.scale;
    const view = this.cameras.main.worldView;
    const centerX = width / 2;
    const centerY = height / 2;
    const dx = (spawnX - view.centerX) * width / view.width;
    const dy = (spawnY - view.centerY) * height / view.height;
    const verticalSpace = centerY - (dy < 0 ? WAVE_MARKER_TOP : WAVE_MARKER_INSET);
    const edgeScale = dx === 0 && dy === 0 ? 0 : Math.min((centerX - WAVE_MARKER_INSET) / Math.abs(dx), verticalSpace / Math.abs(dy));
    marker
      .setPosition(centerX + dx * edgeScale, centerY + dy * edgeScale)
      .setRotation(Math.atan2(dy, dx) + Math.PI / 2)
      .setVisible(true)
      .setAlpha(0.8 + 0.2 * Math.cos(untilWave * Math.PI * 4));
  }

  private updateMiniBoss(): void {
    const next = nextMiniBoss(this.gateQuota, this.run.stats.kills, this.miniBossesSpawned, this.miniBoss?.alive === true);
    if (next) {
      const view = this.cameras.main.worldView;
      const x = view.centerX < WORLD_W / 2 ? ENEMY_BOUNDS.right : ENEMY_BOUNDS.left;
      const y = Phaser.Math.Clamp(this.heroY - 180, ENEMY_BOUNDS.top, ENEMY_BOUNDS.bottom);
      this.miniBoss = this.spawnEnemy(next.kind, x, y, true, false, next);
      this.miniBossesSpawned++;
      this.miniBossMarker?.destroy();
      this.miniBossMarker = this.createWaveMarker(next.color);
      this.kit.audio.sfx('newBest');
      const name = this.kit.t(`miniBoss.${next.kind}`);
      this.popFloatingText(this.scale.width / 2, 158, this.fmt('miniBossArrival', { name }), '#ffd95a', 32, true, 1250);
    }
    if (this.miniBoss?.alive && this.miniBossMarker) {
      this.updateRelicArrow(this.miniBoss.x, this.miniBoss.y, this.miniBossMarker);
    } else {
      this.miniBossMarker?.setVisible(false);
    }
  }

  private updateRelicArrow(x: number, y: number, marker: Phaser.GameObjects.Graphics): void {
    if (this.cameras.main.worldView.contains(x, y)) marker.setVisible(false);
    else this.showWaveMarker(x, y, this.worldTime, marker);
  }

  private dropRelic(spec: MiniBossSpec, x: number, y: number): void {
    const bounds = OVERWORLD_HERO_BOUNDS;
    x = Phaser.Math.Clamp(x, bounds.left, bounds.right);
    y = Phaser.Math.Clamp(y, bounds.top, bounds.bottom);
    const dx = x - GATE_POS.x;
    const dy = y - GATE_POS.y;
    const distance = Math.hypot(dx, dy);
    if (distance < RELIC_GATE_CLEARANCE) {
      const projectedY = distance === 0 ? RELIC_GATE_CLEARANCE : dy / distance * RELIC_GATE_CLEARANCE;
      y = Phaser.Math.Clamp(GATE_POS.y + projectedY, bounds.top, bounds.bottom);
      // Near the north boundary, account for the clipped Y by moving farther sideways.
      const offsetX = Math.ceil(Math.sqrt(Math.max(0, RELIC_GATE_CLEARANCE ** 2 - (y - GATE_POS.y) ** 2)));
      x = GATE_POS.x + (dx < 0 ? -offsetX : offsetX);
    }

    const pillar = this.add.graphics();
    pillar.fillStyle(spec.color, 0.16).fillRect(-12, -144, 24, 153);
    pillar.fillStyle(spec.color, 0.42).fillRect(-4, -144, 8, 153);
    pillar.lineStyle(2, spec.color, 0.85).strokeEllipse(0, 8, 50, 25);
    const icon = this.add.image(0, -13, `cb-skill-${spec.skill}`).setDisplaySize(49, 49);
    const art = this.add.container(x, y, [pillar, icon]).setDepth(17);
    this.tweens.add({ targets: icon, y: -24, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.relics.push({ spec, x, y, art, marker: this.createWaveMarker(spec.color) });
  }

  private updateRelics(): void {
    for (let i = this.relics.length - 1; i >= 0; i--) {
      const relic = this.relics[i]!;
      if (Phaser.Math.Distance.Between(this.heroX, this.heroY, relic.x, relic.y) > RELIC_PICKUP_RADIUS) {
        this.updateRelicArrow(relic.x, relic.y, relic.marker);
        continue;
      }
      this.relics.splice(i, 1);
      relic.art.destroy();
      relic.marker.destroy();
      if (grantSkill(this.run, relic.spec.skill)) this.celebrateRelic(relic.spec);
    }
  }

  private celebrateRelic({ skill, color }: MiniBossSpec): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, RELIC_HIT_STOP);
    this.subtleFlash(color, 220, 0.18);
    this.fx.burst(this.heroX, this.heroY, { color, count: 24, speed: 270, lifespanMs: 450 });
    this.kit.audio.sfx('newBest');
    this.repelEnemies(this.heroX, this.heroY, RELIC_PUSH_RADIUS, RELIC_PUSH_SPEED, RELIC_PUSH_STUN);
    this.relicCard?.destroy();
    const fontFamily = this.kit.theme.font;
    const cardY = Math.max(this.scale.height * RELIC_CARD_Y_RATIO, RELIC_CARD_MIN_TOP + RELIC_CARD_HEIGHT / 2);
    const card = this.add.container(this.scale.width / 2, cardY)
      .setScrollFactor(0).setDepth(135).setName('cb-relic-ceremony');
    const panel = drawFantasyPanel(this, 0, 0, 660, RELIC_CARD_HEIGHT, { border: color });
    const icon = this.add.image(-268, 0, `cb-skill-${skill}`).setDisplaySize(64, 64);
    const name = this.add.text(-207, -36, this.kit.t(`skill.${skill}.name`), {
      fontFamily, fontSize: '28px', fontStyle: 'bold', color: '#fff3be',
    });
    const effect = this.add.text(-207, 2, this.fmt(`skill.${skill}.effect`, SKILL_EFFECTS[skill]), {
      fontFamily, fontSize: '17px', color: '#e2e8f0', wordWrap: { width: 504 },
    });
    card.add([panel, icon, name, effect]);
    card.setScrollFactor(0, 0, true);
    this.relicCard = card;
    this.time.delayedCall(RELIC_CARD_MS, () => {
      if (this.relicCard !== card) return;
      card.destroy();
      this.relicCard = undefined;
    });
  }

  private updateOverworld(dt: number): void {
    // Remove defeats after cleave iteration so one swing can still hit the whole pack.
    let liveCount = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i]!;
      if (enemy.alive) this.enemies[liveCount++] = enemy;
    }
    this.enemies.length = liveCount;
    this.updateMiniBoss();
    this.updateRelics();
    this.updateWaves(dt);

    // 1. Walk-on Village Glow-Pads (0.35s radial charge ring, ZERO modals!)
    for (const pad of this.pads) {
      pad.cooldown = Math.max(0, pad.cooldown - dt);
      const onPad = Phaser.Math.Distance.Between(this.heroX, this.heroY, pad.x, pad.y) <= 56;
      const canUse =
        pad.cooldown <= 0 &&
        (pad.kind === 'fountain'
          ? this.run.hp < this.run.maxHp
          : (() => {
              const tier = pad.kind === 'forge' ? this.run.weaponTier : this.run.armorTier;
              const cost = padUpgradeCost(pad.kind, tier, this.run.tier);
              return cost !== null && this.run.gold >= cost;
            })());

      if (onPad && canUse) {
        pad.charge = Math.min(1, pad.charge + dt / 0.35);
        if (pad.charge >= 1) {
          pad.charge = 0;
          if (pad.kind === 'fountain') {
            const recovery = fountainRecovery(this.run);
            this.onPadPurchase(pad.x, pad.y);
            this.run.hp += recovery.healed;
            pad.cooldown = recovery.cooldown;
            this.kit.audio.sfx('shield');
            this.fx.burst(pad.x, pad.y, { color: 0x2ee88a, count: 16, speed: 240, lifespanMs: 380 });
            const label = recovery.fullHeal ? this.kit.t('fullHp') : this.fmt('fountainHeal', { n: recovery.healed });
            this.popFloatingText(pad.x, pad.y - 44, label, '#2ee88a', 24, false);
          } else {
            pad.cooldown = 0.45;
            const res = applyPadUpgrade(this.run, this.meta, pad.kind);
            if (res.ok) {
              this.onPadPurchase(pad.x, pad.y);
              this.kit.audio.sfx('medal');
              this.fx.burst(pad.x, pad.y, { color: pad.color, count: 18, speed: 260, lifespanMs: 380 });
              this.popFloatingText(pad.x, pad.y - 44, this.fmt(pad.kind === 'forge' ? 'forgeGain' : 'anvilGain', { n: res.gain }), '#ffd95a', 24, false);
              this.refreshPadLabels();
            }
          }
        }
      } else {
        pad.charge = Math.max(0, pad.charge - dt * 3);
      }

      pad.ring.clear();
      if (pad.charge > 0.01) {
        pad.ring.lineStyle(6, pad.color, 0.95);
        pad.ring.beginPath();
        pad.ring.arc(pad.x, pad.y, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pad.charge);
        pad.ring.strokePath();
      }
    }

    // 3. The Demon Gate opens after enough defeats.
    if (Phaser.Math.Distance.Between(this.heroX, this.heroY, GATE_POS.x, GATE_POS.y) < GATE_RADIUS) {
      if (this.run.stats.kills >= this.gateQuota) {
        this.openBossPrep();
        return;
      }
      const angle = Phaser.Math.Angle.Between(GATE_POS.x, GATE_POS.y, this.heroX, this.heroY);
      const pushRadius = GATE_RADIUS + 16;
      this.heroX = GATE_POS.x + Math.cos(angle) * pushRadius;
      this.heroY = Phaser.Math.Clamp(GATE_POS.y + Math.sin(angle) * pushRadius, 130, WORLD_H - 70);
      this.heroContainer.setPosition(this.heroX, this.heroY);
      this.dashTimer = 0;
      if (this.worldTime >= this.nextGateNoticeAt) {
        this.nextGateNoticeAt = this.worldTime + (GATE_NOTICE_HOLD_MS + FLOAT_TEXT_FADE_MS) / 1000;
        this.popFloatingText(
          GATE_POS.x, GATE_POS.y + 72, this.kit.t('gateSealed'), '#ffd95a', 24, false, GATE_NOTICE_HOLD_MS,
        ).setDepth(130);
      }
    }

    // Enemy movement and timers slow independently of player actions and the wave rhythm.
    dt *= enemyTimeScale(this.breakExpiresMs, this.guardClockMs);
    this.updateMinionProjectiles(dt);
    if (this.runEnded) return;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const attack = MINION_ATTACKS[e.kind];
      const dist = Phaser.Math.Distance.Between(e.x, e.y, this.heroX, this.heroY);
      const ang = Phaser.Math.Angle.Between(e.x, e.y, this.heroX, this.heroY);
      let moveTime = dt;

      e.telegraphLine.clear();
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.telegraphTimer = 0;
        e.lungeTimer = 0;
        e.vx *= Math.pow(0.02, dt);
        e.vy *= Math.pow(0.02, dt);
      } else if (e.lungeTimer > 0) {
        moveTime = Math.min(dt, e.lungeTimer);
      } else if (e.telegraphTimer > 0) {
        moveTime = Math.max(0, dt - e.telegraphTimer);
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.telegraphTimer > 0) {
          this.drawMinionWindup(e);
        } else if (e.ranged) {
          e.aiTimer = GOBLIN_THROW.recovery;
          this.throwMinionProjectile(e);
        } else {
          e.lungeTimer = attack.duration;
          e.strikeSpent = false;
          e.aiTimer = attack.recovery;
          e.vx = e.lungeDirX * attack.speed;
          e.vy = e.lungeDirY * attack.speed;
        }
      } else {
        e.aiTimer = Math.max(0, e.aiTimer - dt);
        const startRange = e.ranged ? GOBLIN_THROW.startRange : attack.startRange;
        if (e.aiTimer === 0 && dist <= startRange && (!e.ranged || this.canBeginThrow())) {
          e.telegraphTimer = this.minionWindup(e);
          e.throwPassedHero = false;
          e.lungeDirX = Math.cos(ang);
          e.lungeDirY = Math.sin(ang);
          e.vx = 0;
          e.vy = 0;
          this.drawMinionWindup(e);
        } else {
          const flank = e.kind === 'goblin' ? ang + Math.sin(this.worldTime * 3 + e.hp) * 0.45 : ang;
          const speed = ENEMY_MOVE_SPEED[e.kind];
          const direction = dist < MINION_STRIKE_RADIUS ? 0 : 1;
          e.vx = Phaser.Math.Linear(e.vx, Math.cos(flank) * speed * direction, 0.18);
          e.vy = Phaser.Math.Linear(e.vy, Math.sin(flank) * speed * direction, 0.18);
        }
      }

      e.x = Phaser.Math.Clamp(e.x + e.vx * moveTime, ENEMY_BOUNDS.left, ENEMY_BOUNDS.right);
      e.y = Phaser.Math.Clamp(e.y + e.vy * moveTime, ENEMY_BOUNDS.top, ENEMY_BOUNDS.bottom);
      e.container.setPosition(e.x, e.y);

      const strikeDistance = Phaser.Math.Distance.Between(e.x, e.y, this.heroX, this.heroY);
      if (strikeDistance <= CONTACT_RADIUS) {
        const { atk } = combatStatsForLoop(e.kind, this.run.loop, this.run.tier, this.run.step, this.activeSeconds);
        if (minionStrikeConnects(e, strikeDistance)) {
          e.strikeSpent = true;
          this.resolveIncomingHit({ kind: 'minion', enemy: e }, atk);
          if (this.runEnded) return;
        }
        const contact = minionContactDamage({
          distance: strikeDistance, atk, iaiActive: this.iaiActive, invulnTimer: this.invulnTimer,
          contactInvulnerable: this.guardClockMs < this.contactProtectedUntilMs,
          stunTimer: e.stunTimer, lungeTimer: e.lungeTimer, strikeSpent: e.strikeSpent,
          strikeGrace: this.guardClockMs < e.strikeGraceUntilMs,
        });
        if (contact > 0) {
          this.damageHero(contact, 'contact');
          if (this.runEnded) return;
        }
      }
      e.lungeTimer = Math.max(0, e.lungeTimer - moveTime);
    }
  }

  private minionWindup(enemy: EnemyObj): number {
    if (enemy.ranged) return GOBLIN_THROW.windup;
    return enemy.kind === 'knight' ? knightTelegraphSeconds(this.run.tier) : MINION_ATTACKS[enemy.kind].windup;
  }

  private drawMinionWindup(enemy: EnemyObj): void {
    const { x, y, lungeDirX, lungeDirY, telegraphLine: warning } = enemy;
    const attack = MINION_ATTACKS[enemy.kind];
    const color = enemy.ranged ? GOBLIN_THROW.color : attack.color;
    const radius = enemy.ranged ? GOBLIN_THROW.hitRadius : MINION_STRIKE_RADIUS;
    const reach = enemy.ranged ? GOBLIN_THROW.speed * GOBLIN_THROW.lifetime : attack.speed * attack.duration;
    const endX = x + lungeDirX * reach;
    const endY = y + lungeDirY * reach;
    const progress = 1 - enemy.telegraphTimer / this.minionWindup(enemy);
    warning.lineStyle(radius * 2, color, 0.18);
    warning.lineBetween(x, y, endX, endY);
    warning.lineStyle(3, color, 0.88);
    warning.strokeCircle(x, y, 25 + progress * 7);
    warning.strokeCircle(endX, endY, radius);
    warning.lineStyle(5, color, 0.95);
    warning.lineBetween(x, y, x + lungeDirX * reach * progress, y + lungeDirY * reach * progress);
  }

  private throwMinionProjectile(thrower: EnemyObj): void {
    if (this.minionProjectiles.length >= GOBLIN_THROW.maxLive) return;
    const { x, y, lungeDirX, lungeDirY } = thrower;
    const { atk } = combatStatsForLoop(thrower.kind, this.run.loop, this.run.tier, this.run.step, this.activeSeconds);
    const sprite = this.add.image(x, y, 'cb-fireball').setScale(0.38).setDepth(26);
    this.minionProjectiles.push({
      thrower, x, y, vx: lungeDirX * GOBLIN_THROW.speed, vy: lungeDirY * GOBLIN_THROW.speed,
      lifetime: GOBLIN_THROW.lifetime, parried: false, passedHero: thrower.throwPassedHero, dmg: atk, sprite,
    });
  }

  private canBeginThrow(): boolean {
    const windingUp = this.enemies.filter((enemy) =>
      enemy.alive && enemy.ranged && enemy.stunTimer <= 0 && enemy.telegraphTimer > 0).length;
    return this.minionProjectiles.length + windingUp < GOBLIN_THROW.maxLive;
  }

  private updateMinionProjectiles(dt: number): void {
    for (let i = this.minionProjectiles.length - 1; i >= 0; i--) {
      const shot = this.minionProjectiles[i]!;
      const { x, y, vx, vy } = shot;
      const step = Math.min(dt, shot.lifetime);
      const crosses = (tx: number, ty: number) => strikeTimingMs(tx - x, ty - y, vx, vy, GOBLIN_THROW.hitRadius, 0, step);
      shot.x += vx * step;
      shot.y += vy * step;
      shot.lifetime -= step;
      shot.sprite.setPosition(shot.x, shot.y).setRotation(shot.sprite.rotation + dt * 8);

      let spent = false;
      if (shot.parried) {
        let target: EnemyObj | undefined;
        let soonest = Infinity;
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const impact = crosses(enemy.x, enemy.y);
          if (impact !== null && impact < soonest) {
            soonest = impact;
            target = enemy;
          }
        }
        if (target) {
          target.hp -= shot.dmg;
          this.popFloatingText(target.x, target.y - 34, String(shot.dmg), '#42f5ff', 20, false);
          if (target.hp <= 0) this.killEnemy(target, false);
          else this.updateEnemyHealth(target);
          spent = true;
        }
      } else if (!shot.passedHero && crosses(this.heroX, this.heroY) !== null) {
        const result = this.resolveIncomingHit({ kind: 'thrown', projectile: shot }, shot.dmg);
        spent = result === 'block' || result === 'hit';
        shot.passedHero = result === 'iai' || result === 'ignore';
      }
      if (spent || shot.lifetime <= 0 || shot.x < 0 || shot.y < 0 || shot.x > WORLD_W || shot.y > WORLD_H) {
        shot.sprite.destroy();
        this.minionProjectiles.splice(i, 1);
      }
      if (this.runEnded) return;
    }
  }

  private deflectMinionProjectile(shot: MinionProjectile): void {
    const angle = shot.thrower.alive
      ? Phaser.Math.Angle.Between(shot.x, shot.y, shot.thrower.x, shot.thrower.y)
      : Math.atan2(-shot.vy, -shot.vx);
    shot.parried = true;
    shot.vx = Math.cos(angle) * GOBLIN_THROW.reflectedSpeed;
    shot.vy = Math.sin(angle) * GOBLIN_THROW.reflectedSpeed;
    shot.lifetime = GOBLIN_THROW.lifetime;
    shot.sprite.setTexture('cb-fireball-parried').setScale(0.46);
  }

  private refreshGoldAffordability(): void {
    if (shouldShowForgeHint(this.run, this.forgeHintShown)) {
      this.forgeHintShown = true;
      this.popFloatingText(this.scale.width / 2, 185, this.kit.t('forgeReady'), '#ffd95a', 28, true, 700);
    }
    this.refreshPadLabels();
  }

  private refreshPadLabels(): void {
    for (const pad of this.pads) {
      if (pad.kind === 'fountain') {
        pad.costText.setText(this.kit.t('padFree')).setColor('#2ee88a');
      } else {
        const tier = pad.kind === 'forge' ? this.run.weaponTier : this.run.armorTier;
        const cost = padUpgradeCost(pad.kind, tier, this.run.tier);
        if (cost === null) {
          pad.costText.setText(this.kit.t('padMax')).setColor('#42f5ff');
        } else {
          pad.costText.setText(this.fmt('hudGold', { n: cost })).setColor(this.run.gold >= cost ? '#ffd95a' : '#94a3b8');
        }
      }
    }
  }

  private openBossPrep(): void {
    this.run.phase = 'bossPrep';
    const cards = BOSS_PREP_OPTIONS.map(({ id, icon, values }) => ({
      icon,
      name: this.kit.t(`bossPrep.${id}.name`),
      description: this.fmt(`bossPrep.${id}.desc`, values),
      pick: () => this.applyBossPrep(id),
    }));
    this.showBossPrep('bossPrepTitle', this.isMobile ? 'bossPrepSubTouch' : 'bossPrepSub', cards);
  }

  private applyBossPrep(id: BossPrep): void {
    if (this.run.phase !== 'bossPrep') return;
    this.clearBossPrepOverlay();
    this.run.bossPrep = id;
    this.enterBossArena();
  }

  private showBossPrep(title: string, subtitle: string, cards: BossPrepCard[]): void {
    this.cancelGuard();
    const { width, height } = this.scale;
    const font = this.kit.theme.font;
    this.bossPrepOverlay.push(this.add.rectangle(width / 2, height / 2, width, height, 0x0b0618, 0.72).setScrollFactor(0).setDepth(200));
    this.bossPrepOverlay.push(
      this.add
        .text(width / 2, 130, this.kit.t(title), {
          fontFamily: font,
          fontSize: '34px',
          fontStyle: 'bold',
          color: '#ffd95a',
          stroke: '#18102b',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(202),
    );
    this.bossPrepOverlay.push(
      this.add
        .text(width / 2, 174, this.kit.t(subtitle), {
          fontFamily: font,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#cbd5e1',
          stroke: '#18102b',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(202),
    );

    const cardW = 280;
    const cardH = 330;
    const gap = 34;
    const startX = width / 2 - (cards.length - 1) * (cardW + gap) / 2;

    cards.forEach((card, idx) => {
      const cx = startX + idx * (cardW + gap);
      const cy = height / 2 + 40;
      const panel = drawFantasyPanel(this, cx, cy, cardW, cardH, { border: 0x42f5ff, depth: 202, scrollFactor: 0 });
      const icon = this.add.image(cx, cy - 82, `cb-skill-${card.icon}`).setScale(0.75).setScrollFactor(0).setDepth(203);
      if (!this.isMobile) {
        const keyBadge = this.add
          .text(cx, cy - 140, `[ ${idx + 1} ]`, { fontFamily: font, fontSize: '16px', fontStyle: 'bold', color: '#42f5ff' })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(203);
        this.bossPrepOverlay.push(keyBadge);
      }
      const nameTxt = this.add
        .text(cx, cy + 4, card.name, {
          fontFamily: font,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#fff6cf',
          stroke: '#18102b',
          strokeThickness: 4,
          align: 'center',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(203);
      const descTxt = this.add
        .text(cx, cy + 65, card.description, {
        fontFamily: font,
          fontSize: '17px',
          color: '#e2e8f0',
          align: 'center',
          wordWrap: { width: cardW - 36 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(203);

      const zone = this.add
        .zone(cx, cy, cardW, cardH)
        .setScrollFactor(0)
        .setDepth(205)
        .setInteractive({ useHandCursor: true });
      zone.setData('pick', card.pick);
      zone.on('pointerdown', () => {
        if (zone.active) card.pick();
      });

      this.bossPrepOverlay.push(panel, icon, nameTxt, descTxt, zone);
    });
  }

  private pickBossPrepIndex(idx: number): void {
    const zones = this.bossPrepOverlay.filter((o) => o instanceof Phaser.GameObjects.Zone && o.getData('pick'));
    const target = zones[idx];
    if (target) (target.getData('pick') as () => void)();
  }

  private clearBossPrepOverlay(): void {
    for (const o of this.bossPrepOverlay) o.destroy();
    this.bossPrepOverlay = [];
  }

  // ============================================================================
  // ALIVE MULTI-PHASE TOP-DOWN BOSS SANCTUM (100% Unified Controls + Fireball Parry!)
  // ============================================================================

  private enterBossArena(): void {
    this.run.phase = 'boss';
    this.waveMarker.setVisible(false);
    this.peakMarkers.forEach((marker) => marker.setVisible(false));
    this.miniBossMarker?.setVisible(false);
    for (const relic of this.relics) {
      relic.art.setVisible(false);
      relic.marker.setVisible(false);
    }
    const clock = bossClockOnEntry(this.run.timeLeft);
    this.run.timeLeft = clock.total;
    this.awaitingFirstInput = false;
    this.dismissStartGuide();
    this.bossState = createBossState(this.run.loop, this.run.tier, this.run.step);
    this.lastReflectAt = this.activeSeconds;
    this.refreshBossDifficulty();
    this.bossAiState = 'stalk';
    this.bossAiTimer = 1.1;

    // Clean overworld objects & stop camera scroll
    this.overworldLayer.setVisible(false);
    for (const e of this.enemies) {
      e.container.setVisible(false);
      e.telegraphLine.destroy();
    }
    this.enemies = [];
    for (const shot of this.minionProjectiles) shot.sprite.destroy();
    this.minionProjectiles = [];
    for (const o of this.orbs) o.sprite.destroy();
    this.orbs = [];

    this.cameras.main.stopFollow();
    this.cameras.main.setScroll(0, 0);
    this.subtleFlash(0xff2e4c, 220, 0.16);
    this.fx.shake(0.3);
    this.kit.audio.sfx('rush');

    const { width, height } = this.scale;
    this.bossLayer = this.add.container(0, 0).setDepth(5).setScrollFactor(0);

    // Ornate Circular/Octagonal Demon Sanctum Floor (clears top Boss HP plaque!)
    const g = this.add.graphics();
    g.fillStyle(0x120922, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(0x21143a, 1);
    g.fillRoundedRect(64, 148, width - 128, height - 196, 48);
    g.lineStyle(6, 0xff2e4c, 0.75);
    g.strokeRoundedRect(64, 148, width - 128, height - 196, 48);
    g.lineStyle(2, 0xffd95a, 0.25);
    g.strokeCircle(width / 2, height / 2 + 44, 200);
    g.strokeCircle(width / 2, height / 2 + 44, 114);
    this.bossLayer.add(g);

    this.bossTelegraphGfx = this.add.graphics().setDepth(14).setScrollFactor(0);

    // Hero spawns bottom-center in screen coordinates
    this.heroX = width / 2;
    this.heroY = height - 140;
    this.heroContainer.setScrollFactor(0).setPosition(this.heroX, this.heroY);
    if (this.run.bossPrep === 'timeShield') {
      this.timeShieldReady = this.add.rectangle(0, -52, 12, 12, 0x42f5ff)
        .setAngle(45).setStrokeStyle(2, 0xffffff);
      this.heroContainer.add(this.timeShieldReady);
    }

    // Articulated HD Cel-Shaded Boss
    this.bossX = width / 2;
    this.bossY = 260;
    this.bossShadow = this.add.ellipse(0, 56, 110, 34, 0x18102b, 0.45);
    this.bossSprite = this.add.image(0, 0, `cb-boss-${this.run.biome}`).setScale(0.62);
    this.bossArmorRing = this.add.graphics();
    this.bossArmorRing.fillStyle(0x66caff, 0.10).fillCircle(0, 0, 58);
    this.bossArmorRing.lineStyle(4, 0x8edaff, 0.92).strokeCircle(0, 0, 58);
    this.bossArmorRing.lineStyle(2, 0xd6f5ff, 0.60).strokeCircle(0, 0, 64);
    this.bossStaggerStars = [];
    for (let i = 0; i < 3; i++) {
      const s = this.add.image(0, -68, 'cb-icon-star').setScale(0.6).setVisible(false);
      this.bossStaggerStars.push(s);
    }
    this.bossContainer = this.add
      .container(this.bossX, this.bossY, [this.bossShadow, this.bossSprite, this.bossArmorRing, ...this.bossStaggerStars])
      .setScrollFactor(0)
      .setDepth(22);

    // Ornate Top Boss HP + Stagger Gauge
    const barW = 500;
    const bx = width / 2;
    const by = 114;
    const panel = drawFantasyPanel(this, bx, by, barW + 34, 48, { border: 0xff2e4c, scrollFactor: 0, depth: 105 });
    this.bossHpFill = this.add.rectangle(bx - barW / 2, by - 5, barW, 18, 0xff2e4c).setOrigin(0, 0.5).setScrollFactor(0).setDepth(106);
    this.bossStaggerFill = this.add.rectangle(bx - barW / 2, by + 11, 0, 7, 0xffd95a).setOrigin(0, 0.5).setScrollFactor(0).setDepth(106);
    this.bossHpLabel = this.add
      .text(bx, by - 5, `${this.kit.t(`boss.${this.run.biome}`)}  ${this.bossState.hp} / ${this.bossState.maxHp}`, {
        fontFamily: this.kit.theme.font,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#18102b',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(107);
    this.bossHpBarGroup = this.add.container(0, 0, [panel, this.bossHpFill, this.bossStaggerFill, this.bossHpLabel]).setDepth(105);

    const entryText = [
      this.fmt('bossEntryClock', { base: clock.base, left: Math.round(clock.left), total: Math.min(BOSS_CLOCK_MAX, clock.base + Math.round(clock.left)) }),
      this.kit.t('bossArmorHint'),
      ...(TIERS[this.run.tier].parryRequired ? [this.kit.t('bossParryRequired')] : []),
    ].join('\n');
    const entryNotice = this.add
      .text(bx, by + 52, entryText, {
        align: 'center',
        fontFamily: this.kit.theme.font,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff6cf',
        backgroundColor: '#18102b',
        padding: { x: 12, y: 4 },
      })
      .setName('cb-boss-entry')
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(108);
    this.tweens.add({ targets: entryNotice, alpha: 0, delay: 2800, duration: 350, onComplete: () => entryNotice.destroy() });
    this.updateHud();
  }

  private refreshBossDifficulty(): void {
    const sinceReflect = this.activeSeconds - this.lastReflectAt;
    const hpRatio = this.run.hp / this.run.maxHp;
    this.ddaDebug = { ...bossDifficulty({ sinceReflect, timeLeft: this.run.timeLeft, hpRatio }, this.run.tier, this.run.step), hpRatio, sinceReflect };
  }

  private updateBossArena(dt: number): void {
    const boss = this.bossState;
    if (!boss || boss.hp <= 0 || !this.bossContainer || !this.bossSprite) return;

    this.bossTelegraphGfx?.clear();

    const cooldownFreeSeconds = Math.max(0, (this.guardClockMs - this.dashReadyAtMs) / 1000);
    const decaySeconds = Math.min(dt, cooldownFreeSeconds * enemyTimeScale(this.breakExpiresMs, this.guardClockMs));
    Object.assign(boss, stepBossParryStun(boss, dt, decaySeconds));
    this.fanElapsed = stepFanTimer(this.fanElapsed, dt, boss.staggerTimer > 0 || boss.parryStunTimer > 0);
    // 1. Staggered collapse state (2x damage window + orbiting gold stars!)
    if (boss.parryStunTimer > 0) {
      this.bossAiState = 'parryStunned';
      this.groundStunnedBoss();
      this.bossSprite.setTint(0xffd95a);
      this.bossSprite.setScale(0.58, 0.58);
    } else if (this.bossAiState === 'parryStunned') {
      this.bossSprite.clearTint().setScale(0.62, 0.62);
      this.bossAiState = 'stalk';
      this.bossAiTimer = 0.5;
    }
    if (boss.parryStunTimer > 0) {
      // Parry stun holds boss AI and fan timers.
    } else if (boss.staggerTimer > 0) {
      this.bossAiState = 'staggered';
      this.groundStunnedBoss();
      boss.staggerTimer = Math.max(0, boss.staggerTimer - dt);
      this.bossSprite.setScale(0.64, 0.54);
      this.bossStaggerStars.forEach((s, i) => {
        const a = this.worldTime * 4.5 + (i * Math.PI * 2) / 3;
        s.setVisible(true).setPosition(Math.cos(a) * 44, -56 + Math.sin(a) * 12);
      });
      if (boss.staggerTimer === 0) {
        this.bossSprite.setScale(0.62, 0.62);
        this.bossArmorRing?.setVisible(true);
        this.bossStaggerStars.forEach((s) => s.setVisible(false));
        this.bossAiState = 'stalk';
        this.bossAiTimer = 0.8;
      }
    } else {
      const enragedMult = boss.enraged ? 1.28 : 1;
      this.bossAiTimer = stepBossAiTimer(this.bossAiTimer, dt, boss.enraged, this.ddaDebug.cooldownMult);

      if (this.bossAiState === 'stalk') {
        const ang = Phaser.Math.Angle.Between(this.bossX, this.bossY, this.heroX, this.heroY);
        const dist = Phaser.Math.Distance.Between(this.bossX, this.bossY, this.heroX, this.heroY);
        if (dist > 220) {
          this.bossX += Math.cos(ang) * 125 * enragedMult * dt;
          this.bossY += Math.sin(ang) * 125 * enragedMult * dt;
        }
        this.bossSprite.setY(Math.sin(this.worldTime * 5) * 6);
        const fanDue = fanChargeIsDue(this.fanElapsed);
        if (fanDue || this.bossAiTimer <= 0) {
          const leapSeconds = 0.72 * this.ddaDebug.cooldownMult / enragedMult;
          // Only tiers that need a reflect to break armour promise a fan every FAN_INTERVAL.
          const leapTooLate = TIERS[this.run.tier].parryRequired && !leapFitsBeforeFan(this.fanElapsed, leapSeconds);
          if (fanDue || leapTooLate || Math.random() < 0.55) {
            this.startBossFan();
          } else {
            this.bossAiState = 'leapUp';
            this.bossAiTimer = 0.72;
            this.bossSlamTarget = { x: this.heroX, y: this.heroY };
          }
        }
      } else if (this.bossAiState === 'chargeFan') {
        this.bossSprite.setScale(0.66 + Math.sin(this.worldTime * 35) * 0.04);
        this.bossTelegraphGfx?.lineStyle(4, 0xffa54c, 0.88);
        this.bossTelegraphGfx?.strokeCircle(this.bossX, this.bossY, 56 + 10 * Math.sin(this.worldTime * 22));
        if (this.bossAiTimer <= 0) {
          this.releaseBossFan(boss.enraged);
        }
      } else if (this.bossAiState === 'leapUp') {
        // Boss leaps off-ground & projects an expanding crimson ground-slam ring!
        const pct = Phaser.Math.Clamp(1 - this.bossAiTimer / 0.72, 0, 1);
        this.bossSprite.setY(-Math.sin(pct * Math.PI) * 180);
        this.bossX = Phaser.Math.Linear(this.bossX, this.bossSlamTarget.x, dt * 4.5);
        this.bossY = Phaser.Math.Linear(this.bossY, this.bossSlamTarget.y, dt * 4.5);
        const r = BOSS_SLAM_RADIUS;
        this.bossTelegraphGfx?.fillStyle(0xff2e4c, 0.22);
        this.bossTelegraphGfx?.fillCircle(this.bossSlamTarget.x, this.bossSlamTarget.y, r * pct);
        this.bossTelegraphGfx?.lineStyle(4, 0xff2e4c, 0.9);
        this.bossTelegraphGfx?.strokeCircle(this.bossSlamTarget.x, this.bossSlamTarget.y, r);

        if (this.bossAiTimer <= 0) {
          this.bossSprite.setY(0);
          this.bossX = this.bossSlamTarget.x;
          this.bossY = this.bossSlamTarget.y;
          this.fx.shake(0.35);
          this.kit.audio.sfx('shieldBreak');
          this.fx.burst(this.bossX, this.bossY, { color: 0xff2e4c, count: 18, speed: 300, lifespanMs: 360 });
          this.bossAiState = 'stalk';
          this.bossAiTimer = 1.2;
          if (Phaser.Math.Distance.Between(this.heroX, this.heroY, this.bossX, this.bossY) <= BOSS_SLAM_RADIUS) {
            this.resolveIncomingHit({ kind: 'slam' }, Math.round(boss.atk * 1.2 * this.ddaDebug.meleeDamageMult));
          }
        }
      }
    }

    this.bossX = Phaser.Math.Clamp(this.bossX, 116, this.scale.width - 116);
    this.bossY = Phaser.Math.Clamp(this.bossY, 198, this.scale.height - 96);
    this.bossContainer.setPosition(this.bossX, this.bossY);
    this.bossArmorRing?.setY(this.bossSprite.y);

    // 2. Update Boss Fireballs & Parried Chrono Comets!
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const fb = this.bossProjectiles[i]!;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.sprite.setPosition(fb.x, fb.y).setRotation(fb.sprite.rotation + dt * 8);

      if (fb.x < 30 || fb.x > this.scale.width - 30 || fb.y < 80 || fb.y > this.scale.height - 30) {
        fb.sprite.destroy();
        this.bossProjectiles.splice(i, 1);
        continue;
      }

      if (fb.parried) {
        if (boss.hp > 0 && Phaser.Math.Distance.Between(fb.x, fb.y, this.bossX, this.bossY) < 76) {
          fb.sprite.destroy();
          this.bossProjectiles.splice(i, 1);
          addRunTime(this.run, PARRY_TIME_BONUS);
          this.refreshBossDifficulty();
          this.popFloatingText(fb.x, fb.y - 26, this.fmt('timeGain', { n: PARRY_TIME_BONUS }), '#42f5ff', 26, true);
          this.damageBoss(fb.dmg, 'reflected-fireball', true);
        }
      } else if (!fb.passedHero && Phaser.Math.Distance.Between(fb.x, fb.y, this.heroX, this.heroY) <= HERO_FIREBALL_CONTACT) {
        const result = this.resolveIncomingHit({ kind: 'fireball', projectile: fb }, fb.dmg);
        if (result === 'iai') fb.passedHero = true;
        if (result === 'block' || result === 'hit') {
          fb.sprite.destroy();
          this.bossProjectiles.splice(i, 1);
        }
      }
    }

    // Sync Boss HP & Stagger bar
    const barW = 500;
    if (this.bossHpFill) this.bossHpFill.width = Math.max(0, barW * (boss.hp / boss.maxHp));
    if (this.bossStaggerFill) {
      const ratio = boss.staggerTimer > 0 ? boss.staggerTimer / 3.0 : boss.stagger / 100;
      this.bossStaggerFill.width = Math.max(0, barW * ratio);
    }
    this.bossHpLabel?.setText(`${this.kit.t(`boss.${this.run.biome}`)}  ${boss.hp} / ${boss.maxHp}`);
  }

  private startBossFan(): void {
    this.bossAiState = 'chargeFan';
    this.bossAiTimer = FAN_CHARGE_TIME;
    this.fanCenterPassedHero = false;
    this.bossSprite?.setY(0);
  }

  private groundStunnedBoss(): void {
    if (!this.bossState || !this.bossSprite) return;
    const altitude = bossStunAltitude(this.bossState, this.bossSprite.y);
    this.bossSprite.setY(altitude);
    this.bossArmorRing?.setY(altitude);
    this.bossTelegraphGfx?.clear();
  }

  private releaseBossFan(enraged: boolean): void {
    this.fanElapsed = 0;
    this.bossSprite?.setScale(0.62).setY(0);
    this.fireBossFan(enraged ? 5 : 3);
    this.bossAiState = 'stalk';
    this.bossAiTimer = 1.45;
  }

  private fireBossFan(count: number): void {
    const boss = this.bossState;
    if (!boss) return;
    const baseAng = Phaser.Math.Angle.Between(this.bossX, this.bossY, this.heroX, this.heroY);
    const spread = Phaser.Math.DegToRad(count > 3 ? 64 : 42);
    const spd = this.bossFireballSpeed(boss);
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const a = baseAng + frac * spread;
      const sprite = this.add.image(this.bossX, this.bossY, 'cb-fireball').setScale(0.6).setScrollFactor(0).setDepth(26);
      this.bossProjectiles.push({
        x: this.bossX,
        y: this.bossY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        parried: false,
        passedHero: this.fanCenterPassedHero && frac === 0,
        dmg: boss.atk,
        sprite,
      });
    }
    this.kit.audio.sfx('rush');
  }

  private bossFireballSpeed(boss: BossState): number {
    return (boss.enraged ? 380 : 320) * this.ddaDebug.fireballSpeedMult;
  }

  private parryProjectile(fb: CombatProjectile): void {
    fb.parried = true;
    this.lastReflectAt = this.activeSeconds;
    const stats = computeHeroStats(this.run, this.meta);
    const ang = Phaser.Math.Angle.Between(fb.x, fb.y, this.bossX, this.bossY);
    fb.vx = Math.cos(ang) * 660;
    fb.vy = Math.sin(ang) * 660;
    fb.dmg = reflectedFireballDamage(Math.round(stats.atk * 2.4), counterWindowActive(this.counterWindowUntil, this.guardClockMs));
    fb.sprite.setTexture('cb-fireball-parried').setScale(0.72);
    this.refreshBossDifficulty();
    addFever(this.run, 25, stats.weapon);
  }

  private damageBoss(dmg: number, hit: BossHitSource, isBig: boolean): void {
    const boss = this.bossState;
    if (!boss || boss.hp <= 0) return;
    const res = applyBossDamage(boss, dmg, hit, this.run.skills.includes('parry-mastery'), this.run.tier);
    Object.assign(boss, res.boss);
    if (res.armorBlocked && this.activeSeconds >= this.armorHintAt) {
      this.armorHintAt = this.activeSeconds + 1.5;
      this.popFloatingText(this.bossX, this.bossY - 70, this.kit.t('armorSealed'), '#ffd95a', 24, true, 600);
    }
    if (res.damage === 0 && !res.newlyStaggered) return;
    this.run.stats = recordBossHit(this.run.stats, boss, res.newlyStaggered);

    if (res.damage > 0) {
      this.bossSprite?.setTintFill(0xffffff);
      this.time.delayedCall(75, () => {
        if (this.bossSprite?.active) this.bossSprite.clearTint();
      });
      this.hitStopTimer = isBig ? 0.045 : 0.025;
      this.fx.shake(isBig ? 0.25 : 0.12);
      this.kit.audio.sfx(isBig ? 'shieldBreak' : 'click');
      this.popFloatingText(this.bossX + (Math.random() - 0.5) * 40, this.bossY - 56, isBig ? `${res.damage}!` : `${res.damage}`, isBig ? '#ffd95a' : '#ffffff', isBig ? 30 : 22, true);
    }

    if (res.newlyStaggered) {
      this.bossAiState = 'staggered';
      this.groundStunnedBoss();
      this.bossArmorRing?.setVisible(false);
      this.kit.audio.sfx('newBest');
      this.subtleFlash(0xffd95a, 200, 0.16);
      this.popFloatingText(this.scale.width / 2, 184, this.kit.t('staggered'), '#ffd95a', 30, true);
    } else if (res.newlyEnraged) {
      this.subtleFlash(0xff2e4c, 220, 0.16);
      this.popFloatingText(this.scale.width / 2, 184, this.kit.t('enraged'), '#ff2e4c', 30, true);
    }

    if (res.defeated) {
      this.subtleFlash(0xffd95a, 280, 0.18);
      this.fx.burst(this.bossX, this.bossY, { color: 0xffd95a, count: 36, speed: 380, lifespanMs: 650 });
      this.kit.audio.sfx('newBest');
      this.bossContainer?.setVisible(false);
      this.finishRun('victory');
    }
  }

  private get guardClockMs(): number {
    return this.worldTime * 1000;
  }

  private get guardWindowMs(): number {
    return parryWindowMs(this.run.tier, this.run.skills.includes('parry-mastery'),
      this.run.phase === 'boss' ? this.run.bossPrep : null);
  }

  private get dashCooldownMs(): number {
    return Math.max(0, this.dashReadyAtMs - this.guardClockMs);
  }

  private startButtonCooldown(type: 'tap' | 'hold', holdSeconds?: number): void {
    this.cooldownType = type;
    const duration = type === 'tap' ? TAP_COOLDOWN_SECONDS : holdSeconds ?? computeHeroStats(this.run, this.meta).dashCooldown;
    this.dashRechargeMs = duration * 1000;
    this.dashReadyAtMs = this.guardClockMs + this.dashRechargeMs;
  }

  private get iaiActive(): boolean {
    return this.guardClockMs < this.iaiProtectedUntilMs;
  }

  private get isGuarding(): boolean {
    return this.guard.guardHeld && this.dashCooldownMs === 0 && this.dashTimer <= 0 && !this.choosingBossPrep;
  }

  get parryDebug() {
    if (!this.ready) return undefined;
    const { parries, perfectParries, iais, blocks, parryableHitsTaken } = this.run.stats;
    return {
      windowMs: this.guardWindowMs,
      tapMs: GUARD_HOLD_MS,
      iaiWindowMs: IAI_WINDOW_MS,
      lastPressMs: this.guard.lastPressMs,
      guardHeld: this.isGuarding,
      iaiActive: this.iaiActive,
      dashCooldownMs: this.dashCooldownMs,
      cooldownType: this.dashCooldownMs > 0 ? this.cooldownType : null,
      bossStunMeter: this.bossState?.parryStunMeter ?? 0,
      miniBoss: this.miniBoss ? {
        kind: this.miniBoss.kind, x: this.miniBoss.x, y: this.miniBoss.y,
        alive: this.run.phase === 'overworld' && this.miniBoss.alive,
      } : null,
      relics: this.run.phase === 'overworld' ? this.relics.map(({ x, y, spec }) => ({ x, y, skill: spec.skill })) : [],
      skills: [...this.run.skills],
      contactDamage: this.run.stats.contactDamage,
      chain: liveParryChain(this.chain, this.lastParryMs, this.guardClockMs),
      counts: { parry: parries, perfectGuard: perfectParries, iai: iais, block: blocks, hit: parryableHitsTaken, tooLate: this.tooLateCount },
    };
  }

  guardDown(): void {
    if (!this.ready || this.runEnded || this.pausedByUser || this.run.phase === 'bossPrep' || this.guard.guardHeld) return;
    if (this.dashCooldownMs > 0) {
      if (!this.choosingBossPrep) this.showDefenseLabel('dashRefused', '#ffab45', 24, 62);
      return;
    }
    this.guard = pressGuard(this.guard, this.guardClockMs);
    this.awaitingFirstInput = false;
    this.dismissStartGuide();
    if (this.guardClockMs - this.lastHitMs <= PARRY_LATE_MS) {
      this.lastHitMs = -Infinity;
      this.tooLateCount++;
      this.showDefenseLabel('guardTooLate', '#ffab45', 26, 62);
    }
    this.updateGuardVisuals();
  }

  guardUp(): void {
    if (!this.ready || this.runEnded || this.pausedByUser || !this.guard.guardHeld) return;
    if (this.choosingBossPrep || this.dashCooldownMs > 0 || this.dashTimer > 0) {
      this.cancelGuard();
      return;
    }
    const held = this.guard;
    const nowMs = this.guardClockMs;
    const forecast = guardHoldActive(held, nowMs) && held.iaiArmed ? this.predictNextImpact() : null;
    const leadMs = forecast?.leadMs ?? null;
    const technique = releaseTechnique(held, leadMs, nowMs);
    this.guard = releaseGuard(held, technique === 'tap');
    this.perfectGuardThisHold = false;
    if (technique === 'tap') {
      this.startButtonCooldown('tap');
    } else if (technique) {
      const early = leadMs !== null && leadMs > IAI_WINDOW_MS && leadMs <= IAI_EARLY_HINT_MS;
      this.triggerDashCleave(technique, early, forecast?.passProjectile);
    }
    this.updateGuardVisuals();
  }

  private cancelGuard(): void {
    const openedPerfectWindow = Number.isFinite(this.guard.lastWindowOpenMs);
    if (this.guard.guardHeld && this.dashCooldownMs === 0 && (openedPerfectWindow || this.perfectGuardThisHold)) {
      const earnedHold = this.perfectGuardThisHold && guardHoldActive(this.guard, this.guardClockMs);
      this.startButtonCooldown(earnedHold ? 'hold' : 'tap');
    }
    this.perfectGuardThisHold = false;
    this.guardPointerId = null;
    if (this.guard.guardHeld) this.guard = releaseGuard(this.guard);
    this.guardRing?.setVisible(false);
  }

  private updateGuardVisuals(): void {
    const guarding = this.isGuarding;
    const open = guarding && classifyIncomingHit({ impactMs: this.guardClockMs, lastWindowOpenMs: this.guard.lastWindowOpenMs,
      windowMs: this.guardWindowMs, guardHeld: guarding }) === 'parry';
    const iaiReady = guarding && this.guard.iaiArmed && guardHoldActive(this.guard, this.guardClockMs)
      && releaseTechnique(this.guard, this.predictNextImpactMs(), this.guardClockMs) === 'iai';
    this.guardRing.setVisible(guarding)
      .setStrokeStyle(open || iaiReady ? 4 : 2, iaiReady ? 0xffd95a : open ? 0x42f5ff : 0x92a9c5);
    const breaking = chronoBreakActive(this.breakExpiresMs, this.guardClockMs);
    this.breakOverlay.setVisible(breaking);
    const target = chronoBreakChainTarget(this.run.tier);
    const chain = breaking ? target : liveParryChain(this.chain, this.lastParryMs, this.guardClockMs);
    this.chainPips.setText('◆'.repeat(chain) + '◇'.repeat(target - chain));
  }

  predictNextImpactMs(): number | null {
    return this.predictNextImpact()?.leadMs ?? null;
  }

  private predictNextImpact(): ImpactForecast | null {
    if (!this.ready || this.runEnded || this.pausedByUser || this.choosingBossPrep) return null;
    const speed = enemyTimeScale(this.breakExpiresMs, this.guardClockMs);
    const invulnerableMs = Math.max(this.invulnTimer * 1000, this.iaiProtectedUntilMs - this.guardClockMs);
    let soonest: ImpactForecast | null = null;
    const consider = (enemyLeadMs: number, passProjectile?: () => void) => {
      const leadMs = enemyLeadMs / speed;
      if (leadMs >= invulnerableMs && leadMs < (soonest?.leadMs ?? Infinity)) {
        soonest = { leadMs, passProjectile };
      }
    };
    const check = (x: number, y: number, vx: number, vy: number, radius: number, windup: number, active: number, passProjectile?: () => void) => {
      const time = strikeTimingMs(this.heroX - x, this.heroY - y, vx, vy, radius, windup, active);
      if (time !== null) consider(time, passProjectile);
    };
    const checkProjectile = (shot: CombatProjectile, radius: number, lifetime: number) => {
      if (shot.parried || shot.passedHero) return;
      check(shot.x, shot.y, shot.vx, shot.vy, radius, 0, lifetime, () => { shot.passedHero = true; });
    };
    if (this.run.phase === 'boss') {
      for (const projectile of this.bossProjectiles) {
        checkProjectile(projectile, HERO_FIREBALL_CONTACT, Infinity);
      }
      const boss = this.bossState;
      if (boss && (this.bossAiState === 'leapUp' || this.bossAiState === 'chargeFan')) {
        const timer = Math.max(0, this.bossAiTimer) * this.ddaDebug.cooldownMult / (boss.enraged ? 1.28 : 1);
        if (this.bossAiState === 'chargeFan' && !this.fanCenterPassedHero) {
          const distance = Phaser.Math.Distance.Between(this.heroX, this.heroY, this.bossX, this.bossY);
          const travel = Math.max(0, distance - HERO_FIREBALL_CONTACT) / this.bossFireballSpeed(boss);
          consider((timer + travel) * 1000, () => { this.fanCenterPassedHero = true; });
        } else if (this.bossAiState === 'leapUp'
          && Phaser.Math.Distance.Between(this.heroX, this.heroY, this.bossSlamTarget.x, this.bossSlamTarget.y) <= BOSS_SLAM_RADIUS) {
          consider(timer * 1000);
        }
      }
    } else {
      for (const shot of this.minionProjectiles) {
        checkProjectile(shot, GOBLIN_THROW.hitRadius, shot.lifetime);
      }
      for (const enemy of this.enemies) {
        if (!enemy.alive || enemy.stunTimer > 0) continue;
        if (enemy.ranged && enemy.telegraphTimer > 0 && !enemy.throwPassedHero) {
          check(enemy.x, enemy.y, enemy.lungeDirX * GOBLIN_THROW.speed, enemy.lungeDirY * GOBLIN_THROW.speed,
            GOBLIN_THROW.hitRadius, enemy.telegraphTimer, GOBLIN_THROW.lifetime, () => { enemy.throwPassedHero = true; });
        } else if (!enemy.ranged && enemy.telegraphTimer > 0) {
          const attack = MINION_ATTACKS[enemy.kind];
          check(enemy.x, enemy.y, enemy.lungeDirX * attack.speed, enemy.lungeDirY * attack.speed,
            MINION_STRIKE_RADIUS, enemy.telegraphTimer, attack.duration);
        } else if (enemy.lungeTimer > 0 && !enemy.strikeSpent) {
          check(enemy.x, enemy.y, enemy.vx, enemy.vy, MINION_STRIKE_RADIUS, 0, enemy.lungeTimer);
        }
      }
    }
    return soonest;
  }

  private consumePunish(enemy: EnemyObj, damage: number): number {
    if (!enemy.punishReady) return damage;
    enemy.punishReady = false;
    return damage * PARRY_PUNISH_MULT;
  }

  private resolveIncomingHit(source: IncomingSource, rawDmg: number): 'parry' | 'block' | 'hit' | 'ignore' | 'iai' {
    if (this.runEnded) return 'ignore';
    if (this.iaiActive) return 'iai';
    if (this.invulnTimer > 0) return 'ignore';
    const timing = {
      impactMs: this.guardClockMs, lastWindowOpenMs: this.guard.lastWindowOpenMs,
      windowMs: this.guardWindowMs, guardHeld: this.isGuarding && guardHoldActive(this.guard, this.guardClockMs),
    };
    const result = classifyIncomingHit(timing);
    const attacker = source.kind === 'minion' ? source.enemy : source.kind === 'thrown' ? source.projectile.thrower : undefined;
    if (attacker) attacker.strikeGraceUntilMs = this.guardClockMs + CONTACT_STRIKE_GRACE_MS;
    if (result !== 'parry') {
      this.chain = 0;
      if (result === 'block') {
        this.run.stats.blocks++;
        const earlyByMs = blockEarlyByMs(timing, this.guard.lastPressMs);
        const early = earlyByMs !== undefined;
        this.showDefenseLabel('guardBlock', '#9eb8d3', 22, early ? 106 : 74, early ? 'guardTooEarly' : undefined);
      }
      this.damageHero(guardDamage(rawDmg, result), result);
      return result;
    }

    this.run.stats.parries++;
    this.run.stats.perfectParries++;
    this.perfectGuardThisHold = this.guard.guardHeld;
    this.guard.lastWindowOpenMs = -Infinity;
    this.swingCooldown = 0;
    this.counterWindowUntil = counterWindowUntil(this.guardClockMs, true);
    this.run.stats.counterWindows++;
    if (!this.firstParryHintShown && this.counterHintAllowed) {
      this.firstParryHintShown = true;
      this.popFloatingText(this.scale.width / 2, 250, this.kit.t('counterHint'), '#ffd95a', 22, true, 1000);
    }
    if (!this.firstPerfectHintShown && this.counterHintAllowed) {
      this.firstPerfectHintShown = true;
      this.popFloatingText(this.scale.width / 2, 280, this.kit.t('bossStunHint'), '#ffd95a', 22, true, 1000);
    }
    this.chain = liveParryChain(this.chain, this.lastParryMs, this.guardClockMs) + 1;
    this.lastParryMs = this.guardClockMs;
    if (this.chain >= chronoBreakChainTarget(this.run.tier)) {
      this.chain = 0;
      this.breakExpiresMs = chronoBreakEnd(this.guardClockMs);
      this.run.stats.chronoBreaks++;
      this.popFloatingText(this.scale.width / 2, 177, this.kit.t('chronoBreak'), '#69caff', 38, true, 750);
    }

    if (source.kind === 'fireball') this.parryProjectile(source.projectile);
    else if (source.kind === 'thrown') {
      this.deflectMinionProjectile(source.projectile);
      const thrower = source.projectile.thrower;
      if (thrower.alive && thrower.miniBoss) this.stunParriedMinion(thrower);
    } else if ('enemy' in source) {
      const enemy = source.enemy;
      this.stunParriedMinion(enemy);
      if (enemy.kind === 'knight') {
        this.run.stats.shockwaves++;
        const cleave = computeHeroStats(this.run, this.meta);
        for (const neighbor of this.enemies) {
          if (neighbor === enemy || !neighbor.alive || !shockwaveAffects(Phaser.Math.Distance.Between(enemy.x, enemy.y, neighbor.x, neighbor.y))) continue;
          neighbor.stunTimer = Math.max(neighbor.stunTimer, TUNING.shockwaveStunSeconds);
          neighbor.hp -= shockwaveDamage(computeCleaveDamage(cleave, { isDash: false, isCrit: false, feverActive: this.run.feverTimer > 0 }));
          if (neighbor.hp <= 0) this.killEnemy(neighbor, false);
          else this.updateEnemyHealth(neighbor);
        }
        const shock = this.add.circle(enemy.x, enemy.y, TUNING.shockwaveRadius, 0x42f5ff, 0.12).setStrokeStyle(4, 0x42f5ff).setDepth(28);
        this.tweens.add({ targets: shock, alpha: 0, duration: 240, onComplete: () => shock.destroy() });
      }
    } else {
      this.lastReflectAt = this.activeSeconds;
      this.damageBoss(0, 'parried-strike', false);
    }
    if (this.run.phase === 'boss') this.stunBossFromParry(true);

    this.hitStopTimer = Math.max(this.hitStopTimer, 0.08);
    this.kit.audio.sfx('shield');
    this.showDefenseLabel('perfectParryLabel', '#42f5ff', 34, 60);
    this.updateGuardVisuals();
    return 'parry';
  }

  private stunBossFromParry(perfect: boolean): void {
    if (!this.bossState || this.bossState.hp <= 0) return;
    const result = addBossParryStun(this.bossState, this.guardClockMs, perfect);
    Object.assign(this.bossState, result.boss);
    if (!result.stunned) return;
    this.run.stats.bossStuns++;
    this.bossAiState = 'parryStunned';
    this.groundStunnedBoss();
    this.popFloatingText(this.scale.width / 2, 325, this.kit.t('stunLabel'), '#ffd95a', 32, true, 500);
  }

  private stunParriedMinion(enemy: EnemyObj): void {
    const angle = Phaser.Math.Angle.Between(this.heroX, this.heroY, enemy.x, enemy.y);
    enemy.stunTimer = PARRY_STUN_SECONDS;
    enemy.punishReady = true;
    enemy.telegraphTimer = 0;
    enemy.lungeTimer = 0;
    enemy.vx = enemy.miniBoss ? 0 : Math.cos(angle) * 340;
    enemy.vy = enemy.miniBoss ? 0 : Math.sin(angle) * 340;
  }

  private repelEnemies(x: number, y: number, radius: number, speed: number, stun: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.miniBoss || Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) > radius) continue;
      const angle = Phaser.Math.Angle.Between(x, y, enemy.x, enemy.y);
      enemy.vx = Math.cos(angle) * speed;
      enemy.vy = Math.sin(angle) * speed;
      enemy.stunTimer = Math.max(enemy.stunTimer, stun);
    }
  }

  private onPadPurchase(x: number, y: number): void {
    this.lastPadPurchaseAt = this.activeSeconds;
    this.invulnTimer = Math.max(this.invulnTimer, TUNING.padInvulnerabilitySeconds);
    this.subtleFlash(0xffd95a, 170, 0.12);
    this.repelEnemies(x, y, TUNING.padPulseRadius, TUNING.padPulseKnockback / TUNING.padPulseStunSeconds, TUNING.padPulseStunSeconds);
    const pulse = this.add.circle(x, y, TUNING.padPulseRadius, 0xffd95a, 0.1).setStrokeStyle(5, 0xffd95a).setDepth(30);
    this.tweens.add({ targets: pulse, alpha: 0, duration: 280, onComplete: () => pulse.destroy() });
  }

  private damageHero(rawDmg: number, outcome?: 'block' | 'hit' | 'contact'): boolean {
    if (this.runEnded) return false;
    if (this.run.phase === 'boss' && this.run.bossPrep === 'timeShield') {
      const charged = this.timeShieldCooldown === 0;
      this.timeShieldCooldown = BOSS_PREP_SHIELD_RECHARGE;
      if (charged) {
        this.timeShieldReady?.setVisible(false);
        this.invulnTimer = 0.55;
        this.kit.audio.sfx('shield');
        return false;
      }
    }
    const stats = computeHeroStats(this.run, this.meta);
    const dmg = Math.max(outcome === 'block' || outcome === 'contact' ? 1 : 2, Math.round(rawDmg * (1 - stats.dmgReduction)));
    if (outcome === 'hit') {
      this.lastHitMs = this.guardClockMs;
      this.run.stats.parryableHitsTaken++;
    }
    if (outcome === 'contact') {
      this.run.stats.contactDamage += Math.min(this.run.hp, dmg);
      this.contactProtectedUntilMs = this.guardClockMs + CONTACT_IFRAME_MS;
    } else {
      this.invulnTimer = 0.55;
    }
    this.run.hp = Math.max(0, this.run.hp - dmg);
    if (this.run.phase === 'boss') this.refreshBossDifficulty();
    this.run.stats = recordHeroDamage(this.run.stats, this.activeSeconds);
    const heavy = dmg >= this.run.maxHp * 0.15;
    if (heavy) this.hitStopTimer = Math.max(this.hitStopTimer, 0.06);
    this.fx.shake(0.24);
    this.subtleFlash(0xff2e4c, heavy ? 220 : 150, heavy ? 0.24 : 0.15);
    this.kit.audio.sfx('shieldBreak');
    this.popFloatingText(this.heroX, this.heroY - 40, `-${dmg}`, '#ff2e4c', heavy ? 34 : 22, this.run.phase === 'boss', 120);
    if (this.run.hp <= 0) {
      this.kit.audio.sfx('death');
      this.finishRun('defeat');
    }
    return true;
  }

  /** Keep screen-space flashes below the readability ceiling. */
  private subtleFlash(color: number, durationMs: number, maxAlpha = 0.16): void {
    const rect = this.add
      .rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, color, Math.min(0.3, maxAlpha))
      .setScrollFactor(0)
      .setDepth(140);
    this.tweens.add({
      targets: rect,
      alpha: 0,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => rect.destroy(),
    });
  }

  private showDefenseLabel(key: string, color: string, size: number, offset: number, detailKey?: string): void {
    if (this.defenseLabel?.active) {
      this.tweens.killTweensOf(this.defenseLabel);
      this.defenseLabel.destroy();
    }
    const label = detailKey ? this.kit.t(key) + '\n' + this.kit.t(detailKey) : this.kit.t(key);
    this.defenseLabel = this.popFloatingText(this.heroX, this.heroY - offset, label, color, size, this.run.phase === 'boss', 260);
    if (detailKey) this.defenseLabel.setOrigin(0.5, 0).setAlign('center').setLineSpacing(6);
  }

  private popFloatingText(x: number, y: number, label: string, color: string, size: number, screenSpace: boolean, holdMs = 0): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, label, {
        fontFamily: this.kit.theme.font,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        stroke: '#18102b',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(95);
    if (screenSpace) t.setScrollFactor(0);
    this.tweens.add({ targets: t, y: y - 42, alpha: 0, delay: holdMs, duration: FLOAT_TEXT_FADE_MS, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    return t;
  }

  /** Localized text with {name} placeholders. */
  private fmt(key: string, vars: Record<string, string | number>): string {
    return this.kit.t(key).replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
  }

  /** The rotate prompt hides the game, so a live run must not keep ticking behind it. */
  private pauseForRotate(): void {
    if (!this.ready || this.runEnded || this.pausedByUser || this.choosingBossPrep) return;
    this.openPause();
  }

  private openPause(): void {
    this.cancelGuard();
    this.pausedByUser = true;
    this.kit.session.pauseGameplay();
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;
    this.pauseOverlay.push(this.add.rectangle(cx, cy, width, height, 0x0b0618, 0.65).setScrollFactor(0).setDepth(240));
    this.pauseOverlay.push(drawFantasyPanel(this, cx, cy, 380, 320, { border: 0xffd95a, depth: 241, scrollFactor: 0 }));
    this.pauseOverlay.push(
      this.add
        .text(cx, cy - 110, this.kit.t('pausedTitle'), {
          fontFamily: this.kit.theme.font,
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ffd95a',
          stroke: '#18102b',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(242),
    );
    this.pauseOverlay.push(
      addFantasyButton(this, cx, cy - 32, this.kit.t('resumeBtn'), {
        width: 260,
        height: 52,
        fill: 0x16a34a,
        shade: 0x14532d,
        fontSize: 20,
        depth: 242,
        scrollFactor: 0,
        onClick: () => this.closePause(),
      }),
    );
    this.pauseOverlay.push(
      addFantasyButton(this, cx, cy + 36, this.kit.t('restartBtn'), {
        width: 260,
        height: 52,
        fill: 0xd97706,
        shade: 0x78350f,
        fontSize: 20,
        depth: 242,
        scrollFactor: 0,
        onClick: () => {
          this.kit.start();
        },
      }),
    );
    this.pauseOverlay.push(
      addFantasyButton(this, cx, cy + 104, this.kit.t(this.kit.platform.features.externalLinks ? 'gk.lobby' : 'homeBtn'), {
        width: 260,
        height: 50,
        fill: 0x475569,
        shade: 0x1e293b,
        fontSize: 19,
        depth: 242,
        scrollFactor: 0,
        onClick: () => {
          if (this.kit.platform.features.externalLinks) this.kit.backToLobby();
          else this.kit.goTo('GKTitle');
        },
      }),
    );
  }

  private closePause(): void {
    this.pausedByUser = false;
    this.kit.session.resumeGameplay();
    for (const o of this.pauseOverlay) o.destroy();
    this.pauseOverlay = [];
  }

  private finishRun(reason: 'victory' | 'defeat' | 'timeUp'): void {
    if (this.runEnded) return;
    this.runEnded = true;
    this.kit.audio.music.stop();
    const summary = summarizeRun(this.run, this.meta, reason, this.activeSeconds, this.bossState);
    this.run.stats.longestNoHitSeconds = summary.longestNoHitSeconds;
    this.game.registry.set(LAST_RUN_KEY, summary);
    const score = this.run.stats.kills * 50 + this.run.stats.parries * 200 + (summary.won ? 2000 * this.run.loop : 0);
    if (summary.won) this.time.delayedCall(650, () => void this.kit.gameOver(score));
    else void this.kit.gameOver(score);
  }

  private syncMusic(): void {
    const mode =
      this.run.phase === 'boss'
        ? 'overdrive'
        : this.run.timeLeft <= 10 || this.run.feverTimer > 0
            ? 'rush'
            : 'normal';
    const rate = mode === 'rush' && this.run.timeLeft <= 10 ? 1 + Math.min(1, (10 - this.run.timeLeft) / 10) * 0.12 : 1;
    const rateBucket = Math.round(rate * 25) / 25;
    const sig = `${this.run.biome}:${mode}:${rateBucket}`;
    if (sig === this.lastMusicSig) return;
    this.lastMusicSig = sig;
    this.kit.audio.music.setTheme(this.run.biome);
    this.kit.audio.music.setMode(mode);
    this.kit.audio.music.setRate(rateBucket);
  }

  private updateHud(): void {
    this.skillSlots.forEach((slot, i) => slot.setAlpha(this.run.skills.includes(MINI_BOSSES[i]!.skill) ? 1 : 0.22));
    this.lvText.setText(this.fmt('hudLevel', { n: this.run.level }));
    this.hpFill.width = Math.max(0, 246 * (this.run.hp / this.run.maxHp));
    const danger = this.run.hp < this.run.maxHp * 0.3;
    this.hpText.setText(`${this.run.hp} / ${this.run.maxHp}`).setColor(danger ? '#ff3b5c' : '#ffffff');
    this.hpFill.setFillStyle(danger && Math.floor(this.worldTime * 4) % 2 === 1 ? 0xffffff : 0xff3b5c);
    this.dangerVignette.setVisible(danger).setAlpha(0.20 + 0.08 * Math.sin(this.worldTime * 1.2 * Math.PI * 2));
    this.xpFill.width = Math.max(0, 146 * (this.run.xp / this.run.xpNext));
    this.feverFill.width = Math.max(0, 162 * (this.run.feverTimer > 0 ? this.run.feverTimer / 6 : this.run.fever / 100));
    this.feverFill.setFillStyle(this.run.feverTimer > 0 ? 0x42f5ff : 0xffd95a);
    this.feverLabel.setText(this.run.feverTimer > 0 ? this.kit.t('feverActive') : this.kit.t('feverLabel'));
    this.goldText.setText(this.fmt('hudGold', { n: this.run.gold }));

    const urgent = this.run.timeLeft <= 10;
    this.timerText.setText(this.run.timeLeft.toFixed(1)).setColor(urgent ? '#ff2e4c' : '#fff6cf');
    if (this.run.phase === 'overworld') {
      const kills = Math.min(this.run.stats.kills, this.gateQuota);
      const open = kills >= this.gateQuota;
      const progress = `${this.kit.t('gateProgress')} ${kills}/${this.gateQuota}`;
      const biome = this.kit.t(`biome.${this.run.biome}`);
      const loop = `${this.kit.t('loopLabel')} ${this.run.loop}`;
      this.timerSubText.setText(`${progress}  •  ${biome}  •  ${loop}`);
      const gateStatus = this.kit.t(open ? 'gateOpen' : 'gateSealed');
      const bossName = this.kit.t(`boss.${this.run.biome}`);
      this.gateLabel
        .setText(`${this.kit.t('bossGateLabel')}  •  ${bossName}  •  ${gateStatus}`)
        .setColor(open ? '#42f5ff' : '#ff6b81');
    } else {
      this.timerSubText.setText('');
    }

    const dashW = (this.isMobile ? 168 : 148) - 12;
    const remaining = this.dashCooldownMs;
    const dashPct = 1 - Math.min(1, remaining / this.dashRechargeMs);
    this.dashBarFill.width = Math.max(0, dashW * dashPct);
    this.dashStatusText.setText(remaining > 0
      ? this.fmt(this.cooldownType === 'tap' ? 'tapCooling' : 'dashCooling', { seconds: (Math.ceil(remaining / 100) / 10).toFixed(1) })
      : this.kit.t(this.isMobile ? 'guard' : 'dashReadyHint'));
    const dashColor = remaining > 0 ? '#ffbc85' : '#bdefff';
    if (this.dashStatusText.style.color !== dashColor) this.dashStatusText.setColor(dashColor);
  }
}
