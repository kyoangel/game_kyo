import type { AdResult, Platform } from '@gf/platform';
import { SaveData } from './save.ts';

export type SessionState = 'ready' | 'playing' | 'over';

/** Owns gameplay state, best score and ad orchestration. No Phaser dependency (unit-testable). */
export class GameSession {
  state: SessionState = 'ready';
  lastScore = 0;
  best = 0;
  private readonly platform: Platform;
  private readonly bestKey: string;
  private readonly save: SaveData;
  private adPaused = false;
  private pausedByPlayer = false;
  private readonly listeners: Array<(paused: boolean) => void> = [];

  constructor(platform: Platform, slug: string, bestKey = `${slug}:best`, save = new SaveData(platform.storage, slug)) {
    this.platform = platform;
    this.bestKey = bestKey.slice(slug.length + 1);
    this.save = save;
    platform.onAdPause(() => this.setAdPaused(true));
    platform.onAdResume(() => this.setAdPaused(false));
  }

  get paused(): boolean {
    return this.adPaused;
  }

  onPauseChange(cb: (paused: boolean) => void): void {
    this.listeners.push(cb);
  }

  async loadBest(): Promise<void> {
    this.best = await this.readBest();
  }

  private readBest(): Promise<number> {
    return this.save.getNumber(this.bestKey, 0, (value) => value > 0);
  }

  start(): void {
    if (this.state === 'playing') return;
    this.state = 'playing';
    this.pausedByPlayer = false;
    this.platform.gameplayStart();
  }

  stop(): void {
    if (this.state !== 'playing') return;
    if (!this.pausedByPlayer) this.platform.gameplayStop();
    this.pausedByPlayer = false;
    this.state = 'ready';
  }

  async gameOver(score: number): Promise<boolean> {
    if (this.state !== 'playing') return false;
    this.state = 'over';
    this.lastScore = score;
    if (this.pausedByPlayer) this.pausedByPlayer = false;
    else this.platform.gameplayStop();
    this.best = Math.max(this.best, await this.readBest());
    if (Number.isFinite(score) && score > this.best) {
      this.best = score;
      await this.save.setNumber(this.bestKey, score);
    }
    return true;
  }

  /** True while the player has the run paused (pause menu open). */
  get gameplayPaused(): boolean {
    return this.pausedByPlayer;
  }

  /** Player opened the pause menu: tell the platform gameplay stopped. Idempotent; no-op unless playing. */
  pauseGameplay(): void {
    if (this.state !== 'playing' || this.pausedByPlayer) return;
    this.pausedByPlayer = true;
    this.platform.gameplayStop();
  }

  /** Player left the pause menu back into the run. Idempotent. */
  resumeGameplay(): void {
    if (this.state !== 'playing' || !this.pausedByPlayer) return;
    this.pausedByPlayer = false;
    this.platform.gameplayStart();
  }

  /** Natural pause point during play (e.g. between levels). The adapter decides whether an ad runs. */
  async breakpoint(): Promise<AdResult> {
    if (this.state !== 'playing') return 'unavailable';
    this.platform.gameplayStop();
    try {
      return await this.platform.showInterstitial();
    } finally {
      this.platform.gameplayStart();
    }
  }

  async retry(): Promise<void> {
    if (this.state !== 'over') return;
    await this.platform.showInterstitial();
    this.start();
  }

  async rewarded(): Promise<AdResult> {
    const wasPlaying = this.state === 'playing';
    if (wasPlaying) this.platform.gameplayStop();
    try {
      return await this.platform.showRewarded();
    } finally {
      if (wasPlaying) this.platform.gameplayStart();
    }
  }

  private setAdPaused(paused: boolean): void {
    if (this.adPaused === paused) return;
    this.adPaused = paused;
    for (const cb of this.listeners) cb(paused);
  }
}
