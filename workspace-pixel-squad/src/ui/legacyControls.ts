import type Phaser from 'phaser';
import { readStored, writeStored } from '../save/storage';

const SEEN = 'pixelSquadControlsSeen';

export function showControls(scene: Phaser.Scene): void {
  const guide = document.querySelector<HTMLDetailsElement>('#control-guide')!;
  guide.querySelector('p')!.textContent = matchMedia('(pointer: coarse)').matches
    ? '點選存檔開始。戰鬥時點選指令，再點選目標。'
    : '點選存檔開始。戰鬥時用方向鍵選擇，按 Enter 確認。';
  guide.hidden = false;
  if (readStored(SEEN, raw => raw).value !== '1') {
    guide.open = true;
    writeStored(SEEN, '1');
  }
  scene.events.once('shutdown', () => {
    guide.open = false;
    guide.hidden = true;
  });
}

export function installBattlePause(scene: Phaser.Scene, restart: () => void): void {
  const dialog = document.querySelector<HTMLDialogElement>('#pause-menu')!;
  const button = document.querySelector<HTMLButtonElement>('#battle-pause')!;
  const open = () => {
    if (dialog.open || !scene.scene.isActive()) return;
    dialog.returnValue = '';
    dialog.showModal();
    scene.scene.pause();
  };
  const close = () => {
    if (dialog.returnValue === 'restart') restart();
    else scene.scene.resume();
  };
  const key = (event: KeyboardEvent) => {
    if (event.code === 'KeyP' && !event.repeat) open();
  };

  button.hidden = false;
  button.addEventListener('click', open);
  dialog.addEventListener('close', close);
  window.addEventListener('keydown', key);
  scene.events.once('shutdown', () => {
    button.hidden = true;
    button.removeEventListener('click', open);
    dialog.removeEventListener('close', close);
    window.removeEventListener('keydown', key);
    if (dialog.open) dialog.close();
  });
}
