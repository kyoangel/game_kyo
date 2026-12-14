import { readStored, writeStored } from '../save/storage';
import type Phaser from 'phaser';
import { MUSIC_ASSETS, MUSIC_LOOP_KEYS, MUSIC_VOLUME, MUSIC_FADE_MS, type MusicKey } from '../data/audio';

const MUTE_STORAGE_KEY = 'pixel-squad:musicMuted';
const FADE_STEPS = 10;

interface FadableSound {
  volume: number;
  play(): void;
  stop(): void;
  destroy(): void;
  once?: (event: string, fn: () => void) => void;
  off?: (event: string, fn: () => void) => void;
  pendingRemove?: boolean;
  manager?: unknown;
  currentConfig?: unknown;
}

function isUsable(sound: FadableSound | undefined): sound is FadableSound {
  if (!sound || sound.pendingRemove) return false;
  if ('currentConfig' in sound && sound.currentConfig === null) return false;
  if ('manager' in sound && sound.manager === null) return false;
  return true;
}

function setSoundVolume(sound: FadableSound | undefined, volume: number): boolean {
  if (!isUsable(sound)) return false;
  try {
    sound.volume = volume;
    return true;
  } catch {
    return false;
  }
}

function getSoundVolume(sound: FadableSound | undefined): number {
  if (!isUsable(sound)) return 0;
  try {
    return sound.volume;
  } catch {
    return 0;
  }
}

function disposeSound(sound: FadableSound | undefined): void {
  if (!sound) return;
  try {
    if (isUsable(sound)) sound.stop();
  } catch {
    // Ignore already-stopped sounds.
  }
  try {
    if (isUsable(sound)) sound.destroy();
  } catch {
    // Ignore already-destroyed sounds.
  }
}

export class MusicManager {
  private sound: Phaser.Sound.BaseSoundManager;
  private muted: boolean;
  private requestedKey?: MusicKey;
  private currentKey?: MusicKey;
  private currentSound?: FadableSound;
  private fadingOutSound?: FadableSound;
  private fadeInterval?: ReturnType<typeof setInterval>;
  private fadeTimeout?: ReturnType<typeof setTimeout>;
  private fadeCleanup?: () => void;

  constructor(sound: Phaser.Sound.BaseSoundManager) {
    this.sound = sound;
    this.muted = MusicManager.loadMuted();
  }

  static loadMuted(): boolean {
    return readStored(MUTE_STORAGE_KEY, raw => raw === 'true' || raw === 'false' ? raw : null).value === 'true';
  }

  static preload(scene: Phaser.Scene): void {
    Object.entries(MUSIC_ASSETS).forEach(([key, path]) => scene.load.audio(key, path));
  }

  playTrack(key: MusicKey): void {
    this.requestedKey = key;
    if (this.sound.game && !this.sound.game.cache.audio.exists(key)) return;
    if (key === this.currentKey && isUsable(this.currentSound)) {
      return;
    }

    const loop = MUSIC_LOOP_KEYS.has(key);
    const targetVolume = this.muted ? 0 : MUSIC_VOLUME;

    let newSound: FadableSound;
    try {
      newSound = this.sound.add(key, { loop, volume: 0 }) as unknown as FadableSound;
      newSound.play();
    } catch {
      return;
    }

    this.clearFade(true);

    const oldSound = this.currentSound;
    this.currentSound = newSound;
    this.currentKey = key;

    if (!isUsable(oldSound)) {
      setSoundVolume(newSound, targetVolume);
      return;
    }

    this.crossfade(oldSound, newSound, targetVolume);
  }

  playRequestedTrack(): void {
    if (this.requestedKey) this.playTrack(this.requestedKey);
  }

  private clearFade(disposeOld = false): void {
    if (this.fadeInterval !== undefined) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = undefined;
    }
    if (this.fadeTimeout !== undefined) {
      clearTimeout(this.fadeTimeout);
      this.fadeTimeout = undefined;
    }
    if (this.fadeCleanup) {
      const cleanup = this.fadeCleanup;
      this.fadeCleanup = undefined;
      cleanup();
    }
    if (disposeOld && this.fadingOutSound) {
      const stale = this.fadingOutSound;
      this.fadingOutSound = undefined;
      disposeSound(stale);
    } else {
      this.fadingOutSound = undefined;
    }
  }

  private crossfade(oldSound: FadableSound, newSound: FadableSound, targetVolume: number): void {
    this.clearFade(true);
    this.fadingOutSound = oldSound;

    const oldStartVolume = getSoundVolume(oldSound);
    let step = 0;

    const onNewInterrupted = () => {
      this.clearFade(true);
    };
    const onOldDestroyed = () => {
      if (this.fadingOutSound === oldSound) {
        this.fadingOutSound = undefined;
      }
    };
    newSound.once?.('stop', onNewInterrupted);
    newSound.once?.('destroy', onNewInterrupted);
    oldSound.once?.('destroy', onOldDestroyed);
    this.fadeCleanup = () => {
      newSound.off?.('stop', onNewInterrupted);
      newSound.off?.('destroy', onNewInterrupted);
      oldSound.off?.('destroy', onOldDestroyed);
    };

    const finish = () => {
      this.clearFade(false);
      if (this.currentSound === newSound) {
        setSoundVolume(newSound, this.muted ? 0 : MUSIC_VOLUME);
      }
      disposeSound(oldSound);
    };

    this.fadeInterval = setInterval(() => {
      if (this.currentSound !== newSound || !isUsable(newSound)) {
        this.clearFade(true);
        return;
      }
      step += 1;
      const progress = Math.min(step / FADE_STEPS, 1);
      if (!setSoundVolume(newSound, this.muted ? 0 : targetVolume * progress)) {
        this.clearFade(true);
        return;
      }
      setSoundVolume(oldSound, this.muted ? 0 : oldStartVolume * (1 - progress));
      if (progress >= 1) {
        finish();
      }
    }, MUSIC_FADE_MS / FADE_STEPS);

    this.fadeTimeout = setTimeout(finish, MUSIC_FADE_MS);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    writeStored(MUTE_STORAGE_KEY, String(this.muted));
    if (this.currentSound) {
      setSoundVolume(this.currentSound, this.muted ? 0 : MUSIC_VOLUME);
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }
}

export function getMusic(scene: Phaser.Scene): MusicManager {
  if (!scene.game.registry.has('music')) {
    scene.game.registry.set('music', new MusicManager(scene.sound));
  }
  return scene.game.registry.get('music') as MusicManager;
}
