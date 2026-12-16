import Phaser from 'phaser';
import type { AdResult, Platform } from '@gf/platform';
import type { GameAudio } from './audio/audio.ts';
import type { GameDefinition } from './defineGame.ts';
import type { SaveData } from './save.ts';
import { createInput, type GameInput, type InputOptions } from './input/input.ts';
import { createFx, type Fx } from './juice/fx.ts';
import type { GameSession } from './session.ts';
import { markButtonTap } from './ui/button.ts';
import { RunFlow } from './runFlow.ts';
import { fullscreenAvailable } from './ui/fullscreenSupport.ts';
import { topRightSlotX } from './ui/topRight.ts';
import { resolveTheme, type Theme } from './theme.ts';
import { resolveCanvasSize } from './frameProvider.ts';

export const KIT_KEY = 'gk:kit';
export const OVERLAY_KEY = 'GKGameOver';

export interface GameOverOptions {
  revive?: () => void;
}

export interface OverlayData {
  score: number;
  newBest: boolean;
  offerRevive: boolean;
}

/** Facade handed to scenes via getKit(scene). Scene switching lives here; state lives in GameSession. */
export class Kit {
  readonly game: Phaser.Game;
  readonly session: GameSession;
  readonly platform: Platform;
  readonly def: GameDefinition;
  readonly save: SaveData;
  readonly audio: GameAudio;
  readonly theme: Theme;
  readonly flow = new RunFlow();
  private readonly translate: (key: string) => string;
  private overlayUp = false;
  private reviveCb: (() => void) | undefined;
  private playKeyCache: string | undefined;
  private pendingView: { w: number; h: number } | undefined;

  constructor(game: Phaser.Game, session: GameSession, platform: Platform, t: (key: string) => string, def: GameDefinition, save: SaveData, audio: GameAudio) {
    this.game = game;
    this.session = session;
    this.platform = platform;
    this.translate = t;
    this.def = def;
    this.save = save;
    this.audio = audio;
    this.theme = resolveTheme(def.theme);
  }

  /** Game-specific frame descriptor (opaque to the kit), set by defineGame via def.onFrame. */
  setFrame(f: unknown): void {
    this.game.registry.set('gk:frame', f);
  }

  frame<T = unknown>(): T | undefined {
    return this.game.registry.get('gk:frame') as T | undefined;
  }

  /** True while a run (or its results overlay) owns the canvas size: the frame must not change under it. */
  private get frameLocked(): boolean {
    return this.session.state === 'playing' || this.overlayUp;
  }

  /**
   * Viewport changed (rotation, window resize). Applies the new canvas size and frame at once when no run is in
   * progress, restarting the visible menu scenes. A live-resize game keeps its run mounted and handles reflow.
   */
  onViewport(viewW: number, viewH: number): void {
    if (!this.def.onFrame) return;
    if (this.frameLocked && !this.def.liveFrameResize) {
      this.pendingView = { w: viewW, h: viewH };
      return;
    }
    this.pendingView = undefined;
    this.applyView(viewW, viewH, true);
  }

  private applyView(viewW: number, viewH: number, restartScenes: boolean): boolean {
    if (!this.def.onFrame) return false;
    const frame = this.def.onFrame(viewW, viewH);
    const size = resolveCanvasSize(this.def.canvasSize, { width: this.def.width, height: this.def.height }, viewW, viewH);
    const unchanged = JSON.stringify(frame) === JSON.stringify(this.frame()) && size.width === this.game.scale.width && size.height === this.game.scale.height;
    if (unchanged) return false;
    this.game.scale.setGameSize(size.width, size.height);
    this.setFrame(frame);
    if (restartScenes) for (const s of this.game.scene.getScenes(true)) {
      if (this.def.liveFrameResize && (s.scene.key === this.playKey || s.scene.key === OVERLAY_KEY)) continue;
      s.scene.restart();
    }
    return true;
  }

  /** Applies a viewport change that arrived mid-run. Called right before the next scene starts. */
  applyPendingFrame(): void {
    const v = this.pendingView;
    if (!v) return;
    this.pendingView = undefined;
    this.applyView(v.w, v.h, false);
  }

  t(key: string): string {
    return this.translate(key);
  }

  /** Key of the play scene registered by def.playScene. */
  get playKey(): string {
    if (!this.playKeyCache) {
      try {
        this.playKeyCache = new this.def.playScene().sys.settings.key || 'Play';
      } catch {
        this.playKeyCache = 'Play';
      }
    }
    return this.playKeyCache;
  }

  start(): void {
    this.flow.reset();
    this.overlayUp = false;
    this.session.stop();
    this.session.start();
    this.switchTo(this.playKey);
  }

  async gameOver(score: number, opts?: GameOverOptions): Promise<void> {
    if (this.overlayUp || this.session.state !== 'playing') return;
    this.overlayUp = true;
    const offerRevive = this.flow.canOfferRevive(opts?.revive !== undefined, this.platform.features.rewardedAds);
    this.reviveCb = offerRevive ? opts?.revive : undefined;
    const newBest = score > this.session.best && score > 0;
    this.game.scene.pause(this.playKey);
    if (!offerRevive) {
      await this.session.gameOver(score);
      // The run is over and no revive can resume it: a rotation made mid-run takes effect now, so the results
      // overlay (launched below) lays out for the new frame. The stale paused play scene is hidden until retry.
      const v = this.pendingView;
      if (v) {
        this.pendingView = undefined;
        if (this.applyView(v.w, v.h, false)) this.game.scene.getScene(this.playKey).scene.setVisible(false);
      }
    }
    this.game.scene.getScene(this.playKey).scene.launch(OVERLAY_KEY, { score, newBest, offerRevive } satisfies OverlayData);
  }

  /** Overlay: revive offer declined / timed out / ad not rewarded. Commits the score. */
  async commitGameOver(score: number): Promise<void> {
    await this.session.gameOver(score);
  }

  /** Overlay: user chose Revive. Resolves true when the ad was rewarded and play resumed. */
  async acceptRevive(): Promise<boolean> {
    const result = await this.session.rewarded();
    if (result !== 'rewarded') return false;
    this.flow.markReviveUsed();
    this.game.scene.stop(OVERLAY_KEY);
    this.game.scene.resume(this.playKey);
    this.overlayUp = false;
    const cb = this.reviveCb;
    this.reviveCb = undefined;
    cb?.();
    return true;
  }

  breakpoint(): Promise<AdResult> {
    return this.session.breakpoint();
  }

  async retry(): Promise<void> {
    await this.session.retry();
    this.flow.reset();
    this.overlayUp = false;
    this.game.scene.stop(OVERLAY_KEY);
    this.game.scene.stop(this.playKey);
    this.applyPendingFrame();
    this.game.scene.start(this.playKey);
  }

  showRewarded(): Promise<AdResult> {
    return this.session.rewarded();
  }

  activeScenes(): string[] {
    return this.game.scene.getScenes(true).map((s) => s.scene.key);
  }

  pausedScenes(): string[] {
    return this.game.scene.getScenes(false).filter((s) => s.sys.isPaused()).map((s) => s.scene.key);
  }

  fx(scene: Phaser.Scene): Fx {
    return createFx(scene);
  }

  input(scene: Phaser.Scene, opts?: InputOptions): GameInput {
    return createInput(scene, opts);
  }

  goTo(key: string, data?: object): void {
    this.session.stop();
    this.switchTo(key, data);
  }

  backToLobby(): void {
    const url = this.platform.lobbyUrl;
    if (!url) return;
    this.session.stop();
    (window.top ?? window).location.assign(new URL(url, window.location.href).href);
  }

  /** Display a dismissible control hint on the first run, with touch or keyboard copy. */
  showFirstRunControls(scene: Phaser.Scene, keyboard: string, touch: string, y: number | ((height: number) => number)): void {
    let alive = true;
    scene.events.once('shutdown', () => { alive = false; });
    void this.save.getNumber('controlsSeen', 0).then((seen) => {
      if (!alive || seen === 1) return;
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const hintY = () => typeof y === 'number' ? y : y(scene.scale.height);
      const fontSize = () => scene.scale.width >= 1000 ? 28 : 30;
      const wrapWidth = () => scene.scale.width * 0.78;
      const hint = scene.add.text(scene.scale.width / 2, hintY(), this.t(coarse ? touch : keyboard), {
        fontFamily: this.theme.font,
        fontSize: fontSize(),
        align: 'center', color: '#ffffff', backgroundColor: '#1a1033',
        padding: { x: 16, y: 12 }, wordWrap: { width: wrapWidth() },
      }).setName('gk:first-run-controls').setOrigin(0.5).setScrollFactor(0).setDepth(120);
      hint.setInteractive({ useHandCursor: true });
      const reflow = (): void => {
        hint.setPosition(scene.scale.width / 2, hintY())
          .setFontSize(fontSize())
          .setWordWrapWidth(wrapWidth());
      };
      scene.scale.on(Phaser.Scale.Events.RESIZE, reflow);
      hint.once(Phaser.GameObjects.Events.DESTROY, () => scene.scale.off(Phaser.Scale.Events.RESIZE, reflow));
      const expiry = scene.time.delayedCall(5000, () => hint.destroy());
      hint.once('pointerdown', () => {
        markButtonTap(scene);
        expiry.remove();
        hint.destroy();
      });
      void this.save.setNumber('controlsSeen', 1);
    });
  }

  addMuteButton(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
    const size = 56;
    const g = scene.add.graphics();
    const draw = (): void => {
      g.clear();
      g.fillStyle(0x1a1033, 0.5);
      g.fillCircle(0, 0, size / 2);
      g.fillStyle(this.theme.text, 1);
      g.fillRect(-14, -5, 8, 10);
      g.fillTriangle(-6, -5, 4, -14, 4, 14);
      g.fillTriangle(-6, 5, 4, 14, -6, -5);
      g.lineStyle(3, this.theme.text, 1);
      if (this.audio.muted) {
        g.lineStyle(4, this.theme.danger, 1);
        g.lineBetween(-16, -16, 16, 16);
      } else {
        g.beginPath();
        g.arc(4, 0, 9, -0.9, 0.9);
        g.strokePath();
        g.beginPath();
        g.arc(4, 0, 16, -0.9, 0.9);
        g.strokePath();
      }
    };
    draw();
    const c = scene.add.container(x, y, [g]);
    // Hit area larger than the 56 px visual: ~40 css px on a 375 px wide phone.
    c.setSize(76, 76);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      markButtonTap(scene);
      void this.audio.toggleMute().then(() => {
        draw();
        this.hintBelow(scene, c.x, c.y, this.t(this.audio.muted ? 'gk.soundOff' : 'gk.soundOn'));
      });
    });
    return c;
  }

  /**
   * Short state label under a round icon toggle (e.g. "Sound off"), fading out after ~1.2 s.
   * A newer label at the same spot replaces the previous one.
   */
  hintBelow(scene: Phaser.Scene, x: number, y: number, text: string): Phaser.GameObjects.Text {
    const key = `gk-hint-${Math.round(x)}-${Math.round(y)}`;
    const prev = scene.data.get(key) as Phaser.GameObjects.Text | undefined;
    if (prev?.active) prev.destroy();
    const label = scene.add
      .text(x, y + 46, text, {
        fontFamily: this.theme.font, fontSize: scene.scale.width > scene.scale.height ? '26px' : '18px', fontStyle: 'bold', color: '#ffffff',
        stroke: '#1a1033', strokeThickness: 5, align: 'center',
      })
      .setOrigin(0.5, 0)
      .setDepth(1000)
      .setAlpha(0);
    scene.data.set(key, label);
    scene.tweens.add({ targets: label, alpha: 1, duration: 120 });
    scene.tweens.add({ targets: label, alpha: 0, delay: 1200, duration: 300, onComplete: () => label.destroy() });
    return label;
  }

  /** True when a fullscreen toggle should be shown (platform feature on and the browser allows it). */
  get fullscreenAvailable(): boolean {
    return fullscreenAvailable(this.platform.features.fullscreenButton, typeof document === 'undefined' ? undefined : document);
  }

  /**
   * X for the next free icon in the title's top-right row, right after the icons actually shown
   * (mute, then fullscreen when available). Game extras (e.g. a tilt toggle) use this to sit flush.
   */
  nextTopRightX(width: number): number {
    return topRightSlotX(width, this.fullscreenAvailable ? 2 : 1);
  }

  /** Fullscreen toggle button, or null when unavailable. Place it next to the mute button. */
  addFullscreenButton(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container | null {
    if (!this.fullscreenAvailable) return null;
    const size = 56;
    const g = scene.add.graphics();
    const draw = (): void => {
      g.clear();
      g.fillStyle(0x1a1033, 0.5);
      g.fillCircle(0, 0, size / 2);
      g.lineStyle(4, this.theme.text, 1);
      const out = !scene.scale.isFullscreen;
      // Four corner brackets: pointing outwards to enter fullscreen, inwards to leave it.
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const cx = sx * (out ? 15 : 7);
        const cy = sy * (out ? 15 : 7);
        const arm = out ? -9 : 9;
        g.beginPath();
        g.moveTo(cx + sx * arm, cy);
        g.lineTo(cx, cy);
        g.lineTo(cx, cy + sy * arm);
        g.strokePath();
      }
    };
    draw();
    const c = scene.add.container(x, y, [g]);
    // Hit area larger than the 56 px visual: ~40 css px on a 375 px wide phone.
    c.setSize(76, 76);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      markButtonTap(scene);
      if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
      else scene.scale.startFullscreen();
    });
    const redraw = (): void => {
      if (g.active) draw();
    };
    scene.scale.on('enterfullscreen', redraw);
    scene.scale.on('leavefullscreen', redraw);
    scene.events.once('shutdown', () => {
      scene.scale.off('enterfullscreen', redraw);
      scene.scale.off('leavefullscreen', redraw);
    });
    return c;
  }

  private switchTo(key: string, data?: object): void {
    this.overlayUp = false;
    for (const s of this.game.scene.getScenes(false)) {
      if (s.sys.isActive() || s.sys.isPaused()) this.game.scene.stop(s.scene.key);
    }
    this.applyPendingFrame();
    this.game.scene.start(key, data);
  }
}

export function getKit(scene: Phaser.Scene): Kit {
  const kit = scene.registry.get(KIT_KEY) as Kit | undefined;
  if (!kit) throw new Error('game-kit not initialised: create the game with defineGame()');
  return kit;
}
