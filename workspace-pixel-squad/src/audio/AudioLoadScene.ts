import Phaser from 'phaser';
import { MusicManager, getMusic } from './MusicManager';
import { SfxManager } from './SfxManager';

export class AudioLoadScene extends Phaser.Scene {
  constructor() { super('AudioLoadScene'); }

  preload() {
    SfxManager.preload(this);
    MusicManager.preload(this);
  }

  create() {
    getMusic(this).playRequestedTrack();
    this.scene.stop();
  }
}
