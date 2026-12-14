/// <reference types="vite/client" />
import Phaser from 'phaser';
import { AudioLoadScene } from './audio/AudioLoadScene';
import { TitleScene } from './scenes/TitleScene';
import { BaseScene } from './scenes/BaseScene';
import { BattleScene } from './scenes/BattleScene';
import { ResultScene } from './scenes/ResultScene';
import { PrepScene } from './scenes/PrepScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { ShopScene } from './scenes/ShopScene';
import { EquipmentScene } from './scenes/EquipmentScene';
import { SkillTreeScene } from './scenes/SkillTreeScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 360,
  height: 640,
  backgroundColor: '#111827',
  pixelArt: true,
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [TitleScene, BaseScene, BattleScene, ResultScene, PrepScene, WorldMapScene, ShopScene, EquipmentScene, SkillTreeScene, AudioLoadScene],
};

const game = new Phaser.Game(config);
const loadAudio = () => {
  window.removeEventListener('pointerdown', loadAudio);
  window.removeEventListener('keydown', loadAudio);
  void document.fonts?.load('12px "Fusion Pixel 12px Proportional"').catch(() => {});
  game.scene.start('AudioLoadScene');
};
window.addEventListener('pointerdown', loadAudio);
window.addEventListener('keydown', loadAudio);
