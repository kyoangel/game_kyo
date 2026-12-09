import Phaser from 'phaser';
import { addTrauma, decayTrauma, getKit, shakeOffset, TapTracker, type Kit } from '@gf/game-kit';
import { artScale, ensureArt } from '../art/textures.ts';
import { lerpColor, PAL, skyColors } from '../art/palette.ts';
import { getSynth, type Synth } from '../audio/synth.ts';
import { Bot, BOTS } from '../sim/bots.ts';
import { ParticleBudget } from '../sim/budget.ts';
import type { Orientation } from '../sim/field.ts';
import { World, type Ent, type SimEvent, type SimInput } from '../sim/world.ts';
import {
  DEATH_HITSTOP_MS, DEATH_SLOWMO_MS, DRAG_GAIN, HEARTS, JUNK, LEAN_MAX_DEG, MAX_PARTICLES, MOUSE_MAX_SPEED,
  PUFF_COOLDOWN, PUFF_RADIUS, PUFF_VISUAL_SCALE, PUFF_WINDOW, RESULTS_AT, RETRY_ARMED_AT, SIM_DT, type JunkKind,
} from '../tuning.ts';

type Mode = 'attract' | 'play' | 'dead';

interface BallView {
  core: Phaser.GameObjects.Image;
  chunks: Phaser.GameObjects.Image[];
}

/** URL flags for tests and the perf probe (?stress=1, ?seed=N, ?god=1, ?autopilot=1). */
function flags(): URLSearchParams {
  return new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
}

const MAX_SHAKE_PX = 18;
const HINT_SHOWS = 3;

export interface PbHook {
  readonly state: Record<string, unknown>;
  readonly events: Array<{ type: string; t: number }>;
  kill(): void;
  autopilot(on: boolean): void;
  perf(): Record<string, number>;
  /** Forces a Bloom level (0-4) at once: screenshots of the sky colours. */
  bloom(level: number): void;
  perfReset(): void;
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
  private armed = false;

  // input
  private tracker = new TapTracker();
  private primaryTouch = -1;
  private lastTouch = new Map<number, { x: number; y: number }>();
  private drag = { x: 0, y: 0 };
  private mouse: { x: number; y: number } | null = null;
  private keys = new Set<string>();
  private puffQueued = false;

  // views
  private pool: Phaser.GameObjects.Image[] = [];
  private views = new Map<number, Phaser.GameObjects.Image>();
  private balls = new Map<number, BallView>();
  private shadowPool: Phaser.GameObjects.Image[] = [];
  private shadowsUsed = 0;
  private sky!: Phaser.GameObjects.Graphics;
  private skyKey = -1;
  private hills: Phaser.GameObjects.TileSprite[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];
  private puffo!: Phaser.GameObjects.Image;
  private puffoShadow!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Image;
  private hintRing!: Phaser.GameObjects.Image;
  private hintsLeft = HINT_SHOWS;
  private squash = 0;
  private burstFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trailFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private budget = new ParticleBudget();
  private pops: Phaser.GameObjects.Text[] = [];
  private popIdx = 0;
  private flashRect!: Phaser.GameObjects.Rectangle;

  // HUD
  private hearts: Phaser.GameObjects.Image[] = [];
  private altitude!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private logo!: Phaser.GameObjects.Text;
  private ghost!: Phaser.GameObjects.Image;
  private card: Phaser.GameObjects.Container | undefined;
  private pauseText!: Phaser.GameObjects.Text;

  // perf probe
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
    const f = flags();
    this.stress = f.get('stress') === '1';
    this.autopilot = f.get('autopilot') === '1';
    this.resetState();

    this.buildBackdrop();
    this.buildPlayer();
    this.buildFx();
    this.buildHud();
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
    this.puffQueued = false;
    this.pool = [];
    this.views.clear();
    this.balls.clear();
    this.shadowPool = [];
    this.hills = [];
    this.clouds = [];
    this.pops = [];
    this.hearts = [];
    this.card = undefined;
    this.skyKey = -1;
    this.budget = new ParticleBudget();
    this.hintsLeft = HINT_SHOWS;
  }

  private seed(): number {
    const s = Number(flags().get('seed'));
    return Number.isFinite(s) && s > 0 ? s : (Date.now() % 1_000_000) + 1;
  }

  // ---------------------------------------------------------------- run flow

  private newWorld(opts: { god?: boolean; stress?: boolean }): void {
    this.clearViews();
    this.world = new World({ seed: this.seed(), mode: this.orientation, god: opts.god || flags().get('god') === '1', stress: opts.stress });
    this.acc = 0;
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
    this.card?.destroy();
    this.card = undefined;
    this.armed = false;
    this.newWorld({ stress });
    this.bot = stress || this.autopilot ? new Bot(BOTS.good, 7) : undefined;
    if (this.kit.session.state !== 'playing') this.kit.session.start();
    this.synth.unlock();
    this.synth.reset(0);
    this.setHudVisible(true);
    this.ghost.setVisible(false);
    if (this.logo.visible) {
      this.tweens.add({ targets: this.logo, y: -80, alpha: 0, duration: 380, ease: 'Back.easeIn', onComplete: () => this.logo.setVisible(false) });
    }
    this.log('start');
  }

  private onDeath(): void {
    this.mode = 'dead';
    this.deadAtMs = this.time.now;
    this.freezeMs = DEATH_HITSTOP_MS;
    this.slowMs = DEATH_SLOWMO_MS;
    this.synth.death();
    const secs = Math.floor(this.world.t);
    void this.kit.session.gameOver(secs);
    this.time.delayedCall(RESULTS_AT * 1000, () => this.showCard(secs));
    this.time.delayedCall(RETRY_ARMED_AT * 1000, () => {
      this.armed = true;
    });
  }

  private retry(): void {
    if (this.mode !== 'dead' || !this.armed) return;
    const before = `${this.scale.width}x${this.scale.height}`;
    this.kit.applyPendingFrame();
    if (`${this.scale.width}x${this.scale.height}` !== before) {
      this.kit.session.start();
      this.scene.restart({ live: true });
      return;
    }
    this.startRun(false);
  }

  // ---------------------------------------------------------------- building

  private buildBackdrop(): void {
    const { width: w, height: h } = this.scale;
    this.sky = this.add.graphics().setDepth(0).setScrollFactor(0);
    for (let i = 0; i < 5; i++) {
      const c = this.add.image(Math.random() * w, Math.random() * h * 0.45, 'pb-cloud').setDepth(1).setScrollFactor(0);
      c.setScale(artScale(0.6 + Math.random() * 0.7)).setAlpha(0.35 + Math.random() * 0.25);
      this.clouds.push(c);
    }
    const layers: Array<[number, number]> = [[h * 0.52, 0.55], [h * 0.66, 0.75], [h * 0.8, 1]];
    layers.forEach(([y, s], i) => {
      const t = this.add.tileSprite(0, y, w / s + 4, 260, `pb-hill-${i}`).setOrigin(0, 0).setDepth(2 + i).setScrollFactor(0);
      t.setTileScale(artScale(1), artScale(1));
      t.setScale(s, Math.max(s, (h - y) / 230));
      this.hills.push(t);
    });
  }

  private buildPlayer(): void {
    this.puffoShadow = this.add.image(0, 0, 'pb-shadow').setDepth(18).setTint(0x24305e).setAlpha(0.25).setScale(artScale(1.4));
    this.puffo = this.add.image(0, 0, 'pb-puffo').setDepth(20).setScale(artScale());
    this.ring = this.add.graphics().setDepth(21);
    this.hintRing = this.add.image(0, 0, 'pb-ring').setDepth(21).setVisible(false).setTint(PAL.friendly);
    this.hint = this.add.image(0, 0, 'pb-finger').setDepth(22).setVisible(false).setScale(artScale(0.8));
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
    this.burstFx = this.add.particles(0, 0, 'pb-spark', cfg([90, 460], [260, 600], 1.1)).setDepth(30);
    this.trailFx = this.add.particles(0, 0, 'pb-spark', { ...cfg([0, 30], [160, 280], 0.8), alpha: { start: 0.6, end: 0 } }).setDepth(13);
    for (let i = 0; i < 10; i++) {
      const t = this.add
        .text(0, 0, '', { fontFamily: this.kit.theme.font, fontSize: '32px', fontStyle: 'bold', color: '#ffffff', stroke: '#24305E', strokeThickness: 7 })
        .setOrigin(0.5)
        .setDepth(40)
        .setVisible(false);
      this.pops.push(t);
    }
    const { width: w, height: h } = this.scale;
    this.flashRect = this.add.rectangle(0, 0, w, h, 0xffffff, 1).setOrigin(0).setDepth(90).setScrollFactor(0).setAlpha(0);
  }

  private buildHud(): void {
    const { width: w, height: h } = this.scale;
    const font = this.kit.theme.font;
    for (let i = 0; i < HEARTS; i++) {
      this.hearts.push(this.add.image(42 + i * 46, 46, 'pb-heart').setDepth(100).setScrollFactor(0).setScale(artScale(1.05)));
    }
    this.altitude = this.add
      .text(w / 2, 46, '0 m', { fontFamily: font, fontSize: '34px', fontStyle: 'bold', color: '#ffffff', stroke: '#24305E', strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0);
    this.comboText = this.add
      .text(w / 2, 84, '', { fontFamily: font, fontSize: '28px', fontStyle: 'bold', color: '#FFD23F', stroke: '#24305E', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0);
    const mute = this.kit.addMuteButton(this, w - 48, 46);
    mute.setDepth(100).setScrollFactor(0);
    this.logo = this.add
      .text(28, 30, 'PUFFBACK', { fontFamily: font, fontSize: this.orientation === 'portrait' ? '56px' : '50px', fontStyle: 'bold', color: '#FFD23F', stroke: '#24305E', strokeThickness: 10 })
      .setDepth(100)
      .setScrollFactor(0)
      .setShadow(0, 5, '#24305E', 0, true, true);
    this.ghost = this.add.image(w / 2, h - 60, 'pb-finger').setDepth(23).setAlpha(0.55).setScale(artScale(1.1));
    this.pauseText = this.add
      .text(w / 2, h / 2, this.kit.t('pb.paused'), { fontFamily: font, fontSize: '44px', fontStyle: 'bold', color: '#ffffff', stroke: '#24305E', strokeThickness: 8, align: 'center' })
      .setOrigin(0.5)
      .setDepth(300)
      .setScrollFactor(0)
      .setVisible(false);
  }

  private setHudVisible(on: boolean): void {
    for (const hrt of this.hearts) hrt.setVisible(on);
    this.altitude.setVisible(on);
    this.comboText.setVisible(on);
  }

  // ---------------------------------------------------------------- input

  private bindInput(): void {
    const kb = this.input.keyboard;
    kb?.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.mode === 'play') this.togglePause();
        return;
      }
      if (this.paused) {
        this.togglePause();
        return;
      }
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
      if (!e.repeat && (e.code === 'Space' || e.code === 'KeyJ')) this.puffQueued = true;
      this.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };
    const clear = (): void => {
      this.keys.clear();
      this.tracker.reset();
      this.primaryTouch = -1;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clear);

    const onDown = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void => {
      if (over && over.length > 0) return;
      this.synth.unlock();
      if (this.paused) {
        this.togglePause();
        return;
      }
      if (p.wasTouch) {
        this.lastTouch.set(p.id, { x: p.x, y: p.y });
        if (this.primaryTouch === -1) this.primaryTouch = p.id;
        const kind = this.tracker.down(p.id, p.x, p.y, p.downTime || this.time.now);
        if (this.mode === 'play' && kind === 'second') this.puffQueued = true;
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
      if (!p.wasTouch && p.button === 0) this.puffQueued = true;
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
      if (tap && this.mode === 'play') this.puffQueued = true;
    };
    this.input.on('pointerdown', onDown);
    this.input.on('pointermove', onMove);
    this.input.on('pointerup', onUp);
    this.input.on('pointerupoutside', onUp);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clear);
    });
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.pauseText.setVisible(this.paused);
    if (this.paused) this.kit.session.pauseGameplay();
    else this.kit.session.resumeGameplay();
  }

  private buildInput(): SimInput {
    if (this.bot) return this.bot.input(this.world);
    const k = this.keys;
    const kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    const inp: SimInput = { puff: this.puffQueued };
    this.puffQueued = false;
    const p = this.world.player;
    if (kx !== 0 || ky !== 0) {
      inp.kx = kx;
      inp.ky = ky;
    } else if (this.drag.x !== 0 || this.drag.y !== 0) {
      inp.tx = p.x + this.drag.x * DRAG_GAIN;
      inp.ty = p.y + this.drag.y * DRAG_GAIN;
      this.drag.x = 0;
      this.drag.y = 0;
    } else if (this.mouse) {
      inp.tx = this.mouse.x;
      inp.ty = this.mouse.y;
      inp.maxSpeed = MOUSE_MAX_SPEED;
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
        }
        this.acc -= SIM_DT;
        steps++;
      }
      if (this.acc > SIM_DT * 8) this.acc = SIM_DT * 8;
    }
    if (this.mode === 'play') this.synth.pump(this.world);
    this.render(real);
  }

  // ---------------------------------------------------------------- events -> juice

  private log(type: string): void {
    this.eventLog.push({ type, t: this.world ? this.world.t : 0 });
    if (this.eventLog.length > 400) this.eventLog.splice(0, this.eventLog.length - 400);
  }

  private handle(events: SimEvent[]): void {
    const attract = this.mode === 'attract';
    for (const e of events) {
      this.log(e.type);
      switch (e.type) {
        case 'puff':
          this.squash = 1;
          if (!attract) this.synth.puff();
          this.ringFlash();
          break;
        case 'bat':
          this.freezeMs = Math.max(this.freezeMs, e.hitstopMs ?? 50);
          this.shake(e.shake ?? 0.25);
          this.burst(e.x, e.y, PAL.friendly, 14);
          this.burst(e.x, e.y, 0xffffff, 6);
          if (!attract) this.synth.bat(e.mass ?? 1, e.kind === 'iron');
          if (e.kind === 'iron') this.pop(e.x, e.y - 30, this.kit.t('pb.backfire'), PAL.accent, 40);
          if (this.hintsLeft > 0 && !attract) this.hintsLeft--;
          break;
        case 'stick':
          this.burst(e.x, e.y, PAL.friendly, 10);
          this.burst(e.x, e.y, PAL.danger, 6);
          if (!attract) this.synth.stick(this.world.t, e.mass ?? 1);
          break;
        case 'bounce':
          this.burst(e.x, e.y, 0xffffff, 8);
          this.shake(0.15);
          break;
        case 'shatter':
          this.burst(e.x, e.y, PAL.danger, 12);
          break;
        case 'wrecker':
          this.pop(Math.min(this.scale.width - 120, Math.max(120, e.x)), 150, this.kit.t('pb.wrecker'), PAL.friendly, 40);
          if (!attract) this.synth.wrecker();
          break;
        case 'launch':
          this.freezeMs = Math.max(this.freezeMs, e.hitstopMs ?? 40);
          this.shake(e.shake ?? 0.35);
          this.burst(e.x, e.y, PAL.friendly, 20);
          this.pop(e.x, e.y - 50, this.kit.t('pb.launch'), PAL.accent, 44);
          if (!attract) this.synth.launch();
          break;
        case 'burst':
          this.burst(e.x, Math.max(40, e.y), PAL.friendly, 18);
          this.burst(e.x, Math.max(40, e.y), PAL.feather, 8);
          if (!attract) this.synth.burst(this.world.t);
          break;
        case 'gem':
          this.burst(e.x, e.y, PAL.friendly, 3);
          if (!attract) this.synth.gem(this.world.t, e.n ?? 0);
          break;
        case 'graze': {
          const c = e.close ?? 0;
          this.pop(e.x, e.y - 70, this.kit.t('pb.close'), 0xffffff, 28 + Math.round(c * 12));
          this.burst(e.x, e.y, 0xffffff, 5);
          if (!attract) this.synth.graze(this.world.t, this.world.combo);
          break;
        }
        case 'hit':
          this.freezeMs = Math.max(this.freezeMs, e.hitstopMs ?? 70);
          this.shake(e.shake ?? 0.5);
          this.burst(e.x, e.y, PAL.danger, 18);
          this.flash(PAL.danger, 0.35);
          this.synth.hit();
          break;
        case 'death':
          this.burst(e.x, e.y, PAL.danger, 30);
          this.burst(e.x, e.y, PAL.puffoBody, 20);
          this.shake(0.7);
          this.onDeath();
          break;
        case 'bloomUp':
          this.flash(0xffffff, 0.18);
          if ((e.level ?? 0) >= 4) for (let i = 0; i < 6; i++) this.burst(Math.random() * this.scale.width, 120 + Math.random() * 200, [PAL.danger, PAL.friendly, PAL.feather][i % 3]!, 6);
          break;
        default:
          break;
      }
    }
  }

  private burst(x: number, y: number, color: number, want: number): void {
    const n = this.budget.request(want, 600, this.time.now);
    if (n <= 0) return;
    this.burstFx.setParticleTint(color);
    this.burstFx.explode(n, x, y);
  }

  private shake(amount: number): void {
    this.trauma = addTrauma(this.trauma, amount);
  }

  private flash(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 220 });
  }

  private ringFlash(): void {
    const p = this.world.player;
    const r = this.add.image(p.x, p.y, 'pb-ring').setDepth(21).setTint(0xffffff).setAlpha(0.9);
    r.setScale(artScale(0.6));
    this.tweens.add({
      targets: r, scale: artScale((PUFF_RADIUS * 2) / 128 * 1.05), alpha: 0, duration: PUFF_WINDOW * 1000, ease: 'Cubic.easeOut',
      onComplete: () => r.destroy(),
    });
  }

  private pop(x: number, y: number, text: string, color: number, size: number): void {
    const t = this.pops[this.popIdx++ % this.pops.length]!;
    this.tweens.killTweensOf(t);
    t.setText(text).setPosition(x, y).setColor(`#${color.toString(16).padStart(6, '0')}`).setFontSize(size).setAlpha(1).setScale(1.3).setVisible(true);
    this.tweens.add({ targets: t, y: y - 60, scale: 1, alpha: 0, duration: 750, ease: 'Cubic.easeOut', onComplete: () => t.setVisible(false) });
  }

  // ---------------------------------------------------------------- render

  private clearViews(): void {
    for (const img of this.views.values()) this.release(img);
    this.views.clear();
    for (const b of this.balls.values()) {
      this.release(b.core);
      for (const c of b.chunks) this.release(c);
    }
    this.balls.clear();
  }

  private take(tex: string): Phaser.GameObjects.Image {
    const img = this.pool.pop() ?? this.add.image(0, 0, tex);
    img.setTexture(tex).setVisible(true).setAlpha(1).clearTint().setRotation(0);
    return img;
  }

  private release(img: Phaser.GameObjects.Image): void {
    img.setVisible(false);
    this.pool.push(img);
  }

  private render(real: number): void {
    const w = this.world;
    const { width, height } = this.scale;

    // Sky: Bloom saturation (muted dusk -> full colour), lerped over a bar in the sim.
    const sc = skyColors(w.bloomVis);
    const key = sc.top * 31 + sc.bottom;
    if (key !== this.skyKey) {
      this.skyKey = key;
      this.sky.clear();
      this.sky.fillGradientStyle(sc.top, sc.top, sc.bottom, sc.bottom, 1);
      this.sky.fillRect(0, 0, width, height);
    }
    const bloomK = w.bloomVis / 4;
    const hillTints = [lerpColor(0x7f97a8, PAL.hillA, bloomK), lerpColor(0x6a8a8f, 0x83d6b4, bloomK), lerpColor(0x56786f, PAL.hillB, bloomK)];
    this.hills.forEach((hl, i) => {
      hl.tilePositionX += real * (12 + i * 14) * (1 + w.t / 240);
      hl.setTint(hillTints[i]!);
    });
    for (const c of this.clouds) {
      c.y += real * 18 * c.scale * 2;
      c.x += real * 6;
      if (c.y > height * 0.5) {
        c.y = -60;
        c.x = Math.random() * width;
      }
    }

    this.renderEnts();
    this.renderPuffo(real);
    this.renderHud();

    // Shake (trauma squared, capped at 18 px; HUD and sky are scroll-locked).
    if (this.trauma > 0) {
      const o = shakeOffset(this.trauma, MAX_SHAKE_PX, Math.random);
      this.cameras.main.setScroll(o.x, o.y);
      this.trauma = decayTrauma(this.trauma, real);
      if (this.trauma <= 0) this.cameras.main.setScroll(0, 0);
    }
  }

  private renderEnts(): void {
    const w = this.world;
    const f = w.field;
    const seen = new Set<number>();
    this.shadowsUsed = 0;
    // One lane shadow per arrival (a pebble trio shares its arrival time): widest extent, strongest telegraph.
    const lanes = new Map<number, { x0: number; x1: number; k: number; iron: boolean }>();
    for (const e of w.ents) {
      seen.add(e.id);
      if (e.type === 'ball') {
        this.renderBall(e);
        continue;
      }
      let img = this.views.get(e.id);
      if (!img) {
        img = this.take(e.type === 'gem' ? 'pb-gem' : `pb-${e.kind}`);
        img.setDepth(e.type === 'gem' ? 10 : 12).setScale(artScale());
        this.views.set(e.id, img);
      }
      img.setPosition(e.x, e.y);
      if (e.type === 'gem') {
        img.setScale(artScale(1 + Math.sin(w.t * 9 + e.id) * 0.08));
      } else {
        img.setRotation(e.kind === 'iron' ? Math.sin(w.t * 3 + e.id) * 0.06 : e.spin * w.t * (e.kind === 'pebble' ? 1.6 : 0.4));
        // Lane shadow in the band >= its lead time before the junk reaches the band top (R24).
        if (e.vy > 0 && e.y < f.h) {
          const tta = (f.bandTop - e.y) / e.vy;
          const lead = e.shadow;
          if (tta < lead) {
            const k = Math.min(1, 1 - tta / lead);
            const half = JUNK[e.kind as JunkKind].size * 0.55;
            const key = e.arriveAt ?? -e.id;
            const l = lanes.get(key);
            if (l) {
              l.x0 = Math.min(l.x0, e.x - half);
              l.x1 = Math.max(l.x1, e.x + half);
            } else lanes.set(key, { x0: e.x - half, x1: e.x + half, k, iron: e.kind === 'iron' });
          }
        }
      }
    }
    for (const l of lanes.values()) this.laneShadow((l.x0 + l.x1) / 2, l.x1 - l.x0, l.k, l.iron);
    for (let i = this.shadowsUsed; i < this.shadowPool.length; i++) this.shadowPool[i]!.setVisible(false);
    for (const [id, img] of this.views) {
      if (!seen.has(id)) {
        this.release(img);
        this.views.delete(id);
      }
    }
    for (const [id, b] of this.balls) {
      if (!seen.has(id)) {
        this.release(b.core);
        for (const c of b.chunks) this.release(c);
        this.balls.delete(id);
      }
    }
  }

  private laneShadow(x: number, width: number, k: number, iron: boolean): void {
    const f = this.world.field;
    let s = this.shadowPool[this.shadowsUsed];
    if (!s) {
      s = this.add.image(0, 0, 'pb-lane').setOrigin(0.5, 0).setDepth(5);
      this.shadowPool.push(s);
    }
    this.shadowsUsed++;
    const bandH = f.h - f.bandTop;
    s.setVisible(true).setPosition(x, f.bandTop).setDisplaySize(width, bandH).setTint(iron ? 0xff2e63 : 0x3a0f2e).setAlpha((iron ? 0.4 : 0.22) * k);
  }

  private renderBall(e: Ent): void {
    let v = this.balls.get(e.id);
    if (!v) {
      const old = this.views.get(e.id);
      if (old) {
        this.release(old);
        this.views.delete(e.id);
      }
      v = { core: this.take('pb-core').setDepth(14), chunks: [] };
      this.balls.set(e.id, v);
    }
    while (v.chunks.length < e.chunks.length) {
      const c = e.chunks[v.chunks.length]!;
      v.chunks.push(this.take(`pb-${c.kind}-f`).setDepth(15));
    }
    const coreR = e.r * 0.8;
    v.core.setPosition(e.x, e.y).setScale(artScale((coreR * 2) / 64));
    const single = e.chunks.length === 1;
    e.chunks.forEach((c, i) => {
      const img = v!.chunks[i]!;
      const dist = single || i === 0 ? 0 : e.r * 0.62;
      const a = c.ang + e.spin;
      img.setPosition(e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist);
      img.setRotation(a + i);
      img.setScale(artScale(single ? 1 : i === 0 ? 0.85 : 0.72));
    });
    v.core.setVisible(!single);
    // Batted trail (cyan), budgeted.
    if (e.ballState !== 'orbit' || this.time.now % 3 < 1) {
      const n = this.budget.request(1, 300, this.time.now);
      if (n > 0) {
        this.trailFx.setParticleTint(PAL.friendly);
        this.trailFx.explode(n, e.x + (Math.random() - 0.5) * e.r, e.y + (Math.random() - 0.5) * e.r);
      }
    }
  }

  private renderPuffo(real: number): void {
    const w = this.world;
    const p = w.player;
    const puffing = p.puffT > 0;
    const hurt = p.iframes > 0.75;
    this.puffo.setTexture(puffing ? 'pb-puffo-puff' : hurt ? 'pb-puffo-hurt' : 'pb-puffo');
    this.squash = Math.max(0, this.squash - real * 5);
    const bob = this.mode === 'attract' ? Math.sin(this.time.now / 260) * 4 : 0;
    const lean = Math.max(-1, Math.min(1, p.vx / 640)) * LEAN_MAX_DEG;
    // Squash on stop / stretch while moving vertically (R14); puff = 1.8x visual (hurtbox unchanged).
    const speed = Math.hypot(p.vx, p.vy);
    const stretch = Math.min(0.12, speed / 6000);
    const base = puffing ? PUFF_VISUAL_SCALE * (96 / 120) : 1;
    const pop = this.squash * 0.25;
    this.puffo
      .setPosition(p.x, p.y + bob)
      .setRotation((lean * Math.PI) / 180)
      .setScale(artScale(base * (1 + stretch * 0.5 + pop)), artScale(base * (1 - stretch * 0.3 + pop * 0.6)));
    this.puffo.setAlpha(p.iframes > 0 && Math.floor(p.iframes * 12) % 2 === 0 && this.mode !== 'dead' ? 0.35 : 1);
    this.puffoShadow.setPosition(p.x, p.y + 52).setVisible(this.mode !== 'dead');
    this.puffo.setVisible(this.mode !== 'dead' || this.time.now - this.deadAtMs < 300);

    // Cooldown ring on the body.
    this.ring.clear();
    if (p.cooldown > 0 && this.mode === 'play') {
      const k = 1 - p.cooldown / PUFF_COOLDOWN;
      this.ring.lineStyle(6, 0xffffff, 0.85);
      this.ring.beginPath();
      this.ring.arc(p.x, p.y, 60, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      this.ring.strokePath();
    }

    // Tap hint (first 3 batable approaches): pulsing ring + finger, no words.
    let near = false;
    if (this.mode === 'play' && this.hintsLeft > 0 && p.cooldown === 0 && !this.bot) {
      for (const e of w.ents) {
        if (e.type === 'junk' && e.y < p.y && Math.hypot(e.x - p.x, e.y - p.y) - e.r < PUFF_RADIUS + 60) {
          near = true;
          break;
        }
      }
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 90);
    this.hintRing.setVisible(near).setPosition(p.x, p.y).setAlpha(0.4 + pulse * 0.5).setScale(artScale(((PUFF_RADIUS * 2) / 128) * (0.95 + pulse * 0.08)));
    this.hint.setVisible(near).setPosition(p.x + 70, p.y + 40 + pulse * 10);

    // Ghost thumb (attract): slides under Puffo.
    if (this.ghost.visible) this.ghost.setPosition(p.x + 10, Math.min(this.scale.height - 50, p.y + 105));
  }

  private renderHud(): void {
    const w = this.world;
    if (this.mode === 'attract') return;
    this.hearts.forEach((h, i) => h.setTexture(i < w.player.hearts ? 'pb-heart' : 'pb-heart-empty'));
    this.altitude.setText(`${Math.floor(w.t * 12)} m`);
    this.comboText.setText(w.combo >= 3 ? `x${w.combo}` : '');
  }

  private showCard(secs: number): void {
    if (this.mode !== 'dead') return;
    const { width: w, height: h } = this.scale;
    const font = this.kit.theme.font;
    const cw = Math.min(560, w - 64);
    const ch = 430;
    const c = this.add.container(w / 2, h + ch).setDepth(200).setScrollFactor(0);
    const g = this.add.graphics();
    g.fillStyle(PAL.panel, 0.94);
    g.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
    g.lineStyle(4, 0xffffff, 0.25);
    g.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 28);
    const fmt = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const best = this.kit.session.best;
    const s = this.world.stats;
    const txt = (y: number, str: string, size: number, color = '#ffffff'): Phaser.GameObjects.Text =>
      this.add.text(0, y, str, { fontFamily: font, fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', stroke: '#24305E', strokeThickness: 4 }).setOrigin(0.5);
    const btn = this.add.graphics();
    btn.fillStyle(PAL.accent, 1);
    btn.fillRoundedRect(-170, 92, 340, 92, 26);
    c.add([
      g,
      txt(-160, fmt(secs), 72),
      txt(-90, `${this.kit.t('pb.best')} ${fmt(Math.max(best, secs))}`, 30, '#FFD23F'),
      txt(-30, `${this.kit.t('pb.gems')} ${s.gems}   ${this.kit.t('pb.puffs')} ${s.puffs}   ${this.kit.t('pb.wreckers')} ${s.wreckers}`, 28),
      txt(40, this.kit.t('pb.tapRetry'), 26, '#C9D3F5'),
      btn,
      this.add.text(0, 138, this.kit.t('pb.retry'), { fontFamily: font, fontSize: '44px', fontStyle: 'bold', color: '#24305E' }).setOrigin(0.5),
    ]);
    this.card = c;
    this.tweens.add({ targets: c, y: h / 2, duration: 260, ease: 'Back.easeOut' });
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
          entities: w.ents.length, particlesAlive: scene.burstFx.getAliveParticleCount() + scene.trailFx.getAliveParticleCount(),
          particlesPeak: scene.budget.peak, stats: { ...w.stats }, player: { x: w.player.x, y: w.player.y }, armed: scene.armed,
          orientation: scene.orientation, audio: scene.synth.running, notes: scene.synth.notes, paused: scene.paused,
        };
      },
      get events() {
        return scene.eventLog.slice();
      },
      kill() {
        const w = scene.world;
        if (scene.mode !== 'play') return;
        w.player.hearts = 1;
        w.player.iframes = 0;
        w.god = false;
        w.spawnJunk('crate', w.player.x, w.player.y - 20, 300);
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
          entities: scene.world.ents.length,
        };
      },
      bloom(level: number) {
        const w = scene.world;
        w.combo = [0, 10, 20, 35, 50][Math.max(0, Math.min(4, level))]!;
        w.comboIdle = -30;
        w.bloom = level;
        w.bloomVis = level;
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
